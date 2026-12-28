import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SupplyPickupSchedule } from '../../components/admin/SupplyPickup'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  Users,
  Clock,
  CalendarRange
} from 'lucide-react'

import { companyConfig } from '../../config/company'
import { demoJobs } from '../../services/demoJobs'

import {
  getScheduleJobs,
  getDemoScheduleJobs,
  getJobEnd
} from '../../services/scheduleService'

import type {
  ScheduleJob
} from '../../services/scheduleService'

type Props = {
  companyId?: string
  demo?: boolean
}

type CalendarView = 'day' | 'week' | 'month'

type CalendarResult = {
  key: string
  jobs: ScheduleJob[]
  error?: string
}

type CalendarBlock = {
  job: ScheduleJob
  startMinute: number
  endMinute: number
  lane: number
}

type CalendarDay = {
  date: string
  blocks: CalendarBlock[]
  laneCount: number
}

const timezone = companyConfig.settings.timezone

const hourHeight = 60

const panel =
  'rounded-xl border border-app-border bg-white'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-3 py-2 text-sm font-medium text-app-text hover:bg-app-background'

const fieldClass =
  'rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-text outline-none focus:border-brand-secondary'

const statuses = [
  'scheduled',
  'assigned',
  'dispatched',
  'en_route',
  'arrived',
  'in_progress',
  'paused',
  'quality_control',
  'completed',
  'cancelled'
]

const weekdays = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun'
]

// ==================================================
// CALENDAR DATE UTILITIES
// ==================================================

function localParts(date: Date) {

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}:${get('second')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute'))
  }

}

function todayKey() {

  return localParts(new Date()).date

}

function dateObject(value: string) {

  return new Date(`${value}T12:00:00Z`)

}

function addDays(value: string, days: number) {

  const date = dateObject(value)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)

}

function startOfWeek(value: string) {

  const date = dateObject(value)

  // Monday is the first day of the week.

  const weekday = (date.getUTCDay() + 6) % 7

  return addDays(value, -weekday)

}

function startOfMonth(value: string) {

  return `${value.slice(0, 7)}-01`

}

function addMonths(value: string, months: number) {

  const date = dateObject(startOfMonth(value))

  date.setUTCMonth(date.getUTCMonth() + months)

  return date.toISOString().slice(0, 10)

}

// Convert midnight in the company timezone into UTC.

function dayBoundary(value: string): string {

  const target = Date.parse(`${value}T00:00:00Z`)

  let candidate = target

  for (let attempt = 0; attempt < 4; attempt++) {

    const parts = localParts(new Date(candidate))

    const interpreted = Date.parse(
      `${parts.date}T${parts.time}Z`
    )

    const difference = target - interpreted

    candidate += difference

    if (difference === 0) break

  }

  return new Date(candidate).toISOString()

}

function formatDay(
  value: string,
  options: Intl.DateTimeFormatOptions
) {

  return dateObject(value).toLocaleDateString(
    'en-US',
    {
      ...options,
      timeZone: 'UTC'
    }
  )

}

function formatTime(value: string) {

  return new Date(value).toLocaleTimeString(
    'en-US',
    {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit'
    }
  )

}

function formatHour(hour: number) {

  const normalized = hour % 24

  const display = normalized % 12 || 12

  return `${display} ${normalized < 12 ? 'AM' : 'PM'}`

}

function statusLabel(status: string) {

  return status

    .replace(/_/g, ' ')

    .replace(
      /\b\w/g,
      character => character.toUpperCase()
    )

}

function getVisibleDates(
  date: string,
  view: CalendarView
): string[] {

  if (view === 'day') {
    return [date]
  }

  if (view === 'week') {

    const start = startOfWeek(date)

    return Array.from(
      { length: 7 },
      (_, index) => addDays(start, index)
    )

  }

  const start = startOfWeek(startOfMonth(date))

  return Array.from(
    { length: 42 },
    (_, index) => addDays(start, index)
  )

}

