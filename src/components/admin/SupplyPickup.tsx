import { useEffect, useMemo, useState } from 'react'

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Wrench
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ============================================================
// TYPES
// ============================================================

type Employee = {
  id: string
  name: string
  number: string
}

type Location = {
  id: string
  name: string
}

type Asset = {
  id: string
  itemId: string
  name: string
  code: string
  employeeId: string | null
  locationId: string | null
}

type Stock = {
  id: string
  itemId: string
  name: string
  unit: string
  quantity: number | string
  capacity: number | string | null
  employeeId: string | null
  locationId: string | null
}

type Planning = {
  crews: {
    id: string

    employees: Employee[]

    jobs: {
      job: {
        id: string
      }
    }[]

    tools: Asset[]

    materials: {
      itemId: string
      name: string
      unit: string
      quantity: number

      sources: {
        stockId: string
        location: string
        quantity: number
      }[]
    }[]
  }[]

  returns: {
    asset: Asset
    reason: string
  }[]
}

type DraftLine = {
  key: string
  action: 'pickup' | 'return' | 'refill'
  asset?: string
  item: string
  name: string
  employee: string
  quantity: number
  unit: string
  maximum: number
}

type Line = {
  id: string
  action: 'pickup' | 'return' | 'refill'
  name: string
  employee_id: string
  employeeName: string
  assetCode: string | null
  holderEmployeeId: string | null
  unit: string
  planned_quantity: number | string
  actual_quantity: number | string | null
  status: 'pending' | 'completed' | 'skipped' | 'cancelled'
  quantityOnHand: number | string | null
  capacity: number | string | null
  warehouseQuantity: number | string | null
  transferPending: boolean
  note: string | null
}

type Trip = {
  id: string
  lead_employee_id: string
  leadName: string
  locationName: string
  work_date: string
  scheduled_start: string
  scheduled_end: string
  started_at: string | null
  completed_at: string | null
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
  lines: Line[]
}

type PickupData = {
  date: string
  trips: Trip[]
  employees: Employee[]
  locations: Location[]
}

type BaseProps = {
  companyId?: string
  demo?: boolean
}

type AdminProps = BaseProps & {
  date: string
  plan: Planning
  materials: Stock[]
  onUpdated?: () => void
}

// ============================================================
// STYLING
// ============================================================

const panel =
  'rounded-xl border border-app-border bg-white p-4 sm:p-5'

const primary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

const secondary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text disabled:opacity-50'

const input =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text'

const timezone =
  companyConfig.settings.timezone

// ============================================================
// HELPERS
// ============================================================

function today() {

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return `${get('year')}-${get('month')}-${get('day')}`

}

function num(value: unknown) {

  const result = Number(value)

  return Number.isFinite(result)
    ? result
    : 0

}

function round(value: number) {

  return Math.round(value * 1000) / 1000

}

function qty(value: unknown) {

  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 3
  }).format(num(value))

}

function time(value: string) {

  return new Date(value).toLocaleTimeString(
    'en-US',
    {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit'
    }
  )

}

function actionName(action: string) {

  if (action === 'pickup') return 'Collect equipment'
  if (action === 'return') return 'Return equipment'

  return 'Refill material'

}

function tripStatus(status: Trip['status']) {

  switch (status) {

    case 'scheduled':
      return 'Scheduled'

    case 'in_progress':
      return 'At Equipment Box'

    case 'completed':
      return 'Pickup completed'

    default:
      return 'Cancelled'

  }

}

// ============================================================
// SHARED DATABASE CONNECTION
// ============================================================

