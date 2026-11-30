import { Suspense, useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import Header from './components/layout/Header'
import Sidebar from './components/layout/Sidebar'
import TopNav from './components/layout/TopNav'
import { ErrorState, LoadingState } from './components/ui/PageState'
import { ToastProvider } from './components/ui/Toast'
import { APP_NAME } from './config'
import { DevConsoleProvider, useDevConsoleData } from './hooks/useDevConsoleData'
import { useHashRoute } from './hooks/useHashRoute'
import {
  DEFAULT_DEV_PAGE_ID,
  DEFAULT_PAGE_ID,
  DEV_PAGE_IDS,
  DEV_PAGES,
  PAGE_IDS,
  PAGES,
} from './navigation'
import SignIn from './pages/SignIn'

function readRawHashId(): string {
  return window.location.hash.replace(/^#\/?/, '')
}

function isDevHash(id: string): boolean {
  return id === 'dev' || id.startsWith('dev/')
}

export default function App() {
  const [rawHash, setRawHash] = useState<string>(readRawHashId)

  useEffect(() => {
    const sync = () => setRawHash(readRawHashId())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  return (
    <AuthProvider>
      <ToastProvider>
        {isDevHash(rawHash) ? <DevPortal /> : <UserShell />}
      </ToastProvider>
    </AuthProvider>
  )
}

function UserShell() {
  const [route, navigate] = useHashRoute(PAGE_IDS, DEFAULT_PAGE_ID)
  const page = PAGES.find((item) => item.id === route) ?? PAGES[0]
  const Page = page.component

  useEffect(() => {
    document.title = `${page.label} · ${APP_NAME}`
  }, [page.label])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-panel focus:px-3 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>

      <Sidebar pages={PAGES} activeId={page.id} />

      <div className="flex min-h-dvh flex-col xl:pl-64">
        <TopNav pages={PAGES} activeId={page.id} />
        <Header title={page.label} connectedLabel={page.status} />

        <main id="main" className="flex-1 px-4 py-5 sm:px-5 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1480px]">
            <Suspense fallback={<LoadingState title="Loading page…" />}>
              <Page onNavigate={navigate} />
            </Suspense>
          </div>
        </main>
      </div>
    </>
  )
}

function DevPortal() {
  const { status, user, can } = useAuth()

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <LoadingState title="Checking sign-in…" />
      </div>
    )
  }

  if (!can('dev')) {
    return (
      <SignIn
        backHref="#/live"
        backLabel="Back to User Dashboard"
        notice={
          user
            ? `Signed in as ${user.username} (${user.role}). Sign in with a Dev account to access the Dev Dashboard.`
            : 'Sign in with a Dev account to access model training, dataset tools, and system settings.'
        }
      />
    )
  }

  return (
    <DevConsoleProvider>
      <DevShell />
    </DevConsoleProvider>
  )
}

function DevShell() {
  const [route, navigate] = useHashRoute(DEV_PAGE_IDS, DEFAULT_DEV_PAGE_ID)
  const page = DEV_PAGES.find((item) => item.id === route) ?? DEV_PAGES[0]
  const Page = page.component

  useEffect(() => {
    document.title = `${page.label} · ${APP_NAME} Dev`
  }, [page.label])

  const devFooter = (
    <a
      href="#/live"
      className="inline-flex items-center gap-2 text-sm font-medium text-navy-200 transition-colors hover:text-white"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      User Dashboard
    </a>
  )

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-panel focus:px-3 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>

      <Sidebar pages={DEV_PAGES} activeId={page.id} tagline="Dev Dashboard" footer={devFooter} />

      <div className="flex min-h-dvh flex-col xl:pl-64">
        <TopNav pages={DEV_PAGES} activeId={page.id} tagline="Dev Dashboard" />
        <Header
          title={page.label}
          connectedLabel={page.status}
          extraActions={
            <a
              href="#/live"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 text-[0.8rem] font-semibold text-ink-700 hover:bg-canvas xl:hidden"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              User Dashboard
            </a>
          }
        />

        <main id="main" className="flex-1 px-4 py-5 sm:px-5 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1480px]">
            <DevBody>
              <Suspense fallback={<LoadingState title="Loading page…" />}>
                <Page onNavigate={navigate} />
              </Suspense>
            </DevBody>
          </div>
        </main>
      </div>
    </>
  )
}

function DevBody({ children }: { children: React.ReactNode }) {
  const { loading, loadError } = useDevConsoleData()
  if (loading) return <LoadingState title="Loading Dev Dashboard…" />
  if (loadError) return <ErrorState title="Unable to load Dev Dashboard" error={loadError} />
  return <>{children}</>
}