function getPeriodTitle(
  date: string,
  view: CalendarView
) {

  if (view === 'month') {

    return formatDay(date, {
      month: 'long',
      year: 'numeric'
    })

  }

  if (view === 'day') {

    return formatDay(date, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    })

  }

  const start = startOfWeek(date)
  const end = addDays(start, 6)

  return `${formatDay(start, {
    month: 'short',
    day: 'numeric'
  })} - ${formatDay(end, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })}`

}

// ==================================================
// APPOINTMENT STYLING
// ==================================================

function jobStyle(job: ScheduleJob) {

  if (job.status === 'cancelled') {

    return 'border-l-slate-400 bg-slate-100 text-slate-600'

  }

  if (job.status === 'completed') {

    return 'border-l-green-600 bg-green-50 text-green-900'

  }

  if (job.status === 'quality_control') {

    return 'border-l-violet-600 bg-violet-50 text-violet-900'

  }

  if (job.status === 'paused') {

    return 'border-l-orange-500 bg-orange-50 text-orange-900'

  }

  if (job.status === 'in_progress') {

    return 'border-l-cyan-600 bg-cyan-50 text-cyan-900'

  }

  if (!job.employees.length) {

    return 'border-l-amber-500 bg-amber-50 text-amber-900'

  }

  return 'border-l-blue-600 bg-blue-50 text-blue-900'

}

// ==================================================
// BUILD TIME-BASED CALENDAR BLOCKS
// ==================================================

function getDayBlocks(
  date: string,
  jobs: ScheduleJob[]
): CalendarDay {

  const lower = Date.parse(dayBoundary(date))

  const upper = Date.parse(
    dayBoundary(addDays(date, 1))
  )

  const blocks: CalendarBlock[] = []

  for (const job of jobs) {

    const start = Date.parse(job.scheduledStart)
    const end = getJobEnd(job)

    if (!Number.isFinite(start)) continue

    const overlaps = end > start

      ? start < upper && end > lower

      : start >= lower && start < upper

    if (!overlaps) continue

    const clippedStart = Math.max(start, lower)

    const startParts = localParts(
      new Date(clippedStart)
    )

    const startMinute = start <= lower

      ? 0

      : startParts.hour * 60 + startParts.minute

    let endMinute: number

    if (end >= upper) {

      endMinute = 1440

    } else if (end > start) {

      const endParts = localParts(
        new Date(end)
      )

      endMinute =
        endParts.hour * 60 + endParts.minute

    } else {

      // A short visual block for appointments
      // with no recorded duration.

      endMinute = startMinute + 30

    }

    endMinute = Math.min(
      1440,
      Math.max(startMinute + 15, endMinute)
    )

    blocks.push({
      job,
      startMinute,
      endMinute,
      lane: 0
    })

  }

  blocks.sort((a, b) =>
    a.startMinute - b.startMinute ||
    a.endMinute - b.endMinute
  )

  // Assign overlapping appointments to separate lanes.

  const laneEnds: number[] = []

  for (const block of blocks) {

    let lane = laneEnds.findIndex(
      end => end <= block.startMinute
    )

    if (lane === -1) {

      lane = laneEnds.length

      laneEnds.push(0)

    }

    block.lane = lane

    laneEnds[lane] = Math.max(
      block.endMinute,
      block.startMinute + 30
    )

  }

  return {

    date,
    blocks,
    laneCount: Math.max(1, laneEnds.length)

  }

}

// ==================================================
// STATISTICS
// ==================================================