function usePickupData(
  companyId: string | undefined,
  date: string,
  demo = false
) {

  const [data, setData] =
    useState<PickupData | null>(null)

  const [error, setError] =
    useState('')

  const [busy, setBusy] =
    useState(false)

  const [revision, setRevision] =
    useState(0)

  function refresh() {

    setRevision(previous => previous + 1)

  }

  useEffect(() => {

    if (!companyId || demo || busy) return

    let active = true
    let loading = false

    async function read() {

      if (loading) return

      loading = true

      try {

        const { data, error } = await supabase.rpc(
          'supply_pickup_058',
          {
            c: companyId,
            a: 'read',
            p: {
              date,
              timezone
            }
          }
        )

        if (error) {
          throw new Error(error.message)
        }

        const result = data as PickupData

        if (
          !result ||
          !Array.isArray(result.trips)
        ) {

          throw new Error(
            'Invalid pickup assignment response.'
          )

        }

        if (active) {

          setData(result)
          setError('')

        }

      } catch (err) {

        if (active) {

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load supply pickups.'
          )

        }

      } finally {

        loading = false

      }

    }

    void read()

    const timer = window.setInterval(read, 30000)

    window.addEventListener('focus', read)

    return () => {

      active = false

      window.clearInterval(timer)

      window.removeEventListener('focus', read)

    }

  }, [companyId, date, demo, revision, busy])

  async function perform(
    action: string,
    payload: Record<string, unknown>
  ) {

    if (!companyId || busy || demo) {
      return false
    }

    setBusy(true)
    setError('')

    try {

      const { error } = await supabase.rpc(
        'supply_pickup_058',
        {
          c: companyId,
          a: action,
          p: {
            date,
            timezone,
            ...payload
          }
        }
      )

      if (error) {
        throw new Error(error.message)
      }

      refresh()

      return true

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete supply pickup action.'
      )

      return false

    } finally {

      setBusy(false)

    }

  }

  return {
    data: data?.date === date ? data : null,
    error,
    busy,
    refresh,
    perform
  }

}

// ============================================================
// BUILD CHECKLIST FROM EXISTING DAILY PREPARATION PLAN
// ============================================================

export function buildDraft(
      plan: Planning,
  materials: Stock[],
  location: string,
  scope: string
) {

  const groups = plan.crews.filter(crew =>

    scope === 'all' ||
    crew.id === scope

  )

  const jobs = Array.from(
    new Set(
      groups.flatMap(
        crew => crew.jobs.map(entry => entry.job.id)
      )
    )
  )

  const members = Array.from(

    new Map(

      groups.flatMap(
        crew => crew.employees.map(employee => [
          employee.id,
          employee
        ] as const)
      )

    ).values()

  )

  const memberIds = new Set(
    members.map(employee => employee.id)
  )

  const lines: DraftLine[] = []

  const allocatedAssets = new Set<string>()

  const materialLines =
    new Map<string, DraftLine>()

  const materialRoom =
    new Map<string, number>()

  const warnings: string[] = []

  for (const crew of groups) {

    const recipient = crew.employees[0]

    if (!recipient) continue

    // ========================================================
    // EQUIPMENT PICKUPS
    // ========================================================

    for (const asset of crew.tools) {

      if (
        asset.locationId !== location ||
        allocatedAssets.has(asset.id)
      ) {
        continue
      }

      allocatedAssets.add(asset.id)

      lines.push({
        key: `pickup:${asset.id}`,
        action: 'pickup',
        asset: asset.id,
        item: asset.itemId,
        name: `${asset.name} · ${asset.code}`,
        employee: recipient.id,
        quantity: 1,
        unit: 'each',
        maximum: 1
      })

    }

    // ========================================================
    // MATERIAL PICKUPS
    // ========================================================

    for (const product of crew.materials) {

      let required = round(

        product.sources

          .filter(source =>

            materials.some(stock =>

              stock.id === source.stockId &&

              stock.locationId === location

            )

          )

          .reduce(
            (sum, source) =>
              sum + source.quantity,
            0
          )

      )

      if (required <= 0) continue

      for (const employee of crew.employees) {

        const stock = materials.find(item =>

          item.itemId === product.itemId &&

          item.employeeId === employee.id

        )

        if (
          !stock ||
          stock.capacity === null
        ) {
          continue
        }

        const key =
          `refill:${product.itemId}:${employee.id}`

        const initialRoom = Math.max(
          0,
          num(stock.capacity) -
          num(stock.quantity)
        )

        const room =
          materialRoom.get(key) ??
          initialRoom

        const amount = round(
          Math.min(required, room)
        )

        if (amount <= 0) continue

        materialRoom.set(
          key,
          round(room - amount)
        )

        const existing = materialLines.get(key)

        if (existing) {

          existing.quantity = round(
            existing.quantity + amount
          )

        } else {

          materialLines.set(key, {
            key,
            action: 'refill',
            item: product.itemId,
            name: product.name,
            employee: employee.id,
            quantity: amount,
            unit: product.unit,
            maximum: initialRoom
          })

        }

        required = round(required - amount)

        if (required <= 0) break

      }

      if (required > 0) {

        warnings.push(

          `${product.name}: ${qty(required)} ${product.unit} cannot currently fit into assigned crew containers. Review material assignments.`

        )

      }

    }

  }

  lines.push(...materialLines.values())

  // ==========================================================
  // DAILY RETURN RECOMMENDATIONS
  // ==========================================================

  for (const item of plan.returns) {

    const asset = item.asset

    if (
      !asset.employeeId ||
      !memberIds.has(asset.employeeId)
    ) {
      continue
    }

    lines.push({
      key: `return:${asset.id}`,
      action: 'return',
      asset: asset.id,
      item: asset.itemId,
      name: `${asset.name} · ${asset.code}`,
      employee: asset.employeeId,
      quantity: 1,
      unit: 'each',
      maximum: 1
    })

  }

  return {
    jobs,
    members,
    lines,
    warnings
  }

}

