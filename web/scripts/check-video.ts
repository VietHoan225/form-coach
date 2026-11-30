import assert from 'node:assert/strict'
import {
  MAX_VIDEO_DURATION_S,
  assessPoseQuality,
  nextPlaybackRate,
  sampleTimestampsMs,
  scaledSize,
  validateVideoMeta,
} from '../src/train/videoQuality.ts'

// 1. Kiểm tra metadata video
assert.equal(validateVideoMeta(0.2, 1280, 720) !== null, true)
assert.equal(validateVideoMeta(Number.NaN, 1280, 720) !== null, true)
assert.equal(validateVideoMeta(MAX_VIDEO_DURATION_S + 1, 1280, 720) !== null, true)
assert.equal(validateVideoMeta(10, 0, 720) !== null, true)
assert.equal(validateVideoMeta(15, 1280, 720), null)

// 2. Tạo mốc thời gian tăng ngặt, không vượt quá cuối video
const ts = sampleTimestampsMs(1.0, 40)
assert.equal(ts[0], 0)
assert.equal(ts.at(-1), 960)
assert.equal(ts.length, 25)
for (let i = 1; i < ts.length; i++) {
  assert.ok(ts[i] > ts[i - 1], 'timestamp phải tăng ngặt')
}
assert.deepEqual(sampleTimestampsMs(0, 40), [])

// 3. Đánh giá chất lượng nhận diện pose
const noPerson = assessPoseQuality(50, 0, 0, false)
assert.equal(noPerson.ok, false)
assert.ok(noPerson.reason)

const partialBody = assessPoseQuality(100, 90, 20, false)
assert.equal(partialBody.ok, false)
assert.ok(partialBody.reason?.includes('toàn thân'))

const portraitWarn = assessPoseQuality(100, 95, 80, true)
assert.equal(portraitWarn.ok, true)
assert.ok(portraitWarn.warning?.includes('quay dọc'))

const lowRatioWarn = assessPoseQuality(100, 90, 40, false)
assert.equal(lowRatioWarn.ok, true)
assert.ok(lowRatioWarn.warning?.includes('40%'))

const clean = assessPoseQuality(100, 95, 85, false)
assert.equal(clean.ok, true)
assert.equal(clean.warning, undefined)

// 4. Thu nhỏ kích thước giữ tỉ lệ & điều chỉnh tốc độ phát
assert.deepEqual(scaledSize(1920, 1080, 640), [640, 360])
assert.deepEqual(scaledSize(1080, 1920, 640), [360, 640])
assert.deepEqual(scaledSize(480, 360, 640), [480, 360])
assert.equal(nextPlaybackRate(25, 1.5), 1.5)
assert.equal(nextPlaybackRate(90, 1.5), 1.0)
assert.equal(nextPlaybackRate(150, 1.0), 0.5)

console.log('check-video: ok')

