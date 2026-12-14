import { useEffect, useRef, useState } from 'react'
import EmployeeJobEquipment from './EmployeeJobEquipment'

import type { ReactNode } from 'react'

import {
  Clock,
  Wallet,
  Star,
  Ship,
  RefreshCw,
  CheckCircle2
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

import type {
  EmployeeJob
} from '../../services/employeePortalService'

// ==========================================
// TYPES
// ==========================================

type Entry = {
  id: string
  jobId: string | null
  shiftId: string | null
  entryType: 'shift' | 'paid_break' | 'unpaid_meal' | 'vessel'
  startedAt: string
  endedAt: string | null
  hourlyRateCents: number | null
}

type Feedback = {
  jobId: string
  jobNumber: number
  vesselName: string
  serviceName: string
  serviceRating: number | null
  crewRating: number | null
  tipPreferenceCents: number | null
  feedbackSubmittedAt: string | null
  tipSelectedAt: string | null
}

type TaskCheck = {
  taskKey: string
  checkedAt: string
  checkedBy: string
}

type OperationsData = {
  serverNow: string
  weekStart: string
  hourlyRateCents: number | null
  entries: Entry[]
  feedback: Feedback[]
  checks: TaskCheck[]
}

type Snapshot = {
  data: OperationsData
  receivedAt: number
}

type Props = {
  companyId?: string
  demo?: boolean
  job?: EmployeeJob
  schedule?: ReactNode
}

// ==========================================
// CHECKLIST TEMPLATE
// ==========================================

const tasks = [

  {
    key: 'site_safety',
    label: 'Arrival and site safety',
    description:
      'Check the work area, dock, weather and safe access.'
  },

  {
    key: 'confirm_scope',
    label: 'Confirm service requirements',
    description:
      'Review the booked service and customer instructions.'
  },

  {
    key: 'before_inspection',
    label: 'Inspect vessel before service',
    description:
      'Identify existing damage and condition concerns.'
  },

  {
    key: 'service_work',
    label: 'Complete scheduled service',
    description:
      'Perform the work included in the booked service.'
  },

  {
    key: 'final_inspection',
    label: 'Inspect completed work',
    description:
      'Check service quality and identify remaining issues.'
  },

  {
    key: 'secure_vessel',
    label: 'Secure vessel and service location',
    description:
      'Return equipment, secure the boat and follow departure instructions.'
  }

]

// ==========================================
// STYLING
// ==========================================

const panel =
  'space-y-4 rounded-xl border border-app-border bg-white p-5'

const primary =
  'w-full rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

const secondary =
  'w-full rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text disabled:opacity-50'

// ==========================================
// FORMATTING
// ==========================================

function money(cents: number) {

  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD'
  })

}

function duration(milliseconds: number) {

  const seconds = Math.max(
    0,
    Math.floor(milliseconds / 1000)
  )

  const hours = Math.floor(seconds / 3600)

  const minutes = Math.floor((seconds % 3600) / 60)

  const remainder = seconds % 60

  return [

    hours,

    minutes,

    remainder

  ].map(value =>

    String(value).padStart(2, '0')

  ).join(':')

}

function dateTime(value: string) {

  return new Date(value).toLocaleString('en-US', {

    timeZone: 'America/New_York',

    month: 'short',

    day: 'numeric',

    hour: 'numeric',

    minute: '2-digit'

  })

}

function overlap(

  start: number,

  end: number,

  windowStart: number,

  windowEnd: number

) {

  return Math.max(

    0,

    Math.min(end, windowEnd) -

    Math.max(start, windowStart)

  )

}

// ==========================================
// WORKING TIME CALCULATIONS
// ==========================================

function paidDuration(

  shift: Entry,

  entries: Entry[],

  now: number,

  windowStart: number

) {

  const start = Math.max(

    Date.parse(shift.startedAt),

    windowStart

  )

  const end = shift.endedAt

    ? Date.parse(shift.endedAt)

    : now

  const elapsed = Math.max(0, end - start)

  const mealTime = entries

    .filter(entry =>

      entry.shiftId === shift.id &&

      entry.entryType === 'unpaid_meal'

    )

    .reduce((total, entry) =>

      total + overlap(

        Date.parse(entry.startedAt),

        entry.endedAt

          ? Date.parse(entry.endedAt)

          : now,

        start,

        end

      ),

      0

    )

  return Math.max(0, elapsed - mealTime)

}

