// Hoạt ảnh tham khảo động tác push-up chuẩn theo lỗi đang xem (không dùng video cá nhân).
// Mọi màu dùng biến CSS fixed (`stage`, `skeleton-bone`, `skeleton-joint`) như StickFigure và LandingView.
import { useEffect, useRef, useState } from 'react'

interface Props {
  errors: string[]
  playing: boolean
  speed: number
}

const CYCLE_MS = 3200

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
}

function initialPhase(focusError: string | undefined): number {
  if (focusError === 'incomplete_lockout') return 0
  if (focusError === 'shallow') return 1
  return 0.5
}

function cueForError(focusError: string | undefined): string {
  switch (focusError) {
    case 'shallow':
      return 'Hạ ngực gần sàn ở đáy rep rồi đẩy lên'
    case 'incomplete_lockout':
      return 'Đẩy thẳng tay về tư thế ban đầu ở đỉnh rep'
    case 'hip_sag':
    case 'hip_high':
      return 'Giữ vai – hông – cổ chân thành đường thẳng'
    case 'neck_drop':
      return 'Giữ cổ thẳng trục lưng, nhìn chếch xuống sàn'
    default:
      return 'Chuyển động đều, giữ thân thẳng như tư thế plank'
  }
}

export default function FormReferenceFigure({ errors, playing, speed }: Props) {
  const focusError = errors[0]
  const [phase, setPhase] = useState(() => initialPhase(focusError))
  const elapsedRef = useRef(0)

  useEffect(() => {
    if (!playing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let handle = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) * speed
      last = now
      elapsedRef.current = (elapsedRef.current + dt) % CYCLE_MS
      const t = elapsedRef.current / CYCLE_MS
      let p = 0
      if (t < 0.14) p = 0
      else if (t < 0.5) p = easeInOut((t - 0.14) / 0.36)
      else if (t < 0.64) p = 1
      else if (t < 0.96) p = 1 - easeInOut((t - 0.64) / 0.32)
      setPhase(p)
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [playing, speed])

  // Toạ độ khung xương push-up thẳng trục vai–hông–gót chân (0 = đỉnh, 1 = đáy).
  const headX = 48 + 2 * phase
  const headY = 90 + 34 * phase
  const shoulderX = 75
  const shoulderY = 102 + 34 * phase
  const elbowX = 88 + 12 * phase
  const elbowY = 131 + 5 * phase
  const wristX = 100
  const wristY = 160
  const hipX = 165
  const hipY = 124 + 20 * phase
  const kneeX = 222
  const kneeY = 142 + 10 * phase
  const toeX = 280
  const toeY = 160

  const showBodyLine = focusError === 'hip_sag' || focusError === 'hip_high'
  const showNeckLine = focusError === 'neck_drop'
  const showElbowCue = focusError === 'shallow' || focusError === 'incomplete_lockout'

  // Cung nhỏ ở khuỷu tay để làm nổi bật biên độ gập/duỗi khi mắc lỗi shallow / incomplete_lockout.
  const arcR = 13
  const vW = { x: wristX - elbowX, y: wristY - elbowY }
  const lW = Math.hypot(vW.x, vW.y) || 1
  const vS = { x: shoulderX - elbowX, y: shoulderY - elbowY }
  const lS = Math.hypot(vS.x, vS.y) || 1
  const pW = { x: elbowX + (vW.x / lW) * arcR, y: elbowY + (vW.y / lW) * arcR }
  const pS = { x: elbowX + (vS.x / lS) * arcR, y: elbowY + (vS.y / lS) * arcR }

  const joints: [number, number][] = [
    [shoulderX, shoulderY],
    [elbowX, elbowY],
    [wristX, wristY],
    [hipX, hipY],
    [kneeX, kneeY],
    [toeX, toeY],
  ]

  return (
    <>
      <svg
        viewBox="16 64 290 118"
        className="stick reference-stick"
        role="img"
        aria-label={`Hoạt ảnh mẫu tham khảo: ${cueForError(focusError)}`}
      >
        {/* Mặt sàn */}
        <line
          x1="20"
          y1="161"
          x2="300"
          y2="161"
          strokeWidth="2"
          strokeDasharray="4 6"
          opacity="0.3"
          style={{ stroke: 'var(--color-skeleton-joint)' }}
        />

        {/* Đường dẫn nhấn mạnh theo từng loại lỗi */}
        {showBodyLine && (
          <line
            x1={shoulderX}
            y1={shoulderY}
            x2={toeX}
            y2={toeY}
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.7"
            style={{ stroke: 'var(--color-skeleton-joint)' }}
          />
        )}
        {showNeckLine && (
          <line
            x1={headX}
            y1={headY}
            x2={hipX}
            y2={hipY}
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.7"
            style={{ stroke: 'var(--color-skeleton-joint)' }}
          />
        )}
        {showElbowCue && (
          <path
            d={`M ${pW.x} ${pW.y} A ${arcR} ${arcR} 0 0 0 ${pS.x} ${pS.y}`}
            fill="none"
            strokeWidth="2"
            opacity="0.85"
            style={{ stroke: 'var(--color-skeleton-joint)' }}
          />
        )}

        {/* Đầu */}
        <circle
          cx={headX}
          cy={headY}
          r="10.5"
          fill="none"
          strokeWidth="3.5"
          style={{ stroke: 'var(--color-skeleton-bone)' }}
        />

        {/* Thân người: gáy -> vai -> hông -> gối -> mũi chân */}
        <polyline
          points={`${headX + 8},${headY + 5} ${shoulderX},${shoulderY} ${hipX},${hipY} ${kneeX},${kneeY} ${toeX},${toeY}`}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: 'var(--color-skeleton-bone)' }}
        />

        {/* Cánh tay: vai -> khuỷu -> cổ tay */}
        <polyline
          points={`${shoulderX},${shoulderY} ${elbowX},${elbowY} ${wristX},${wristY}`}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: 'var(--color-skeleton-bone)' }}
        />

        {joints.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" style={{ fill: 'var(--color-skeleton-joint)' }} />
        ))}
      </svg>
      <span className="replay-phase in">Mẫu tham khảo</span>
      <span className="reference-cue">{cueForError(focusError)}</span>
    </>
  )
}