// ============================================================
// SHARED TRIP CARD
// ============================================================

function TripCard({
  trip,
  children
}: {
  trip: Trip
  children?: React.ReactNode
}) {

  const completed = trip.lines.filter(
    line => line.status === 'completed'
  ).length

  const resolved = trip.lines.filter(
    line => line.status !== 'pending'
  ).length

  const progress = trip.lines.length

    ? Math.round(
        resolved / trip.lines.length * 100
      )

    : 0

  return (

    <article className={`${panel} space-y-4`}>

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div>

          <h3 className="flex items-center gap-2 font-semibold text-app-text">

            <Package
              size={21}
              className="text-brand-secondary"
            />

            {trip.locationName}

          </h3>

          <p className="mt-2 text-sm text-app-muted">

            {time(trip.scheduled_start)}

            {' – '}

            {time(trip.scheduled_end)}

          </p>

          <p className="mt-1 text-sm text-app-text">

            Pickup lead: {trip.leadName}

          </p>

        </div>

        <span className={`rounded-full px-3 py-1 text-xs font-medium ${
          trip.status === 'in_progress'

            ? 'bg-green-50 text-green-700'

            : 'bg-app-background text-app-text'

        }`}>

          {tripStatus(trip.status)}

        </span>

      </div>

      <div>

        <div className="flex justify-between gap-3 text-sm">

          <span className="text-app-muted">
            Completed movements
          </span>

          <strong>
            {completed} / {trip.lines.length}
          </strong>

        </div>

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">

          <div
            className="h-full rounded-full bg-brand-secondary"
            style={{
              width: `${progress}%`
            }}
          />

        </div>

      </div>

      {trip.started_at && (

        <p className="flex items-center gap-2 text-sm text-app-muted">

          <Clock size={16} />

          Started {time(trip.started_at)}

          {trip.completed_at
            ? ` · Finished ${time(trip.completed_at)}`
            : ''}

        </p>

      )}

      {children}

    </article>

  )

}

// ============================================================
// ADMINISTRATOR ASSIGNMENT COMPONENT
// ============================================================