// ==========================================
// MAIN EMPLOYEE OPERATIONS
// ==========================================

export default function EmployeeOperations({
  companyId,
  demo = false,
  job,
  schedule
}: Props) {

  const [snapshot, setSnapshot] =
    useState<Snapshot | null>(null)

  const [now, setNow] =
    useState(() => Date.now())

  const [revision, setRevision] =
    useState(0)

  const [busy, setBusy] =
    useState(false)

  const [loading, setLoading] =
    useState(!demo)

  const [error, setError] =
    useState('')

  const lock = useRef(false)

  const mounted = useRef(false)

  const jobId = job?.id ?? null

  // ========================================
  // LIVE TIMER DISPLAY
  // ========================================

  useEffect(() => {

    mounted.current = true

    const timer = window.setInterval(() => {

      setNow(Date.now())

    }, 1000)

    return () => {

      mounted.current = false

      window.clearInterval(timer)

    }

  }, [])

  // ========================================
  // LOAD SERVER RECORDS
  // ========================================

  useEffect(() => {

    if (demo) return

    if (!companyId) {

      setError('No company account is available.')

      setLoading(false)

      return

    }

    let active = true

    async function load() {

      try {

        const { data, error } = await supabase.rpc(

          'employee_operations',

          {

            p_company_id: companyId,

            p_action: 'read',

            p_job_id: jobId

          }

        )

        if (error) throw error

        if (!data) {

          throw new Error(
            'Employee operations are unavailable.'
          )

        }

        if (active) {

          setSnapshot({

            data: data as OperationsData,

            receivedAt: Date.now()

          })

          setNow(Date.now())

          setError('')

        }

      } catch (error) {

        if (active) {

          setSnapshot(null)

          setError(

            (error as { message?: string })?.message ||

            'Unable to load employee operations.'

          )

        }

      } finally {

        if (active) setLoading(false)

      }

    }

    void load()

    return () => {
      active = false
    }

  }, [companyId, demo, jobId, revision])

  // ========================================
  // EXECUTE CLOCK OR CHECKLIST ACTION
  // ========================================

  async function perform(
    action: string,
    taskKey: string | null = null
  ) {

    if (

      demo ||

      !companyId ||

      !snapshot ||

      loading ||

      lock.current ||

      error

    ) return

    lock.current = true

    setBusy(true)

    try {

      const { data, error } = await supabase.rpc(

        'employee_operations',

        {

          p_company_id: companyId,

          p_action: action,

          p_job_id: jobId,

          p_task_key: taskKey

        }

      )

      if (error) throw error

      if (!data) {

        throw new Error(
          'Unable to verify the operation.'
        )

      }

      if (!mounted.current) return

      setSnapshot({

        data: data as OperationsData,

        receivedAt: Date.now()

      })

      setNow(Date.now())

    } catch (error) {

      if (mounted.current) {

        setError(

          (error as { message?: string })?.message ||

          'Unable to complete the operation.'

        )

      }

    } finally {

      lock.current = false

      if (mounted.current) {

        setBusy(false)

      }

    }

  }

  function refresh() {

    if (busy || loading) return

    setLoading(true)

    setError('')

    setRevision(value => value + 1)

  }

  // ========================================
  // PUBLIC DEMONSTRATION
  // ========================================

  if (demo) {

    return (
      <div className="space-y-5">

        <section className={panel}>

          <h2 className="font-bold text-app-text">

            {job
              ? 'Job Time Clock'
              : 'Daily Time Clock'}

          </h2>

          <p className="text-center text-4xl font-bold tabular-nums text-brand-primary">

            00:00:00

          </p>

          <button
            type="button"
            disabled
            className={primary}
          >

            {job
              ? 'Job Clock In'
              : 'Daily Clock In'}

          </button>

          <p className="text-sm text-app-muted">

            Sign in to an employee account to record time.

          </p>

          {job && tasks.map(task => (

            <div
              key={task.key}
              className="flex items-center gap-3 text-sm text-app-muted"
            >

              <input type="checkbox" disabled />

              {task.label}

            </div>

          ))}

        </section>

        {schedule}

      </div>
    )

  }

  // ========================================
  // LOADING AND ERROR STATES
  // ========================================

  if (loading || !snapshot || error) {

    return (
      <div className="space-y-5">

        <section className={panel}>

          <h2 className="font-bold text-app-text">

            {job
              ? 'Job Time Clock'
              : 'Daily Time Clock'}

          </h2>

          <p
            role={error ? 'alert' : 'status'}
            className={`text-sm ${
              error
                ? 'text-red-700'
                : 'text-app-muted'
            }`}
          >

            {loading

              ? 'Loading employee records...'

              : error || 'Employee records unavailable.'}

          </p>

          {!loading && (

            <button
              type="button"
              onClick={refresh}
              className={secondary}
            >

              Refresh Records

            </button>

          )}

        </section>

        {schedule}

      </div>
    )

  }

  // ========================================
  // CALCULATE CURRENT WORKING TIME
  // ========================================

  const data = snapshot.data

  const serverNow =

    Date.parse(data.serverNow) +

    Math.max(0, now - snapshot.receivedAt)

  const entries = data.entries

  const shift = entries.find(

    entry =>

      entry.entryType === 'shift' &&

      entry.endedAt === null

  )

  const activity = entries.find(

    entry =>

      entry.entryType !== 'shift' &&

      entry.endedAt === null

  )

  const weekStart = Date.parse(data.weekStart)

  const shifts = entries.filter(

    entry => entry.entryType === 'shift'

  )

  let weeklyHours = 0

  let estimatedPayCents = 0

  let unpricedHours = 0

  for (const entry of shifts) {

    const hours = paidDuration(

      entry,

      entries,

      serverNow,

      weekStart

    ) / 3600000

    weeklyHours += hours

    if (entry.hourlyRateCents === null) {

      unpricedHours += hours

    } else {

      estimatedPayCents +=

        hours * entry.hourlyRateCents

    }

  }

  const crewRatings = data.feedback

    .map(item => item.crewRating)

    .filter(
      (value): value is number => value !== null
    )

  const serviceRatings = data.feedback

    .map(item => item.serviceRating)

    .filter(
      (value): value is number => value !== null
    )

  function average(ratings: number[]) {

    return ratings.length

      ? (

          ratings.reduce(
            (sum, value) => sum + value,
            0
          ) / ratings.length

        ).toFixed(1)

      : 'Not rated'

  }

  // ========================================
  // JOB MODE: VESSEL CLOCK AND CHECKLIST
  // ========================================

  if (job) {

    const activeOnThisVessel =

      activity?.entryType === 'vessel' &&

      activity.jobId === job.id

    const vesselEntries = entries.filter(

      entry =>

        entry.entryType === 'vessel' &&

        entry.jobId === job.id

    )

    const vesselTime = vesselEntries.reduce(

      (total, entry) =>

        total + Math.max(

          0,

          (

            entry.endedAt

              ? Date.parse(entry.endedAt)

              : serverNow

          ) - Date.parse(entry.startedAt)

        ),

      0

    )

    const canStart =

      Boolean(shift) &&

      !activity &&

      ['arrived', 'in_progress'].includes(job.status)

    const canEditChecklist = [

      'arrived',

      'in_progress',

      'paused'

    ].includes(job.status)

    const completed = data.checks.length

    const jobFeedback = data.feedback.find(
      item => item.jobId === job.id
    )

    return (
      <div className="space-y-5">

        {/* INDIVIDUAL VESSEL TIME */}

        <section className={panel}>

          <h2 className="flex items-center gap-2 font-bold text-app-text">

            <Ship
              size={21}
              className="text-brand-secondary"
            />

            Job Time Clock

          </h2>

          <p className="text-center text-4xl font-bold tabular-nums text-brand-primary">

            {duration(vesselTime)}

          </p>

          <p className="text-center text-xs text-app-muted">

            {activeOnThisVessel

              ? 'Job clock running'

              : 'Individual job time recorded'}

          </p>

          {activeOnThisVessel ? (

            <button
              type="button"
              disabled={busy}
              onClick={() => void perform('end_vessel')}
              className={primary}
            >

              Job Clock Out

            </button>

          ) : (

            <button
              type="button"
              disabled={!canStart || busy}
              onClick={() => void perform('start_vessel')}
              className={primary}
            >

              Job Clock In

            </button>

          )}

          {!shift && (

            <p className="text-xs text-app-muted">

              Use Daily Clock In on the Home tab first.

            </p>

          )}

          {activity && !activeOnThisVessel && (

            <p className="text-xs text-app-muted">

              End your other vessel clock or break first.

            </p>

          )}

          <p className="text-xs text-app-muted">

            This tracks labor on this vessel.
            It is not added to daily payroll hours.

          </p>

        </section>

        <EmployeeJobEquipment
  key={`equipment-${companyId ?? 'demo'}:${job.id}`}
  companyId={companyId}
  jobId={job.id}
  demo={demo}
/>

{/* SHARED JOB CHECKLIST */}

        {/* SHARED JOB CHECKLIST */}

        <section className={panel}>

          <div className="flex items-center justify-between gap-3">

            <h2 className="font-bold text-app-text">

              Service Checklist

            </h2>

            <button
              type="button"
              disabled={busy}
              onClick={refresh}
              className="text-brand-secondary"
              aria-label="Refresh checklist"
            >

              <RefreshCw size={19} />

            </button>

          </div>

          <div className="h-2 overflow-hidden rounded-full bg-slate-200">

            <div
              className="h-full bg-brand-secondary"
              style={{
                width: `${completed / tasks.length * 100}%`
              }}
            />

          </div>

          <p className="text-xs text-app-muted">

            {completed} of {tasks.length} tasks completed

          </p>

          {tasks.map(task => {

            const checked = data.checks.find(

              item => item.taskKey === task.key

            )

            return (
              <label
                key={task.key}
                className="flex items-start gap-3 rounded-lg border border-app-border p-4"
              >

                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  disabled={busy || !canEditChecklist}
                  onChange={() => void perform(

                    checked
                      ? 'uncheck_task'
                      : 'check_task',

                    task.key

                  )}
                  className="mt-1 h-5 w-5 shrink-0 accent-brand-secondary"
                />

                <div>

                  <p className="text-sm font-semibold text-app-text">

                    {task.label}

                  </p>

                  <p className="mt-1 text-xs leading-relaxed text-app-muted">

                    {task.description}

                  </p>

                  {checked && (

                    <p className="mt-2 text-xs text-green-700">

                      {checked.checkedBy}

                      {' | '}

                      {dateTime(checked.checkedAt)}

                    </p>

                  )}

                </div>

              </label>
            )

          })}

          <p className="text-xs leading-relaxed text-app-muted">

            Shared crew checklist. These are manual
            confirmations, not uploaded photos,
            condition survey records or automated inspections.

          </p>

        </section>

        {/* COMPLETED JOB FEEDBACK */}

        {job.status === 'completed' && (

          <section className={panel}>

            <h2 className="font-bold text-app-text">

              Customer Feedback

            </h2>

            <p className="text-sm text-app-muted">

              Service: {
                jobFeedback?.serviceRating == null
                  ? 'Awaiting rating'
                  : `${jobFeedback.serviceRating} / 5`
              }

            </p>

            <p className="text-sm text-app-muted">

              Crew: {
                jobFeedback?.crewRating == null
                  ? 'Not rated'
                  : `${jobFeedback.crewRating} / 5`
              }

            </p>

            <p className="text-sm text-app-muted">

              Crew tip preference: {

                jobFeedback?.tipPreferenceCents == null

                  ? 'Not selected'

                  : jobFeedback.tipPreferenceCents === 0

                    ? 'No tip'

                    : `${money(jobFeedback.tipPreferenceCents)} (unpaid)`

              }

            </p>

          </section>

        )}

      </div>
    )

  }

  // ========================================
  // HOME MODE: DAILY TIME AND EARNINGS
  // ========================================

  return (
    <div className="space-y-5">

      {/* DAILY CLOCK */}

      <section className={panel}>

        <div className="flex items-center justify-between">

          <h2 className="flex items-center gap-2 font-bold text-app-text">

            <Clock
              size={21}
              className="text-brand-secondary"
            />

            Daily Time Clock

          </h2>

          <button
            type="button"
            disabled={busy}
            onClick={refresh}
            aria-label="Refresh employee time"
            className="text-brand-secondary"
          >

            <RefreshCw size={19} />

          </button>

        </div>

        <p className="text-center text-4xl font-bold tabular-nums text-brand-primary">

          {shift

            ? duration(
                paidDuration(
                  shift,
                  entries,
                  serverNow,
                  Date.parse(shift.startedAt)
                )
              )

            : '00:00:00'}

        </p>

        <p className="text-center text-sm text-app-muted">

          {!shift

            ? 'Clocked Out'

            : activity?.entryType === 'paid_break'

              ? 'On Paid Break'

              : activity?.entryType === 'unpaid_meal'

                ? 'On Unpaid Meal Break'

                : activity?.entryType === 'vessel'

                  ? 'Working on Vessel'

                  : 'Clocked In'}

        </p>

        {!shift ? (

          <button
            type="button"
            disabled={busy}
            onClick={() => void perform('clock_in')}
            className={primary}
          >

            Daily Clock In

          </button>

        ) : activity ? (

          <button
            type="button"
            disabled={busy}
            onClick={() => void perform(

              activity.entryType === 'vessel'

                ? 'end_vessel'

                : 'end_break'

            )}
            className={primary}
          >

            {activity.entryType === 'vessel'

              ? 'Job Clock Out (Active Job)'

              : 'End Break'}

          </button>

        ) : (

          <>

            <div className="grid grid-cols-2 gap-2">

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void perform('start_paid_break')
                }
                className={secondary}
              >

                Paid Break

              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {

                  if (window.confirm(

                    'Start an unpaid meal break? Only use this when you are completely relieved of work duties.'

                  )) {

                    void perform('start_unpaid_meal')

                  }

                }}
                className={secondary}
              >

                Unpaid Meal

              </button>

            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void perform('clock_out')}
              className={primary}
            >

              Daily Clock Out

            </button>

          </>

        )}

        {shift && (

          <p className="text-xs text-app-muted">

            Shift began {dateTime(shift.startedAt)}

          </p>

        )}

        {activity && (

          <p className="text-xs text-app-muted">

            Current activity: {

              duration(
                serverNow -
                Date.parse(activity.startedAt)
              )

            }

          </p>

        )}

        {busy && (

          <p role="status" className="text-xs text-app-muted">

            Saving time record...

          </p>

        )}

      </section>

      {/* DAILY SCHEDULE */}

      {schedule}

      {/* EARNINGS */}

      <section className={panel}>

        <h2 className="flex items-center gap-2 font-bold text-app-text">

          <Wallet
            size={21}
            className="text-brand-secondary"
          />

          My Earnings

        </h2>

        <div className="grid grid-cols-2 gap-3">

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs text-app-muted">

              Hours This Week

            </p>

            <p className="mt-2 text-2xl font-bold text-brand-primary">

              {weeklyHours.toFixed(2)}

            </p>

          </div>

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs text-app-muted">

              Est. Base Wages

            </p>

            <p className="mt-2 text-2xl font-bold text-brand-primary">

              {unpricedHours > 0

                ? 'Incomplete'

                : money(Math.round(estimatedPayCents))}

            </p>

          </div>

        </div>

        <p className="text-sm text-app-text">

          Current hourly rate: {

            data.hourlyRateCents === null

              ? 'Not configured'

              : `${money(data.hourlyRateCents)} / hr`

          }

        </p>

        {unpricedHours > 0 && (

          <p className="text-sm text-amber-700">

            {unpricedHours.toFixed(2)} hours have no
            recorded pay rate. Management review is required.

          </p>

        )}

        <p className="text-xs leading-relaxed text-app-muted">

          Week starting {dateTime(data.weekStart)}.
          Straight-time gross wage estimate, not approved
          payroll or take-home pay. Overtime and deductions
          are not included.

        </p>

        <div className="border-t border-app-border pt-3">

          <p className="text-sm font-semibold text-app-text">

            Paid Tips & Commissions

          </p>

          <p className="mt-1 text-sm text-app-muted">

            Payment and distribution records are not connected.

          </p>

        </div>

      </section>

      {/* CUSTOMER RATINGS */}

      <section className={panel}>

        <h2 className="flex items-center gap-2 font-bold text-app-text">

          <Star
            size={21}
            className="text-amber-500"
          />

          Customer Ratings

        </h2>

        <div className="grid grid-cols-2 gap-3">

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs text-app-muted">

              Service Rating

            </p>

            <p className="mt-2 text-xl font-bold text-brand-primary">

              {average(serviceRatings)}

            </p>

            <p className="text-xs text-app-muted">

              {serviceRatings.length} ratings

            </p>

          </div>

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs text-app-muted">

              Crew Rating

            </p>

            <p className="mt-2 text-xl font-bold text-brand-primary">

              {average(crewRatings)}

            </p>

            <p className="text-xs text-app-muted">

              {crewRatings.length} ratings

            </p>

          </div>

        </div>

        <p className="text-xs text-app-muted">

          Ratings reflect services performed by your
          assigned crew, not an individual performance score.

        </p>

        {data.feedback.length === 0 && (

          <p className="text-sm text-app-muted">

            No completed appointments yet.

          </p>

        )}

        {data.feedback.slice(0, 10).map(item => (

          <article
            key={item.jobId}
            className="space-y-2 rounded-lg border border-app-border p-4"
          >

            <p className="text-xs text-app-muted">

              JOB #{item.jobNumber}

            </p>

            <h3 className="font-semibold text-app-text">

              {item.vesselName}

            </h3>

            <p className="text-xs text-app-muted">

              {item.serviceName}

            </p>

            <p className="text-sm text-app-text">

              Service: {

                item.serviceRating === null

                  ? 'Awaiting rating'

                  : `${item.serviceRating} / 5`

              }

            </p>

            <p className="text-sm text-app-text">

              Crew: {

                item.crewRating === null

                  ? 'Not rated'

                  : `${item.crewRating} / 5`

              }

            </p>

            <p className="text-sm font-medium text-brand-primary">

              Crew tip: {

                item.tipPreferenceCents === null

                  ? 'Not selected'

                  : item.tipPreferenceCents === 0

                    ? 'No tip'

                    : `${money(item.tipPreferenceCents)} (unpaid)`

              }

            </p>

          </article>

        ))}

        <p className="text-xs text-app-muted">

          Ratings use up to 100 recent assigned completed
          appointments. Tip preferences are crew-wide,
          not amounts owed to individual employees.

        </p>

      </section>

      {/* RECENT TIME RECORDS */}

      <section className={panel}>

        <h2 className="flex items-center gap-2 font-bold text-app-text">

          <CheckCircle2
            size={21}
            className="text-brand-secondary"
          />

          Recent Shifts

        </h2>

        {shifts.length === 0 && (

          <p className="text-sm text-app-muted">

            No shifts recorded this week.

          </p>

        )}

        {[...shifts].reverse().map(entry => (

          <div
            key={entry.id}
            className="border-b border-app-border pb-3 last:border-b-0"
          >

            <p className="text-sm font-semibold text-app-text">

              {dateTime(entry.startedAt)}

            </p>

            <p className="mt-1 text-xs text-app-muted">

              {entry.endedAt

                ? `Clocked out ${dateTime(entry.endedAt)}`

                : 'Currently clocked in'}

            </p>

            <p className="mt-1 text-sm text-brand-primary">

              {

                duration(

                  paidDuration(

                    entry,

                    entries,

                    serverNow,

                    weekStart

                  )

                )

              } counted this week

            </p>

          </div>

        ))}

      </section>

    </div>
  )

}
