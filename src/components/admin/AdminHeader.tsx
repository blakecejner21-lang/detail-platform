
import { useState } from 'react'
import { useNavigate } from 'react-router'

import {
  Menu,
  Search,
  Bell,
  LogOut,
  ChevronRight,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'

import { signOut } from '../../services/authService'

// ==========================================
// HEADER TYPES
// ==========================================

type AdminHeaderProps = {
  title: string
  demo?: boolean
  onMenuClick: () => void
  accountName?: string
}

// ==========================================
// ADMINISTRATION HEADER
// ==========================================

export default function AdminHeader({
  title,
  demo = false,
  onMenuClick,
  accountName = 'Administrator',
}: AdminHeaderProps) {
  const navigate = useNavigate()

  const [isSigningOut, setIsSigningOut] = useState(false)
  const [error, setError] = useState('')

  // Generate account initials.

  const initials = accountName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => name.charAt(0).toUpperCase())
    .join('') || 'A'

  // ==========================================
  // SIGN OUT
  // ==========================================

  async function handleSignOut() {
    if (isSigningOut) return

    if (demo) {
      navigate('/', { replace: true })
      return
    }

    setIsSigningOut(true)
    setError('')

    try {
      await signOut()

      navigate('/', {
        replace: true,
      })
    } catch {
      setError('Unable to sign out. Please try again.')
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <header className="shrink-0 border-b border-app-border bg-white">

      {/* ==========================================
          MAIN HEADER
          ========================================== */}

      <div className="flex min-h-20 items-center justify-between gap-4 px-4 py-3 sm:px-6">

        {/* Left section */}

        <div className="flex min-w-0 items-center gap-3">

          {/* Mobile navigation */}

          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-app-border text-brand-primary transition-colors hover:bg-slate-50 lg:hidden"
          >
            <Menu size={22} />
          </button>

          {/* Page information */}

          <div className="min-w-0">

            <h1 className="truncate text-xl font-bold tracking-tight text-brand-primary">
              {title}
            </h1>

            <div className="mt-1 hidden items-center gap-1.5 text-xs text-app-muted sm:flex">

              <span>Administration</span>

              <ChevronRight size={12} />

              <span className="font-medium">
                {title}
              </span>

            </div>

          </div>

        </div>

        {/* ==========================================
            RIGHT SECTION
            ========================================== */}

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">

          {/* Global search */}

          <div className="relative hidden xl:block">

            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
            />

            <input
              type="search"
              aria-label="Search platform"
              placeholder="Search platform..."
              title="Global search is coming soon"
              disabled
              className="w-56 rounded-lg border border-app-border bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-app-text placeholder:text-app-muted disabled:cursor-not-allowed"
            />

          </div>

          {/* Notifications */}

          <button
            type="button"
            aria-label="Notifications"
            title="Notifications are coming soon"
            disabled
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-app-muted disabled:opacity-60"
          >
            <Bell size={21} />
          </button>

          {/* Separator */}

          <div className="hidden h-9 w-px bg-app-border sm:block" />

          {/* ==========================================
              ACCOUNT INFORMATION
              ========================================== */}

          <div className="flex items-center gap-3">

            {/* Account avatar */}

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-primary text-sm font-semibold text-white">

              {initials}

            </div>

            {/* Account details */}

            <div className="hidden md:block">

              <p className="text-sm font-semibold text-brand-primary">
                {accountName}
              </p>

              <div className="mt-0.5 flex items-center gap-1 text-xs text-app-muted">

                <ShieldCheck size={12} />

                <span>Management</span>

              </div>

            </div>

          </div>

          {/* Sign out */}

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            aria-label={demo ? 'Exit demonstration' : 'Sign out'}
            title={demo ? 'Exit demonstration' : 'Sign out'}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-app-muted transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >

            {isSigningOut ? (
              <LoaderCircle
                size={20}
                className="animate-spin"
              />
            ) : (
              <LogOut size={20} />
            )}

          </button>

        </div>

      </div>

      {/* ==========================================
          DEMONSTRATION NOTICE
          ========================================== */}

      {demo && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">

          Demonstration mode — fictional company data.

        </div>
      )}

      {/* Sign out error */}

      {error && (
        <div
          role="alert"
          className="border-t border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

    </header>
  )
}