function ScheduleStat({
  label,
  value,
  icon
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {

  return (
    <div className={`${panel} flex items-center justify-between gap-4 p-5`}>

      <div>

        <p className="text-xs font-medium text-app-muted">
          {label}
        </p>

        <p className="mt-2 text-3xl font-bold text-brand-primary">
          {value}
        </p>

      </div>

      <div className="rounded-xl bg-app-background p-3 text-brand-secondary">
        {icon}
      </div>

    </div>
  )

}

// ==================================================
// DAY AND WEEK CALENDAR
// ==================================================

function TimeCalendar({
  days,
  jobsPath,
  onSelectDate
}: {
  days: CalendarDay[]
  jobsPath: string
  onSelectDate: (date: string) => void
}) {

  const allBlocks = days.flatMap(day => day.blocks)

  const firstHour = Math.min(
    8,
    ...allBlocks.map(block =>
      Math.floor(block.startMinute / 60)
    )
  )

  const lastHour = Math.max(
    18,
    ...allBlocks.map(block =>
      Math.ceil(
        Math.max(
          block.endMinute,
          block.startMinute + 30
        ) / 60
      )
    )
  )

  const hours = Array.from(
    { length: lastHour - firstHour },
    (_, index) => firstHour + index
  )

  const calendarHeight =
    hours.length * hourHeight

  const currentDate = todayKey()

  const gridColumns =
    `68px repeat(${days.length}, minmax(0, 1fr))`

  return (
    <section className={`${panel} overflow-hidden`}>

      <div className="overflow-x-auto">

        <div
          style={{
            minWidth: days.length === 1
              ? 320
              : 1120
          }}
        >

          {/* DAY HEADERS */}

          <div
            className="grid border-b border-app-border"
            style={{
              gridTemplateColumns: gridColumns
            }}
          >

            <div className="flex items-center justify-center border-r border-app-border p-3 text-xs text-app-muted">

              Time

            </div>

            {days.map(day => (

              <button
                key={day.date}
                type="button"
                onClick={() =>
                  onSelectDate(day.date)
                }
                className={`border-r border-app-border p-4 text-center hover:bg-app-background ${
                  day.date === currentDate
                    ? 'bg-blue-50'
                    : 'bg-white'
                }`}
              >

                <p className="text-xs font-medium text-app-muted">

                  {formatDay(day.date, {
                    weekday: 'short'
                  })}

                </p>

                <p className={`mt-1 text-xl font-bold ${
                  day.date === currentDate
                    ? 'text-brand-secondary'
                    : 'text-app-text'
                }`}>

                  {formatDay(day.date, {
                    day: 'numeric'
                  })}

                </p>

                <p className="mt-1 text-xs text-app-muted">

                  {day.blocks.length} job(s)

                </p>

              </button>

            ))}

          </div>

          {/* TIME GRID */}

          <div
            className="grid"
            style={{
              gridTemplateColumns: gridColumns
            }}
          >

            <div className="border-r border-app-border">

              {hours.map(hour => (

                <div
                  key={hour}
                  className="border-b border-app-border px-2 pt-2 text-right text-xs text-app-muted"
                  style={{ height: hourHeight }}
                >

                  {formatHour(hour)}

                </div>

              ))}

            </div>

            {days.map(day => (

              <div
                key={day.date}
                className={`relative border-r border-app-border ${
                  day.date === currentDate
                    ? 'bg-blue-50/30'
                    : 'bg-white'
                }`}
                style={{
                  height: calendarHeight
                }}
              >

                {hours.map(hour => (

                  <div
                    key={hour}
                    className="border-b border-app-border"
                    style={{ height: hourHeight }}
                  />

                ))}

                {day.blocks.map(block => {

                  const top =
                    (block.startMinute - firstHour * 60) *
                    hourHeight / 60

                  const height = Math.min(
                    calendarHeight - top,
                    Math.max(
                      28,
                      (block.endMinute - block.startMinute) *
                      hourHeight / 60
                    )
                  )

                  const width = 100 / day.laneCount

                  return (
                    <Link
                      key={block.job.id}
                      to={`${jobsPath}/${block.job.id}`}
                      title={[
                        block.job.vesselName,
                        block.job.serviceName,
                        block.job.location,
                        ...block.job.employees
                      ].filter(Boolean).join(' | ')}
                      className={`absolute overflow-hidden rounded-md border-l-4 px-2 py-1.5 shadow-sm transition hover:z-10 hover:shadow-md ${jobStyle(block.job)}`}
                      style={{
                        top: top + 1,
                        height: Math.max(1, height - 2),
                        left: `calc(${block.lane * width}% + 3px)`,
                        width: `calc(${width}% - 6px)`
                      }}
                    >

                      <p className="truncate text-[10px] font-semibold">

                        {formatTime(
                          block.job.scheduledStart
                        )}

                      </p>

                      <p className="truncate text-xs font-bold">

                        {block.job.vesselName}

                      </p>

                      <p className="truncate text-[11px]">

                        {block.job.serviceName}

                      </p>

                      <p className="mt-1 truncate text-[10px] opacity-80">

                        {block.job.employees.length

                          ? block.job.employees.join(', ')

                          : 'Unassigned'}

                      </p>

                      {getJobEnd(block.job) ===
                        Date.parse(block.job.scheduledStart) && (

                        <p className="text-[10px]">

                          Duration not recorded

                        </p>

                      )}

                    </Link>
                  )

                })}

              </div>

            ))}

          </div>

        </div>

      </div>

    </section>
  )

}

// ==================================================
// MONTH CALENDAR
// ==================================================

function MonthCalendar({
  days,
  selectedDate,
  jobsPath,
  onSelectDate
}: {
  days: CalendarDay[]
  selectedDate: string
  jobsPath: string
  onSelectDate: (date: string) => void
}) {

  const currentDate = todayKey()

  return (
    <section className={`${panel} overflow-hidden`}>

      <div className="overflow-x-auto">

        <div className="min-w-[850px]">

          <div className="grid grid-cols-7 border-b border-app-border">

            {weekdays.map(day => (

              <div
                key={day}
                className="border-r border-app-border p-3 text-center text-xs font-semibold text-app-muted"
              >

                {day}

              </div>

            ))}

          </div>

          <div className="grid grid-cols-7">

            {days.map(day => {

              const outsideMonth =
                day.date.slice(0, 7) !==
                selectedDate.slice(0, 7)

              return (
                <div
                  key={day.date}
                  className={`min-h-[150px] min-w-0 border-b border-r border-app-border p-2 ${
                    outsideMonth
                      ? 'bg-slate-50'
                      : 'bg-white'
                  }`}
                >

                  <div className="mb-2 flex items-center justify-between gap-2">

                    <button
                      type="button"
                      onClick={() =>
                        onSelectDate(day.date)
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                        day.date === currentDate

                          ? 'bg-brand-primary text-white'

                          : outsideMonth

                            ? 'text-app-muted hover:bg-app-background'

                            : 'text-app-text hover:bg-app-background'
                      }`}
                    >

                      {formatDay(day.date, {
                        day: 'numeric'
                      })}

                    </button>

                    {day.blocks.length > 0 && (

                      <span className="text-[10px] text-app-muted">

                        {day.blocks.length}

                      </span>

                    )}

                  </div>

                  <div className="space-y-1">

                    {day.blocks.slice(0, 3).map(block => (

                      <Link
                        key={block.job.id}
                        to={`${jobsPath}/${block.job.id}`}
                        className={`block overflow-hidden rounded-md border-l-4 px-2 py-1.5 hover:brightness-95 ${jobStyle(block.job)}`}
                      >

                        <p className="truncate text-[11px] font-semibold">

                          {formatTime(
                            block.job.scheduledStart
                          )}

                          {' '}

                          {block.job.vesselName}

                        </p>

                        <p className="truncate text-[10px]">

                          {block.job.serviceName}

                        </p>

                      </Link>

                    ))}

                    {day.blocks.length > 3 && (

                      <button
                        type="button"
                        onClick={() =>
                          onSelectDate(day.date)
                        }
                        className="px-2 py-1 text-xs font-semibold text-brand-secondary"
                      >

                        +{day.blocks.length - 3} more

                      </button>

                    )}

                  </div>

                </div>
              )

            })}

          </div>

        </div>

      </div>

    </section>
  )

}

// ==================================================
// APPOINTMENT LIST
// ==================================================

function AppointmentList({
  jobs,
  jobsPath
}: {
  jobs: ScheduleJob[]
  jobsPath: string
}) {

  const sorted = [...jobs].sort(
    (a, b) =>
      Date.parse(a.scheduledStart) -
      Date.parse(b.scheduledStart)
  )

  return (
    <section className={`${panel} overflow-hidden`}>

      <div className="border-b border-app-border p-5">

        <h2 className="font-semibold text-app-text">

          Appointments in This Period

        </h2>

        <p className="mt-1 text-xs text-app-muted">

          {sorted.length} matching appointment(s)

        </p>

      </div>

      {!sorted.length ? (

        <p className="p-8 text-center text-sm text-app-muted">

          No appointments match the current calendar period and filters.

        </p>

      ) : (

        <div className="divide-y divide-app-border">

          {sorted.map(job => (

            <Link
              key={job.id}
              to={`${jobsPath}/${job.id}`}
              className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-app-background"
            >

              <div className="min-w-0 flex-1">

                <p className="text-xs text-app-muted">

                  {new Date(job.scheduledStart).toLocaleDateString(
                    'en-US',
                    {
                      timeZone: timezone,
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric'
                    }
                  )}

                  {' · '}

                  {formatTime(job.scheduledStart)}

                </p>

                <p className="mt-1 font-semibold text-app-text">

                  {job.vesselName}

                </p>

                <p className="mt-1 text-sm text-app-muted">

                  {job.customerName}

                  {' · '}

                  {job.serviceName}

                </p>

                <p className="mt-1 break-words text-xs text-app-muted">

                  {job.location || 'Location not recorded'}

                </p>

              </div>

              <div className="space-y-2">

                <span className={`inline-flex rounded-md border-l-4 px-3 py-1 text-xs font-semibold ${jobStyle(job)}`}>

                  {statusLabel(job.status)}

                </span>

                <p className="text-xs text-app-muted">

                  {job.employees.length

                    ? job.employees.join(', ')

                    : 'Unassigned'}

                </p>

              </div>

              <ChevronRight
                size={19}
                className="text-app-muted"
              />

            </Link>

          ))}

        </div>

      )}

    </section>
  )

}

// ==================================================
// MAIN SCHEDULE PAGE
// ==================================================

export default function SchedulePage({
  companyId,
  demo = false
}: Props) {

  const base = demo
    ? '/demo/admin'
    : '/admin'

  const jobsPath = `${base}/jobs`

  const [selectedDate, setSelectedDate] =
    useState(() => {

      if (demo && demoJobs.length) {

        return localParts(
          new Date(demoJobs[0].scheduledStart)
        ).date

      }

      return todayKey()

    })

  const [view, setView] =
    useState<CalendarView>('week')

  const [employeeFilter, setEmployeeFilter] =
    useState('all')

  const [statusFilter, setStatusFilter] =
    useState('not_cancelled')

  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<CalendarResult | null>(null)

  const dates = getVisibleDates(
    selectedDate,
    view
  )

  const periodStart = dayBoundary(dates[0])

  const periodEnd = dayBoundary(
    addDays(dates[dates.length - 1], 1)
  )

  const requestKey = JSON.stringify([
    companyId,
    periodStart,
    periodEnd,
    revision
  ])

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getScheduleJobs(
      companyId,
      periodStart,
      periodEnd
    )

      .then(jobs => {

        if (active) {

          setResult({
            key: requestKey,
            jobs
          })

        }

      })

      .catch(err => {

        if (active) {

          setResult({

            key: requestKey,

            jobs: [],

            error: err instanceof Error

              ? err.message

              : 'Unable to load the schedule.'

          })

        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    periodStart,
    periodEnd,
    requestKey
  ])

  const currentResult =
    result?.key === requestKey
      ? result
      : null

  const loading =
    !demo &&
    Boolean(companyId) &&
    !currentResult

  const error = demo

    ? ''

    : !companyId

      ? 'No company account is available.'

      : currentResult?.error ?? ''

  const allJobs = demo

    ? getDemoScheduleJobs(
        periodStart,
        periodEnd
      )

    : currentResult?.jobs ?? []

  const employees = Array.from(
    new Set(
      allJobs.flatMap(job => job.employees)
    )
  ).sort((a, b) => a.localeCompare(b))

  if (
    employeeFilter !== 'all' &&
    employeeFilter !== 'unassigned' &&
    !employees.includes(employeeFilter)
  ) {

    employees.push(employeeFilter)

  }

  const filteredJobs = allJobs.filter(job => {

    const matchesEmployee =

      employeeFilter === 'all' ||

      (
        employeeFilter === 'unassigned' &&
        job.employees.length === 0
      ) ||

      job.employees.includes(employeeFilter)

    const matchesStatus =

      statusFilter === 'all' ||

      (
        statusFilter === 'not_cancelled' &&
        job.status !== 'cancelled'
      ) ||

      job.status === statusFilter

    return matchesEmployee && matchesStatus

  })

  const days = dates.map(date =>
    getDayBlocks(date, filteredJobs)
  )

  const assignedCount = filteredJobs.filter(job =>
    job.employees.length > 0
  ).length

  const unassignedCount = filteredJobs.filter(job =>
    job.employees.length === 0
  ).length

  function movePeriod(direction: number) {

    setSelectedDate(previous => {

      if (view === 'month') {

        return addMonths(previous, direction)

      }

      return addDays(
        previous,
        direction * (view === 'week' ? 7 : 1)
      )

    })

  }

  function openDay(date: string) {

    setSelectedDate(date)
    setView('day')

  }

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">

            Schedule

          </h1>

          <p className="mt-1 text-sm text-app-muted">

            Manage appointments, service locations and crew assignments.

          </p>

        </div>

        <Link
          to={`${jobsPath}/new`}
          className={primary}
        >

          <Plus size={19} />

          New Job

        </Link>

      </div>

      {demo && (

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

          Demonstration schedule using fictional appointments.

        </div>

      )}

      {/* SUMMARY STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-3">

        <ScheduleStat
          label="Appointments"
          value={filteredJobs.length}
          icon={<CalendarDays size={24} />}
        />

        <ScheduleStat
          label="Assigned"
          value={assignedCount}
          icon={<Users size={24} />}
        />

        <ScheduleStat
          label="Unassigned"
          value={unassignedCount}
          icon={<Clock size={24} />}
        />

      </div>

      {/* CALENDAR CONTROLS */}

      <section className={`${panel} space-y-4 p-4`}>

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              aria-label="Previous calendar period"
              onClick={() => movePeriod(-1)}
              className={secondary}
            >

              <ChevronLeft size={20} />

            </button>

            <button
              type="button"
              aria-label="Next calendar period"
              onClick={() => movePeriod(1)}
              className={secondary}
            >

              <ChevronRight size={20} />

            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedDate(todayKey())
              }
              className={secondary}
            >

              Today

            </button>

            <h2 className="ml-1 text-base font-semibold text-app-text sm:text-lg">

              {getPeriodTitle(
                selectedDate,
                view
              )}

            </h2>

          </div>

          <div className="flex items-center gap-1 rounded-lg bg-app-background p-1">

            {([
              'day',
              'week',
              'month'
            ] as const).map(mode => (

              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`rounded-md px-4 py-2 text-sm font-medium capitalize ${
                  view === mode

                    ? 'bg-brand-primary text-white'

                    : 'text-app-muted hover:bg-white'
                }`}
              >

                {mode}

              </button>

            ))}

          </div>

        </div>

        {/* FILTERS */}

        <div className="flex flex-wrap items-end gap-3 border-t border-app-border pt-4">

          <label className="flex flex-col gap-1 text-xs font-medium text-app-muted">

            Jump to Date

            <input
              type="date"
              value={selectedDate}
              onChange={event => {

                if (event.target.value) {

                  setSelectedDate(
                    event.target.value
                  )

                }

              }}
              className={fieldClass}
            />

          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-app-muted">

            Employee

            <select
              value={employeeFilter}
              onChange={event =>
                setEmployeeFilter(event.target.value)
              }
              className={fieldClass}
            >

              <option value="all">

                All Employees

              </option>

              <option value="unassigned">

                Unassigned Jobs

              </option>

              {employees.map(employee => (

                <option
                  key={employee}
                  value={employee}
                >

                  {employee}

                </option>

              ))}

            </select>

          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-app-muted">

            Job Status

            <select
              value={statusFilter}
              onChange={event =>
                setStatusFilter(event.target.value)
              }
              className={fieldClass}
            >

              <option value="not_cancelled">

                All Except Cancelled

              </option>

              <option value="all">

                All Statuses

              </option>

              {statuses.map(status => (

                <option
                  key={status}
                  value={status}
                >

                  {statusLabel(status)}

                </option>

              ))}

            </select>

          </label>

          <button
            type="button"
            onClick={() => {

              setEmployeeFilter('all')
              setStatusFilter('not_cancelled')

            }}
            className={secondary}
          >

            Reset Filters

          </button>

          {!demo && (

            <button
              type="button"
              onClick={() =>
                setRevision(value => value + 1)
              }
              className={secondary}
            >

              <RefreshCw
                size={16}
                className={
                  loading ? 'animate-spin' : ''
                }
              />

              Refresh

            </button>

          )}

        </div>

        <p className="flex items-center gap-2 text-xs text-app-muted">

          <CalendarRange size={15} />

          Company timezone: {timezone}

        </p>

      </section>

      {/* CALENDAR LEGEND */}

      <div className="flex flex-wrap gap-x-5 gap-y-3 text-xs text-app-muted">

        {[
          {
            label: 'Assigned / Scheduled',
            color: 'bg-blue-600'
          },
          {
            label: 'Unassigned',
            color: 'bg-amber-500'
          },
          {
            label: 'In Progress',
            color: 'bg-cyan-600'
          },
          {
            label: 'Paused',
            color: 'bg-orange-500'
          },
          {
            label: 'Quality Control',
            color: 'bg-violet-600'
          },
          {
            label: 'Completed',
            color: 'bg-green-600'
          },
          {
            label: 'Cancelled',
            color: 'bg-slate-400'
          }
        ].map(item => (

          <div
            key={item.label}
            className="flex items-center gap-2"
          >

            <span className={`h-3 w-3 rounded-sm ${item.color}`} />

            {item.label}

          </div>

        ))}

      </div>

      {/* LOAD STATE */}

      {loading ? (

        <div className={`${panel} flex items-center justify-center gap-3 py-20 text-app-muted`}>

          <LoaderCircle
            size={25}
            className="animate-spin text-brand-secondary"
          />

          Loading schedule...

        </div>

      ) : error ? (

        <div className={`${panel} space-y-4 p-6`}>

          <div className="flex items-start gap-3 text-sm text-red-700">

            <AlertCircle
              size={20}
              className="shrink-0"
            />

            {error}

          </div>

          <button
            type="button"
            onClick={() =>
              setRevision(value => value + 1)
            }
            className={secondary}
          >

            <RefreshCw size={17} />

            Try Again

          </button>

        </div>

      ) : (

        <>

          {view === 'month' ? (

            <MonthCalendar
              days={days}
              selectedDate={selectedDate}
              jobsPath={jobsPath}
              onSelectDate={openDay}
            />

          ) : (

            <TimeCalendar
              days={days}
              jobsPath={jobsPath}
              onSelectDate={openDay}
            />

          )}
<SupplyPickupSchedule
  companyId={companyId}
  demo={demo}
  date={selectedDate}
/>
          <AppointmentList
            jobs={filteredJobs}
            jobsPath={jobsPath}
          />

        </>

      )}

      <p className="text-xs leading-relaxed text-app-muted">

        Calendar appointments use their saved scheduled times.
        Select an appointment to review or edit its details.
        Scheduling conflicts remain advisory.

      </p>

    </div>
  )
}