import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { useNavigate } from 'react-router'

import {
  House,
  Ship,
  CalendarDays,
  UserRound,
  ArrowLeft,
  ChevronRight,
  MapPin,
  Clock,
  RefreshCw,
  LoaderCircle,
  LogOut,
  CheckCircle2,
  Circle,
  ShieldCheck,
  Camera,
  Receipt,
  MessageCircle,
  AlertCircle
} from 'lucide-react'

import { companyConfig } from '../../config/company'

import { signOut } from '../../services/authService'

import CustomerCompletion from '../../components/customer/CustomerCompletion'

import {
  getCustomerPortal,
  getDemoCustomerPortal,
  getCustomerStatus,
  isClosedCustomerJob
} from '../../services/customerPortalService'

import type {
  CustomerPortalData,
  CustomerPortalJob,
  CustomerPortalVessel
} from '../../services/customerPortalService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type PortalTab =
  | 'home'
  | 'vessels'
  | 'appointments'
  | 'account'

type LoadResult = {
  key: string
  data: CustomerPortalData | null
  error?: string
  updatedAt?: string
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-2xl border border-app-border bg-white p-5'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const timezone =
  companyConfig.settings.timezone

// ==========================================
// FORMATTING
// ==========================================

const dateFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }
)

const timeFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit'
  }
)

const currencyFormatter = new Intl.NumberFormat(
  'en-US',
  {
    style: 'currency',
    currency: companyConfig.settings.currency
  }
)

function formatDate(value: string | null) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {

    return 'Not recorded'

  }

  return dateFormatter.format(date)

}

function formatTime(value: string | null) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {

    return 'Not recorded'

  }

  return timeFormatter.format(date)

}

function formatPrice(cents: number) {

  if (!Number.isFinite(cents)) {

    return 'Not recorded'

  }

  return currencyFormatter.format(cents / 100)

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

  if (hours === 0) {

    return `${remainder} min`

  }

  return `${hours} hr${
    remainder ? ` ${remainder} min` : ''
  }`

}

function readable(value: string | null) {

  if (!value) return 'Not recorded'

  return value

    .replace(/_/g, ' ')

    .replace(/\b\w/g, character =>
      character.toUpperCase()
    )

}

function initials(name: string) {

  return name

    .trim()

    .split(/\s+/)

    .slice(0, 2)

    .map(part =>
      part.charAt(0).toUpperCase()
    )

    .join('') || 'C'

}

function sortAppointments(
  jobs: CustomerPortalJob[]
) {

  return [...jobs].sort(

    (a, b) =>

      Date.parse(a.scheduledStart) -

      Date.parse(b.scheduledStart)

  )

}

// ==========================================
// CUSTOMER STATUS BADGE
// ==========================================

