// Logic thuần kiểm tra và lấy mẫu video có sẵn (không phụ thuộc DOM, test qua Node).
// Phối hợp cùng MediaPipe JS trong videoPose.ts để tránh chấm video không đủ điều kiện (C2).

export const SAMPLE_STEP_MS = 67 // ~15 fps: khớp nhịp quay live trên điện thoại (12–19 fps)
export const MAX_ANALYSIS_SIDE = 640 // thu nhỏ khung trước khi đưa vào MediaPipe (nội bộ resize về 256×256)
export const MAX_VIDEO_DURATION_S = 30 * 60 // khớp MAX_SESSION_MS (30 phút, backend/limits.py)
export const MIN_VIDEO_DURATION_S = 0.5
export const MIN_FULL_BODY_RATIO = 0.25 // dưới 25% khung thấy đủ vai-tay-hông-cổ chân → từ chối
export const WARN_FULL_BODY_RATIO = 0.6 // dưới 60% → cảnh báo để người dùng cân nhắc

export interface QualityAssessment {
  ok: boolean
  reason?: string
  warning?: string
  fullBodyRatio: number
}

/** Giữ nguyên tỉ lệ khung hình nhưng giới hạn cạnh dài nhất để giảm tải copy ảnh cho MediaPipe. */
export function scaledSize(
  width: number,
  height: number,
  maxSide: number = MAX_ANALYSIS_SIDE,
): [number, number] {
  if (width <= 0 || height <= 0 || maxSide <= 0) return [width, height]
  const longest = Math.max(width, height)
  if (longest <= maxSide) return [width, height]
  const scale = maxSide / longest
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}

/** Điều chỉnh tốc độ phát theo thời gian xử lý thực tế để không rớt xuống dưới ~10 fps. */
export function nextPlaybackRate(inferenceMs: number, currentRate: number): number {
  if (inferenceMs > 120) return 0.5
  if (inferenceMs > 75) return 1.0
  if (inferenceMs < 40 && currentRate >= 1.0) return 1.5
  return currentRate
}

/** Kiểm tra metadata trước khi giải mã từng khung. Trả chuỗi lỗi hoặc null nếu hợp lệ. */
export function validateVideoMeta(durationS: number, width: number, height: number): string | null {
  if (!Number.isFinite(durationS) || durationS < MIN_VIDEO_DURATION_S) {
    return 'Video quá ngắn hoặc không đọc được thời lượng.'
  }
  if (durationS > MAX_VIDEO_DURATION_S) {
    return 'Video dài hơn 30 phút (vượt giới hạn mỗi hiệp của máy chủ).'
  }
  if (width <= 0 || height <= 0) {
    return 'Không đọc được kích thước khung hình của video.'
  }
  return null
}

/** Danh sách mốc thời gian (ms) tăng ngặt để seek video, chừa 20 ms cuối tránh kẹt seeked. */
export function sampleTimestampsMs(durationS: number, stepMs: number = SAMPLE_STEP_MS): number[] {
  if (!Number.isFinite(durationS) || durationS <= 0 || stepMs <= 0) return []
  const endMs = Math.max(0, Math.floor(durationS * 1000) - 20)
  const times: number[] = []
  for (let t = 0; t <= endMs; t += stepMs) {
    times.push(t)
  }
  if (times.length < 2 && durationS * 1000 >= stepMs) {
    times.push(Math.round((durationS * 1000) / 2))
  }
  return times
}

/** Đánh giá chất lượng nhận diện sau khi quét xong video. */
export function assessPoseQuality(
  totalFrames: number,
  seenFrames: number,
  fullBodyFrames: number,
  portrait: boolean,
): QualityAssessment {
  const fullBodyRatio = totalFrames > 0 ? fullBodyFrames / totalFrames : 0
  if (totalFrames < 2 || seenFrames === 0) {
    return {
      ok: false,
      fullBodyRatio,
      reason: 'Không phát hiện thấy người trong video. Hãy chọn video đủ sáng, quay từ bên hông.',
    }
  }
  if (fullBodyRatio < MIN_FULL_BODY_RATIO) {
    return {
      ok: false,
      fullBodyRatio,
      reason:
        'Video không thấy rõ toàn thân (vai, cổ tay, hông, cổ chân) trong phần lớn thời gian. ' +
        'Hãy quay từ bên hông và đặt máy đủ xa để thấy cả người.',
    }
  }

  const warnings: string[] = []
  if (portrait) {
    warnings.push('Video đang quay dọc nên kết quả có thể kém ổn định hơn quay ngang.')
  }
  if (fullBodyRatio < WARN_FULL_BODY_RATIO) {
    warnings.push(
      `Chỉ ${Math.round(fullBodyRatio * 100)}% khung thấy đủ toàn thân, một số rep có thể bị bỏ sót.`,
    )
  }
  return {
    ok: true,
    fullBodyRatio,
    warning: warnings.length > 0 ? warnings.join(' ') : undefined,
  }
}

