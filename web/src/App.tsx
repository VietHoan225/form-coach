import { useEffect, useState } from 'react'
import { fetchAuthOptions, fetchMe, logout } from './auth/api'
import type { AuthOptions } from './auth/api'
import type { User } from './auth/api'
import AuditLabel from './components/AuditLabel'
import AccountView from './components/AccountView'
import CaptureView from './components/CaptureView'
import DashboardView from './components/DashboardView'
import HistoryView from './components/HistoryView'
import { parseAuditHash } from './label/audit'
import LabelView from './components/LabelView'
import LandingView from './components/LandingView'
import LoginView from './components/LoginView'
import NavIndicator from './components/NavIndicator'
import QuickLabel from './components/QuickLabel'
import ResultView from './components/ResultView'
import ThemeToggle from './components/ThemeToggle'
import TrainView from './components/TrainView'
import { UNAUTHORIZED_EVENT } from './http'
import './App.css'

type Tab =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'capture'
  | 'history'
  | 'account'
  | 'label'
  | 'quick'
  | 'result'
  | 'audit'
  | 'not-found'

const TAB_TITLES: Record<Tab, string> = {
  landing: 'Giới thiệu',
  login: 'Đăng nhập',
  dashboard: 'Dashboard',
  capture: 'Tập',
  history: 'Lịch sử',
  account: 'Tài khoản',
  label: 'Gán nhãn',
  quick: 'Gán nhãn nhanh',
  result: 'Kết quả',
  audit: 'Kiểm tra nhãn',
  'not-found': 'Không tìm thấy trang',
}

// Tab lưu trên URL (#label) để tải lại trang vẫn ở đúng màn; không cần thư viện router.
// Không có hash (vừa mở app) → Dashboard (hoặc Landing khi chưa đăng nhập).
function tabFromHash(): Tab {
  const hash = window.location.hash
  if (hash === '#landing') return 'landing'
  if (hash === '#login') return 'login'
  if (hash === '' || hash === '#dashboard') return 'dashboard'
  if (hash.startsWith('#result/')) return 'result'
  // Gán lại mù: chỉ mở bằng link do `python -m evaluation.relabel_consistency sample` in ra.
  if (hash.startsWith('#audit/')) return 'audit'
  if (hash === '#capture') return 'capture'
  if (hash === '#history') return 'history'
  if (hash === '#account') return 'account'
  if (hash === '#label') return 'label'
  return hash === '#quick' ? 'quick' : 'not-found'
}

