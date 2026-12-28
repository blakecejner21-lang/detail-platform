
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { SupplyPickupEmployee } from '../../components/admin/SupplyPickup'

import {
  House,
  CalendarDays,
  UserRound,
  Ship,
  MapPin,
  Navigation,
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  ClipboardList,
  AlertCircle,
  KeyRound,
  Wrench
} from 'lucide-react'

import { companyConfig } from '../../config/company'

import JobStatus from '../../components/ui/JobStatus'

import EmployeeJobWorkflow from '../../components/employee/EmployeeJobWorkflow'

import EmployeeOperations from '../../components/employee/EmployeeOperations'

import EmployeeDaySchedule from '../../components/employee/EmployeeDaySchedule'

import EmployeeMyEquipment from '../../components/employee/EmployeeMyEquipment'

import { signOut } from '../../services/authService'

import {
  getEmployeePortal,
  getDemoEmployeePortal,
  isClosedEmployeeJob
} from '../../services/employeePortalService'

import type {
  EmployeeJob,
  EmployeePortalData
} from '../../services/employeePortalService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type PortalTab =
  | 'home'
  | 'schedule'
  | 'equipment'
  | 'account'

type LoadResult = {
  key: string
  data: EmployeePortalData | null
  error?: string
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-5'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const timezone = companyConfig.settings.timezone

// ==========================================
// DATE AND TIME HELPERS
// ==========================================

function formatDate(value: string | null) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Not recorded'
  }

  return date.toLocaleDateString('en-US', {
    timeZone: timezone,
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  })

}

function formatTime(value: string | null) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Not recorded'
  }

  return date.toLocaleTimeString('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit'
  })

}

function formatDuration(minutes: number | null) {

  if (
    minutes === null ||
    !Number.isFinite(minutes)
  ) {
    return 'Not estimated'
  }

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  if (!hours) {
    return `${remainder} min`
  }

  return `${hours} hr${remainder ? ` ${remainder} min` : ''}`

}

function readable(value: string | null | undefined) {

  if (!value) return 'Not recorded'

  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character =>
      character.toUpperCase()
    )

}

function yesNo(value: boolean | null | undefined) {

  if (value === true) return 'Yes'
  if (value === false) return 'No'

  return 'Not recorded'

}

function formatInitials(name: string) {

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('') || 'E'

}

function sortJobs(jobs: EmployeeJob[]) {

  return [...jobs].sort(
    (a, b) =>
      Date.parse(a.scheduledStart) -
      Date.parse(b.scheduledStart)
  )

}

// ==========================================
// REUSABLE DISPLAY COMPONENTS
// ==========================================

function ErrorMessage({
  message
}: {
  message: string
}) {

  if (!message) return null

  return (

    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >

      <AlertCircle
        size={20}
        className="shrink-0"
      />

      {message}

    </div>

  )

}

function Section({
  title,
  icon,
  children
}: {
  title: string
  icon?: ReactNode
  children: ReactNode
}) {

  return (

    <section className={panel}>

      <h2 className="flex items-center gap-2 font-semibold text-app-text">

        {icon && (

          <span className="text-brand-secondary">

            {icon}

          </span>

        )}

        {title}

      </h2>

      <div className="mt-4">

        {children}

      </div>

    </section>

  )

}

function InformationRow({
  label,
  value
}: {
  label: string
  value: string
}) {

  return (

    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-app-border py-3 last:border-b-0">

      <p className="text-sm text-app-muted">

        {label}

      </p>

      <p className="max-w-full break-words text-sm font-medium text-app-text">

        {value}

      </p>

    </div>

  )

}

function Note({
  label,
  value
}: {
  label: string
  value: string | null | undefined
}) {

  if (!value) return null

  return (

    <div className="rounded-lg bg-app-background p-4">

      <p className="text-sm font-semibold text-app-text">

        {label}

      </p>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-app-muted">

        {value}

      </p>

    </div>

  )

}

// ==========================================
// APPOINTMENT CARD
// ==========================================

