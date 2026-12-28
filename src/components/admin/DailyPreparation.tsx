import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { SupplyPickupAdmin } from './SupplyPickup'
import {
  ArrowDown,
  ArrowUp,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  LoaderCircle,
  Package,
  RefreshCw,
  Users,
  Wrench
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ============================================================
// TYPES
// ============================================================

type CrewMember = {
  id: string
  name: string
  number: string
  role: string
  active: boolean
}

type Requirement = {
  id: string
  itemId: string
  name: string
  type: 'tool' | 'consumable'
  quantity: number | string | null
  unit: string | null
  inventoryUnit: string | null
  required: boolean
  active: boolean
  instructions: string | null
  used: number | string
}

type Job = {
  id: string
  number: number
  service: string
  status: string
  start: string
  end: string
  durationKnown: boolean
  templateId: string | null
  configured: boolean
  crew: CrewMember[]
  requirements: Requirement[]
}

type Asset = {
  id: string
  itemId: string
  name: string
  code: string
  condition: string
  employeeId: string | null
  employeeName: string | null
  locationId: string | null
  locationName: string | null
  keep: boolean
  reserved: boolean
  usable: boolean
}

type Material = {
  id: string
  itemId: string
  name: string
  unit: string
  quantity: number | string
  capacity: number | string | null
  employeeId: string | null
  employeeName: string | null
  locationId: string | null
  locationName: string | null
}

type Snapshot = {
  date: string
  generatedAt: string
  jobs: Job[]
  assets: Asset[]
  materials: Material[]
}

type Interval = {
  start: number
  end: number
}

type MaterialPickup = {
  itemId: string
  name: string
  unit: string
  quantity: number
  available: number
  missing: number

  sources: {
    stockId: string
    location: string
    quantity: number
  }[]
}

type ResultLine = {
  id: string
  name: string
  unit: string
  required: number
  held: number
  pickup: number
  missing: number
  optional: boolean
  review: string | null
  assets: Asset[]
}

type PlannedJob = {
  job: Job
  lines: ResultLine[]
  unused: string[]
}

type CrewPlan = {
  id: string
  employees: CrewMember[]
  jobs: PlannedJob[]
  tools: Asset[]
  materials: MaterialPickup[]
}

type ReturnItem = {
  asset: Asset
  reason: string
}

type DailyPlan = {
  crews: CrewPlan[]
  returns: ReturnItem[]
  kept: ReturnItem[]
  review: ReturnItem[]
}

type Props = {
  companyId?: string
  demo?: boolean
}

// ============================================================
// STYLING
// ============================================================

const panel =
  'rounded-xl border border-app-border bg-white p-4 sm:p-5'

const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-2 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const timezone =
  companyConfig.settings.timezone

// ============================================================
// HELPERS
// ============================================================

function today() {

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

}

function number(value: unknown) {

  const parsed = Number(value)

  return Number.isFinite(parsed)
    ? parsed
    : 0

}

function quantity(value: number) {

  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 3
  }).format(value)

}

