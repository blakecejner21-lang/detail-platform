
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import {
  Mail,
  LockKeyhole,
  Monitor,
  Smartphone,
  UserRound,
  ChevronRight,
  CalendarDays,
  ShieldCheck,
  Users,
  LoaderCircle,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react'

import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { companyConfig } from '../../config/company'

import {
  signIn,
  roleRoutes,
} from '../../services/authService'

import companyLogo from '../../assets/branding/fbd-logo.png'
import loginBackground from '../../assets/images/login-background.png'

// ==========================================
// PROTOTYPE ACCOUNT CONFIGURATION
// ==========================================

const demoAccounts = [
  {
    title: 'Administrator',
    description: 'Manage company operations',
    icon: Monitor,
    path: '/demo/admin',
  },
  {
    title: 'Employee',
    description: 'Access jobs, schedules and equipment',
    icon: Smartphone,
    path: '/demo/employee',
  },
  {
    title: 'Customer',
    description: 'Track services and manage vessels',
    icon: UserRound,
    path: '/demo/customer',
  },
]

// ==========================================
// LOGIN PAGE
// ==========================================

export default function LoginPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (isLoading) return

    setError('')
    setIsLoading(true)

    try {
      const account = await signIn(email, password)

      navigate(roleRoutes[account.membership.role], {
        replace: true,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-dvh bg-white lg:grid lg:grid-cols-2">

      {/* ==========================================
          BRAND IMAGE PANEL
          ========================================== */}

      <section className="relative min-h-44 overflow-hidden bg-brand-primary lg:min-h-dvh">

        <img
          src={loginBackground}
          alt="Luxury yacht cruising Florida waters"
          className="absolute inset-0 h-full w-full object-cover object-[75%_center]"
        />

        <div className="absolute inset-0 bg-linear-to-t from-slate-950/95 via-slate-950/20 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 hidden p-10 text-white lg:block xl:p-16">

          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-cyan-300">
            Company Operations Platform
          </p>

          <h1 className="max-w-xl text-4xl font-bold leading-tight xl:text-5xl">
            Your entire operation.
            <br />
            Connected.
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-200">
            Manage your team, schedule services, track jobs
            and deliver an exceptional customer experience
            from one unified platform.
          </p>

          <div className="mt-8 space-y-4">

            <div className="flex items-center gap-3">
              <CalendarDays
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>
                Scheduling and operations
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Users
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>
                Connected workforce
              </span>
            </div>

            <div className="flex items-center gap-3">
              <ShieldCheck
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>
                Quality and accountability
              </span>
            </div>

          </div>

        </div>

      </section>

      {/* ==========================================
          LOGIN PANEL
          ========================================== */}

      <section className="flex flex-col items-center justify-center px-6 py-8 sm:px-12 lg:py-12">

        <div className="w-full max-w-md">

          {/* Company logo */}

          <img
            src={companyLogo}
            alt={companyConfig.name}
            className="mx-auto mb-8 w-full max-w-70 object-contain"
          />

          {/* Welcome message */}

          <div className="mb-6">

            <h2 className="text-3xl font-bold tracking-tight text-brand-primary">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-app-muted">
              Sign in to your account to continue.
            </p>

          </div>

          {/* ==========================================
              AUTHENTICATION FORM
              ========================================== */}

          <form
            onSubmit={handleLogin}
            className="space-y-4"
          >

            {/* Email */}

            <Input
              label="Email address"
              type="email"
              name="email"
              placeholder="name@example.com"
              icon={<Mail size={18} />}
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError('')
              }}
              disabled={isLoading}
              required
            />

            {/* Password */}

            <div className="relative">

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder="Enter your password"
                icon={<LockKeyhole size={18} />}
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError('')
                }}
                className="pr-12"
                disabled={isLoading}
                required
              />

              <button
                type="button"
                onClick={() => {
                  setShowPassword((previous) => !previous)
                }}
                disabled={isLoading}
                aria-label={
                  showPassword
                    ? 'Hide password'
                    : 'Show password'
                }
                aria-pressed={showPassword}
                className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-r-lg text-app-muted transition-colors hover:text-brand-secondary focus-visible:outline-2 focus-visible:outline-brand-secondary"
              >

                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}

              </button>

            </div>

            {/* Authentication error */}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >

                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0"
                />

                <span>
                  {error}
                </span>

              </div>
            )}

            {/* Sign in button */}

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              fullWidth
              disabled={isLoading}
            >

              {isLoading ? (
                <>
                  <LoaderCircle
                    size={19}
                    className="animate-spin"
                  />

                  Signing in...
                </>
              ) : (
                'Sign in'
              )}

            </Button>

          </form>

          {/* ==========================================
              PROTOTYPE ACCESS DIVIDER
              ========================================== */}

          <div className="my-7 flex items-center gap-4">

            <div className="h-px flex-1 bg-app-border" />

            <span className="text-xs font-semibold uppercase tracking-widest text-app-muted">
              Prototype access
            </span>

            <div className="h-px flex-1 bg-app-border" />

          </div>

          {/* Prototype information */}

          <p className="mb-4 text-center text-xs leading-relaxed text-app-muted">
            Explore the platform using demonstration accounts
            and sample company data.
          </p>

          {/* ==========================================
              DEMONSTRATION ACCOUNTS
              ========================================== */}

          <div className="space-y-3">

            {demoAccounts.map((account) => {
              const Icon = account.icon

              return (
                <Link
                  key={account.path}
                  to={account.path}
                  className="group flex items-center gap-4 rounded-xl border border-app-border bg-white p-4 transition-all hover:border-brand-secondary hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-secondary"
                >

                  {/* Account icon */}

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-secondary/10 text-brand-secondary">

                    <Icon size={22} />

                  </div>

                  {/* Account information */}

                  <div className="min-w-0 flex-1">

                    <p className="font-semibold text-brand-primary">
                      {account.title}
                    </p>

                    <p className="mt-0.5 text-xs text-app-muted">
                      {account.description}
                    </p>

                  </div>

                  {/* Navigation indicator */}

                  <ChevronRight
                    size={20}
                    className="shrink-0 text-app-muted transition-transform group-hover:translate-x-1"
                  />

                </Link>
              )
            })}

          </div>

          {/* ==========================================
              FOOTER
              ========================================== */}

          <footer className="mt-8 text-center">

            <p className="text-xs text-app-muted">
              Powered by

              <span className="ml-1 font-semibold text-brand-primary">
                Detail Platform
              </span>
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Prototype v0.1.0
            </p>

          </footer>

        </div>

      </section>

    </main>
  )
}
