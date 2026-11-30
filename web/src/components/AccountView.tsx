// Màn Tài khoản (#account): xem thông tin đăng nhập, đăng xuất và xoá tài khoản + dữ liệu DB.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { deleteAccount, fetchAccount } from '../auth/api'
import type { AccountInfo, User } from '../auth/api'
import { useModalDialog } from '../dialog'

interface Props {
  user: User
  onSignOut: () => Promise<void>
  onDeleted: () => void
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function AccountView({ user, onSignOut, onDeleted }: Props) {
  const [info, setInfo] = useState<AccountInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [signingOut, setSigningOut] = useState(false)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmInput, setConfirmInput] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const dialogRef = useModalDialog(confirmOpen, deleting)

  useEffect(() => {
    let cancelled = false
    fetchAccount()
      .then((data) => {
        if (!cancelled) {
          setInfo(data)
          setError(null)
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const email = info?.email ?? user.email
  const emailMatches = confirmInput.trim().toLowerCase() === email.toLowerCase()

  function openConfirm() {
    setConfirmInput('')
    setDeleteError(null)
    setConfirmOpen(true)
  }

  function closeConfirm() {
    if (deleting) return
    const dialog = dialogRef.current
    if (dialog) dialog.returnValue = ''
    setConfirmOpen(false)
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await onSignOut()
    } finally {
      setSigningOut(false)
    }
  }

  async function handleDelete(e: FormEvent) {
    e.preventDefault()
    if (!emailMatches || deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteAccount()
      setConfirmOpen(false)
      onDeleted()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="account">
      <header className="result-head">
        <h1>Tài khoản</h1>
        <span>Thông tin đăng nhập và dữ liệu của bạn</span>
      </header>

      {error && (
        <div className="form-alert account-alert" role="alert">
          <span>Không tải được thông tin tài khoản ({error}).</span>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setError(null)
              setReloadKey((k) => k + 1)
            }}
          >
            Thử lại
          </button>
        </div>
      )}

      <section className="card">
        <h2>Thông tin đăng nhập</h2>
        <dl className="account-meta">
          <div>
            <dt>Email</dt>
            <dd>{email}</dd>
          </div>
          <div>
            <dt>Đăng nhập bằng</dt>
            <dd>{info ? (info.auth_method === 'google' ? 'Google' : 'Email và mật khẩu') : 'Đang tải…'}</dd>
          </div>
          <div>
            <dt>Ngày tham gia</dt>
            <dd>{info ? formatDate(info.created_at) : 'Đang tải…'}</dd>
          </div>
          <div>
            <dt>Dữ liệu đã lưu</dt>
            <dd>{info ? `${info.n_sessions} hiệp · ${info.n_reps} rep` : 'Đang tải…'}</dd>
          </div>
          {user.is_admin && (
            <div>
              <dt>Vai trò</dt>
              <dd>Quản trị viên (công cụ dữ liệu)</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="card account-section">
        <h2>Phiên đăng nhập</h2>
        <p className="label">Đăng xuất khỏi thiết bị này. Hiệp tập chưa gửi (nếu có) trong bộ nhớ sẽ mất.</p>
        <button type="button" className="secondary-button" disabled={signingOut || deleting} onClick={handleSignOut}>
          {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
      </section>

      <section className="card account-section">
        <h2>Xoá tài khoản và dữ liệu</h2>
        <p className="label">
          Xoá vĩnh viễn tài khoản cùng toàn bộ lịch sử hiệp tập, rep, khung xương và mục tiêu trong cơ sở dữ liệu.
          Hành động này không thể hoàn tác.
        </p>
        {user.is_admin && (
          <p className="caption account-note">
            Lưu ý: các file dữ liệu huấn luyện trong thư mục <code>data/</code> trên máy chủ (nếu có) không bị xoá.
          </p>
        )}
        <button type="button" className="danger-button outline" disabled={deleting} onClick={openConfirm}>
          Xoá tài khoản và dữ liệu
        </button>
      </section>

      {createPortal(
        <dialog
          ref={dialogRef}
          className="setup-guide-dialog"
          aria-labelledby="delete-account-title"
          onCancel={(e) => deleting && e.preventDefault()}
          onClose={closeConfirm}
          {...({ closedby: deleting ? 'none' : 'any' } as Record<string, string>)}
        >
          <form noValidate className="setup-guide-form" onSubmit={handleDelete}>
            <div className="setup-guide-head">
              <h1 id="delete-account-title">Xoá vĩnh viễn tài khoản?</h1>
              <button
                type="button"
                className="icon-button"
                aria-label="Đóng"
                disabled={deleting}
                onClick={closeConfirm}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="setup-guide-body">
              <p className="account-confirm-copy">
                Toàn bộ hiệp tập, kết quả rep, khung xương xem lại và mục tiêu của tài khoản{' '}
                <strong>{email}</strong> sẽ bị xoá vĩnh viễn.
              </p>

              <div className="field">
                <label htmlFor="delete-confirm-email">Nhập lại email của bạn để xác nhận</label>
                <input
                  id="delete-confirm-email"
                  type="email"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={email}
                  autoComplete="off"
                  autoFocus
                  disabled={deleting}
                />
              </div>

              {deleteError && (
                <div className="form-alert" role="alert">
                  {deleteError}
                </div>
              )}
            </div>

            <div className="setup-guide-foot account-delete-foot">
              <button type="button" className="secondary-button" disabled={deleting} onClick={closeConfirm}>
                Huỷ
              </button>
              <button type="submit" className="danger-button" disabled={!emailMatches || deleting}>
                {deleting ? 'Đang xoá…' : 'Xoá vĩnh viễn'}
              </button>
            </div>
          </form>
        </dialog>,
        document.body,
      )}
    </div>
  )
}

