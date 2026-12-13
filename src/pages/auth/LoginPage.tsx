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
  EyeOff,
  BrainCircuit,
  CloudSun,
  Route,
  GraduationCap,
  History,
  Timer,
  ChartNoAxesCombined,
  ClipboardCheck,
  Package,
  ChevronDown,
  Network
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
// PROJECTDIRECTIVE FEATURES
// ==========================================

const intelligentFeatures = [

  {
    title: 'Intelligent Scheduling',
    description:
      'Identify scheduling conflicts, employee availability and opportunities to improve operational efficiency.',
    icon: CalendarDays
  },

  {
    title: 'Weather Awareness',
    description:
      'Evaluate forecast conditions at job locations and recommend schedule adjustments when conditions may affect safety or service quality.',
    icon: CloudSun
  },

  {
    title: 'Team Optimization',
    description:
      'Recommend crews based on team compatibility, experience, availability and individual strengths.',
    icon: Users
  },

  {
    title: 'Employee Qualifications',
    description:
      'Match employees to service requirements based on training, certifications, demonstrated skills and experience.',
    icon: GraduationCap
  },

  {
    title: 'Travel & Route Efficiency',
    description:
      'Consider employee locations, appointment locations and travel distances to reduce unnecessary driving, fuel consumption and lost working time.',
    icon: Route
  },

  {
    title: 'Equipment & Resource Planning',
    description:
      'Consider equipment readiness, vehicle availability, inventory levels and service-specific resource requirements.',
    icon: Package
  },

  {
    title: 'Historical Intelligence',
    description:
      'Analyze previous jobs, service durations, crew performance, material consumption and quality control results to improve future recommendations.',
    icon: History
  },

  {
    title: 'Predictive Completion Estimates',
    description:
      'Use historical performance and current job progress to provide estimated completion windows for management and customers.',
    icon: Timer
  },

  {
    title: 'Financial Intelligence',
    description:
      'Analyze labor, materials, fleet expenses, operating costs and service revenue to better understand job profitability.',
    icon: ChartNoAxesCombined
  },

  {
    title: 'Quality & Accountability',
    description:
      'Connect standard operating procedures, service checklists, condition surveys, photography and management quality control.',
    icon: ClipboardCheck
  }

]

// ==========================================
// OPERATIONS MODULES
// ==========================================

const operationsModules = [

  'Scheduling & Dispatch',
  'Live Job Monitoring',
  'Employee Management',
  'Customer Management',
  'Service Management',
  'Standard Operating Procedures',
  'Condition Surveys',
  'Photography & Video',
  'Quality Control',
  'Employee Timekeeping',
  'Payroll & Compensation',
  'Inventory Management',
  'Purchasing & Suppliers',
  'Equipment Management',
  'Fleet Management',
  'Fuel & Vehicle Expenses',
  'Customer Communications',
  'Invoicing & Payments',
  'Job Costing',
  'Business Profitability'

]

// ==========================================
// SUPPORTED INDUSTRY VISION
// ==========================================

const industries = [

  'Marine Services',
  'Boat Detailing',
  'Automotive Services',
  'Home Security',
  'Electrical',
  'HVAC',
  'Plumbing',
  'Construction',
  'Landscaping',
  'Property Maintenance',
  'General Contractors',
  'Commercial Services'

]

// ==========================================
// ABOUT PROJECTDIRECTIVE
// ==========================================