export function SupplyPickupAdmin({
  companyId,
  date,
  plan,
  materials,
  demo = false,
  onUpdated
}: AdminProps) {

  const {
    data,
    busy,
    error,
    perform,
    refresh
  } = usePickupData(
    companyId,
    date,
    demo
  )

  const [lead, setLead] =
    useState('')

  const [location, setLocation] =
    useState('')

  const [start, setStart] =
    useState('07:00')

  const [end, setEnd] =
    useState('07:30')

  const [scope, setScope] =
    useState('all')

  const [excluded, setExcluded] =
    useState<string[]>([])

  const [amounts, setAmounts] =
    useState<Record<string, string>>({})

  const [recipients, setRecipients] =
    useState<Record<string, string>>({})

  const draft = useMemo(

    () => buildDraft(
      plan,
      materials,
      location,
      scope
    ),

    [plan, materials, location, scope]

  )

  const selectedLines = draft.lines.filter(

    line => !excluded.includes(line.key)

  )

  function resetSelections() {

    setExcluded([])
    setAmounts({})
    setRecipients({})

  }

  async function assign() {

    if (
      !lead ||
      !location ||
      selectedLines.length === 0
    ) {
      return
    }

    const saved = await perform(
      'create',
      {

        lead,
        location,
        start,
        end,

        jobs: draft.jobs,

        lines: selectedLines.map(line => ({

          action: line.action,

          asset: line.asset ?? null,

          item: line.item,

          employee:
            recipients[line.key] ??
            line.employee,

          quantity:

            line.action === 'refill'

              ? Number(
                  amounts[line.key] ??
                  line.quantity
                )

              : 1

        }))

      }
    )

    if (saved) {

      resetSelections()

      onUpdated?.()

    }

  }

  if (demo || !companyId) return null

  return (

    <section className={`${panel} space-y-5`}>

      <div className="flex items-center justify-between gap-3">

        <div>

          <h3 className="text-lg font-semibold text-app-text">

            Morning Supply Pickup

          </h3>

          <p className="mt-1 text-sm text-app-muted">

            Assign the day's collection and return tasks
            to one pickup lead.

          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          className={secondary}
          disabled={busy}
          aria-label="Refresh pickups"
        >

          <RefreshCw size={18} />

        </button>

      </div>

      {error && (

        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">

          {error}

        </p>

      )}

      {data?.trips.filter(
        trip => trip.status !== 'cancelled'
      ).map(trip => (

        <TripCard
          key={trip.id}
          trip={trip}
        >

          <div className="space-y-2">

            {trip.lines.map(line => (

              <div
                key={line.id}
                className="rounded-lg bg-app-background p-3"
              >

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <strong className="text-sm">

                    {line.name}

                    {line.assetCode
                      ? ` · ${line.assetCode}`
                      : ''}

                  </strong>

                  <span className="text-xs capitalize text-app-muted">
                    {line.status}
                  </span>

                </div>

                <p className="mt-1 text-xs text-app-muted">

                  {actionName(line.action)}

                  {' · '}

                  {line.employeeName}

                  {' · '}

                  {qty(line.planned_quantity)}

                  {' '}

                  {line.unit}

                </p>

                {line.actual_quantity !== null && (

                  <p className="mt-1 text-xs text-green-700">

                    Completed: {qty(line.actual_quantity)}

                    {' '}

                    {line.unit}

                  </p>

                )}

                {line.action === 'pickup' &&
                  line.status === 'completed' &&
                  line.holderEmployeeId !==
                    line.employee_id && (

                  <p className="mt-1 text-xs text-amber-800">

                    Handoff to intended recipient outstanding.

                  </p>

                )}

                {line.note && (

                  <p className="mt-1 text-xs text-amber-800">
                    {line.note}
                  </p>

                )}

              </div>

            ))}

          </div>

          {trip.status === 'scheduled' && (

            <button
              type="button"
              className={secondary}
              disabled={busy}
              onClick={async () => {

                if (!window.confirm(
                  'Cancel this unstarted pickup assignment?'
                )) {
                  return
                }

                if (await perform('cancel', {
                  trip: trip.id
                })) {

                  onUpdated?.()

                }

              }}
            >

              Cancel Assignment

            </button>

          )}

        </TripCard>

      ))}

      <fieldset
        disabled={busy}
        className="space-y-4"
      >

        <div className="grid gap-4 sm:grid-cols-2">

          <label className="text-sm font-medium">

            Supply Pickup Lead

            <select
              value={lead}
              className={input}
              onChange={event =>
                setLead(event.target.value)
              }
            >

              <option value="">
                Select employee
              </option>

              {data?.employees.map(employee => (

                <option
                  key={employee.id}
                  value={employee.id}
                >

                  #{employee.number} · {employee.name}

                </option>

              ))}

            </select>

          </label>

          <label className="text-sm font-medium">

            Equipment Box / Storage Location

            <select
              value={location}
              className={input}
              onChange={event => {

                setLocation(event.target.value)

                resetSelections()

              }}
            >

              <option value="">
                Select storage location
              </option>

              {data?.locations.map(item => (

                <option
                  key={item.id}
                  value={item.id}
                >

                  {item.name}

                </option>

              ))}

            </select>

          </label>

          <label className="text-sm font-medium">

            Scheduled Start

            <input
              type="time"
              value={start}
              className={input}
              onChange={event =>
                setStart(event.target.value)
              }
            />

          </label>

          <label className="text-sm font-medium">

            Scheduled Finish

            <input
              type="time"
              value={end}
              className={input}
              onChange={event =>
                setEnd(event.target.value)
              }
            />

          </label>

        </div>

        <label className="block text-sm font-medium">

          Crew Assignment

          <select
            value={scope}
            className={input}
            onChange={event => {

              setScope(event.target.value)

              resetSelections()

            }}
          >

            <option value="all">
              All scheduled crews
            </option>

            {plan.crews.map(crew => (

              <option
                key={crew.id}
                value={crew.id}
              >

                {crew.employees.map(
                  employee => employee.name
                ).join(' & ') || 'Unassigned'}

              </option>

            ))}

          </select>

        </label>

        {draft.warnings.map(warning => (

          <p
            key={warning}
            className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
          >

            {warning}

          </p>

        ))}

        {location && (

          <div className="space-y-3">

            <h4 className="font-semibold text-app-text">

              Proposed Pickup and Return Checklist

            </h4>

            {draft.lines.length === 0 && (

              <p className="text-sm text-app-muted">

                No proposed collection or return tasks
                for this location.

              </p>

            )}

            {draft.lines.map(line => (

              <article
                key={line.key}
                className="space-y-3 rounded-xl border border-app-border p-4"
              >

                <label className="flex items-center gap-3">

                  <input
                    type="checkbox"
                    checked={
                      !excluded.includes(line.key)
                    }
                    onChange={event => {

                      setExcluded(previous =>

                        event.target.checked

                          ? previous.filter(
                              key => key !== line.key
                            )

                          : [...previous, line.key]

                      )

                    }}
                    className="h-5 w-5 accent-brand-secondary"
                  />

                  <div>

                    <strong className="text-app-text">

                      {line.name}

                    </strong>

                    <p className="text-xs text-app-muted">

                      {actionName(line.action)}

                    </p>

                  </div>

                </label>

                {line.action === 'pickup' ? (

                  <label className="block text-sm font-medium">

                    Intended Recipient

                    <select
                      className={input}
                      value={
                        recipients[line.key] ??
                        line.employee
                      }
                      onChange={event =>

                        setRecipients(previous => ({
                          ...previous,
                          [line.key]: event.target.value
                        }))

                      }
                    >

                      <option value={line.employee}>

                        {draft.members.find(
                          employee =>
                            employee.id === line.employee
                        )?.name}

                        {' · Planned recipient'}

                      </option>

                      {draft.members.filter(

                        employee =>
                          employee.id !== line.employee

                      ).map(employee => (

                        <option
                          key={employee.id}
                          value={employee.id}
                        >

                          {employee.name}

                        </option>

                      ))}

                    </select>

                  </label>

                ) : (

                  <p className="text-sm text-app-muted">

                    Employee: {

                      draft.members.find(
                        employee =>
                          employee.id === line.employee
                      )?.name

                    }

                  </p>

                )}

                {line.action === 'refill' && (

                  <label className="block text-sm font-medium">

                    Approved Refill Amount

                    <input
                      type="number"
                      min="0.001"
                      max={line.maximum}
                      step="0.001"
                      value={
                        amounts[line.key] ??
                        line.quantity
                      }
                      onChange={event =>

                        setAmounts(previous => ({
                          ...previous,
                          [line.key]: event.target.value
                        }))

                      }
                      className={input}
                    />

                    <span className="mt-1 block text-xs text-app-muted">

                      {line.unit}

                      {' · Container space: '}

                      {qty(line.maximum)}

                      {' '}

                      {line.unit}

                    </span>

                  </label>

                )}

              </article>

            ))}

          </div>

        )}

        <button
          type="button"
          disabled={
            busy ||
            !lead ||
            !location ||
            !start ||
            !end ||
            !selectedLines.length
          }
          onClick={() => void assign()}
          className={`${primary} w-full`}
        >

          <CalendarDays size={18} />

          Assign Supply Pickup

        </button>

      </fieldset>

      <p className="text-xs text-app-muted">

        Assignment schedules the work.
        Inventory changes only when the pickup lead
        confirms the physical movement.

      </p>

    </section>

  )

}

