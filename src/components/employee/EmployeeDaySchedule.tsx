import { useState } from 'react'
import type { ReactNode } from 'react'

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

import { companyConfig } from '../../config/company'

import type {
  EmployeeJob
} from '../../services/employeePortalService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  jobs: EmployeeJob[]
  renderAppointments: (
    jobs: EmployeeJob[]
  ) => ReactNode
}

// ==========================================
// DATE HELPERS
// ==========================================

const timezone = companyConfig.settings.timezone

const dayFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }
)

const headingFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }
)

const monthFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: 'UTC',
    month: 'long',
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

function dateKey(value: string | Date) {

  const date = value instanceof Date
    ? value
    : new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return ''
  }

  const parts = dayFormatter.formatToParts(date)

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return `${get('year')}-${get('month')}-${get('day')}`

}

function civilDate(key: string) {

  return new Date(`${key}T00:00:00Z`)

}

function civilKey(date: Date) {

  return date.toISOString().slice(0, 10)

}

function addDays(key: string, amount: number) {

  const date = civilDate(key)

  date.setUTCDate(
    date.getUTCDate() + amount
  )

  return civilKey(date)

}

function weekStart(key: string) {

  const day = civilDate(key).getUTCDay()

  const offset = (day + 6) % 7

  return addDays(key, -offset)

}

function monthStart(key: string) {

  return `${key.slice(0, 7)}-01`

}

function addMonths(key: string, amount: number) {

  const date = civilDate(monthStart(key))

  date.setUTCMonth(
    date.getUTCMonth() + amount
  )

  return civilKey(date)

}

function appointmentTime(value: string) {

  const date = new Date(value)

  return Number.isFinite(date.getTime())

    ? timeFormatter.format(date)

    : ''

}

// ==========================================
// APPOINTMENT COLORS
// ==========================================

function jobColor(status: string) {

  switch (status) {

    case 'completed':

      return 'bg-green-100 text-green-800'

    case 'cancelled':

      return 'bg-red-100 text-red-800'

    case 'quality_control':

      return 'bg-purple-100 text-purple-800'

    case 'in_progress':

      return 'bg-blue-100 text-blue-800'

    case 'en_route':

    case 'dispatched':

      return 'bg-amber-100 text-amber-800'

    case 'arrived':

      return 'bg-cyan-100 text-cyan-800'

    case 'paused':

      return 'bg-orange-100 text-orange-800'

    default:

      return 'bg-slate-100 text-slate-700'

  }

}

// ==========================================
// CALENDAR
// ==========================================

