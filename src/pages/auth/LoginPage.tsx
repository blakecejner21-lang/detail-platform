import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'

import {
  Mail,
  LockKeyhole,
  CalendarDays,
  ShieldCheck,
  Users,
  LoaderCircle,
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react'

import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

import { companyConfig } from '../../config/company'

import {
  signIn,
  roleRoutes
} from '../../services/authService'

import companyLogo from '../../assets/branding/fbd-logo.png'
import loginBackground from '../../assets/images/login-background.png'

// ==========================================
// LOGIN PAGE
// ==========================================

export default function LoginPage() {

  const navigate = useNavigate()

  const [email, setEmail] = useState('')

  const [password, setPassword] = useState('')

  const [showPassword, setShowPassword] =
    useState(false)

  const [isLoading, setIsLoading] =
    useState(false)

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
        replace: true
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

      {/* BRAND IMAGE PANEL */}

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

      {/* LOGIN PANEL */}

      <section className="flex flex-col items-center justify-center px-6 py-8 sm:px-12 lg:py-12">

        <div className="w-full max-w-md">

          {/* COMPANY LOGO */}

          <img
            src={companyLogo}
            alt={companyConfig.name}
            className="mx-auto mb-8 w-full max-w-70 object-contain"
          />

          {/* WELCOME MESSAGE */}

          <div className="mb-6">

            <h2 className="text-3xl font-bold tracking-tight text-brand-primary">

              Welcome back

            </h2>

            <p className="mt-2 text-sm text-app-muted">

              Sign in to your account to continue.

            </p>

          </div>

          {/* AUTHENTICATION FORM */}

          <form
            onSubmit={handleLogin}
            className="space-y-4"
          >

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

            {/* PASSWORD */}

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

                  setShowPassword(previous => !previous)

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

            {/* AUTHENTICATION ERROR */}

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

            {/* SIGN IN BUTTON */}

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

          {/* FOOTER */}

          <footer className="mt-10 border-t border-app-border pt-6 text-center">

            <p className="text-xs text-app-muted">

              Powered by

              <span className="ml-1 font-semibold text-brand-primary">

               Project Directive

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