/** `#result/<exercise>/<session_id>` → hai phần, hoặc null nếu hash không đúng dạng. */
function resultFromHash(): { exercise: string; sessionId: string } | null {
  const m = window.location.hash.match(/^#result\/([^/]+)\/([^/]+)$/)
  if (!m) return null
  try {
    return { exercise: m[1], sessionId: decodeURIComponent(m[2]) }
  } catch {
    // Link có mã phần trăm hỏng: hiện màn không tìm thấy thay vì làm lỗi cả app.
    return null
  }
}

function NotFound() {
  return (
    <section className="not-found card" aria-labelledby="not-found-title">
      <h1 id="not-found-title">Không tìm thấy trang</h1>
      <p className="hint">Liên kết không hợp lệ. Bạn có thể về Dashboard để tiếp tục.</p>
      <a className="text-button" href="/#dashboard">
        Về Dashboard
      </a>
    </section>
  )
}

/** Màn công cụ dữ liệu mở bằng link trực tiếp khi không phải admin (server cũng trả 403). */
function AdminOnly() {
  return (
    <div className="admin-only">
      <p className="form-notice">Mục này là công cụ dữ liệu, chỉ dành cho admin.</p>
      <a className="text-button" href="#dashboard">
        Về Dashboard
      </a>
    </div>
  )
}

/** Màn gán lại mù: đọc danh sách rep từ hash; link sai thì báo. */
function AuditRoute() {
  const hash = window.location.hash
  const items = parseAuditHash(hash)
  if (!items) return <p className="error">Link kiểm tra không hợp lệ. Chạy lại lệnh sample và mở link nó in ra.</p>
  return <AuditLabel key={hash} items={items} storageKey={`formcoach.audit.${hash}`} />
}

export default function App() {
  // undefined = đang hỏi server, null = chưa đăng nhập.
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [authOptions, setAuthOptions] = useState<AuthOptions>({ allowRegister: false, googleClientId: null })
  // Phiên hết hạn giữa chừng (một API trả 401): hiện màn đăng nhập ĐÈ LÊN, giữ nguyên các màn
  // bên dưới để không mất hiệp chưa gửi (nằm trong state của CaptureView).
  const [sessionExpired, setSessionExpired] = useState(false)
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [resultTarget, setResultTarget] = useState(resultFromHash)
  const [captureMode, setCaptureMode] = useState<'train' | 'data'>('train')
  // Màn Gán nhãn chỉ gắn vào lần đầu mở tab (không tải danh sách hiệp khi chỉ đi quay), sau đó
  // giữ lại khi chuyển tab để không mất nhãn đang sửa dở.
  const [labelOpened, setLabelOpened] = useState(tab === 'label')
  const [quickOpened, setQuickOpened] = useState(tab === 'quick')

  useEffect(() => {
    let title: string | null = null
    if (window.location.pathname !== '/') title = TAB_TITLES['not-found']
    else if (sessionExpired) title = 'Đăng nhập'
    else if (user === null) {
      title = tab === 'login' ? 'Đăng nhập' : 'Giới thiệu'
    }
    else if (user) {
      if (tab === 'result') {
        if (!resultTarget) title = TAB_TITLES['not-found']
        else {
          const ex = resultTarget.exercise === 'pushup' ? 'push-up' : resultTarget.exercise
          title = `Kết quả ${ex}`
        }
      }
      else if (!user.is_admin && (tab === 'label' || tab === 'quick' || tab === 'audit')) title = 'Không có quyền truy cập'
      else if (tab === 'capture' && user.is_admin && captureMode === 'data') title = 'Quay dữ liệu'
      else title = TAB_TITLES[tab]
    }
    document.title = title ? `${title} · Form Coach` : 'Form Coach'
  }, [user, sessionExpired, tab, resultTarget, captureMode])

  useEffect(() => {
    const onHash = () => {
      const next = tabFromHash()
      setTab(next)
      setResultTarget(resultFromHash())
      if (next === 'label') setLabelOpened(true)
      if (next === 'quick') setQuickOpened(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    // Vite có thể trả app cho đường dẫn lạ. Màn 404 công khai không cần gọi API đăng nhập.
    if (window.location.pathname !== '/') return
    // Hỏi cả hai trước khi vẽ, để nút "Tạo tài khoản" không hiện ra rồi biến mất.
    // Không hỏi được server: vẫn hiện màn đăng nhập; lỗi kết nối hiện trong form khi bấm gửi
    // (không giữ một dòng báo lỗi cũ, dễ mâu thuẫn khi server chạy lại).
    const me = fetchMe().catch(() => null)
    Promise.all([fetchAuthOptions(), me]).then(([options, u]) => {
      setAuthOptions(options)
      setUser(u)
    })
  }, [])

  useEffect(() => {
    const onUnauthorized = () => setSessionExpired(true)
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

  useEffect(() => {
    if (user && tab === 'login') {
      window.location.hash = '#dashboard'
    }
  }, [user, tab])

  // App chỉ định tuyến bằng hash ở `/`; đường dẫn thật khác không phải Dashboard.
  // Kiểm tra trước cổng đăng nhập để link sai vẫn có thông báo khi chưa đăng nhập.
  if (window.location.pathname !== '/') {
    return <main><NotFound /></main>
  }

  // Cổng đăng nhập / giới thiệu: chưa biết thì không vẽ gì (tránh nháy màn khi đã đăng nhập).
  // Chưa đăng nhập: hash #login hiện LoginView, các hash khác hiện LandingView (kèm nút Đăng nhập).
  if (user === undefined) return null
  if (user === null) {
    if (tab === 'login') {
      return (
        <LoginView
          allowRegister={authOptions.allowRegister}
          googleClientId={authOptions.googleClientId}
          onLoggedIn={(u) => {
            setUser(u)
            window.location.hash = '#dashboard'
          }}
        />
      )
    }
    return (
      <LandingView
        onStart={() => {
          window.location.hash = '#login'
        }}
        onLoginClick={() => {
          window.location.hash = '#login'
        }}
      />
    )
  }

  // Đã đăng nhập nhưng muốn xem lại trang giới thiệu:
  if (tab === 'landing') {
    return (
      <LandingView
        isLoggedIn
        onStart={() => {
          window.location.hash = '#capture'
        }}
        onLoginClick={() => {
          window.location.hash = '#dashboard'
        }}
      />
    )
  }

  const signOut = async () => {
    // Đăng xuất gỡ màn Quay: hiệp chưa gửi được (giữ trong bộ nhớ trang) sẽ mất.
    if (!window.confirm('Đăng xuất? Hiệp chưa gửi được (nếu có) sẽ mất.')) return
    setSignOutError(null)
    try {
      await logout()
      setUser(null)
      window.location.hash = '#landing'
    } catch (e) {
      // Chưa chắc server đã xoá phiên: ở lại, báo để bấm lại.
      setSignOutError(e instanceof Error ? e.message : String(e))
    }
  }

  // Thanh dưới (điện thoại) chỉ ở các màn chính, như canvas; màn Quay/Kết quả có link quay lại.
  const showBottomNav = tab === 'dashboard' || tab === 'history' || tab === 'label' || tab === 'quick'
  // Công cụ dữ liệu (Quay dữ liệu, Gán nhãn, Gán nhanh, Gán lại mù) chỉ hiện cho admin. Chỉ để
  // giao diện gọn: chặn thật là ở server (403).
  const admin = user.is_admin === true
  const dataTab = tab === 'label' || tab === 'quick' || tab === 'audit'

  return (
    <>
    {sessionExpired && (
      <LoginView
        overlay
        allowRegister={false}
        googleClientId={authOptions.googleClientId} // tài khoản chỉ có Google cũng đăng nhập lại được
        onLoggedIn={(u) => {
          setUser(u)
          setSessionExpired(false)
        }}
      />
    )}
    <main inert={sessionExpired} className={showBottomNav ? 'with-bottom-nav' : undefined}>
      {/* Máy tính: thanh trên (canvas máy tính). Điện thoại: CSS đưa <nav> xuống đáy màn hình
          (canvas Dashboard), và chỉ hiện ở màn chính; Quay/Kết quả dùng link "‹ Dashboard"
          để màn Tập không bị che. */}
      <header className={showBottomNav ? 'app-bar' : 'app-bar nav-hidden'}>
        <a className="brand" href="#dashboard">
          Form Coach
        </a>
        <a className="back-link" href="#dashboard">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Dashboard
        </a>
        <nav className="main-nav" aria-label="Điều hướng chính">
          <NavIndicator activeTab={tab} />
          <a href="#dashboard" aria-current={tab === 'dashboard' ? 'page' : undefined}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="9" rx="1.5" />
              <rect x="14" y="3" width="7" height="5" rx="1.5" />
              <rect x="14" y="12" width="7" height="9" rx="1.5" />
              <rect x="3" y="16" width="7" height="5" rx="1.5" />
            </svg>
            <span>Dashboard</span>
          </a>
          <a href="#capture" className="nav-capture" aria-current={tab === 'capture' ? 'page' : undefined}>
            <span className="nav-capture-dot">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3.5" fill="currentColor" />
              </svg>
            </span>
            <span>Quay</span>
          </a>
          <a href="#history" aria-current={tab === 'history' ? 'page' : undefined}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4.5" width="18" height="16" rx="2" />
              <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
            </svg>
            <span>Lịch sử</span>
          </a>
          {/* Gán nhanh là một kiểu của Gán nhãn (link trong màn đó), không phải mục riêng. */}
          {admin && (
            <a href="#label" className="nav-admin" aria-current={tab === 'label' || tab === 'quick' ? 'page' : undefined}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
              </svg>
              <span>Gán nhãn</span>
            </a>
          )}
        </nav>
        <div className="app-bar-actions">
          <ThemeToggle />
          <a
            className="text-button account-link"
            href="#account"
            aria-current={tab === 'account' ? 'page' : undefined}
            title={user.email}
          >
            Tài khoản
          </a>
        </div>
      </header>
      {signOutError && (
        <div className="form-alert" role="alert">
          {signOutError}
        </div>
      )}
      {/* Dashboard gắn lại mỗi lần mở tab: tải tiến độ mới (vd vừa tập xong một hiệp). */}
      {tab === 'dashboard' && <DashboardView />}
      {/* Gắn lại mỗi lần mở tab, như Dashboard: thấy ngay hiệp vừa tập. */}
      {tab === 'history' && <HistoryView admin={admin} />}
      {tab === 'account' && (
        <AccountView
          user={user}
          onSignOut={signOut}
          onDeleted={() => {
            setUser(null)
            window.location.hash = '#landing'
          }}
        />
      )}
      {(tab === 'not-found' || (tab === 'result' && !resultTarget)) && <NotFound />}
      {/* Màn Quay chỉ bị ẩn, không bị gỡ: gỡ ra sẽ mất danh sách hiệp chưa gửi (nằm trong
          state của CaptureView) và tắt camera giữa chừng. */}
      <div className="page-panel" hidden={tab !== 'capture'}>
        {/* Tập (app) và Quay dữ liệu (công cụ thu dataset, chỉ admin) như canvas. Cả hai luôn gắn, chỉ ẩn
            cái không chọn: đổi chế độ không làm mất hiệp chưa gửi của chế độ kia. */}
        {admin && (
          <div className="segmented capture-mode" role="group" aria-label="Chế độ">
            <button type="button" aria-pressed={captureMode === 'train'} onClick={() => setCaptureMode('train')}>
              Tập
            </button>
            <button type="button" aria-pressed={captureMode === 'data'} onClick={() => setCaptureMode('data')}>
              Quay dữ liệu
            </button>
          </div>
        )}
        <div hidden={admin && captureMode !== 'train'}>
          <TrainView />
        </div>
        {admin && (
          <div hidden={captureMode !== 'data'}>
            <h1>Form Coach — quay dữ liệu push-up</h1>
            <p className="hint">
              Đặt điện thoại nằm ngang, sát sàn, nhìn ngang hông; cả người nằm trong khung, chỉ một
              mình bạn.
            </p>
            <CaptureView />
          </div>
        )}
      </div>
      {!admin && dataTab && <AdminOnly />}
      {admin && labelOpened && (
        <div className="page-panel" hidden={tab !== 'label'}>
          <h1>Form Coach — gán nhãn rep</h1>
          <p className="hint">
            <a href="#quick">Gán nhanh (v2) →</a>
          </p>
          <LabelView />
        </div>
      )}
      {admin && quickOpened && (
        <div className="page-panel" hidden={tab !== 'quick'}>
          <h1>Form Coach — gán nhãn nhanh (v2)</h1>
          <p className="hint">
            <a href="#label">← Gán nhãn từng rep</a>
          </p>
          <QuickLabel />
        </div>
      )}
      {admin && tab === 'audit' && <div className="page-panel"><AuditRoute /></div>}
      {/* Trang kết quả gắn theo hiệp (key): đổi hiệp thì tải lại từ đầu. */}
      {tab === 'result' && resultTarget && (
        <ResultView
          key={`${resultTarget.exercise}/${resultTarget.sessionId}`}
          exercise={resultTarget.exercise}
          sessionId={resultTarget.sessionId}
        />
      )}
    </main>
    </>
  )
}
