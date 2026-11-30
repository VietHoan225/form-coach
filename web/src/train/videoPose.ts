// Trích xuất keypoint từ file video có sẵn ngay trong trình duyệt bằng MediaPipe JS.
// Tối ưu tốc độ trên điện thoại:
// - Thu nhỏ khung xuống cạnh dài tối đa 640px (giữ tỉ lệ) trước khi đưa vào MediaPipe.
// - Ưu tiên phát tuần tự (playbackRate + requestVideoFrameCallback) để bộ giải mã phần cứng
//   chạy mượt thay vì seek lại từ keyframe mỗi khung; lùi về seek nếu trình duyệt thiếu rVFC.
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision'
import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import { createPoseLandmarker } from '../pose/landmarker'
import { FrameRecorder, toKeypoints } from '../session/format'
import type { RecordedFrames } from '../session/format'
import { cssVar } from '../theme'
import { bodyVisible } from './body'
import {
  SAMPLE_STEP_MS,
  assessPoseQuality,
  nextPlaybackRate,
  sampleTimestampsMs,
  scaledSize,
  validateVideoMeta,
} from './videoQuality'
import type { QualityAssessment } from './videoQuality'

export interface VideoProgress {
  percent: number
  frames: number
  seen: number
  fullBody: number
}

export interface VideoAnalysisResult {
  frames: RecordedFrames
  frameSize: [number, number]
  durationS: number
  totalFrames: number
  seenFrames: number
  fullBodyFrames: number
  assessment: QualityAssessment
}

function abortError(): DOMException {
  return new DOMException('Đã huỷ phân tích video.', 'AbortError')
}

function loadVideo(video: HTMLVideoElement, url: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const cleanup = () => {
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const onReady = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Không đọc được file video này trên trình duyệt. Hãy thử file MP4 hoặc MOV khác.'))
    }
    const onAbort = () => {
      cleanup()
      reject(abortError())
    }
    video.addEventListener('loadeddata', onReady)
    video.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort)
    video.src = url
    video.load()
  })
}

function seekVideo(video: HTMLVideoElement, timeSec: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError())
  if (Math.abs(video.currentTime - timeSec) < 0.0005 && video.readyState >= 2) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      cleanup()
      resolve()
    }, 4000)

    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const onSeeked = () => {
      if (settled) return
      settled = true
      cleanup()
      resolve()
    }
    const onError = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error('Video bị lỗi khi tua khung hình.'))
    }
    const onAbort = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(abortError())
    }
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort)
    video.currentTime = timeSec
  })
}

/** Phát tuần tự bằng rVFC (~15 fps): giải mã phần cứng nhanh hơn seek rất nhiều trên điện thoại. */
async function scanWithPlayback(
  video: HTMLVideoElement,
  durationS: number,
  workCanvas: HTMLCanvasElement,
  workCtx: CanvasRenderingContext2D,
  processFrame: (source: HTMLCanvasElement, tsMs: number, progressRatio: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  video.currentTime = 0
  video.playbackRate = 1.5
  await video.play()

  return new Promise((resolve, reject) => {
    let settled = false
    let rVfcHandle = 0
    let lastSampleMs = -SAMPLE_STEP_MS

    const finish = (err?: unknown) => {
      if (settled) return
      settled = true
      video.cancelVideoFrameCallback(rVfcHandle)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
      video.pause()
      if (err) reject(err)
      else resolve()
    }

    const onEnded = () => finish()
    const onError = () => finish(new Error('Video bị lỗi trong lúc đọc khung hình.'))
    const onAbort = () => finish(abortError())

    video.addEventListener('ended', onEnded)
    video.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort)

    const onVideoFrame: VideoFrameRequestCallback = (_now, metadata) => {
      if (settled) return
      if (signal?.aborted) {
        finish(abortError())
        return
      }
      const mediaMs = Math.round(metadata.mediaTime * 1000)
      if (mediaMs - lastSampleMs >= SAMPLE_STEP_MS) {
        const tsMs = Math.max(mediaMs, lastSampleMs + 1)
        lastSampleMs = tsMs
        const t0 = performance.now()
        workCtx.drawImage(video, 0, 0, workCanvas.width, workCanvas.height)
        processFrame(workCanvas, tsMs, Math.min(1, metadata.mediaTime / durationS))
        const dt = performance.now() - t0
        const nextRate = nextPlaybackRate(dt, video.playbackRate)
        if (nextRate !== video.playbackRate) video.playbackRate = nextRate
      }

      if (video.ended || metadata.mediaTime >= durationS - 0.02) {
        finish()
        return
      }
      rVfcHandle = video.requestVideoFrameCallback(onVideoFrame)
    }

    rVfcHandle = video.requestVideoFrameCallback(onVideoFrame)
  })
}