function AboutProjectDirective({
  onClose
}: {
  onClose: () => void
}) {

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm sm:p-8">

      <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* BRAND HEADER */}

        <header className="relative overflow-hidden bg-slate-950 px-6 py-12 text-white sm:px-12 sm:py-16">

          <div className="absolute inset-0 bg-linear-to-br from-brand-secondary/20 via-transparent to-transparent" />

          <button
            type="button"
            onClick={onClose}
            className="absolute right-5 top-5 z-10 rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            Close
          </button>

          <div className="relative">

            <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-cyan-300">

              Intelligent Business Operations

            </p>

            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">

              Project<span className="text-cyan-400">Directive</span>

            </h1>

            <p className="mt-5 text-xl font-medium text-slate-200 sm:text-2xl">

              Your entire operation. Connected.

            </p>

            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">

              One intelligent platform connecting business
              owners, management, employees, customers
              and the resources that keep a business running.

            </p>

          </div>

        </header>

        {/* MAIN CONTENT */}

        <div className="space-y-12 px-6 py-10 sm:px-12">

          {/* COMPANY OVERVIEW */}

          <section>

            <p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary">

              Our Vision

            </p>

            <h2 className="mt-3 text-3xl font-bold text-brand-primary">

              A smarter way to run a business.

            </h2>

            <p className="mt-5 text-sm leading-relaxed text-app-muted sm:text-base">

              ProjectDirective is a business operations
              and field service management platform
              designed to simplify the way companies
              manage their daily operations.

            </p>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              By connecting management, employees and
              customers through a single application,
              ProjectDirective aims to reduce administrative
              work, improve accountability, increase
              operational visibility and help businesses
              operate more efficiently.

            </p>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              Rather than relying on disconnected applications,
              spreadsheets, phone calls and manual processes,
              our goal is to bring the entire business
              together through one connected platform.

            </p>

          </section>

          {/* AI MANAGEMENT */}

          <section className="border-t border-app-border pt-10">

            <div className="flex items-center gap-4">

              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">

                <BrainCircuit size={30} />

              </div>

              <div>

                <p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary">

                  The Next Generation of Management

                </p>

                <h2 className="mt-1 text-2xl font-bold text-brand-primary">

                  AI-Assisted Management

                </h2>

              </div>

            </div>

            <p className="mt-5 text-sm leading-relaxed text-app-muted sm:text-base">

              ProjectDirective's long-term vision is to combine
              traditional business management with artificial
              intelligence and real-world operational data.

            </p>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              Instead of simply displaying information,
              ProjectDirective aims to help management
              understand what is happening, what may happen
              next and which decisions could improve the
              outcome.

            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">

              {intelligentFeatures.map(feature => {

                const Icon = feature.icon

                return (

                  <article
                    key={feature.title}
                    className="rounded-xl border border-app-border bg-app-background p-5"
                  >

                    <Icon
                      size={26}
                      className="text-brand-secondary"
                    />

                    <h3 className="mt-4 font-bold text-brand-primary">

                      {feature.title}

                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-app-muted">

                      {feature.description}

                    </p>

                  </article>

                )

              })}

            </div>

            <div className="mt-6 rounded-xl border border-app-border bg-white p-5">

              <div className="flex items-start gap-3">

                <ShieldCheck
                  size={26}
                  className="shrink-0 text-brand-secondary"
                />

                <div>

                  <h3 className="font-bold text-brand-primary">

                    Management Remains in Control

                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-app-muted">

                    Artificial intelligence is intended to
                    assist management, not replace it.
                    Recommendations provide supporting
                    information and potential alternatives,
                    while authorized management personnel
                    retain control over operational decisions.

                  </p>

                </div>

              </div>

            </div>

          </section>

          {/* THREE CONNECTED PORTALS */}

          <section className="border-t border-app-border pt-10">

            <p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary">

              One Connected Platform

            </p>

            <h2 className="mt-3 text-2xl font-bold text-brand-primary">

              Connecting every part of the operation.

            </h2>

            <div className="mt-6 grid gap-4 md:grid-cols-3">

              <article className="rounded-xl border border-app-border p-5">

                <Network
                  size={28}
                  className="text-brand-secondary"
                />

                <h3 className="mt-4 text-lg font-bold text-brand-primary">

                  Management

                </h3>

                <p className="mt-3 text-sm leading-relaxed text-app-muted">

                  Schedule appointments, assign employees,
                  monitor job progress, manage resources,
                  review quality and understand business
                  performance.

                </p>

              </article>

              <article className="rounded-xl border border-app-border p-5">

                <Users
                  size={28}
                  className="text-brand-secondary"
                />

                <h3 className="mt-4 text-lg font-bold text-brand-primary">

                  Employees

                </h3>

                <p className="mt-3 text-sm leading-relaxed text-app-muted">

                  Access schedules, record working hours,
                  follow service procedures, document work,
                  track qualifications and communicate
                  with management.

                </p>

              </article>

              <article className="rounded-xl border border-app-border p-5">

                <ShieldCheck
                  size={28}
                  className="text-brand-secondary"
                />

                <h3 className="mt-4 text-lg font-bold text-brand-primary">

                  Customers

                </h3>

                <p className="mt-3 text-sm leading-relaxed text-app-muted">

                  Follow appointment progress, review
                  completed services, view approved
                  documentation and communicate with
                  their service provider.

                </p>

              </article>

            </div>

          </section>

          {/* BUSINESS OPERATIONS */}

          <section className="border-t border-app-border pt-10">

            <p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary">

              Complete Business Management

            </p>

            <h2 className="mt-3 text-2xl font-bold text-brand-primary">

              More than scheduling software.

            </h2>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              ProjectDirective's product roadmap extends
              across the entire operation, from the first
              customer appointment to the final payment
              and financial performance of the business.

            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

              {operationsModules.map(module => (

                <div
                  key={module}
                  className="flex items-center gap-3 rounded-lg border border-app-border bg-app-background p-3"
                >

                  <div className="h-2 w-2 shrink-0 rounded-full bg-brand-secondary" />

                  <span className="text-sm font-medium text-brand-primary">

                    {module}

                  </span>

                </div>

              ))}

            </div>

          </section>

          {/* LEARNING FROM DATA */}

          <section className="border-t border-app-border pt-10">

            <div className="rounded-2xl bg-slate-950 p-6 text-white sm:p-8">

              <History
                size={32}
                className="text-cyan-400"
              />

              <h2 className="mt-5 text-2xl font-bold">

                Built to Learn

              </h2>

              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">

                Every completed appointment creates valuable
                operational data.

              </p>

              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">

                Service durations, employee qualifications,
                crew composition, asset condition, material
                consumption, weather conditions and quality
                control results can help businesses understand
                how their operations perform over time.

              </p>

              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">

                ProjectDirective aims to use this historical
                information to provide increasingly informed
                scheduling recommendations, completion
                estimates, resource forecasts and
                profitability analysis.

              </p>

              <div className="mt-7 grid gap-3 sm:grid-cols-3">

                {[
                  'Better Planning',
                  'Better Predictions',
                  'Better Decisions'
                ].map(item => (

                  <div
                    key={item}
                    className="rounded-lg border border-white/10 bg-white/5 p-4 text-center text-sm font-semibold"
                  >

                    {item}

                  </div>

                ))}

              </div>

            </div>

          </section>

          {/* INDUSTRY EXPANSION */}

          <section className="border-t border-app-border pt-10">

            <p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary">

              Built to Adapt

            </p>

            <h2 className="mt-3 text-2xl font-bold text-brand-primary">

              One platform. Multiple industries.

            </h2>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              No two businesses operate exactly the same way.
              ProjectDirective is being developed with the
              goal of supporting customizable workflows,
              services, qualifications, equipment, assets
              and operational requirements.

            </p>

            <p className="mt-4 text-sm leading-relaxed text-app-muted sm:text-base">

              Beginning with marine service operations,
              the platform's long-term vision extends
              across a wide range of field service
              businesses and contracting industries.

            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">

              {industries.map(industry => (

                <div
                  key={industry}
                  className="rounded-lg border border-app-border p-3 text-center text-sm font-medium text-brand-primary"
                >

                  {industry}

                </div>

              ))}

            </div>

          </section>

          {/* DEVELOPMENT STATUS */}

          <section className="rounded-xl border border-app-border bg-app-background p-5">

            <h3 className="font-bold text-brand-primary">

              Currently in Development

            </h3>

            <p className="mt-3 text-sm leading-relaxed text-app-muted">

              ProjectDirective is currently in its prototype
              development stage, with Florida Boat Detailing
              serving as its initial industry implementation.

            </p>

            <p className="mt-3 text-sm leading-relaxed text-app-muted">

              Advanced artificial intelligence, financial
              management, predictive analytics and additional
              operational modules described here represent
              planned capabilities and are being developed
              progressively.

            </p>

          </section>

        </div>

        {/* ABOUT PAGE FOOTER */}

        <footer className="bg-slate-950 px-6 py-10 text-center text-white">

          <h2 className="text-3xl font-bold">

            Project<span className="text-cyan-400">Directive</span>

          </h2>

          <p className="mt-4 text-sm font-medium text-slate-300">

            One platform. Smarter decisions. Better operations.

          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 rounded-lg bg-brand-secondary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-cyan-700"
          >

            Return to Sign In

          </button>

          <p className="mt-8 text-xs text-slate-500">

            ProjectDirective | Prototype v0.1.0

          </p>

        </footer>

      </div>

    </div>

  )

}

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

  const [showAbout, setShowAbout] =
    useState(false)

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

      const account = await signIn(
        email,
        password
      )

      navigate(
        roleRoutes[account.membership.role],
        {
          replace: true
        }
      )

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

  // ==========================================
  // LOGIN INTERFACE
  // ==========================================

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

            Intelligent Business Operations

          </p>

          <h1 className="max-w-xl text-4xl font-bold leading-tight xl:text-5xl">

            Your entire operation.

            <br />

            Connected.

          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-200">

            Manage your team, schedule services,
            track jobs and connect with customers
            through one intelligent operations platform.

          </p>

          <div className="mt-8 space-y-4">

            <div className="flex items-center gap-3">

              <CalendarDays
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>

                Connected scheduling and operations

              </span>

            </div>

            <div className="flex items-center gap-3">

              <Users
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>

                Workforce and customer management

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

            <div className="flex items-center gap-3">

              <BrainCircuit
                size={21}
                className="shrink-0 text-cyan-300"
              />

              <span>

                Built toward AI-assisted management

              </span>

            </div>

          </div>

          <button
            type="button"
            onClick={() => setShowAbout(true)}
            className="mt-8 rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >

            Discover ProjectDirective

          </button>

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
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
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

                  setShowPassword(
                    previous => !previous
                  )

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

          {/* PROJECTDIRECTIVE BRANDING */}

          <footer className="mt-10 border-t border-app-border pt-6 text-center">

            <p className="text-xs uppercase tracking-widest text-app-muted">

              Powered by

            </p>

            <h3 className="mt-2 text-2xl font-bold tracking-tight text-brand-primary">

              Project<span className="text-brand-secondary">Directive</span>

            </h3>

            <p className="mt-2 text-xs text-app-muted">

              Intelligent Business & Field Service Management

            </p>

            <button
              type="button"
              onClick={() => setShowAbout(true)}
              className="mx-auto mt-5 flex items-center justify-center gap-2 rounded-lg border border-app-border px-4 py-3 text-sm font-medium text-brand-secondary transition-colors hover:bg-app-background"
            >

              About ProjectDirective

              <ChevronDown size={16} />

            </button>

            <p className="mt-5 text-xs text-slate-400">

              Prototype v0.1.0

            </p>

          </footer>

        </div>

      </section>

      {/* PROJECTDIRECTIVE ABOUT PAGE */}

      {showAbout && (

        <AboutProjectDirective
          onClose={() => setShowAbout(false)}
        />

      )}

    </main>
  )

}