import {
  useEffect,
  useState
} from 'react'

import { Link } from 'react-router'

import {
  ArrowRight,
  Droplets,
  RefreshCw,
  AlertCircle
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==================================================
// 49.8O.2.4 - SHARED MATERIAL REPORTING
// ==================================================

type Material = {

  id: string

  name: string

  unit: string

  warehouseUnit: string

  active: boolean

  rate: number | null

  warehouseQty: number

  employeeQty: number

  inventoryValue: number | null

  containers: number

  purchases: number

  jobCost: number

  unpricedUsage: number

  unpricedPurchases: number

}

type LowStock = {

  item: string

  name: string

  locationId: string

  location: string

  qty: number

  minimum: number | null

  unit: string

  warehouseUnit: string

}

type JobCost = {

  id: string | null

  number: number | string | null

  service: string | null

  status: string | null

  usageRecords: number

  unpricedRecords: number

  cost: number

  lastActivity: string

}

type Summary = {

  companyId: string

  asOf: string

  activeMaterials: number

  assignedContainers: number

  emptyContainers: number

  lowStockLocations: number

  warehouseValue: number

  employeeValue: number

  unpricedMaterials: number

  materialPurchases: number

  jobMaterialCosts: number

  unpricedPurchases: number

  unpricedUsage: number

  materials: Material[]

  lowStock: LowStock[]

  jobs: JobCost[]

}

type Props = {

  companyId?: string

  demo?: boolean

  mode?: 'overview' | 'costs'

  onManage?: () => void

}

// ==================================================
// STYLING
// ==================================================

const panel =
  'min-w-0 rounded-xl border border-app-border bg-white p-4'

const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50'

const muted =
  'text-sm text-app-muted'

const volume: Record<string, number> = {

  'US gal': 128,

  'US qt': 32,

  'US pt': 16,

  'fl oz': 1,

  L: 33.814022701843,

  mL: 0.033814022701843

}

// ==================================================
// FORMATTING
// ==================================================

const qty = (value: number) =>

  Number(value).toLocaleString('en-US', {

    maximumFractionDigits: 6

  })

const money = (value: number | null) =>

  value == null

    ? 'Unpriced'

    : value.toLocaleString('en-US', {

        style: 'currency',

        currency: 'USD'

      })

const rate = (value: number | null) =>

  value == null

    ? 'Unpriced'

    : '$' + value.toLocaleString('en-US', {

        minimumFractionDigits: 2,

        maximumFractionDigits: 8

      })

const date = (value: string) =>

  new Date(value).toLocaleString('en-US', {

    timeZone: companyConfig.settings.timezone,

    month: 'short',

    day: 'numeric',

    hour: 'numeric',

    minute: '2-digit'

  })

function warehouseAmount(

  value: number,

  unit: string,

  warehouseUnit: string

) {

  if (

    unit in volume &&

    warehouseUnit in volume

  ) {

    return `${qty(

      value * volume[unit] /

      volume[warehouseUnit]

    )} ${warehouseUnit}`

  }

  return `${qty(value)} ${unit}`

}

// ==================================================
// SUMMARY CARD
// ==================================================

function Stat({

  label,

  value,

  description,

  warning = false

}: {

  label: string

  value: string | number

  description?: string

  warning?: boolean

}) {

  return (

    <div className="rounded-xl border border-app-border bg-white p-4">

      <p className={muted}>

        {label}

      </p>

      <p
        className={`
          mt-2 text-2xl font-bold tabular-nums

          ${
            warning

              ? 'text-amber-700'

              : 'text-app-text'
          }
        `}
      >

        {value}

      </p>

      {description && (

        <p className="mt-2 text-xs text-app-muted">

          {description}

        </p>

      )}

    </div>

  )

}

// ==================================================
// MATERIAL SUMMARY
// ==================================================

export default function MaterialSummary({

  companyId,

  demo = false,

  mode = 'overview',

  onManage

}: Props) {

  const [data, setData] =
    useState<Summary | null>(null)

  const [error, setError] =
    useState('')

  const [loading, setLoading] =
    useState(true)

  const [revision, refresh] =
    useState(0)

  const [expanded, setExpanded] =
    useState(false)

  // ================================================
  // LIVE DATABASE REPORT
  // ================================================

  useEffect(() => {

    if (!companyId || demo) return

    let live = true

    let reading = false

    async function load() {

      if (reading || document.hidden) return

      reading = true

      try {

        const { data, error } = await supabase.rpc(

          'materials_summary_055',

          {
            p_company_id: companyId
          }

        )

        if (error) {

          throw new Error(error.message)

        }

        if (

          !data ||

          data.companyId !== companyId

        ) {

          throw new Error(

            'Material report verification failed.'

          )

        }

        if (live) {

          setData(data as Summary)

          setError('')

        }

      } catch (err) {

        if (live) {

          setError(

            err instanceof Error

              ? err.message

              : 'Unable to load material reporting.'

          )

        }

      } finally {

        reading = false

        if (live) {

          setLoading(false)

        }

      }

    }

    void load()

    const timer =
      window.setInterval(load, 30000)

    window.addEventListener(

      'focus',

      load

    )

    document.addEventListener(

      'visibilitychange',

      load

    )

    return () => {

      live = false

      window.clearInterval(timer)

      window.removeEventListener(

        'focus',

        load

      )

      document.removeEventListener(

        'visibilitychange',

        load

      )

    }

  }, [companyId, demo, revision])

  if (demo || !companyId) return null

  const costs = mode === 'costs'

  const inventoryValue =

    (data?.warehouseValue ?? 0) +

    (data?.employeeValue ?? 0)

  const visibleMaterials =

    data?.materials.filter(

      material => costs || material.active

    ) ?? []

  const displayedMaterials =

    expanded || costs

      ? visibleMaterials

      : visibleMaterials.slice(0, 5)

  return (

    <section className="min-w-0 space-y-4">

      {/* ==========================================
          MATERIAL REPORT HEADER
      ========================================== */}

      <div className="flex flex-wrap items-center gap-2">

        <div className="mr-auto">

          <div className="flex items-center gap-2">

            <Droplets

              size={22}

              className="text-[#087C8C]"

            />

            <h2 className="text-xl font-bold">

              {costs

                ? 'Material Costs'

                : 'Materials Overview'}

            </h2>

          </div>

          {data && (

            <p className={muted}>

              Updated {date(data.asOf)}

            </p>

          )}

        </div>

        {onManage && (

          <button

            type="button"

            className={button}

            onClick={onManage}

          >

            Manage Materials

            <ArrowRight size={16} />

          </button>

        )}

        <button

          type="button"

          className={button}

          onClick={() => refresh(n => n + 1)}

        >

          <RefreshCw

            size={16}

            className={loading ? 'animate-spin' : ''}

          />

          Refresh

        </button>

      </div>

      {error && (

        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >

          {error}

        </div>

      )}

      {loading && !data && (

        <div className={panel}>

          Loading live material reporting...

        </div>

      )}

      {data && (

        <>

          {/* ======================================
              SUMMARY METRICS
          ====================================== */}

          {costs ? (

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

              <Stat

                label="Material purchases"

                value={money(data.materialPurchases)}

                description="Recorded purchases, all time"

              />

              <Stat

                label="Job material costs"

                value={money(data.jobMaterialCosts)}

                description="Actual material usage, all time"

              />

              <Stat

                label="Current inventory value"

                value={money(inventoryValue)}

                description="Warehouse and employee stock"

              />

              <Stat

                label="Warehouse inventory value"

                value={money(data.warehouseValue)}

              />

              <Stat

                label="Employee-held inventory value"

                value={money(data.employeeValue)}

                description={`${data.assignedContainers} assigned containers`}

              />

              <Stat

                label="Unpriced material records"

                value={

                  data.unpricedMaterials +

                  data.unpricedPurchases +

                  data.unpricedUsage

                }

                warning={

                  data.unpricedMaterials +

                  data.unpricedPurchases +

                  data.unpricedUsage > 0

                }

                description="Inventory and transaction records needing review"

              />

            </div>

          ) : (

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

              <Stat

                label="Active materials"

                value={data.activeMaterials}

              />

              <Stat

                label="Employee containers"

                value={data.assignedContainers}

                description={`${data.emptyContainers} empty`}

              />

              <Stat

                label="Low stock locations"

                value={data.lowStockLocations}

                warning={data.lowStockLocations > 0}

              />

              <Stat

                label="Inventory value"

                value={money(inventoryValue)}

              />

            </div>

          )}

          {(

            data.unpricedMaterials > 0 ||

            data.unpricedPurchases > 0 ||

            data.unpricedUsage > 0

          ) && (

            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">

              <AlertCircle
                size={19}
                className="shrink-0"
              />

              <div>

                <p className="font-semibold">

                  Some material values are incomplete.

                </p>

                <p>

                  {data.unpricedMaterials} materials,

                  {' '}

                  {data.unpricedPurchases} purchases and

                  {' '}

                  {data.unpricedUsage} usage records

                  require pricing review.

                  Unpriced amounts are not included

                  in the displayed financial totals.

                </p>

              </div>

            </div>

          )}

          {/* ======================================
              LOW STOCK WARNINGS
          ====================================== */}

          {!costs && data.lowStock.length > 0 && (

            <div className={`${panel} space-y-3`}>

              <h3 className="font-bold">

                Materials Requiring Restock

              </h3>

              {data.lowStock.map(stock => (

                <div

                  key={`${stock.item}-${stock.locationId}`}

                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-3"

                >

                  <div>

                    <p className="font-semibold">

                      {stock.name}

                    </p>

                    <p className={muted}>

                      {stock.location}

                    </p>

                  </div>

                  <div className="text-right">

                    <p className="font-bold text-amber-800">

                      {warehouseAmount(

                        stock.qty,

                        stock.unit,

                        stock.warehouseUnit

                      )}

                      {' remaining'}

                    </p>

                    {stock.minimum != null && (

                      <p className={muted}>

                        Minimum:

                        {' '}

                        {warehouseAmount(

                          stock.minimum,

                          stock.unit,

                          stock.warehouseUnit

                        )}

                      </p>

                    )}

                  </div>

                </div>

              ))}

            </div>

          )}

          {/* ======================================
              MATERIAL INVENTORY BREAKDOWN
          ====================================== */}

          <div className={`${panel} space-y-3`}>

            <h3 className="font-bold">

              {costs

                ? 'Cost by Material'

                : 'Material Inventory'}

            </h3>

            <div className="divide-y divide-app-border">

              {displayedMaterials.map(material => (

                <div

                  key={material.id}

                  className="grid grid-cols-1 gap-3 py-4 lg:grid-cols-4"

                >

                  <div>

                    <p className="font-semibold">

                      {material.name}

                    </p>

                    <p className={muted}>

                      {rate(material.rate)}

                      {' / '}

                      {material.unit}

                    </p>

                    {!material.active && (

                      <span className="text-xs text-app-muted">

                        Archived

                      </span>

                    )}

                  </div>

                  {costs ? (

                    <>

                      <div>

                        <p className={muted}>

                          Purchases

                        </p>

                        <strong>

                          {money(material.purchases)}

                        </strong>

                      </div>

                      <div>

                        <p className={muted}>

                          Job usage

                        </p>

                        <strong>

                          {money(material.jobCost)}

                        </strong>

                      </div>

                      <div>

                        <p className={muted}>

                          Inventory value

                        </p>

                        <strong>

                          {money(material.inventoryValue)}

                        </strong>

                      </div>

                    </>

                  ) : (

                    <>

                      <div>

                        <p className={muted}>

                          Warehouse

                        </p>

                        <strong>

                          {warehouseAmount(

                            material.warehouseQty,

                            material.unit,

                            material.warehouseUnit

                          )}

                        </strong>

                      </div>

                      <div>

                        <p className={muted}>

                          With employees

                        </p>

                        <strong>

                          {qty(material.employeeQty)}

                          {' '}

                          {material.unit}

                        </strong>

                        <p className="text-xs text-app-muted">

                          {material.containers} containers

                        </p>

                      </div>

                      <div>

                        <p className={muted}>

                          Inventory value

                        </p>

                        <strong>

                          {money(material.inventoryValue)}

                        </strong>

                      </div>

                    </>

                  )}

                </div>

              ))}

              {!visibleMaterials.length && (

                <p className={muted}>

                  No material inventory recorded.

                </p>

              )}

            </div>

            {!costs && visibleMaterials.length > 5 && (

              <button

                type="button"

                className={button}

                onClick={() =>

                  setExpanded(previous => !previous)

                }

              >

                {expanded

                  ? 'Show Less'

                  : 'Show All Materials'}

              </button>

            )}

          </div>

          {/* ======================================
              PER-JOB MATERIAL COSTS
          ====================================== */}

          {costs && (

            <div className={`${panel} space-y-3`}>

              <h3 className="font-bold">

                Material Cost per Job

              </h3>

              <div className="divide-y divide-app-border">

                {data.jobs.map(job => (

                  <div

                    key={job.id ?? 'unlinked'}

                    className="flex flex-wrap items-center justify-between gap-3 py-4"

                  >

                    <div className="min-w-0">

                      {job.id && job.number != null ? (

                        <Link

                          to={`/admin/jobs/${job.id}`}

                          className="font-semibold text-brand-primary hover:underline"

                        >

                          Job #{job.number}

                          {job.service && ` · ${job.service}`}

                        </Link>

                      ) : (

                        <p className="font-semibold">

                          Unlinked usage

                        </p>

                      )}

                      <p className={muted}>

                        {job.usageRecords} material

                        {' '}

                        {job.usageRecords === 1

                          ? 'transaction'

                          : 'transactions'}

                        {job.status &&
                          ` · ${job.status}`}

                      </p>

                      {job.unpricedRecords > 0 && (

                        <p className="text-xs text-amber-700">

                          {job.unpricedRecords}

                          {' '}

                          unpriced usage record(s)

                        </p>

                      )}

                    </div>

                    <div className="text-right">

                      <p className="text-lg font-bold">

                        {money(job.cost)}

                      </p>

                      <p className={muted}>

                        Actual material cost

                      </p>

                    </div>

                  </div>

                ))}

                {!data.jobs.length && (

                  <p className={muted}>

                    Material costs will appear here

                    when consumption is recorded

                    against a job.

                  </p>

                )}

              </div>

            </div>

          )}

        </>

      )}

    </section>

  )

}