export default function EmployeeDaySchedule({
  jobs,
  renderAppointments
}: Props) {

  const today = dateKey(new Date())

  const [selectedDate, setSelectedDate] =
    useState(() => dateKey(new Date()))

  const [visibleMonth, setVisibleMonth] =
    useState(() =>
      monthStart(dateKey(new Date()))
    )

  const [view, setView] =
    useState<'day' | 'month'>('day')

  // Group appointments by their scheduled start date
  // in the company's local timezone.

  const jobsByDate =
    new Map<string, EmployeeJob[]>()

  const sortedJobs = [...jobs].sort(
    (a, b) =>
      Date.parse(a.scheduledStart) -
      Date.parse(b.scheduledStart)
  )

  for (const job of sortedJobs) {

    const key = dateKey(job.scheduledStart)

    if (!key) continue

    const existing = jobsByDate.get(key) ?? []

    existing.push(job)

    jobsByDate.set(key, existing)

  }

  const selectedJobs =
    jobsByDate.get(selectedDate) ?? []

  const firstWeekDay =
    weekStart(selectedDate)

  const weekDays = Array.from(
    { length: 7 },
    (_, index) =>
      addDays(firstWeekDay, index)
  )

  const firstCalendarDay =
    weekStart(visibleMonth)

  const monthDays = Array.from(
    { length: 42 },
    (_, index) =>
      addDays(firstCalendarDay, index)
  )

  const weekdayNames = [
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun'
  ]

  const relativeLabel =

    selectedDate === today

      ? 'Today'

      : selectedDate === addDays(today, 1)

        ? 'Tomorrow'

        : selectedDate === addDays(today, -1)

          ? 'Yesterday'

          : ''

  function selectDay(key: string) {

    setSelectedDate(key)

    setVisibleMonth(monthStart(key))

    setView('day')

  }

  function openMonth() {

    setVisibleMonth(
      monthStart(selectedDate)
    )

    setView('month')

  }

  function goToday() {

    selectDay(today)

  }

  // ==========================================
  // SCHEDULE INTERFACE
  // ==========================================

  return (
    <section className="space-y-4">

      {/* CALENDAR HEADER */}

      <div className="rounded-xl border border-app-border bg-white p-4">

        <div className="flex items-center justify-between gap-3">

          <h2 className="text-lg font-bold text-app-text">

            My Schedule

          </h2>

          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-app-border px-3 py-2 text-xs font-semibold text-brand-secondary"
            >

              Today

            </button>

            <button
              type="button"
              aria-label={
                view === 'month'
                  ? 'Show daily schedule'
                  : 'Open monthly calendar'
              }
              aria-expanded={view === 'month'}
              title="Calendar"
              onClick={() => {

                if (view === 'month') {

                  setView('day')

                } else {

                  openMonth()

                }

              }}
              className={`rounded-lg p-2 ${
                view === 'month'

                  ? 'bg-brand-primary text-white'

                  : 'bg-app-background text-brand-secondary'
              }`}
            >

              <CalendarDays size={22} />

            </button>

          </div>

        </div>

        {/* DATE NAVIGATION */}

        <div className="mt-5 flex items-center justify-between gap-2">

          <button
            type="button"
            aria-label={
              view === 'month'
                ? 'Previous month'
                : 'Previous day'
            }
            onClick={() => {

              if (view === 'month') {

                setVisibleMonth(
                  previous => addMonths(previous, -1)
                )

              } else {

                selectDay(
                  addDays(selectedDate, -1)
                )

              }

            }}
            className="rounded-lg border border-app-border p-3 text-brand-secondary"
          >

            <ChevronLeft size={20} />

          </button>

          <div className="min-w-0 text-center">

            <p className="text-sm font-bold text-app-text">

              {view === 'month'

                ? monthFormatter.format(
                    civilDate(visibleMonth)
                  )

                : headingFormatter.format(
                    civilDate(selectedDate)
                  )}

            </p>

            {view === 'day' && relativeLabel && (

              <p className="mt-1 text-xs font-medium text-brand-secondary">

                {relativeLabel}

              </p>

            )}

          </div>

          <button
            type="button"
            aria-label={
              view === 'month'
                ? 'Next month'
                : 'Next day'
            }
            onClick={() => {

              if (view === 'month') {

                setVisibleMonth(
                  previous => addMonths(previous, 1)
                )

              } else {

                selectDay(
                  addDays(selectedDate, 1)
                )

              }

            }}
            className="rounded-lg border border-app-border p-3 text-brand-secondary"
          >

            <ChevronRight size={20} />

          </button>

        </div>

        {/* DAY VIEW: WEEK STRIP */}

        {view === 'day' && (

          <div className="mt-5 grid grid-cols-7 gap-1">

            {weekDays.map((key, index) => {

              const selected =
                key === selectedDate

              const count =
                jobsByDate.get(key)?.length ?? 0

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${headingFormatter.format(
                    civilDate(key)
                  )}, ${count} appointments`}
                  onClick={() => selectDay(key)}
                  className={`flex min-w-0 flex-col items-center gap-2 rounded-lg px-1 py-3 ${
                    selected

                      ? 'bg-brand-primary text-white'

                      : 'bg-app-background text-app-text'
                  }`}
                >

                  <span className="text-[10px]">

                    {weekdayNames[index]}

                  </span>

                  <span className="text-sm font-bold">

                    {civilDate(key).getUTCDate()}

                  </span>

                  <span className={`h-1.5 w-1.5 rounded-full ${
                    count > 0

                      ? selected

                        ? 'bg-white'

                        : 'bg-brand-secondary'

                      : 'bg-transparent'
                  }`} />

                </button>
              )

            })}

          </div>

        )}

        {/* MONTHLY CALENDAR */}

        {view === 'month' && (

          <div className="mt-5">

            <div className="grid grid-cols-7">

              {weekdayNames.map(day => (

                <div
                  key={day}
                  className="py-2 text-center text-[10px] font-medium text-app-muted"
                >

                  {day}

                </div>

              ))}

            </div>

            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-app-border bg-slate-200">

              {monthDays.map(key => {

                const dayJobs =
                  jobsByDate.get(key) ?? []

                const sameMonth =
                  key.slice(0, 7) ===
                  visibleMonth.slice(0, 7)

                const selected =
                  key === selectedDate

                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`${headingFormatter.format(
                      civilDate(key)
                    )}, ${dayJobs.length} appointments`}
                    onClick={() => selectDay(key)}
                    className={`min-h-20 min-w-0 space-y-1 p-1 text-left sm:min-h-28 sm:p-2 ${
                      selected

                        ? 'bg-blue-50'

                        : sameMonth

                          ? 'bg-white'

                          : 'bg-slate-50'
                    }`}
                  >

                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      key === today

                        ? 'bg-brand-primary text-white'

                        : sameMonth

                          ? 'text-app-text'

                          : 'text-slate-400'
                    }`}>

                      {civilDate(key).getUTCDate()}

                    </span>

                    {dayJobs.slice(0, 2).map(job => (

                      <div
                        key={job.id}
                        title={`${appointmentTime(
                          job.scheduledStart
                        )} ${job.vesselName}`}
                        className={`truncate rounded px-1 py-1 text-[9px] sm:text-[10px] ${jobColor(job.status)}`}
                      >

                        <span className="sm:hidden">

                          {appointmentTime(job.scheduledStart)}

                        </span>

                        <span className="hidden sm:inline">

                          {appointmentTime(job.scheduledStart)}

                          {' '}

                          {job.vesselName}

                        </span>

                      </div>

                    ))}

                    {dayJobs.length > 2 && (

                      <p className="text-[10px] font-medium text-brand-secondary">

                        +{dayJobs.length - 2} more

                      </p>

                    )}

                  </button>
                )

              })}

            </div>

            <p className="mt-3 text-xs text-app-muted">

              Select a date to view its assigned appointments.

            </p>

          </div>

        )}

      </div>

      {/* SELECTED DAY APPOINTMENTS */}

      {view === 'day' && (

        <div className="space-y-3">

          {selectedJobs.length === 0 ? (

            <div className="rounded-xl border border-app-border bg-white p-8 text-center">

              <CalendarDays
                size={32}
                className="mx-auto text-app-muted"
              />

              <h3 className="mt-3 font-semibold text-app-text">

                No Jobs Scheduled

              </h3>

              <p className="mt-2 text-sm text-app-muted">

                You have no appointments assigned for {
                  selectedDate === today

                    ? 'today'

                    : 'this day'
                }.

              </p>

            </div>

          ) : (

            renderAppointments(selectedJobs)

          )}

        </div>

      )}

      <p className="text-xs text-app-muted">

        Calendar displays your available assigned appointment records.

      </p>

    </section>
  )

}