function CustomerStatus({
  status
}: {
  status: string
}) {

  let style = 'bg-slate-100 text-slate-700'

  if (status === 'completed') {

    style = 'bg-green-50 text-green-700'

  } else if (status === 'cancelled') {

    style = 'bg-red-50 text-red-700'

  } else if (status === 'quality_control') {

    style = 'bg-purple-50 text-purple-700'

  } else if (

    [
      'en_route',
      'arrived',
      'in_progress'
    ].includes(status)

  ) {

    style = 'bg-blue-50 text-blue-700'

  }

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${style}`}
    >

      <span className="h-1.5 w-1.5 rounded-full bg-current" />

      {getCustomerStatus(status)}

    </span>
  )

}

// ==========================================
// REUSABLE SECTION
// ==========================================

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

// ==========================================
// INFORMATION ROW
// ==========================================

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

// ==========================================
// ERROR DISPLAY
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

// ==========================================
// APPOINTMENT PROGRESS
// ==========================================

const progressStages = [

  {
    status: 'scheduled',
    label: 'Scheduled',
    description:
      'Your appointment has been arranged.'
  },

  {
    status: 'en_route',
    label: 'On the way',
    description:
      'Your service crew is traveling to the appointment.'
  },

  {
    status: 'arrived',
    label: 'Arrived',
    description:
      'Your service crew has arrived at the location.'
  },

  {
    status: 'in_progress',
    label: 'Service in progress',
    description:
      'Your vessel is receiving its scheduled service.'
  },

  {
    status: 'quality_control',
    label: 'Final quality review',
    description:
      'Your service has been submitted for final review.'
  },

  {
    status: 'completed',
    label: 'Complete',
    description:
      'Your appointment has been marked complete.'
  }

]

function AppointmentProgress({
  status
}: {
  status: string
}) {

  if (status === 'cancelled') {

    return (
      <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">

        This appointment has been cancelled.

      </div>
    )

  }

  const currentIndex = progressStages.findIndex(
    stage => stage.status === status
  )

  if (currentIndex === -1) {

    return (
      <p className="text-sm text-app-muted">

        Appointment progress is unavailable.

      </p>
    )

  }

  return (
    <div className="space-y-4">

      {progressStages.map((stage, index) => {

        const reached = index <= currentIndex

        const current = index === currentIndex

        return (
          <div
            key={stage.status}
            className="flex items-start gap-3"
            aria-current={
              current ? 'step' : undefined
            }
          >

            <div className="shrink-0 pt-0.5">

              {reached ? (

                <CheckCircle2
                  size={23}
                  className={
                    current

                      ? 'text-brand-primary'

                      : 'text-brand-secondary'
                  }
                />

              ) : (

                <Circle
                  size={23}
                  className="text-slate-300"
                />

              )}

            </div>

            <div>

              <p
                className={`text-sm font-medium ${
                  reached

                    ? 'text-app-text'

                    : 'text-app-muted'
                }`}
              >

                {stage.label}

              </p>

              {current && (

                <p className="mt-1 text-xs leading-relaxed text-app-muted">

                  {stage.description}

                </p>

              )}

            </div>

          </div>
        )

      })}

      <p className="pt-2 text-xs text-app-muted">

        Progress reflects the latest reported appointment status.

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
  job: CustomerPortalJob
  onOpen: () => void
}) {

  const closed = isClosedCustomerJob(job)

  return (
    <article className={panel}>

      <div className="flex flex-wrap items-center justify-between gap-3">

        <p className="text-xs font-semibold text-brand-secondary">

          APPOINTMENT #{job.jobNumber}

        </p>

        <CustomerStatus status={job.status} />

      </div>

      <div className="mt-5 flex items-start gap-3">

        <div className="shrink-0 rounded-xl bg-app-background p-3 text-brand-secondary">

          <Ship size={26} />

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

            </p>

            <p className="mt-1 text-xs text-app-muted">

              {formatTime(job.scheduledStart)}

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

      <div className="mt-5 flex items-center justify-between border-t border-app-border pt-4">

        <p className="text-sm text-app-muted">

          Booked service price

        </p>

        <p className="font-semibold text-app-text">

          {formatPrice(job.priceCents)}

        </p>

      </div>

      <button
        type="button"
        onClick={onOpen}
        className={`${closed ? secondary : primary} mt-5 w-full`}
      >

        {job.status === 'completed'

          ? 'View Completion & Feedback'

          : closed

            ? 'View Appointment'

            : 'Track My Appointment'}

        <ChevronRight size={18} />

      </button>

    </article>
  )

}

// ==========================================
// APPOINTMENT LIST
// ==========================================

function AppointmentList({
  jobs,
  emptyMessage,
  onOpen
}: {
  jobs: CustomerPortalJob[]
  emptyMessage: string
  onOpen: (id: string) => void
}) {

  if (!jobs.length) {

    return (
      <div className={`${panel} py-8 text-center`}>

        <CalendarDays
          size={30}
          className="mx-auto text-app-muted"
        />

        <p className="mt-3 text-sm text-app-muted">

          {emptyMessage}

        </p>

      </div>
    )

  }

  return (
    <div className="space-y-4">

      {jobs.map(job => (

        <AppointmentCard

          key={job.id}

          job={job}

          onOpen={() => onOpen(job.id)}

        />

      ))}

    </div>
  )

}

// ==========================================
// VESSEL CARD
// ==========================================

function VesselCard({
  vessel,
  onOpen
}: {
  vessel: CustomerPortalVessel
  onOpen: () => void
}) {

  const description = [

    vessel.length !== null
      ? `${vessel.length} ft`
      : '',

    vessel.manufacturer,

    vessel.model

  ].filter(Boolean).join(' | ')

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`${panel} flex w-full items-center gap-4 text-left hover:bg-slate-50`}
    >

      <div className="shrink-0 rounded-xl bg-app-background p-4 text-brand-secondary">

        <Ship size={28} />

      </div>

      <div className="min-w-0 flex-1">

        <h3 className="break-words font-semibold text-app-text">

          {vessel.name}

        </h3>

        <p className="mt-1 text-xs text-app-muted">

          {description || 'Registered vessel'}

        </p>

        {!vessel.isActive && (

          <p className="mt-1 text-xs font-medium text-app-muted">

            Archived vessel

          </p>

        )}

      </div>

      <ChevronRight
        size={20}
        className="shrink-0 text-app-muted"
      />

    </button>
  )

}

// ==========================================
// CUSTOMER HOME
// ==========================================

function CustomerHome({
  data,
  onOpenJob,
  onOpenVessel,
  onChangeTab
}: {
  data: CustomerPortalData
  onOpenJob: (id: string) => void
  onOpenVessel: (id: string) => void
  onChangeTab: (tab: PortalTab) => void
}) {

  const firstName =
    data.customer.fullName.trim().split(/\s+/)[0]

  const openJobs = sortAppointments(

    data.jobs.filter(
      job => !isClosedCustomerJob(job)
    )

  )

  const activeJobs = openJobs.filter(

    job => [

      'en_route',

      'arrived',

      'in_progress',

      'quality_control'

    ].includes(job.status)

  )

  const upcomingJobs = openJobs.filter(

    job => !activeJobs.some(
      active => active.id === job.id
    )

  )

  const activeVessels = data.vessels.filter(
    vessel => vessel.isActive
  )

  const completedCount = data.jobs.filter(
    job => job.status === 'completed'
  ).length

  return (
    <div className="space-y-6">

      {/* CUSTOMER WELCOME */}

      <section className="rounded-2xl bg-brand-primary p-6 text-white">

        <p className="text-xs font-medium uppercase tracking-wider text-slate-300">

          {companyConfig.shortName}

        </p>

        <h1 className="mt-4 text-3xl font-bold">

          Welcome, {firstName}

        </h1>

        <p className="mt-2 text-sm text-slate-200">

          Your vessels. Our care.

        </p>

      </section>

      {/* SUMMARY STATISTICS */}

      <div className="grid grid-cols-2 gap-3">

        <div className={panel}>

          <Ship
            size={23}
            className="text-brand-secondary"
          />

          <p className="mt-3 text-xs text-app-muted">

            Active Vessels

          </p>

          <p className="mt-1 text-3xl font-bold text-brand-primary">

            {activeVessels.length}

          </p>

        </div>

        <div className={panel}>

          <CheckCircle2
            size={23}
            className="text-brand-secondary"
          />

          <p className="mt-3 text-xs text-app-muted">

            Recent Completed Services

          </p>

          <p className="mt-1 text-3xl font-bold text-brand-primary">

            {completedCount}

          </p>

        </div>

      </div>

      {/* CURRENT SERVICE */}

      {activeJobs.length > 0 && (

        <section className="space-y-3">

          <h2 className="text-lg font-bold text-app-text">

            Active Appointments

          </h2>

          <AppointmentList

            jobs={activeJobs}

            emptyMessage="No active appointments."

            onOpen={onOpenJob}

          />

        </section>

      )}

      {/* UPCOMING APPOINTMENTS */}

      <section className="space-y-3">

        <div className="flex items-center justify-between gap-3">

          <h2 className="text-lg font-bold text-app-text">

            Upcoming Appointments

          </h2>

          <button
            type="button"
            onClick={() =>
              onChangeTab('appointments')
            }
            className="text-xs font-semibold text-brand-secondary"
          >

            View All

          </button>

        </div>

        <AppointmentList

          jobs={upcomingJobs.slice(0, 2)}

          emptyMessage="You have no upcoming appointments."

          onOpen={onOpenJob}

        />

      </section>

      {/* RECENT COMPLETED SERVICES */}

      {completedCount > 0 && (

        <section className="space-y-3">

          <div>

            <h2 className="text-lg font-bold text-app-text">

              Recently Completed

            </h2>

            <p className="mt-1 text-sm text-app-muted">

              Review your completed services and leave feedback.

            </p>

          </div>

          <AppointmentList

            jobs={
              sortAppointments(
                data.jobs.filter(
                  job => job.status === 'completed'
                )
              ).reverse().slice(0, 3)
            }

            emptyMessage="No completed services."

            onOpen={onOpenJob}

          />

        </section>

      )}

      {/* MY VESSELS */}

      <section className="space-y-3">

        <div className="flex items-center justify-between gap-3">

          <h2 className="text-lg font-bold text-app-text">

            My Vessels

          </h2>

          <button
            type="button"
            onClick={() =>
              onChangeTab('vessels')
            }
            className="text-xs font-semibold text-brand-secondary"
          >

            View All

          </button>

        </div>

        {activeVessels.length ? (

          activeVessels.slice(0, 3).map(vessel => (

            <VesselCard

              key={vessel.id}

              vessel={vessel}

              onOpen={() =>
                onOpenVessel(vessel.id)
              }

            />

          ))

        ) : (

          <div className={panel}>

            <p className="text-sm text-app-muted">

              No active vessels are registered to your account.

            </p>

          </div>

        )}

      </section>

      {/* CUSTOMER SUPPORT */}

      <Section
        title="Need Assistance?"
        icon={<MessageCircle size={21} />}
      >

        <p className="text-sm leading-relaxed text-app-muted">

          Contact our team for questions about your
          vessels, upcoming appointments or service requirements.

        </p>

        <p className="mt-3 text-xs text-app-muted">

          In-app messaging will be available in a future update.

        </p>

      </Section>

    </div>
  )

}

// ==========================================
// CUSTOMER VESSELS
// ==========================================

function CustomerVessels({
  vessels,
  onOpen
}: {
  vessels: CustomerPortalVessel[]
  onOpen: (id: string) => void
}) {

  return (
    <div className="space-y-5">

      <div>

        <h1 className="text-2xl font-bold text-app-text">

          My Vessels

        </h1>

        <p className="mt-1 text-sm text-app-muted">

          View vessels registered to your account.

        </p>

      </div>

      {vessels.length ? (

        vessels.map(vessel => (

          <VesselCard

            key={vessel.id}

            vessel={vessel}

            onOpen={() => onOpen(vessel.id)}

          />

        ))

      ) : (

        <div className={`${panel} py-8 text-center`}>

          <Ship
            size={32}
            className="mx-auto text-app-muted"
          />

          <p className="mt-3 text-sm text-app-muted">

            No vessels have been registered yet.

          </p>

        </div>

      )}

      <p className="text-xs leading-relaxed text-app-muted">

        Contact our team to add a vessel or correct
        existing vessel information.

      </p>

    </div>
  )

}

// ==========================================
// INDIVIDUAL VESSEL DETAILS
// ==========================================

function CustomerVesselDetails({
  vessel,
  jobs,
  onBack,
  onOpenJob
}: {
  vessel: CustomerPortalVessel
  jobs: CustomerPortalJob[]
  onBack: () => void
  onOpenJob: (id: string) => void
}) {

  const vesselJobs = jobs.filter(
    job => job.vesselId === vessel.id
  )

  const upcoming = sortAppointments(

    vesselJobs.filter(
      job => !isClosedCustomerJob(job)
    )

  )

  const history = sortAppointments(

    vesselJobs.filter(
      job => job.status === 'completed'
    )

  ).reverse()

  return (
    <div className="space-y-5">

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
      >

        <ArrowLeft size={19} />

        Back to Vessels

      </button>

      {/* VESSEL HEADER */}

      <section className="rounded-2xl bg-brand-primary p-6 text-white">

        <Ship
          size={36}
          className="text-slate-200"
        />

        <h1 className="mt-4 break-words text-3xl font-bold">

          {vessel.name}

        </h1>

        <p className="mt-2 text-sm text-slate-200">

          {[

            vessel.length !== null
              ? `${vessel.length} ft`
              : '',

            vessel.manufacturer,

            vessel.model

          ].filter(Boolean).join(' | ') || 'Registered vessel'}

        </p>

        <p className="mt-3 text-xs text-slate-300">

          {vessel.isActive

            ? 'Active vessel'

            : 'Archived vessel'}

        </p>

      </section>

      {/* VESSEL INFORMATION */}

      <Section
        title="Vessel Information"
        icon={<Ship size={21} />}
      >

        <InformationRow
          label="Vessel Name"
          value={vessel.name}
        />

        <InformationRow
          label="Manufacturer"
          value={vessel.manufacturer || 'Not recorded'}
        />

        <InformationRow
          label="Model"
          value={vessel.model || 'Not recorded'}
        />

        <InformationRow
          label="Year"
          value={
            vessel.modelYear
              ? String(vessel.modelYear)
              : 'Not recorded'
          }
        />

        <InformationRow
          label="Length"
          value={
            vessel.length !== null
              ? `${vessel.length} ft`
              : 'Not recorded'
          }
        />

        <InformationRow
          label="Registration"
          value={
            vessel.registrationNumber ||
            'Not recorded'
          }
        />

      </Section>

      {/* USUAL VESSEL LOCATION */}

      <Section
        title="Registered Service Location"
        icon={<MapPin size={21} />}
      >

        <InformationRow
          label="Location"
          value={vessel.location || 'Not recorded'}
        />

        <InformationRow
          label="Marina"
          value={vessel.marinaName || 'Not recorded'}
        />

        <InformationRow
          label="Slip Number"
          value={vessel.slipNumber || 'Not recorded'}
        />

        <InformationRow
          label="Storage"
          value={readable(vessel.storageType)}
        />

        <p className="mt-4 text-xs text-app-muted">

          Individual appointments may take place at a
          different service location.

        </p>

      </Section>

      {/* UPCOMING VESSEL SERVICES */}

      <section className="space-y-3">

        <h2 className="text-lg font-bold text-app-text">

          Open Appointments

        </h2>

        <AppointmentList

          jobs={upcoming}

          emptyMessage="No open appointments for this vessel."

          onOpen={onOpenJob}

        />

      </section>

      {/* VESSEL SERVICE HISTORY */}

      <section className="space-y-3">

        <h2 className="text-lg font-bold text-app-text">

          Service History

        </h2>

        <AppointmentList

          jobs={history}

          emptyMessage="No completed services are available yet."

          onOpen={onOpenJob}

        />

      </section>

      {/* VESSEL GALLERY */}

      <Section
        title="Vessel Gallery"
        icon={<Camera size={21} />}
      >

        <p className="text-sm leading-relaxed text-app-muted">

          Approved before-and-after photos and service
          videos will appear here once photography is connected.

        </p>

      </Section>

    </div>
  )

}

// ==========================================
// CUSTOMER APPOINTMENTS
// ==========================================

function CustomerAppointments({
  jobs,
  onOpen
}: {
  jobs: CustomerPortalJob[]
  onOpen: (id: string) => void
}) {

  const [filter, setFilter] =
    useState<'open' | 'history'>('open')

  const openJobs = sortAppointments(

    jobs.filter(
      job => !isClosedCustomerJob(job)
    )

  )

  const history = sortAppointments(

    jobs.filter(isClosedCustomerJob)

  ).reverse()

  return (
    <div className="space-y-5">

      <div>

        <h1 className="text-2xl font-bold text-app-text">

          My Appointments

        </h1>

        <p className="mt-1 text-sm text-app-muted">

          Track upcoming services and review previous appointments.

        </p>

      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-white p-2">

        <button
          type="button"
          onClick={() => setFilter('open')}
          className={`rounded-lg px-3 py-3 text-sm font-semibold ${
            filter === 'open'

              ? 'bg-brand-primary text-white'

              : 'text-app-muted'
          }`}
        >

          Open ({openJobs.length})

        </button>

        <button
          type="button"
          onClick={() => setFilter('history')}
          className={`rounded-lg px-3 py-3 text-sm font-semibold ${
            filter === 'history'

              ? 'bg-brand-primary text-white'

              : 'text-app-muted'
          }`}
        >

          History ({history.length})

        </button>

      </div>

      <AppointmentList

        jobs={
          filter === 'open'
            ? openJobs
            : history
        }

        emptyMessage={
          filter === 'open'

            ? 'You have no open appointments.'

            : 'You have no previous appointments.'
        }

        onOpen={onOpen}

      />

      <p className="text-xs text-app-muted">

        Showing up to 100 appointments.

      </p>

    </div>
  )

}

// ==========================================
// APPOINTMENT TRACKING DETAILS
// ==========================================

function CustomerAppointmentDetails({
  companyId,
  job,
  demo = false,
  onBack
}: {
  companyId?: string
  job: CustomerPortalJob
  demo?: boolean
  onBack: () => void
}) {

  return (
    <div className="space-y-5">

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
      >

        <ArrowLeft size={19} />

        Back

      </button>

      {/* APPOINTMENT HEADER */}

      <section className="rounded-2xl bg-brand-primary p-6 text-white">

        <p className="text-xs font-semibold text-slate-300">

          APPOINTMENT #{job.jobNumber}

        </p>

        <h1 className="mt-3 break-words text-3xl font-bold">

          {job.vesselName}

        </h1>

        <p className="mt-2 text-sm text-slate-200">

          {job.vesselLength !== null

            ? `${job.vesselLength} ft | `

            : ''}

          {job.serviceName}

        </p>

        <div className="mt-5">

          <CustomerStatus status={job.status} />

        </div>

      </section>

      {/* CUSTOMER COMPLETION AND FEEDBACK */}

      {job.status === 'completed' && (

        <CustomerCompletion
          key={`${companyId ?? 'demo'}:${job.id}`}
          companyId={companyId}
          job={job}
          demo={demo}
        />

      )}

      {/* APPOINTMENT PROGRESS */}

      <Section
        title="Appointment Progress"
        icon={<CheckCircle2 size={21} />}
      >

        <AppointmentProgress
          status={job.status}
        />

      </Section>

      {/* SCHEDULE DETAILS */}

      <Section
        title="Appointment Schedule"
        icon={<CalendarDays size={21} />}
      >

        <InformationRow
          label="Scheduled Date"
          value={formatDate(job.scheduledStart)}
        />

        <InformationRow
          label="Scheduled Start"
          value={formatTime(job.scheduledStart)}
        />

        <InformationRow
          label="Estimated Duration"
          value={
            formatDuration(job.estimatedDuration)
          }
        />

        {job.scheduledEnd && (

          <InformationRow
            label="Estimated Finish"
            value={
              `${formatDate(job.scheduledEnd)} | ${
                formatTime(job.scheduledEnd)
              }`
            }
          />

        )}

        {job.actualStart && (

          <InformationRow
            label="Service Started"
            value={
              `${formatDate(job.actualStart)} | ${
                formatTime(job.actualStart)
              }`
            }
          />

        )}

        {job.actualEnd && (

          <InformationRow
            label="Service Work Finished"
            value={
              `${formatDate(job.actualEnd)} | ${
                formatTime(job.actualEnd)
              }`
            }
          />

        )}

        <p className="mt-3 text-xs text-app-muted">

          Scheduled times and durations are estimates
          and may change.

        </p>

      </Section>

      {/* SERVICE LOCATION */}

      <Section
        title="Service Location"
        icon={<MapPin size={21} />}
      >

        <p className="break-words text-sm font-medium text-app-text">

          {job.location || 'Location not recorded'}

        </p>

      </Section>

      {/* ACTIVITY HISTORY */}

      <Section
        title="Appointment Updates"
        icon={<Clock size={21} />}
      >

        {job.events.length ? (

          <div className="space-y-5">

            {job.events.map(event => (

              <div
                key={event.id}
                className="flex items-start gap-3"
              >

                <CheckCircle2
                  size={20}
                  className="mt-0.5 shrink-0 text-brand-secondary"
                />

                <div>

                  <p className="text-sm font-medium text-app-text">

                    {event.title}

                  </p>

                  <p className="mt-1 text-xs text-app-muted">

                    {formatDate(event.createdAt)}

                    {' | '}

                    {formatTime(event.createdAt)}

                  </p>

                </div>

              </div>

            ))}

          </div>

        ) : (

          <p className="text-sm text-app-muted">

            No additional appointment updates have
            been published yet.

          </p>

        )}

      </Section>

      {/* BOOKED SERVICE PRICE */}

      <Section
        title="Service Summary"
        icon={<Receipt size={21} />}
      >

        <InformationRow
          label="Service"
          value={job.serviceName}
        />

        <InformationRow
          label="Vessel"
          value={job.vesselName}
        />

        <div className="flex items-center justify-between gap-3 pt-4">

          <p className="text-sm font-semibold text-app-text">

            Booked Service Price

          </p>

          <p className="text-2xl font-bold text-brand-primary">

            {formatPrice(job.priceCents)}

          </p>

        </div>

        <p className="mt-4 text-xs leading-relaxed text-app-muted">

          This is the booked service price, not an invoice
          or outstanding payment balance.

        </p>

      </Section>

      {/* FUTURE CUSTOMER REPORT */}

      <Section
        title="Service Photos & Report"
        icon={<Camera size={21} />}
      >

        <p className="text-sm leading-relaxed text-app-muted">

          Approved service photos, videos and completed
          service reports will be available once those
          features are connected.

        </p>

      </Section>

    </div>
  )

}

// ==========================================
// CUSTOMER ACCOUNT
// ==========================================

function CustomerAccount({
  data,
  demo,
  signingOut,
  onSignOut
}: {
  data: CustomerPortalData
  demo: boolean
  signingOut: boolean
  onSignOut: () => void
}) {

  const customer = data.customer

  return (
    <div className="space-y-5">

      <h1 className="text-2xl font-bold text-app-text">

        My Account

      </h1>

      <section className={panel}>

        <div className="flex items-center gap-4">

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xl font-bold text-white">

            {initials(customer.fullName)}

          </div>

          <div className="min-w-0">

            <h2 className="break-words text-xl font-bold text-app-text">

              {customer.fullName}

            </h2>

            <p className="mt-1 text-sm text-app-muted">

              Customer Account

            </p>

          </div>

        </div>

        <div className="mt-5">

          <InformationRow
            label="Contact Email"
            value={
              customer.email || 'Not recorded'
            }
          />

          <InformationRow
            label="Phone Number"
            value={
              customer.phone || 'Not recorded'
            }
          />

          <InformationRow
            label="Registered Vessels"
            value={String(data.vessels.length)}
          />

          <InformationRow
            label="Service Provider"
            value={companyConfig.name}
          />

        </div>

      </section>

      <Section
        title="Account Security"
        icon={<ShieldCheck size={21} />}
      >

        <p className="text-sm leading-relaxed text-app-muted">

          Your account is connected to your registered
          vessels and service appointments.

        </p>

        <p className="mt-3 text-sm text-app-muted">

          Contact information changes, password management
          and notification preferences will be connected
          during account management development.

        </p>

      </Section>

      <Section
        title="Billing & Payments"
        icon={<Receipt size={21} />}
      >

        <p className="text-sm text-app-muted">

          Invoices, payment history and online payments
          will be available here in a future update.

        </p>

      </Section>

      <button
        type="button"
        onClick={onSignOut}
        disabled={signingOut}
        className={`${secondary} w-full`}
      >

        {signingOut

          ? <LoaderCircle
              size={19}
              className="animate-spin"
            />

          : <LogOut size={19} />}

        {demo

          ? 'Exit Demonstration'

          : 'Sign Out'}

      </button>

    </div>
  )

}

// ==========================================
// CUSTOMER MOBILE NAVIGATION
// ==========================================

function BottomNavigation({
  tab,
  onChange
}: {
  tab: PortalTab
  onChange: (tab: PortalTab) => void
}) {

  const items = [

    {
      id: 'home',
      label: 'Home',
      icon: House
    },

    {
      id: 'vessels',
      label: 'Vessels',
      icon: Ship
    },

    {
      id: 'appointments',
      label: 'Appointments',
      icon: CalendarDays
    },

    {
      id: 'account',
      label: 'Account',
      icon: UserRound
    }

  ] as const

  return (
    <nav
      aria-label="Customer navigation"
      className="sticky bottom-0 z-20 border-t border-app-border bg-white"
    >

      <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">

        {items.map(item => (

          <button
            key={item.id}
            type="button"
            aria-current={
              tab === item.id
                ? 'page'
                : undefined
            }
            onClick={() => onChange(item.id)}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium ${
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
// MAIN CUSTOMER DASHBOARD
// ==========================================

export default function CustomerDashboard({
  companyId,
  demo = false
}: Props) {

  const navigate = useNavigate()

  const [tab, setTab] =
    useState<PortalTab>('home')

  const [selectedVesselId, setSelectedVesselId] =
    useState<string | null>(null)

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

  const requestKey = companyId ?? ''

  // ==========================================
  // AUTHORIZED DATA & BACKGROUND REFRESH
  // ==========================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    let inFlight = false

    const currentCompanyId = companyId

    async function load() {

      if (!active || inFlight) return

      inFlight = true

      try {

        const data =
          await getCustomerPortal(currentCompanyId)

        if (active) {

          setResult({

            key: requestKey,

            data,

            updatedAt: new Date().toISOString()

          })

        }

      } catch (error) {

        if (active) {

          // Do not continue displaying customer records
          // after a failed authorization or data request.

          setResult({

            key: requestKey,

            data: null,

            error: error instanceof Error

              ? error.message

              : 'Unable to load your customer portal.'

          })

        }

      } finally {

        inFlight = false

      }

    }

    void load()

    const interval = window.setInterval(() => {

      if (document.visibilityState === 'visible') {

        void load()

      }

    }, 20000)

    function handleVisibilityChange() {

      if (document.visibilityState === 'visible') {

        void load()

      }

    }

    document.addEventListener(

      'visibilitychange',

      handleVisibilityChange

    )

    return () => {

      active = false

      window.clearInterval(interval)

      document.removeEventListener(

        'visibilitychange',

        handleVisibilityChange

      )

    }

  }, [

    companyId,

    demo,

    requestKey,

    revision

  ])

  const current =
    result?.key === requestKey

      ? result

      : null

  const data = demo

    ? getDemoCustomerPortal()

    : current?.data ?? null

  const loading =

    !demo &&

    Boolean(companyId) &&

    !current

  const error = demo

    ? ''

    : !companyId

      ? 'No customer company account is available.'

      : current?.error ?? ''

  const selectedVessel = data?.vessels.find(

    vessel => vessel.id === selectedVesselId

  )

  const selectedJob = data?.jobs.find(

    job => job.id === selectedJobId

  )

  // ==========================================
  // NAVIGATION
  // ==========================================

  function changeTab(next: PortalTab) {

    setTab(next)

    setSelectedJobId(null)

    setSelectedVesselId(null)

    window.scrollTo(0, 0)

  }

  function openVessel(id: string) {

    setTab('vessels')

    setSelectedVesselId(id)

    setSelectedJobId(null)

    window.scrollTo(0, 0)

  }

  function closeVessel() {

    setSelectedVesselId(null)

    setSelectedJobId(null)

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

  // ==========================================
  // SIGN OUT
  // ==========================================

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

  // ==========================================
  // CUSTOMER APPLICATION
  // ==========================================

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

              Customer Portal

            </p>

          </div>

          <div className="flex shrink-0 items-center gap-2">

            {!demo && (

              <button
                type="button"
                aria-label="Refresh appointments"
                title="Refresh appointments"
                onClick={refresh}
                disabled={loading}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-app-border text-brand-secondary disabled:opacity-50"
              >

                <RefreshCw
                  size={20}
                  className={
                    loading
                      ? 'animate-spin'
                      : ''
                  }
                />

              </button>

            )}

            <button
              type="button"
              aria-label={
                demo
                  ? 'Exit demonstration'
                  : 'Sign out'
              }
              title={
                demo
                  ? 'Exit demonstration'
                  : 'Sign out'
              }
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-app-border text-app-muted"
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

      {/* CUSTOMER CONTENT */}

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-5 sm:px-6">

        {demo && (

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

            Demonstration mode. All customers, vessels
            and appointments are fictional.

          </div>

        )}

        {!demo && current?.data && current.updatedAt && (

          <div className="flex items-center justify-end gap-2 text-xs text-app-muted">

            <span className="h-2 w-2 rounded-full bg-green-500" />

            Last checked {formatTime(current.updatedAt)}

          </div>

        )}

        <ErrorMessage message={accountError} />

        {loading ? (

          <div className={`${panel} flex flex-col items-center gap-4 py-16`}>

            <LoaderCircle
              size={30}
              className="animate-spin text-brand-secondary"
            />

            <p className="text-sm text-app-muted">

              Loading your vessels and appointments...

            </p>

          </div>

        ) : error || !data ? (

          <div className="space-y-4">

            <ErrorMessage
              message={
                error ||
                'Your customer information is unavailable.'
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

            <CustomerAppointmentDetails
              companyId={companyId}
              demo={demo}

              job={selectedJob}

              onBack={closeJob}

            />

          ) : (

            <div className="space-y-4">

              <ErrorMessage message="This appointment is no longer available to your account." />

              <button
                type="button"
                onClick={closeJob}
                className={secondary}
              >

                Back

              </button>

            </div>

          )

        ) : selectedVesselId ? (

          selectedVessel ? (

            <CustomerVesselDetails

              vessel={selectedVessel}

              jobs={data.jobs}

              onBack={closeVessel}

              onOpenJob={openJob}

            />

          ) : (

            <div className="space-y-4">

              <ErrorMessage message="This vessel is no longer available to your account." />

              <button
                type="button"
                onClick={closeVessel}
                className={secondary}
              >

                Back to Vessels

              </button>

            </div>

          )

        ) : tab === 'home' ? (

          <CustomerHome

            data={data}

            onOpenJob={openJob}

            onOpenVessel={openVessel}

            onChangeTab={changeTab}

          />

        ) : tab === 'vessels' ? (

          <CustomerVessels

            vessels={data.vessels}

            onOpen={openVessel}

          />

        ) : tab === 'appointments' ? (

          <CustomerAppointments

            jobs={data.jobs}

            onOpen={openJob}

          />

        ) : (

          <CustomerAccount

            data={data}

            demo={demo}

            signingOut={signingOut}

            onSignOut={handleSignOut}

          />

        )}

      </main>

      {/* BOTTOM NAVIGATION */}

      <BottomNavigation

        tab={tab}

        onChange={changeTab}

      />

    </div>
  )

}