function round(value: number) {

  return Math.round(value * 1000) / 1000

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

function overlaps(
  first: Interval,
  second: Interval
) {

  return (
    first.start < second.end &&
    second.start < first.end
  )

}

function crewKey(job: Job) {

  const employees = job.crew
    .filter(employee => employee.active)
    .map(employee => employee.id)
    .sort()

  return employees.length

    ? employees.join(':')

    : `unassigned:${job.id}`

}

function validateSnapshot(
  data: unknown
): Snapshot {

  const result = data as Snapshot

  if (
    !result ||
    !Array.isArray(result.jobs) ||
    !Array.isArray(result.assets) ||
    !Array.isArray(result.materials)
  ) {

    throw new Error(
      'Invalid daily preparation response.'
    )

  }

  return result

}

// ============================================================
// BUILD DAILY PREPARATION PLAN
// ============================================================

export function buildPlan(
      data: Snapshot
): DailyPlan {

  const crews =
    new Map<string, CrewPlan>()

  // Existing physical assets can be reused
  // between consecutive appointments.

  const assetUsage =
    new Map<string, Interval[]>()

  // Storage equipment suggested for one crew
  // must not be promised to another crew.

  const proposedPickup =
    new Map<string, string>()

  // Track material availability throughout the day.
  // The same held quantity cannot cover multiple jobs.

  const remaining =
    new Map<string, number>(
      data.materials.map(item => [
        item.id,
        number(item.quantity)
      ])
    )

  const jobs = [...data.jobs].sort(
    (a, b) =>
      Date.parse(a.start) - Date.parse(b.start)
  )

  // ==========================================================
  // CALCULATE EACH APPOINTMENT
  // ==========================================================

  for (const job of jobs) {

    const members =
      job.crew.filter(employee => employee.active)

    const employeeIds =
      new Set(members.map(employee => employee.id))

    const key = crewKey(job)

    let crew = crews.get(key)

    if (!crew) {

      crew = {
        id: key,
        employees: members,
        jobs: [],
        tools: [],
        materials: []
      }

      crews.set(key, crew)

    }

    const result: PlannedJob = {
      job,
      lines: [],
      unused: []
    }

    crew.jobs.push(result)

    const window: Interval = {
      start: Date.parse(job.start),
      end: Date.parse(job.end)
    }

    const neededIds = new Set(
      job.requirements.map(item => item.itemId)
    )

    // ========================================================
    // EQUIPMENT AND MATERIALS NOT NEEDED FOR THIS JOB
    // ========================================================

    if (job.configured) {

      const unusedTools = data.assets

        .filter(asset =>
          asset.employeeId !== null &&
          employeeIds.has(asset.employeeId) &&
          !neededIds.has(asset.itemId)
        )

        .map(asset =>
          `${asset.name} · ${asset.code}`
        )

      const unusedMaterials = data.materials

        .filter(material =>
          material.employeeId !== null &&
          employeeIds.has(material.employeeId) &&
          number(material.quantity) > 0 &&
          !neededIds.has(material.itemId)
        )

        .map(material =>
          `${material.name} · ${
            quantity(number(material.quantity))
          } ${material.unit}`
        )

      result.unused = [
        ...unusedTools,
        ...unusedMaterials
      ]

    }

    if (!job.configured) {
      continue
    }

    // ========================================================
    // PROCESS SERVICE REQUIREMENTS
    // ========================================================

    for (const requirement of job.requirements) {

      const isTool =
        requirement.type === 'tool'

      const desired =
        number(requirement.quantity)

      const line: ResultLine = {
        id: requirement.id,
        name: requirement.name,
        unit: isTool
          ? requirement.unit || 'each'
          : requirement.inventoryUnit || '',
        required: desired,
        held: 0,
        pickup: 0,
        missing: 0,
        optional: !requirement.required,
        review: null,
        assets: []
      }

      result.lines.push(line)

      // ======================================================
      // VALIDATE CONFIGURATION
      // ======================================================

      if (!requirement.active) {

        line.review =
          'Catalog item inactive or unavailable.'

        continue

      }

      if (!members.length) {

        line.review =
          'Assign employees before preparing supplies.'

        continue

      }

      if (
        desired <= 0 ||
        (isTool && !Number.isInteger(desired))
      ) {

        line.review =
          'Review the required quantity in Services & Pricing.'

        continue

      }

      if (
        !isTool &&
        (
          !requirement.inventoryUnit ||
          requirement.unit !== requirement.inventoryUnit
        )
      ) {

        line.review =
          'Material measurement needs review in Services & Pricing.'

        continue

      }

      // ======================================================
      // OPTIONAL REQUIREMENTS
      // ======================================================

      if (!requirement.required) {

        // Optional items are shown but are not
        // automatically allocated or collected.

        line.held = isTool

          ? data.assets.filter(asset =>
              asset.itemId === requirement.itemId &&
              asset.employeeId !== null &&
              employeeIds.has(asset.employeeId) &&
              asset.usable &&
              !asset.reserved
            ).length

          : data.materials

              .filter(material =>
                material.itemId === requirement.itemId &&
                material.employeeId !== null &&
                employeeIds.has(material.employeeId)
              )

              .reduce(
                (sum, material) =>
                  sum + (remaining.get(material.id) ?? 0),
                0
              )

        continue

      }

      // ======================================================
      // PHYSICAL EQUIPMENT
      // ======================================================

      if (isTool) {

        const availableAtTime = (asset: Asset) => {

          const intervals =
            assetUsage.get(asset.id) ?? []

          return !intervals.some(
            interval => overlaps(interval, window)
          )

        }

        const assignAsset = (asset: Asset) => {

          assetUsage.set(
            asset.id,
            [
              ...(assetUsage.get(asset.id) ?? []),
              window
            ]
          )

          line.assets.push(asset)

        }

        // Actual equipment held by members of this crew.

        const held = data.assets.filter(asset =>

          asset.itemId === requirement.itemId &&

          asset.employeeId !== null &&

          employeeIds.has(asset.employeeId) &&

          asset.usable &&

          !asset.reserved &&

          availableAtTime(asset)

        )

        for (const asset of held.slice(0, desired)) {

          assignAsset(asset)

          line.held++

        }

        let shortage = desired - line.held

        // Reuse equipment already suggested for this crew.

        const suggested = data.assets.filter(asset =>

          asset.itemId === requirement.itemId &&

          asset.usable &&

          !asset.reserved &&

          proposedPickup.get(asset.id) === key &&

          availableAtTime(asset)

        )

        for (
          const asset of suggested.slice(0, shortage)
        ) {

          assignAsset(asset)

          line.pickup++

        }

        shortage =
          desired - line.held - line.pickup

        // Find actual available equipment in storage.

        const inStorage = data.assets.filter(asset =>

          asset.itemId === requirement.itemId &&

          asset.locationId !== null &&

          asset.employeeId === null &&

          asset.usable &&

          !asset.reserved &&

          !proposedPickup.has(asset.id) &&

          availableAtTime(asset)

        )

        for (
          const asset of inStorage.slice(0, shortage)
        ) {

          proposedPickup.set(asset.id, key)

          crew.tools.push(asset)

          assignAsset(asset)

          line.pickup++

        }

        line.missing =
          desired - line.held - line.pickup

        continue

      }

      // ======================================================
      // MATERIAL REQUIREMENTS
      // ======================================================

      // Quantities apply to the entire appointment,
      // not independently to each crew member.

      // Account for actual material usage already
      // recorded against this job.

      line.required = Math.max(
        0,
        round(
          desired - number(requirement.used)
        )
      )

      let needed = line.required

      const employeeStock = data.materials.filter(

        material =>

          material.itemId === requirement.itemId &&

          material.employeeId !== null &&

          employeeIds.has(material.employeeId)

      )

      // Use projected remaining employee inventory first.

      for (const stock of employeeStock) {

        const balance =
          remaining.get(stock.id) ?? 0

        const use = Math.min(balance, needed)

        remaining.set(
          stock.id,
          round(balance - use)
        )

        needed = round(needed - use)

        line.held = round(line.held + use)

        if (needed <= 0) break

      }

      if (needed <= 0) {
        continue
      }

      // Create a consolidated daily material pickup.

      let pickup = crew.materials.find(
        item => item.itemId === requirement.itemId
      )

      if (!pickup) {

        pickup = {
          itemId: requirement.itemId,
          name: requirement.name,
          unit: requirement.inventoryUnit || '',
          quantity: 0,
          available: 0,
          missing: 0,
          sources: []
        }

        crew.materials.push(pickup)

      }

      pickup.quantity = round(
        pickup.quantity + needed
      )

      // Allocate the warehouse's projected balance
      // without actually changing inventory.

      const storage = data.materials.filter(

        material =>

          material.itemId === requirement.itemId &&

          material.locationId !== null &&

          material.employeeId === null

      )

      for (const stock of storage) {

        const balance =
          remaining.get(stock.id) ?? 0

        const amount = Math.min(
          balance,
          needed
        )

        if (amount <= 0) continue

        remaining.set(
          stock.id,
          round(balance - amount)
        )

        needed = round(needed - amount)

        line.pickup = round(
          line.pickup + amount
        )

        pickup.available = round(
          pickup.available + amount
        )

        const existingSource =
          pickup.sources.find(
            source => source.stockId === stock.id
          )

        if (existingSource) {

          existingSource.quantity = round(
            existingSource.quantity + amount
          )

        } else {

          pickup.sources.push({
            stockId: stock.id,
            location:
              stock.locationName || 'Storage',
            quantity: amount
          })

        }

        if (needed <= 0) break

      }

      line.missing = needed

      pickup.missing = round(
        pickup.missing + needed
      )

    }

  }

  // ==========================================================
  // RETURN RECOMMENDATIONS
  // ==========================================================

  const returns: ReturnItem[] = []
  const kept: ReturnItem[] = []
  const review: ReturnItem[] = []

  for (const asset of data.assets) {

    if (!asset.employeeId) continue

    const employeeJobs = jobs.filter(job =>

      job.crew.some(employee =>

        employee.active &&

        employee.id === asset.employeeId

      )

    )

    // Do not ask unscheduled employees to
    // make a trip to the box.

    if (!employeeJobs.length) continue

    const requiredToday = employeeJobs.some(job =>

      job.requirements.some(requirement =>

        requirement.itemId === asset.itemId

      )

    )

    const incompleteSchedule = employeeJobs.some(job =>

      !job.configured ||

      job.crew.some(employee => !employee.active) ||

      job.requirements.some(requirement =>
        !requirement.active
      )

    )

    if (asset.keep) {

      kept.push({
        asset,
        reason: 'Permanent employee equipment'
      })

      continue

    }

    if (asset.reserved || !asset.usable) {

      review.push({
        asset,
        reason:
          'Reserved, damaged, under maintenance or condition not verified'
      })

      continue

    }

    if (incompleteSchedule) {

      review.push({
        asset,
        reason:
          'Review incomplete job requirements before returning'
      })

      continue

    }

    if (requiredToday) {

      kept.push({
        asset,
        reason:
          'Required or optional for an assigned appointment'
      })

      continue

    }

    returns.push({
      asset,
      reason:
        'Not required for any remaining assigned appointment today'
    })

  }

  return {
    crews: Array.from(crews.values()),
    returns,
    kept,
    review
  }

}

// ============================================================
// STATUS LABEL
// ============================================================

function Status({
  text,
  kind
}: {
  text: string
  kind: 'ready' | 'warning' | 'danger' | 'neutral'
}) {

  const styles = {

    ready:
      'bg-green-50 text-green-700',

    warning:
      'bg-amber-50 text-amber-800',

    danger:
      'bg-red-50 text-red-700',

    neutral:
      'bg-app-background text-app-muted'

  }

  return (

    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[kind]}`}>

      {text}

    </span>

  )

}

// ============================================================
// SUMMARY STATISTIC
// ============================================================

function Stat({
  label,
  value,
  warning = false
}: {
  label: string
  value: number
  warning?: boolean
}) {

  return (

    <div className={panel}>

      <p className="text-sm text-app-muted">
        {label}
      </p>

      <p className={`mt-2 text-3xl font-semibold ${
        warning
          ? 'text-amber-700'
          : 'text-brand-primary'
      }`}>

        {value}

      </p>

    </div>

  )

}

// ============================================================
// JOB READINESS
// ============================================================

function JobCard({
  result
}: {
  result: PlannedJob
}) {

  const { job, lines, unused } = result

  const needsReview = lines.some(
    line => Boolean(line.review)
  )

  const missing = lines.some(
    line => !line.optional && line.missing > 0
  )

  const pickup = lines.some(
    line => !line.optional && line.pickup > 0
  )

  return (

    <details className="rounded-xl border border-app-border bg-white">

      <summary className="cursor-pointer p-4">

        <div className="inline-flex flex-wrap items-center gap-3">

          <strong className="text-app-text">

            #{job.number} · {job.service}

          </strong>

          {!job.configured || needsReview ? (

            <Status
              text="Review required"
              kind="warning"
            />

          ) : missing ? (

            <Status
              text="Shortage"
              kind="danger"
            />

          ) : pickup ? (

            <Status
              text="Pickup required"
              kind="warning"
            />

          ) : (

            <Status
              text="Ready in daily plan"
              kind="ready"
            />

          )}

        </div>

        <p className="mt-2 text-sm text-app-muted">

          {formatTime(job.start)}

          {' – '}

          {job.durationKnown
            ? formatTime(job.end)
            : 'End time not recorded'}

        </p>

      </summary>

      <div className="space-y-3 border-t border-app-border p-4">

        {!job.configured && (

          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

            This job does not have an available
            published workflow.

          </p>

        )}

        {!job.crew.some(employee => employee.active) && (

          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

            No active employees assigned.

          </p>

        )}

        {!job.durationKnown && (

          <p className="text-sm text-amber-800">

            Equipment is treated as occupied
            until the end of the day because
            the appointment duration is unknown.

          </p>

        )}

        {lines.map(line => (

          <div
            key={line.id}
            className="rounded-lg bg-app-background p-3"
          >

            <div className="flex flex-wrap items-center justify-between gap-2">

              <strong className="text-sm text-app-text">

                {line.name}

              </strong>

              {line.review ? (

                <Status
                  text="Review"
                  kind="warning"
                />

              ) : line.optional ? (

                <Status
                  text="Optional"
                  kind="neutral"
                />

              ) : line.missing > 0 ? (

                <Status
                  text="Unavailable"
                  kind="danger"
                />

              ) : line.pickup > 0 ? (

                <Status
                  text="Collect from storage"
                  kind="warning"
                />

              ) : (

                <Status
                  text="Covered"
                  kind="ready"
                />

              )}

            </div>

            <p className="mt-2 text-sm text-app-muted">

              {quantity(line.required)}

              {' '}

              {line.unit}

              {' required'}

            </p>

            {line.review ? (

              <p className="mt-1 text-sm text-amber-800">

                {line.review}

              </p>

            ) : (

              <div className="mt-2 grid grid-cols-3 gap-2 text-sm">

                <div>

                  <p className="text-xs text-app-muted">
                    Crew available
                  </p>

                  <strong>
                    {quantity(line.held)}
                  </strong>

                </div>

                <div>

                  <p className="text-xs text-app-muted">
                    Collect
                  </p>

                  <strong>
                    {quantity(line.pickup)}
                  </strong>

                </div>

                <div>

                  <p className="text-xs text-app-muted">
                    Shortage
                  </p>

                  <strong className={
                    line.missing
                      ? 'text-red-700'
                      : ''
                  }>

                    {quantity(line.missing)}

                  </strong>

                </div>

              </div>

            )}

            {line.assets.length > 0 && (

              <div className="mt-3 space-y-1">

                {line.assets.map(asset => (

                  <p
                    key={asset.id}
                    className="text-xs text-app-muted"
                  >

                    {asset.code}

                    {' · '}

                    {asset.employeeName ||
                      asset.locationName ||
                      'Unassigned'}

                  </p>

                ))}

              </div>

            )}

          </div>

        ))}

        {unused.length > 0 && (

          <div className="rounded-lg border border-app-border p-3">

            <h4 className="text-sm font-semibold text-app-text">

              Already held — not needed for this job

            </h4>

            <div className="mt-2 space-y-1">

              {unused.map((item, index) => (

                <p
                  key={`${item}-${index}`}
                  className="text-sm text-app-muted"
                >

                  {item}

                </p>

              ))}

            </div>

            <p className="mt-3 text-xs text-app-muted">

              Equipment may still be needed
              for another appointment today.

            </p>

          </div>

        )}

        <Link
          to={`/admin/jobs/${job.id}`}
          className="text-sm font-medium text-brand-secondary"
        >

          View Job Details

        </Link>

      </div>

    </details>

  )

}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function DailyPreparation({
  companyId,
  demo = false
}: Props) {

  const [date, setDate] =
    useState(today)

  const [data, setData] =
    useState<Snapshot | null>(null)

  const [error, setError] =
    useState('')

  const [revision, setRevision] =
    useState(0)

  const [saving, setSaving] =
    useState(false)

  // ==========================================================
  // LOAD DAILY PREPARATION
  // ==========================================================

  useEffect(() => {

    if (!companyId || demo || !date || saving) {
      return
    }

    let active = true

    let loading = false

    async function refresh() {

      if (loading) return

      loading = true

      try {

        const { data, error } =
          await supabase.rpc(
            'daily_preparation_057',
            {
              p_company_id: companyId,
              p_date: date,
              p_timezone: timezone,
              p_action: 'read'
            }
          )

        if (error) {
          throw new Error(error.message)
        }

        const result = validateSnapshot(data)

        if (active) {

          setData(result)
          setError('')

        }

      } catch (err) {

        if (active) {

          setData(null)

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load daily preparation.'
          )

        }

      } finally {

        loading = false

      }

    }

    void refresh()

    const timer = window.setInterval(
      refresh,
      30000
    )

    window.addEventListener(
      'focus',
      refresh
    )

    return () => {

      active = false

      window.clearInterval(timer)

      window.removeEventListener(
        'focus',
        refresh
      )

    }

  }, [
    companyId,
    date,
    demo,
    revision,
    saving
  ])

  // ==========================================================
  // SAVE PERMANENT EQUIPMENT PREFERENCE
  // ==========================================================

  async function setKeep(
    asset: Asset,
    keep: boolean
  ) {

    if (!companyId || saving) return

    setSaving(true)
    setError('')

    try {

      const { data, error } =
        await supabase.rpc(
          'daily_preparation_057',
          {
            p_company_id: companyId,
            p_date: date,
            p_timezone: timezone,
            p_action: 'keep',
            p_asset_id: asset.id,
            p_keep: keep
          }
        )

      if (error) {
        throw new Error(error.message)
      }

      setData(
        validateSnapshot(data)
      )

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update equipment preference.'
      )

    } finally {

      setSaving(false)

    }

  }

  // ==========================================================
  // BUILD CURRENT PREPARATION PLAN
  // ==========================================================

  const current =
    data?.date === date
      ? data
      : null

  const plan = useMemo(

    () => current
      ? buildPlan(current)
      : null,

    [current]

  )

  if (demo || !companyId) {

    return (

      <section className={panel}>

        <h2 className="font-semibold">
          Daily Preparation
        </h2>

        <p className="mt-2 text-sm text-app-muted">

          Sign in as management to prepare
          your daily crews.

        </p>

      </section>

    )

  }

  const allLines = plan?.crews.flatMap(
    crew => crew.jobs.flatMap(
      job => job.lines
    )
  ) ?? []

  const pickupCount = plan?.crews.reduce(
    (sum, crew) =>
      sum +
      crew.tools.length +
      crew.materials.filter(
        item => item.available > 0
      ).length,
    0
  ) ?? 0

  const issueCount =

    allLines.filter(line =>
      Boolean(line.review) ||
      (!line.optional && line.missing > 0)
    ).length

    +

    (current?.jobs.filter(job =>

      !job.configured ||

      !job.crew.some(employee => employee.active)

    ).length ?? 0)

  // ==========================================================
  // RENDER
  // ==========================================================

  return (

    <div className="space-y-5">

      {/* HEADER */}

      <section className={panel}>

        <div className="flex flex-wrap items-start justify-between gap-4">

          <div>

            <h2 className="flex items-center gap-2 text-xl font-semibold text-app-text">

              <CalendarDays
                size={23}
                className="text-brand-secondary"
              />

              Daily Crew Preparation

            </h2>

            <p className="mt-2 text-sm text-app-muted">

              Prepare equipment and materials
              for the day's scheduled appointments.

            </p>

          </div>

          <button
            type="button"
            className={button}
            disabled={saving}
            onClick={() =>
              setRevision(previous => previous + 1)
            }
          >

            <RefreshCw size={17} />

            Refresh

          </button>

        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">

          <label className="text-sm font-medium text-app-text">

            Preparation Date

            <input
              type="date"
              value={date}
              disabled={saving}
              onChange={event => {

                if (!event.target.value) return

                setDate(event.target.value)
                setError('')

              }}
              className="mt-2 block rounded-lg border border-app-border bg-white px-4 py-3 text-sm"
            />

          </label>

          <button
            type="button"
            className={button}
            disabled={saving}
            onClick={() => setDate(today())}
          >

            Today

          </button>

        </div>

        {current && (

          <p className="mt-3 flex items-center gap-2 text-xs text-app-muted">

            <Clock size={14} />

            Updated {formatTime(current.generatedAt)}

            {' · Live inventory'}

          </p>

        )}

        {date !== today() && (

          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

            Planning preview for another date.
            Uses current inventory, not historical
            or guaranteed future balances.

          </p>

        )}

      </section>

      {/* ERROR */}

      {error && (

        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          {error}

        </div>

      )}

      {/* LOADING */}

      {!current && !error && (

        <div className="flex items-center justify-center gap-3 py-10 text-app-muted">

          <LoaderCircle
            size={23}
            className="animate-spin"
          />

          Preparing crew requirements...

        </div>

      )}

      {current && plan && (

        <>
<SupplyPickupAdmin
  companyId={companyId}
  demo={demo}
  date={date}
  plan={plan}
  materials={current.materials}
  onUpdated={() =>
    setRevision(previous => previous + 1)
  }
/>
          {/* SUMMARY */}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

            <Stat
              label="Remaining Jobs"
              value={current.jobs.length}
            />

            <Stat
              label="Pickup Items or Products"
              value={pickupCount}
            />

            <Stat
              label="Suggested Returns"
              value={plan.returns.length}
            />

            <Stat
              label="Requirements to Review"
              value={issueCount}
              warning={issueCount > 0}
            />

          </div>

          {/* EMPTY SCHEDULE */}

          {current.jobs.length === 0 && (

            <section className={`${panel} text-center`}>

              <CalendarDays
                size={30}
                className="mx-auto text-brand-secondary"
              />

              <h3 className="mt-3 font-semibold">

                No remaining appointments

              </h3>

              <p className="mt-2 text-sm text-app-muted">

                Schedule jobs to generate
                daily preparation requirements.

              </p>

            </section>

          )}

          {/* CREW PLANS */}

          {plan.crews.map(crew => (

            <section
              key={crew.id}
              className={`${panel} space-y-5`}
            >

              {/* CREW HEADER */}

              <div className="flex items-start gap-3">

                <div className="rounded-xl bg-app-background p-3 text-brand-secondary">

                  <Users size={23} />

                </div>

                <div>

                  <h3 className="font-semibold text-app-text">

                    {crew.employees.length

                      ? crew.employees.map(
                          employee => employee.name
                        ).join(' & ')

                      : 'Unassigned appointment'}

                  </h3>

                  <p className="mt-1 text-sm text-app-muted">

                    {crew.jobs.length}

                    {' appointment(s)'}

                  </p>

                  {crew.employees.map(employee => (

                    <p
                      key={employee.id}
                      className="mt-1 text-xs text-app-muted"
                    >

                      #{employee.number}

                      {' · '}

                      {employee.name}

                      {employee.role
                        ? ` · ${employee.role.replace(/_/g, ' ')}`
                        : ''}

                    </p>

                  ))}

                </div>

              </div>

              {/* TOOL PICKUPS */}

              <div>

                <h4 className="flex items-center gap-2 font-semibold text-app-text">

                  <ArrowDown
                    size={18}
                    className="text-brand-secondary"
                  />

                  Equipment to Collect

                </h4>

                {crew.tools.length === 0 ? (

                  <p className="mt-2 text-sm text-app-muted">

                    No available additional equipment
                    identified for pickup.

                  </p>

                ) : (

                  <div className="mt-3 space-y-2">

                    {crew.tools.map(asset => (

                      <div
                        key={asset.id}
                        className="flex items-center justify-between gap-3 rounded-lg bg-app-background p-3"
                      >

                        <div className="flex items-center gap-3">

                          <Wrench
                            size={18}
                            className="text-brand-secondary"
                          />

                          <div>

                            <p className="font-medium text-app-text">

                              {asset.name}

                              {' · '}

                              {asset.code}

                            </p>

                            <p className="text-xs text-app-muted">

                              {asset.locationName}

                            </p>

                          </div>

                        </div>

                        <Status
                          text="Collect"
                          kind="warning"
                        />

                      </div>

                    ))}

                  </div>

                )}

              </div>

              {/* MATERIAL PICKUPS */}

              <div>

                <h4 className="flex items-center gap-2 font-semibold text-app-text">

                  <Package
                    size={18}
                    className="text-brand-secondary"
                  />

                  Materials to Collect

                </h4>

                {crew.materials.length === 0 ? (

                  <p className="mt-2 text-sm text-app-muted">

                    No additional material quantity
                    identified for pickup.

                  </p>

                ) : (

                  <div className="mt-3 space-y-2">

                    {crew.materials.map(item => (

                      <div
                        key={item.itemId}
                        className="rounded-xl bg-app-background p-4"
                      >

                        <div className="flex items-center justify-between gap-3">

                          <strong className="text-app-text">

                            {item.name}

                          </strong>

                          <strong className="text-brand-primary">

                            {quantity(item.quantity)}

                            {' '}

                            {item.unit}

                          </strong>

                        </div>

                        <p className="mt-2 text-sm text-app-muted">

                          Additional amount
                          required for today's services

                        </p>

                        {item.sources.map(source => (

                          <div
                            key={source.stockId}
                            className="mt-2 flex justify-between gap-2 text-sm"
                          >

                            <span>
                              {source.location}
                            </span>

                            <strong>

                              {quantity(source.quantity)}

                              {' '}

                              {item.unit}

                            </strong>

                          </div>

                        ))}

                        {item.missing > 0 && (

                          <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">

                            Inventory shortage:

                            {' '}

                            {quantity(item.missing)}

                            {' '}

                            {item.unit}

                          </p>

                        )}

                      </div>

                    ))}

                    <p className="text-xs text-app-muted">

                      These are required quantities,
                      not completed bottle refills.
                      Container capacity and the receiving
                      employee must be confirmed at pickup.

                    </p>

                  </div>

                )}

              </div>

              {/* INDIVIDUAL JOBS */}

              <div className="space-y-2">

                <h4 className="font-semibold text-app-text">

                  Individual Job Readiness

                </h4>

                {crew.jobs.map(result => (

                  <JobCard
                    key={result.job.id}
                    result={result}
                  />

                ))}

              </div>

            </section>

          ))}

          {/* EQUIPMENT RETURNS */}

          {current.jobs.length > 0 && (

            <section className={`${panel} space-y-4`}>

              <h3 className="flex items-center gap-2 font-semibold text-app-text">

                <ArrowUp
                  size={22}
                  className="text-brand-secondary"
                />

                Return to Storage

              </h3>

              <p className="text-sm text-app-muted">

                Suggested returns during the morning
                equipment box trip.

              </p>

              {plan.returns.length === 0 && (

                <p className="rounded-lg bg-app-background p-3 text-sm text-app-muted">

                  No equipment currently recommended
                  for return.

                </p>

              )}

              {plan.returns.map(({ asset, reason }) => (

                <article
                  key={asset.id}
                  className="rounded-xl border border-amber-200 bg-amber-50 p-4"
                >

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <div>

                      <h4 className="font-semibold text-app-text">

                        {asset.name}

                        {' · '}

                        {asset.code}

                      </h4>

                      <p className="mt-1 text-sm text-app-muted">

                        Held by {asset.employeeName}

                      </p>

                      <p className="mt-2 text-sm text-amber-800">

                        {reason}

                      </p>

                    </div>

                    <Status
                      text="Return suggested"
                      kind="warning"
                    />

                  </div>

                  <button
                    type="button"
                    className={`${button} mt-3`}
                    disabled={saving}
                    onClick={() =>
                      void setKeep(asset, true)
                    }
                  >

                    Keep Permanently Assigned

                  </button>

                </article>

              ))}

              <p className="text-xs text-app-muted">

                Recommendations do not change
                equipment ownership or custody.

              </p>

            </section>

          )}

          {/* EQUIPMENT TO KEEP */}

          {plan.kept.length > 0 && (

            <section className={`${panel} space-y-3`}>

              <h3 className="flex items-center gap-2 font-semibold text-app-text">

                <CheckCircle2
                  size={22}
                  className="text-green-700"
                />

                Keep Assigned

              </h3>

              {plan.kept.map(({ asset, reason }) => (

                <div
                  key={asset.id}
                  className="rounded-xl bg-app-background p-3"
                >

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <div>

                      <strong className="text-app-text">

                        {asset.name}

                        {' · '}

                        {asset.code}

                      </strong>

                      <p className="text-sm text-app-muted">

                        {asset.employeeName}

                      </p>

                      <p className="mt-1 text-xs text-app-muted">

                        {reason}

                      </p>

                    </div>

                    <Status
                      text={
                        asset.keep
                          ? 'Permanent'
                          : 'Needed today'
                      }
                      kind="ready"
                    />

                  </div>

                  <label className="mt-3 flex items-center gap-2 text-sm text-app-text">

                    <input
                      type="checkbox"
                      checked={asset.keep}
                      disabled={saving}
                      onChange={event =>

                        void setKeep(
                          asset,
                          event.target.checked
                        )

                      }
                      className="h-5 w-5 accent-brand-secondary"
                    />

                    Permanent employee equipment

                  </label>

                </div>

              ))}

            </section>

          )}

          {/* EQUIPMENT REQUIRING REVIEW */}

          {plan.review.length > 0 && (

            <section className={`${panel} space-y-3`}>

              <h3 className="flex items-center gap-2 font-semibold text-app-text">

                <AlertCircle
                  size={22}
                  className="text-amber-700"
                />

                Equipment Requiring Review

              </h3>

              {plan.review.map(({ asset, reason }) => (

                <div
                  key={asset.id}
                  className="rounded-lg bg-amber-50 p-3"
                >

                  <strong className="text-app-text">

                    {asset.name}

                    {' · '}

                    {asset.code}

                  </strong>

                  <p className="mt-1 text-sm text-app-muted">

                    {asset.employeeName}

                  </p>

                  <p className="mt-2 text-sm text-amber-800">

                    {reason}

                  </p>

                </div>

              ))}

              <Link
                to="/admin/equipment"
                className="inline-flex text-sm font-medium text-brand-secondary"
              >

                Open Equipment Management

              </Link>

            </section>

          )}

        </>

      )}

    </div>

  )

}