// ============================================================
// MATERIAL REFILL CONTROL
// ============================================================

function RefillControl({
  line,
  busy,
  onConfirm
}: {
  line: Line
  busy: boolean
  onConfirm: (amount: number) => void
}) {

  const capacity = num(line.capacity)

  const current = num(line.quantityOnHand)

  const approved = num(line.planned_quantity)

  const maximum = round(

    Math.max(

      0,

      Math.min(
        approved,
        capacity - current,
        num(line.warehouseQuantity)
      )

    )

  )

  const [amount, setAmount] =
    useState(maximum)

  const selected = Math.min(
    amount,
    maximum
  )

  const percentage = capacity > 0

    ? Math.min(
        100,
        current / capacity * 100
      )

    : 0

  return (

    <div className="space-y-3">

      <div>

        <div className="flex justify-between text-sm">

          <span className="text-app-muted">
            Current bottle level
          </span>

          <strong>

            {qty(current)}

            {' / '}

            {qty(capacity)}

            {' '}

            {line.unit}

          </strong>

        </div>

        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">

          <div
            className="h-full rounded-full bg-brand-secondary"
            style={{
              width: `${percentage}%`
            }}
          />

        </div>

      </div>

      {maximum > 0 ? (

        <>

          <div className="grid grid-cols-2 gap-2">

            {[
              ['Quarter', 0.25],
              ['Half', 0.5],
              ['Three-quarters', 0.75],
              ['Full bottle', 1]
            ].map(([label, fraction]) => {

              const target = round(
                capacity * Number(fraction)
              )

              return (

                <button
                  key={String(label)}
                  type="button"
                  disabled={
                    busy ||
                    target <= 0 ||
                    target > maximum
                  }
                  className={secondary}
                  onClick={() => setAmount(target)}
                >

                  {label}

                  {' · '}

                  {qty(target)}

                </button>

              )

            })}

          </div>

          <label className="block text-sm font-medium">

            Amount Being Added

            <input
              type="range"
              min="0"
              max={maximum}
              step="0.001"
              value={selected}
              onChange={event =>
                setAmount(Number(event.target.value))
              }
              className="mt-3 w-full accent-brand-secondary"
            />

          </label>

          <div className="rounded-xl bg-app-background p-3">

            <p className="text-xl font-semibold text-brand-primary">

              +{qty(selected)}

              {' '}

              {line.unit}

            </p>

            <p className="text-xs text-app-muted">

              New bottle level:

              {' '}

              {qty(current + selected)}

              {' '}

              {line.unit}

            </p>

          </div>

          <button
            type="button"
            disabled={busy || selected <= 0}
            onClick={() => {

              if (!window.confirm(

                `Confirm ${qty(selected)} ${line.unit} was physically added to ${line.employeeName}'s assigned container?`

              )) {
                return
              }

              onConfirm(selected)

            }}
            className={`${primary} w-full`}
          >

            Confirm Refill

          </button>

        </>

      ) : (

        <p className="text-sm text-amber-800">

          No refill capacity or available storage inventory.
          Refresh or contact management.

        </p>

      )}

    </div>

  )

}