/** Chạy PoseLandmarker (VIDEO mode) trên file video có sẵn. */
export async function analyzeVideoFile(
  file: File,
  options: {
    video?: HTMLVideoElement | null
    canvas?: HTMLCanvasElement | null
    signal?: AbortSignal
    onProgress?: (progress: VideoProgress) => void
  } = {},
): Promise<VideoAnalysisResult> {
  const video = options.video ?? document.createElement('video')
  video.muted = true
  video.playsInline = true
  const url = URL.createObjectURL(file)
  let landmarker: PoseLandmarker | null = null

  try {
    await loadVideo(video, url, options.signal)
    const durationS = video.duration
    const width = video.videoWidth
    const height = video.videoHeight
    const metaError = validateVideoMeta(durationS, width, height)
    if (metaError) throw new Error(metaError)

    const loaded = await createPoseLandmarker()
    if (options.signal?.aborted) {
      loaded.landmarker.close()
      throw abortError()
    }
    landmarker = loaded.landmarker

    const [workW, workH] = scaledSize(width, height)
    const workCanvas = document.createElement('canvas')
    workCanvas.width = workW
    workCanvas.height = workH
    const workCtx = workCanvas.getContext('2d')!

    const previewCanvas = options.canvas ?? null
    const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null
    if (previewCanvas) {
      previewCanvas.width = workW
      previewCanvas.height = workH
    }
    const drawer = previewCtx ? new DrawingUtils(previewCtx) : null
    const bone = cssVar('color-skeleton-bone')
    const joint = cssVar('color-skeleton-joint')

    const recorder = new FrameRecorder()
    let fullBodyFrames = 0
    let lastProgressReport = 0

    const processFrame = (source: HTMLCanvasElement, tsMs: number, progressRatio: number) => {
      const result = landmarker!.detectForVideo(source, tsMs)
      const pose: NormalizedLandmark[] | undefined = result.landmarks[0]
      recorder.add(tsMs, toKeypoints(pose))
      if (bodyVisible(pose)) fullBodyFrames += 1

      if (previewCtx && drawer) {
        previewCtx.clearRect(0, 0, workW, workH)
        if (pose) {
          drawer.drawConnectors(pose, PoseLandmarker.POSE_CONNECTIONS, { color: bone, lineWidth: 3 })
          drawer.drawLandmarks(pose, { color: joint, radius: 4 })
        }
      }

      const now = performance.now()
      if (progressRatio >= 0.99 || now - lastProgressReport >= 120) {
        lastProgressReport = now
        options.onProgress?.({
          percent: Math.min(100, Math.round(progressRatio * 100)),
          frames: recorder.count,
          seen: recorder.seenCount,
          fullBody: fullBodyFrames,
        })
      }
    }

    if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
      await scanWithPlayback(video, durationS, workCanvas, workCtx, processFrame, options.signal)
    } else {
      const timestamps = sampleTimestampsMs(durationS, SAMPLE_STEP_MS)
      if (timestamps.length < 2) throw new Error('Video quá ngắn để cắt khung hình.')
      for (let i = 0; i < timestamps.length; i++) {
        if (options.signal?.aborted) throw abortError()
        const tsMs = timestamps[i]
        await seekVideo(video, tsMs / 1000, options.signal)
        if (options.signal?.aborted) throw abortError()
        workCtx.drawImage(video, 0, 0, workW, workH)
        processFrame(workCanvas, tsMs, (i + 1) / timestamps.length)
      }
    }

    const totalFrames = recorder.count
    const frames = recorder.take()
    options.onProgress?.({
      percent: 100,
      frames: totalFrames,
      seen: frames.seen,
      fullBody: fullBodyFrames,
    })
    const assessment = assessPoseQuality(
      totalFrames,
      frames.seen,
      fullBodyFrames,
      height > width,
    )
    return {
      frames,
      frameSize: [width, height],
      durationS,
      totalFrames,
      seenFrames: frames.seen,
      fullBodyFrames,
      assessment,
    }
  } finally {
    video.pause()
    landmarker?.close()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