function AppointmentCard({
  job,
  onOpen
}: {
  job: EmployeeJob
  onOpen: () => void
}) {

  return (

    <article className={panel}>

      <div className="flex flex-wrap items-center justify-between gap-3">

        <p className="text-xs font-medium text-brand-secondary">

          JOB #{job.jobNumber}

        </p>

        <JobStatus status={job.status} />

      </div>

      <div className="mt-4 flex items-start gap-3">

        <div className="shrink-0 rounded-xl bg-app-background p-3 text-brand-secondary">

          <Ship size={25} />

        </div>

        <div className="min-w-0">

          <h3 className="break-words text-xl font-bold text-app-text">

            {job.vesselName}

          </h3>

          <p className="mt-1 text-sm text-app-muted">

            {job.vesselLength !== null
              ? `${job.vesselLength} ft | `
              : ''}

            {job.serviceName}

          </p>

          <p className="mt-1 text-xs text-app-muted">

            {job.customerName}

          </p>

        </div>

      </div>

      <div className="mt-5 space-y-3">

        <div className="flex items-start gap-3 text-sm">

          <CalendarDays
            size={18}
            className="shrink-0 text-brand-secondary"
          />

          <div>

            <p className="font-medium text-app-text">

              {formatDate(job.scheduledStart)}
              {' | '}
              {formatTime(job.scheduledStart)}

            </p>

            <p className="mt-1 text-xs text-app-muted">

              Estimated duration: {
                formatDuration(job.estimatedDuration)
              }

            </p>

          </div>

        </div>

        <div className="flex items-start gap-3 text-sm text-app-muted">

          <MapPin
            size={18}
            className="shrink-0 text-brand-secondary"
          />

          <p className="break-words">

            {job.location || 'Location not recorded'}

          </p>

        </div>

      </div>

      <button
        type="button"
        onClick={onOpen}
        className={`${secondary} mt-5 w-full justify-between`}
      >

        View Appointment

        <ChevronRight size={18} />

      </button>

    </article>

  )

}

// ==========================================
// APPOINTMENT LIST
// ==========================================

function AppointmentList({
  title,
  jobs,
  emptyMessage,
  onOpen
}: {
  title: string
  jobs: EmployeeJob[]
  emptyMessage: string
  onOpen: (id: string) => void
}) {

  return (

    <section className="space-y-3">

      <div className="flex items-center justify-between gap-3">

        <h2 className="text-lg font-semibold text-app-text">

          {title}

        </h2>

        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-app-muted">

          {jobs.length}

        </span>

      </div>

      {jobs.length === 0 ? (

        <div className={panel}>

          <p className="text-sm text-app-muted">

            {emptyMessage}

          </p>

        </div>

      ) : (

        jobs.map(job => (

          <AppointmentCard
            key={job.id}
            job={job}
            onOpen={() => onOpen(job.id)}
          />

        ))

      )}

    </section>

  )

}

// ==========================================
// EMPLOYEE HOME
// ==========================================

function EmployeeHome({
  companyId,
  demo,
  data,
  onOpen
}: {
  companyId?: string
  demo: boolean
  data: EmployeePortalData
  onOpen: (id: string) => void
}) {

  const firstName =
    data.employee.fullName.trim().split(/\s+/)[0]

  return (

    <div className="space-y-6">

      <section className="rounded-2xl bg-brand-primary p-6 text-white">

        <p className="text-sm text-slate-300">

          {formatDate(new Date().toISOString())}

        </p>

        <h1 className="mt-3 text-3xl font-bold">

          Welcome, {firstName}

        </h1>

        <p className="mt-2 text-sm text-slate-300">

          {data.employee.jobTitle}

          {' - Employee #'}

          {data.employee.employeeNumber}

        </p>

      </section>

      <EmployeeOperations
        key={`${companyId ?? 'demo'}:home`}
        companyId={companyId}
        demo={demo}
        schedule={

          <EmployeeDaySchedule
            jobs={data.jobs}
            renderAppointments={jobs => (

              <AppointmentList
                title="Daily Appointments"
                jobs={sortJobs(jobs)}
                emptyMessage="No jobs scheduled."
                onOpen={onOpen}
              />

            )}
          />

        }
      />

    </div>

  )

}

// ==========================================
// EMPLOYEE SCHEDULE
// ==========================================

function EmployeeSchedule({
  jobs,
  onOpen
}: {
  jobs: EmployeeJob[]
  onOpen: (id: string) => void
}) {

  return (

    <div className="space-y-5">

      <EmployeeDaySchedule
        jobs={jobs}
        renderAppointments={dayJobs => (

          <AppointmentList
            title="Daily Appointments"
            jobs={sortJobs(dayJobs)}
            emptyMessage="No jobs scheduled."
            onOpen={onOpen}
          />

        )}
      />

    </div>

  )

}

// ==========================================
// EMPLOYEE APPOINTMENT DETAILS
// ==========================================