// ============================================================
// EMPLOYEE PICKUP INTERFACE
// ============================================================

export function SupplyPickupEmployee({
  companyId,
  demo = false,
  onUpdated
}: BaseProps & {
  onUpdated?: () => void
}) {

  const date = today()

  const {
    data,
    busy,
    error,
    perform,
    refresh
  } = usePickupData(
    companyId,
    date,
    demo
  )

  const trips = data?.trips.filter(
    trip => trip.status !== 'cancelled'
  ) ?? []

  async function action(
    name: string,
    payload: Record<string, unknown>
  ) {

    const saved = await perform(name, payload)

    if (saved) {
      onUpdated?.()
    }

  }

  if (demo || !companyId) return null

  if (!trips.length && !error) return null

  return (

    <div className="space-y-4">

      <div className="flex items-center justify-between">

        <h2 className="text-lg font-semibold text-app-text">

          My Supply Pickup

        </h2>

        <button
          type="button"
          onClick={refresh}
          className={secondary}
          disabled={busy}
          aria-label="Refresh pickup"
        >

          <RefreshCw size={18} />

        </button>

      </div>

      {error && (

        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">

          {error}

        </p>

      )}

      {trips.map(trip => (

        <TripCard
          key={trip.id}
          trip={trip}
        >

          {trip.status === 'scheduled' && (

            <button
              type="button"
              disabled={busy}
              className={`${primary} w-full`}
              onClick={() => {

                if (!window.confirm(

                  'Start work at the equipment box? Your paid shift will begin if you are not already clocked in.'

                )) {
                  return
                }

                void action('start', {
                  trip: trip.id
                })

              }}
            >

              <Clock size={18} />

              Start Supply Pickup

            </button>

          )}

          {trip.status === 'in_progress' && (

            <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">

              <CheckCircle2
                size={18}
                className="mb-1"
              />

              Supply pickup activity started.

              Confirm each physical inventory movement
              before completing the checklist.

              <button
                type="button"
                disabled={busy}
                className={`${secondary} mt-3 w-full`}
                onClick={() =>

                  void action('start', {
                    trip: trip.id
                  })

                }
              >

                Verify / Resume Working Shift

              </button>

            </div>

          )}

          {trip.lines.map(line => (

            <article
              key={line.id}
              className="space-y-3 rounded-xl border border-app-border p-4"
            >

              <div className="flex items-start gap-3">

                <div className="rounded-lg bg-app-background p-3 text-brand-secondary">

                  {line.action === 'refill'

                    ? <Package size={21} />

                    : <Wrench size={21} />

                  }

                </div>

                <div>

                  <h4 className="font-semibold text-app-text">

                    {line.name}

                    {line.assetCode
                      ? ` · ${line.assetCode}`
                      : ''}

                  </h4>

                  <p className="text-xs text-app-muted">

                    {actionName(line.action)}

                  </p>

                  <p className="mt-1 text-sm text-app-text">

                    {line.action === 'return'
                      ? 'Return from'
                      : 'For'}

                    {' '}

                    {line.employeeName}

                  </p>

                </div>

              </div>

              {line.status === 'completed' && (

                <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">

                  Completed

                  {' · '}

                  {qty(line.actual_quantity)}

                  {' '}

                  {line.unit}

                </div>

              )}

              {line.status === 'skipped' && (

                <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

                  Skipped: {line.note}

                </div>

              )}

              {trip.status === 'in_progress' &&
                line.status === 'pending' && (

                <>

                  {line.action === 'refill' ? (

                    <RefillControl
                      key={`${line.id}:${line.quantityOnHand}:${line.warehouseQuantity}`}
                      line={line}
                      busy={busy}
                      onConfirm={amount =>

                        void action('confirm', {

                          trip: trip.id,

                          line: line.id,

                          confirmed: true,

                          quantity: amount,

                          expected_quantity:
                            line.quantityOnHand

                        })

                      }
                    />

                  ) : (

                    <button
                      type="button"
                      className={`${primary} w-full`}
                      disabled={busy}
                      onClick={() => {

                        const message =

                          line.action === 'return'

                            ? `Confirm you have physically returned ${line.name} ${line.assetCode ?? ''} to storage on behalf of ${line.employeeName}, and its recorded condition is correct?`

                            : `Confirm you have physically collected ${line.name} ${line.assetCode ?? ''}? It will be assigned to your custody until handed over.`

                        if (!window.confirm(message)) return

                        void action('confirm', {

                          trip: trip.id,

                          line: line.id,

                          confirmed: true

                        })

                      }}
                    >

                      {line.action === 'return'

                        ? 'Confirm Return'

                        : 'Confirm Collection'}

                    </button>

                  )}

                  <button
                    type="button"
                    disabled={busy}
                    className={`${secondary} w-full`}
                    onClick={() => {

                      const note = window.prompt(

                        'Why could this task not be completed?'

                      )

                      if (!note?.trim()) return

                      void action('skip', {

                        trip: trip.id,

                        line: line.id,

                        note: note.trim()

                      })

                    }}
                  >

                    Unable to Complete

                  </button>

                </>

              )}

              {/* Existing equipment transfer workflow */}

              {line.status === 'completed' &&
                line.action === 'pickup' &&
                line.employee_id !==
                  trip.lead_employee_id &&
                line.holderEmployeeId !==
                  line.employee_id && (

                <div className="space-y-2 rounded-lg bg-app-background p-3">

                  <p className="text-sm text-app-muted">

                    Handoff to {line.employeeName}

                  </p>

                  {line.transferPending ? (

                    <p className="text-sm text-amber-800">

                      Awaiting recipient acceptance
                      in My Equipment.

                    </p>

                  ) : (

                    <button
                      type="button"
                      className={`${secondary} w-full`}
                      disabled={
                        busy ||
                        line.holderEmployeeId !==
                          trip.lead_employee_id
                      }
                      onClick={() =>

                        void action('handoff', {

                          trip: trip.id,

                          line: line.id

                        })

                      }
                    >

                      Send Equipment Handoff

                    </button>

                  )}

                </div>

              )}

            </article>

          ))}

          {trip.status === 'in_progress' && (

            <button
              type="button"
              className={`${primary} w-full`}
              disabled={
                busy ||
                trip.lines.some(
                  line => line.status === 'pending'
                )
              }
              onClick={() => {

                if (!window.confirm(

                  'Finish the equipment box activity? Your paid shift will continue.'

                )) {
                  return
                }

                void action('finish', {
                  trip: trip.id
                })

              }}
            >

              <CheckCircle2 size={19} />

              Finish Supply Pickup

            </button>

          )}

          {trip.status === 'completed' && (

            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">

              Equipment box activity completed.
              Ending the pickup does not end your paid shift.

            </p>

          )}

        </TripCard>

      ))}

    </div>

  )

}

// ============================================================
// MANAGEMENT SCHEDULE DISPLAY
// ============================================================

export function SupplyPickupSchedule({
  companyId,
  date,
  demo = false
}: BaseProps & {
  date: string
}) {

  const {
    data,
    error,
    refresh
  } = usePickupData(
    companyId,
    date,
    demo
  )

  if (demo || !companyId) return null

  const trips = data?.trips.filter(
    trip => trip.status !== 'cancelled'
  ) ?? []

  if (!trips.length && !error) return null

  return (

    <section className="space-y-3">

      <div className="flex items-center justify-between">

        <h3 className="text-lg font-semibold text-app-text">

          Scheduled Equipment Box Activities

        </h3>

        <button
          type="button"
          className={secondary}
          onClick={refresh}
        >

          <RefreshCw size={16} />

        </button>

      </div>

      {error && (

        <p className="text-sm text-red-700">

          {error}

        </p>

      )}

      {trips.map(trip => (

        <TripCard
          key={trip.id}
          trip={trip}
        />

      ))}

    </section>

  )

}