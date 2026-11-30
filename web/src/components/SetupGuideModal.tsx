import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import SetupIllustration from './SetupIllustration'

interface Props {
  open: boolean
  onClose: () => void
}

const TIPS = [
  {
    title: 'Sát sàn & Ngang hông:',
    desc: 'Đặt máy sát mặt sàn, hướng vuông góc vào hông (không để trên bàn hoặc ghế cao).',
  },
  {
    title: 'Khoảng cách ~2m:',
    desc: 'Đủ xa để camera thấy trọn vẹn từ đầu đến chân khi bạn nằm xuống.',
  },
  {
    title: 'Đặt máy chắc chắn:',
    desc: 'Dựng máy vững trên mặt sàn (tựa vào chân tường hoặc giá đỡ), hơi nghiêng nhẹ hướng lên người.',
  },
  {
    title: 'Đủ sáng & Quần áo gọn:',
    desc: 'Tránh ngược sáng mạnh từ cửa sổ để AI bắt khung xương rõ nhất.',
  },
] as const

/**
 * Hộp thoại hướng dẫn đặt điện thoại & tập luyện.
 * Dùng phần tử <dialog> gốc với showModal() để có top-layer, bẫy focus, đóng bằng Esc / cử chỉ
 * quay lại và trả focus về nút mở; kết hợp createPortal ra document.body.
 */
export default function SetupGuideModal({ open, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  // Đồng bộ prop `open` với trạng thái modal của <dialog>.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Dự phòng light-dismiss cho trình duyệt chưa hỗ trợ `closedby="any"` (Safari).
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return

    let pressedOutside = false
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close()
      }
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  function handleClose() {
    const dialog = dialogRef.current
    if (dialog) dialog.returnValue = ''
    onClose()
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="setup-guide-dialog"
      aria-labelledby="setup-guide-title"
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <form method="dialog" className="setup-guide-form">
        <div className="setup-guide-head">
          <h1 id="setup-guide-title">Hướng dẫn đặt máy &amp; Tập luyện</h1>
          <button
            type="submit"
            value="close"
            className="icon-button"
            aria-label="Đóng"
            autoFocus
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="setup-guide-body">
          <SetupIllustration />

          <ul className="setup-guide-tips">
            {TIPS.map((tip, idx) => (
              <li key={tip.title} className="setup-guide-tip">
                <span className="setup-guide-num" aria-hidden="true">
                  {idx + 1}
                </span>
                <p>
                  <strong>{tip.title}</strong> {tip.desc}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="setup-guide-foot">
          <button type="submit" value="confirm" className="primary">
            Đã hiểu
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  )
}