function EmployeeJobDetails({
  companyId,
  job,
  demo,
  onBack,
  onUpdated
}: {
  companyId?: string
  job: EmployeeJob
  demo: boolean
  onBack: () => void
  onUpdated: () => void
}) {

  const [showAccess, setShowAccess] =
    useState(false)

  const closed = isClosedEmployeeJob(job)

  const details = job.locationDetails ?? {}

  const address = [
    details.addressLine1,
    details.addressLine2,
    details.city,
    details.state,
    details.postalCode,
    details.country
  ].filter(Boolean).join(', ')

  const destination =
    details.addressLine1
      ? address
      : job.location || ''

  const directionsUrl =
    `https://www.google.com/maps/dir/?api=1&destination=${
      encodeURIComponent(destination)
    }`

  const hasAccess = Boolean(
    job.gateCode ||
    job.dockAccessCode ||
    job.restrictedInstructions
  )

  return (

    <div className="space-y-5">

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
      >

        <ArrowLeft size={19} />

        Back to Appointments

      </button>

      {/* APPOINTMENT HEADER */}

      <section className="rounded-xl bg-brand-primary p-5 text-white">

        <p className="text-xs font-semibold text-slate-300">

          JOB #{job.jobNumber}

        </p>

        <h1 className="mt-2 break-words text-3xl font-bold">

          {job.vesselName}

        </h1>

        <p className="mt-2 text-sm text-slate-200">

          {job.vesselLength !== null
            ? `${job.vesselLength} ft | `
            : ''}

          {job.serviceName}

        </p>

        <div className="mt-4">

          <JobStatus status={job.status} />

        </div>

      </section>

      {/* INTERACTIVE JOB WORKFLOW */}

      <EmployeeJobWorkflow
        companyId={companyId}
        job={job}
        demo={demo}
        onUpdated={onUpdated}
      />

      {/* VESSEL TIME, EQUIPMENT AND CHECKLIST */}

      <EmployeeOperations
        key={`${companyId ?? 'demo'}:${job.id}`}
        companyId={companyId}
        demo={demo}
        job={job}
      />

      {/* APPOINTMENT SCHEDULE */}

      <Section
        title="Appointment Schedule"
        icon={<CalendarDays size={21} />}
      >

        <InformationRow
          label="Date"
          value={formatDate(job.scheduledStart)}
        />

        <InformationRow
          label="Start Time"
          value={formatTime(job.scheduledStart)}
        />

        <InformationRow
          label="Expected End"
          value={formatTime(job.scheduledEnd)}
        />

        <InformationRow
          label="Estimated Duration"
          value={formatDuration(job.estimatedDuration)}
        />

        <InformationRow
          label="Your Assignment"
          value={readable(job.assignmentRole)}
        />

        <InformationRow
          label="Priority"
          value={readable(job.priority)}
        />

        {job.actualStart && (

          <InformationRow
            label="Actual Service Start"
            value={`${formatDate(job.actualStart)} | ${formatTime(job.actualStart)}`}
          />

        )}

        {job.actualEnd && (

          <InformationRow
            label="Service Work Finished"
            value={`${formatDate(job.actualEnd)} | ${formatTime(job.actualEnd)}`}
          />

        )}

      </Section>

      {/* SERVICE LOCATION */}

      <Section
        title="Service Location"
        icon={<MapPin size={21} />}
      >

        {details.temporaryLocation && (

          <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm font-medium text-blue-800">

            Temporary service location for this appointment.

          </p>

        )}

        <p className="break-words font-semibold text-app-text">

          {job.location || 'Not recorded'}

        </p>

        {address && (

          <p className="mt-2 break-words text-sm text-app-muted">

            {address}

          </p>

        )}

        {details.marina && (

          <InformationRow
            label="Marina"
            value={details.marina}
          />

        )}

        {details.slip && (

          <InformationRow
            label="Slip Number"
            value={details.slip}
          />

        )}

        {!closed && destination && (

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${primary} mt-5 w-full`}
          >

            <Navigation size={19} />

            Get Directions

          </a>

        )}

        {!closed && (

          <p className="mt-3 text-xs text-app-muted">

            Verify the destination before beginning travel.

          </p>

        )}

      </Section>

      {/* VESSEL INFORMATION */}

      <Section
        title="Vessel Information"
        icon={<Ship size={21} />}
      >

        <InformationRow
          label="Vessel"
          value={job.vesselName}
        />

        <InformationRow
          label="Length"
          value={
            job.vesselLength === null
              ? 'Not recorded'
              : `${job.vesselLength} ft`
          }
        />

        <InformationRow
          label="Manufacturer"
          value={job.manufacturer || 'Not recorded'}
        />

        <InformationRow
          label="Model"
          value={job.model || 'Not recorded'}
        />

        <InformationRow
          label="Model Year"
          value={
            job.modelYear
              ? String(job.modelYear)
              : 'Not recorded'
          }
        />

        <InformationRow
          label="Customer"
          value={job.customerName}
        />

      </Section>

      {!closed && (

        <>

          {/* SITE READINESS */}

          <Section
            title="Site Readiness"
            icon={<ClipboardList size={21} />}
          >

            <InformationRow
              label="Storage Type"
              value={readable(details.storageType)}
            />

            <InformationRow
              label="Water Available"
              value={yesNo(details.waterAvailable)}
            />

            <InformationRow
              label="Electrical Power"
              value={yesNo(details.powerAvailable)}
            />

            <InformationRow
              label="Customer Presence Required"
              value={yesNo(details.customerPresenceRequired)}
            />

            <InformationRow
              label="Advance Notice Required"
              value={yesNo(details.advanceNoticeRequired)}
            />

            <InformationRow
              label="Lift Position After Service"
              value={readable(details.liftReturnPosition)}
            />

          </Section>

          {/* RESTRICTED ACCESS */}

          <Section
            title="Gate & Dock Access"
            icon={<KeyRound size={21} />}
          >

            {hasAccess ? (

              <>

                <button
                  type="button"
                  aria-expanded={showAccess}
                  onClick={() =>
                    setShowAccess(previous => !previous)
                  }
                  className={`${secondary} w-full`}
                >

                  {showAccess
                    ? 'Hide Access Information'
                    : 'Show Access Information'}

                </button>

                {showAccess && (

                  <div className="mt-4 space-y-3">

                    <InformationRow
                      label="Gate Code"
                      value={job.gateCode || 'Not recorded'}
                    />

                    <InformationRow
                      label="Dock Access Code"
                      value={job.dockAccessCode || 'Not recorded'}
                    />

                    <Note
                      label="Private Access Instructions"
                      value={job.restrictedInstructions}
                    />

                  </div>

                )}

              </>

            ) : (

              <p className="text-sm text-app-muted">

                No appointment-specific access codes have been recorded.

              </p>

            )}

            <p className="mt-4 text-xs text-app-muted">

              Access information is for authorized service use only.

            </p>

          </Section>

          {/* SERVICE INSTRUCTIONS */}

          <Section title="Service Instructions">

            <div className="space-y-3">

              <Note
                label="Work Description"
                value={job.description}
              />

              <Note
                label="Customer Instructions"
                value={job.customerInstructions}
              />

              <Note
                label="Arrival Instructions"
                value={details.arrivalInstructions}
              />

              <Note
                label="Parking Instructions"
                value={details.parkingInstructions}
              />

              <Note
                label="General Access Instructions"
                value={job.accessInstructions}
              />

              <Note
                label="Lift & Departure Instructions"
                value={details.liftInstructions}
              />

              {!job.description &&
                !job.customerInstructions &&
                !job.accessInstructions &&
                !details.arrivalInstructions &&
                !details.parkingInstructions &&
                !details.liftInstructions && (

                  <p className="text-sm text-app-muted">

                    No additional instructions have been recorded.

                  </p>

                )}

            </div>

          </Section>

          {/* CONNECTED SERVICE TASKS */}

          <Section
            title="Service Tasks"
            icon={<ClipboardList size={21} />}
          >

            <p className="text-sm leading-relaxed text-app-muted">

              Vessel timekeeping, safety checks, condition surveys,
              photography and service checklists will be connected
              here in the next employee workflow development phase.

            </p>

          </Section>

        </>

      )}

      {closed && (

        <div className={panel}>

          <p className="text-sm text-app-muted">

            This appointment is closed.
            Restricted access information is no longer available.

          </p>

        </div>

      )}

    </div>

  )

}

// ==========================================
// EMPLOYEE ACCOUNT
// ==========================================

function EmployeeAccount({
  data,
  demo,
  signingOut,
  onSignOut
}: {
  data: EmployeePortalData
  demo: boolean
  signingOut: boolean
  onSignOut: () => void
}) {

  const employee = data.employee

  return (

    <div className="space-y-5">

      <h1 className="text-2xl font-bold text-app-text">

        My Account

      </h1>

      <section className={panel}>

        <div className="flex items-center gap-4">

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xl font-bold text-white">

            {formatInitials(employee.fullName)}

          </div>

          <div className="min-w-0">

            <h2 className="break-words text-xl font-bold text-app-text">

              {employee.fullName}

            </h2>

            <p className="mt-1 text-sm text-app-muted">

              {employee.jobTitle}

            </p>

          </div>

        </div>

        <div className="mt-5">

          <InformationRow
            label="Employee Number"
            value={`#${employee.employeeNumber}`}
          />

          <InformationRow
            label="Employment Status"
            value={readable(employee.employmentStatus)}
          />

          <InformationRow
            label="Company"
            value={companyConfig.name}
          />

        </div>

      </section>

      <Section
        title="Account Security"
        icon={<ShieldCheck size={21} />}
      >

        <p className="text-sm leading-relaxed text-app-muted">

          Your account is linked to your employee profile.
          Appointment access is based on your company membership
          and assigned jobs.

        </p>

        <p className="mt-3 text-sm text-app-muted">

          Contact management to update employment information.

        </p>

        <p className="mt-3 text-xs text-app-muted">

          Password management and account settings will be
          connected during account management development.

        </p>

      </Section>

      <button
        type="button"
        disabled={signingOut}
        onClick={onSignOut}
        className={`${secondary} w-full`}
      >

        {signingOut
          ? <LoaderCircle
              size={19}
              className="animate-spin"
            />
          : <LogOut size={19} />}

        {demo ? 'Exit Demonstration' : 'Sign Out'}

      </button>

    </div>

  )

}

// ==========================================
// MOBILE NAVIGATION
// ==========================================

const navigationItems = [
  {
    id: 'home',
    label: 'Home',
    icon: House
  },
  {
    id: 'schedule',
    label: 'Schedule',
    icon: CalendarDays
  },
  {
    id: 'equipment',
    label: 'Equipment',
    icon: Wrench
  },
  {
    id: 'account',
    label: 'Account',
    icon: UserRound
  }
] as const

function BottomNavigation({
  tab,
  onChange
}: {
  tab: PortalTab
  onChange: (tab: PortalTab) => void
}) {

  return (

    <nav
      aria-label="Employee navigation"
      className="sticky bottom-0 z-20 border-t border-app-border bg-white"
    >

      <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:gap-2 sm:px-4">

        {navigationItems.map(item => (

          <button
            key={item.id}
            type="button"
            onClick={() =>
              onChange(item.id)
            }
            aria-current={
              tab === item.id
                ? 'page'
                : undefined
            }
            className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs font-medium ${
              tab === item.id
                ? 'bg-blue-50 text-brand-secondary'
                : 'text-app-muted'
            }`}
          >

            <item.icon size={23} />

            {item.label}

          </button>

        ))}

      </div>

    </nav>

  )

}

// ==========================================
// MAIN EMPLOYEE DASHBOARD
// ==========================================

export default function EmployeeDashboard({
  companyId,
  demo = false
}: Props) {

  const navigate = useNavigate()

  const [tab, setTab] =
    useState<PortalTab>('home')

  const [selectedJobId, setSelectedJobId] =
    useState<string | null>(null)

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [signingOut, setSigningOut] =
    useState(false)

  const [accountError, setAccountError] =
    useState('')

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ========================================
  // LOAD AUTHORIZED EMPLOYEE DATA
  // ========================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getEmployeePortal(companyId)

      .then(data => {

        if (active) {

          setResult({
            key: requestKey,
            data
          })

        }

      })

      .catch(error => {

        if (active) {

          setResult({

            key: requestKey,

            data: null,

            error:
              error instanceof Error
                ? error.message
                : 'Unable to load your employee portal.'

          })

        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    requestKey
  ])

  const current =
    result?.key === requestKey
      ? result
      : null

  const data = demo
    ? getDemoEmployeePortal()
    : current?.data ?? null

  const loading =
    !demo &&
    Boolean(companyId) &&
    !current

  const error = demo
    ? ''
    : !companyId
      ? 'No company account is available.'
      : current?.error ?? ''

  const selectedJob = data?.jobs.find(
    job => job.id === selectedJobId
  )

  // ========================================
  // NAVIGATION
  // ========================================

  function changeTab(next: PortalTab) {

    setSelectedJobId(null)
    setTab(next)

    window.scrollTo(0, 0)

  }

  function openJob(id: string) {

    setSelectedJobId(id)

    window.scrollTo(0, 0)

  }

  function closeJob() {

    setSelectedJobId(null)

    window.scrollTo(0, 0)

  }

  function refresh() {

    setRevision(previous => previous + 1)

  }

  // ========================================
  // SIGN OUT
  // ========================================

  async function handleSignOut() {

    if (signingOut) return

    if (demo) {

      navigate('/', {
        replace: true
      })

      return

    }

    setSigningOut(true)
    setAccountError('')

    try {

      await signOut()

      navigate('/', {
        replace: true
      })

    } catch {

      setAccountError(
        'Unable to sign out. Please try again.'
      )

    } finally {

      setSigningOut(false)

    }

  }

  // ========================================
  // EMPLOYEE PORTAL
  // ========================================

  return (

    <div className="flex min-h-dvh flex-col bg-app-background">

      {/* APPLICATION HEADER */}

      <header className="sticky top-0 z-20 border-b border-app-border bg-white">

        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">

          <div className="min-w-0">

            <p className="truncate font-bold text-brand-primary">

              {companyConfig.shortName}

            </p>

            <p className="mt-1 text-xs text-app-muted">

              Employee Portal

            </p>

          </div>

          <div className="flex shrink-0 items-center gap-2">

            {!demo && (

              <button
                type="button"
                aria-label="Refresh employee portal"
                title="Refresh employee portal"
                disabled={loading}
                onClick={refresh}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-app-border text-brand-secondary disabled:opacity-50"
              >

                <RefreshCw
                  size={20}
                  className={loading ? 'animate-spin' : ''}
                />

              </button>

            )}

            <button
              type="button"
              aria-label={demo ? 'Exit demonstration' : 'Sign out'}
              title={demo ? 'Exit demonstration' : 'Sign out'}
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-app-border text-app-muted"
            >

              {signingOut
                ? <LoaderCircle
                    size={20}
                    className="animate-spin"
                  />
                : <LogOut size={20} />}

            </button>

          </div>

        </div>

      </header>

      {/* PAGE CONTENT */}

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-5 sm:px-6">

        {demo && (

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

            Demonstration mode. These appointments and
            employee records are fictional.

          </div>

        )}

        <ErrorMessage message={accountError} />
{!demo &&
  !selectedJobId &&
  (tab === 'home' || tab === 'schedule') && (

    <SupplyPickupEmployee
      companyId={companyId}
      demo={demo}
      onUpdated={refresh}
    />

)}
        {loading ? (

          <div className={`${panel} flex flex-col items-center gap-4 py-16`}>

            <LoaderCircle
              size={30}
              className="animate-spin text-brand-secondary"
            />

            <p className="text-sm text-app-muted">

              {selectedJobId
                ? 'Refreshing your appointment...'
                : 'Loading your employee portal...'}

            </p>

          </div>

        ) : error || !data ? (

          <div className="space-y-4">

            <ErrorMessage
              message={
                error ||
                'Employee information is unavailable.'
              }
            />

            <button
              type="button"
              onClick={refresh}
              className={`${secondary} w-full`}
            >

              <RefreshCw size={19} />

              Try Again

            </button>

          </div>

        ) : selectedJobId ? (

          selectedJob ? (

            <EmployeeJobDetails
              key={`${selectedJob.id}:${revision}`}
              companyId={companyId}
              job={selectedJob}
              demo={demo}
              onBack={closeJob}
              onUpdated={refresh}
            />

          ) : (

            <div className="space-y-4">

              <ErrorMessage message="This appointment is no longer available to you." />

              <button
                type="button"
                onClick={closeJob}
                className={secondary}
              >

                Back to Appointments

              </button>

            </div>

          )

        ) : tab === 'home' ? (

          <EmployeeHome
            companyId={companyId}
            demo={demo}
            data={data}
            onOpen={openJob}
          />

        ) : tab === 'schedule' ? (

          <EmployeeSchedule
            jobs={data.jobs}
            onOpen={openJob}
          />

        ) : tab === 'equipment' ? (

          <EmployeeMyEquipment
            key={`${companyId ?? 'demo'}:equipment:${revision}`}
            companyId={companyId}
            demo={demo}
          />

        ) : (

          <EmployeeAccount
            data={data}
            demo={demo}
            signingOut={signingOut}
            onSignOut={handleSignOut}
          />

        )}

      </main>

      <BottomNavigation
        tab={tab}
        onChange={changeTab}
      />

    </div>

  )

}
