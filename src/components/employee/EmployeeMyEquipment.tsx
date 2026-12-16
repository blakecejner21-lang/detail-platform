
import { useEffect, useState } from 'react'
import {
  Wrench,
  Search,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Package,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  ShieldCheck
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// TYPES
// ==========================================

type Condition =
  | 'unknown'
  | 'new'
  | 'good'
  | 'fair'
  | 'damaged'

type EquipmentAsset = {
  id: string
  equipmentId: string
  equipmentName: string
  description: string | null
  assetCode: string
  serialNumber: string | null
  condition: Condition
  assignedAt: string | null
  updatedAt: string
}

type EquipmentData = {
  companyId: string
  employee: {
    id: string
    name: string
    employeeNumber: string
    jobTitle: string | null
  }
  statistics: {
    total: number
    good: number
    fair: number
    damaged: number
    unknown: number
  }
  assets: EquipmentAsset[]
}

type LoadResult = {
  key: string
  data?: EquipmentData
  error?: string
}

type Props = {
  companyId?: string
  demo?: boolean
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-5'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const conditions: {
  value: Condition
  label: string
}[] = [
  { value: 'unknown', label: 'Not Inspected' },
  { value: 'new', label: 'New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'damaged', label: 'Damaged' }
]

// ==========================================
// HELPERS
// ==========================================

function conditionLabel(condition: Condition) {
  return conditions.find(
    item => item.value === condition
  )?.label ?? 'Unknown'
}

function conditionStyle(condition: Condition) {
  switch (condition) {
    case 'new':
    case 'good':
      return 'bg-green-50 text-green-700'

    case 'fair':
      return 'bg-amber-50 text-amber-700'

    case 'damaged':
      return 'bg-red-50 text-red-700'

    default:
      return 'bg-slate-100 text-slate-600'
  }
}

function formatDate(value: string | null) {
  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Not recorded'
  }

  return date.toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function validateResponse(
  data: unknown,
  companyId: string
): EquipmentData {

  const response = data as EquipmentData

  if (
    !response ||
    response.companyId !== companyId ||
    !response.employee ||
    !response.statistics ||
    !Array.isArray(response.assets)
  ) {
    throw new Error(
      'Invalid employee equipment response.'
    )
  }

  return response
}

// ==========================================
// DEMONSTRATION DATA
// ==========================================

const demoData: EquipmentData = {
  companyId: 'demo',

  employee: {
    id: 'demo-employee',
    name: 'Demo Employee',
    employeeNumber: '33',
    jobTitle: 'Detailer'
  },

  statistics: {
    total: 3,
    good: 2,
    fair: 1,
    damaged: 0,
    unknown: 0
  },

  assets: [
    {
      id: 'demo-buffer',
      equipmentId: 'demo-tool-buffer',
      equipmentName: 'Buffer',
      description: 'Electric polishing equipment',
      assetCode: 'Buffer L',
      serialNumber: null,
      condition: 'good',
      assignedAt: null,
      updatedAt: ''
    },
    {
      id: 'demo-brush',
      equipmentId: 'demo-tool-brush',
      equipmentName: 'Blue Brush',
      description: 'Reusable cleaning brush',
      assetCode: 'BB-033',
      serialNumber: null,
      condition: 'good',
      assignedAt: null,
      updatedAt: ''
    },
    {
      id: 'demo-hose',
      equipmentId: 'demo-tool-hose',
      equipmentName: 'Hose',
      description: 'Water supply hose',
      assetCode: 'H-033',
      serialNumber: null,
      condition: 'fair',
      assignedAt: null,
      updatedAt: ''
    }
  ]
}

// ==========================================
// INDIVIDUAL EQUIPMENT CARD
// ==========================================

function EquipmentCard({
  asset,
  expanded,
  onToggle
}: {
  asset: EquipmentAsset
  expanded: boolean
  onToggle: () => void
}) {

  return (

    <article className="overflow-hidden rounded-xl border border-app-border bg-white">

      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-4 text-left"
      >

        <div className="shrink-0 rounded-xl bg-app-background p-3 text-brand-secondary">

          <Wrench size={24} />

        </div>

        <div className="min-w-0 flex-1">

          <h3 className="break-words text-base font-semibold text-app-text">

            {asset.equipmentName}

          </h3>

          <p className="mt-1 break-words text-sm font-medium text-brand-secondary">

            {asset.assetCode}

          </p>

          <span
            className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${conditionStyle(asset.condition)}`}
          >

            {conditionLabel(asset.condition)}

          </span>

        </div>

        {expanded
          ? <ChevronUp
              size={20}
              className="shrink-0 text-app-muted"
            />
          : <ChevronDown
              size={20}
              className="shrink-0 text-app-muted"
            />}

      </button>

      {expanded && (

        <div className="space-y-4 border-t border-app-border p-4">

          {asset.description && (

            <p className="break-words text-sm leading-relaxed text-app-muted">

              {asset.description}

            </p>

          )}

          <div className="space-y-3">

            <div className="flex flex-wrap justify-between gap-2 text-sm">

              <span className="text-app-muted">
                Equipment ID
              </span>

              <span className="break-all font-medium text-app-text">
                {asset.assetCode}
              </span>

            </div>

            <div className="flex flex-wrap justify-between gap-2 text-sm">

              <span className="text-app-muted">
                Serial Number
              </span>

              <span className="break-all font-medium text-app-text">
                {asset.serialNumber || 'Not recorded'}
              </span>

            </div>

            <div className="flex flex-wrap justify-between gap-2 text-sm">

              <span className="flex items-center gap-2 text-app-muted">
                <CalendarDays size={16} />
                Assigned On
              </span>

              <span className="font-medium text-app-text">
                {formatDate(asset.assignedAt)}
              </span>

            </div>

          </div>

          {asset.condition === 'damaged' && (

            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">

              <AlertCircle
                size={18}
                className="shrink-0"
              />

              <span>
                This equipment is recorded as damaged.
                Contact management before using it.
              </span>

            </div>

          )}

          <div className="rounded-lg bg-app-background p-3 text-xs leading-relaxed text-app-muted">

            Contact management if the recorded
            condition or assignment is incorrect.

          </div>

        </div>

      )}

    </article>

  )
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeMyEquipment({
  companyId,
  demo = false
}: Props) {

  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [search, setSearch] = useState('')

  const [conditionFilter, setConditionFilter] =
    useState('all')

  const [expandedId, setExpandedId] =
    useState<string | null>(null)

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ========================================
  // LOAD ASSIGNED EQUIPMENT
  // ========================================

  useEffect(() => {

    if (demo || !companyId) return

    const activeCompanyId = companyId

    let active = true

    async function loadEquipment() {

      try {

        const { data, error } =
          await supabase.rpc(
            'get_employee_equipment',
            {
              p_company_id: activeCompanyId
            }
          )

        if (error) {
          throw new Error(error.message)
        }

        const response =
          validateResponse(
            data,
            activeCompanyId
          )

        if (active) {

          setResult({
            key: requestKey,
            data: response
          })

        }

      } catch (err) {

        if (active) {

          setResult({
            key: requestKey,
            error:
              err instanceof Error
                ? err.message
                : 'Unable to load your equipment.'
          })

        }

      }

    }

    void loadEquipment()

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    requestKey
  ])

  const currentResult =
    result?.key === requestKey
      ? result
      : null

  const data = demo
    ? demoData
    : currentResult?.data ?? null

  const loading =
    !demo &&
    Boolean(companyId) &&
    !currentResult

  const error = demo
    ? ''
    : !companyId
      ? 'No company account is available.'
      : currentResult?.error ?? ''

  const assets = data?.assets ?? []

  const filteredAssets = assets.filter(asset => {

    const matchesSearch = [
      asset.equipmentName,
      asset.assetCode,
      asset.serialNumber ?? '',
      asset.description ?? ''
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())

    const matchesCondition =
      conditionFilter === 'all' ||
      asset.condition === conditionFilter

    return matchesSearch && matchesCondition

  })

  function refresh() {

    setRevision(previous => previous + 1)

  }

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (

    <div className="space-y-5">

      {/* PAGE HEADER */}

      <div className="flex items-center justify-between gap-3">

        <div className="min-w-0">

          <h1 className="text-2xl font-bold text-app-text">
            My Equipment
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Tools currently assigned to you.
          </p>

        </div>

        {!demo && (

          <button
            type="button"
            aria-label="Refresh equipment"
            disabled={loading}
            onClick={refresh}
            className={secondary}
          >

            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />

          </button>

        )}

      </div>

      {demo && (

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

          Demonstration equipment.
          These are example assignments.

        </div>

      )}

      {loading ? (

        <div className={`${panel} flex flex-col items-center gap-3 py-16`}>

          <LoaderCircle
            size={30}
            className="animate-spin text-brand-secondary"
          />

          <p className="text-sm text-app-muted">
            Loading your equipment...
          </p>

        </div>

      ) : error || !data ? (

        <div className="space-y-4">

          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >

            <AlertCircle
              size={20}
              className="shrink-0"
            />

            {error || 'Equipment information is unavailable.'}

          </div>

          <button
            type="button"
            onClick={refresh}
            className={`${secondary} w-full`}
          >

            <RefreshCw size={18} />

            Try Again

          </button>

        </div>

      ) : (

        <>

          {/* EMPLOYEE INFORMATION */}

          <section className="rounded-xl bg-brand-primary p-5 text-white">

            <div className="flex items-center gap-3">

              <div className="rounded-xl bg-white/10 p-3">

                <Wrench size={26} />

              </div>

              <div className="min-w-0">

                <h2 className="break-words text-lg font-semibold">

                  {data.employee.name}

                </h2>

                <p className="mt-1 text-sm text-slate-300">

                  Employee #{data.employee.employeeNumber}

                </p>

                {data.employee.jobTitle && (

                  <p className="mt-1 text-xs text-slate-300">

                    {data.employee.jobTitle}

                  </p>

                )}

              </div>

            </div>

          </section>

          {/* EQUIPMENT STATISTICS */}

          <div className="grid grid-cols-2 gap-3">

            {[
              {
                label: 'Assigned Tools',
                value: data.statistics.total,
                icon: Wrench,
                color: 'text-brand-primary'
              },
              {
                label: 'New or Good',
                value: data.statistics.good,
                icon: CheckCircle2,
                color: 'text-green-700'
              },
              {
                label: 'Fair Condition',
                value: data.statistics.fair,
                icon: Package,
                color: 'text-amber-700'
              },
              {
                label: 'Damaged Tools',
                value: data.statistics.damaged,
                icon: AlertCircle,
                color:
                  data.statistics.damaged > 0
                    ? 'text-red-700'
                    : 'text-app-text'
              }
            ].map(stat => (

              <div
                key={stat.label}
                className="rounded-xl border border-app-border bg-white p-4"
              >

                <div className="flex items-center justify-between gap-2">

                  <p className="text-xs font-medium text-app-muted">

                    {stat.label}

                  </p>

                  <stat.icon
                    size={18}
                    className={stat.color}
                  />

                </div>

                <p className={`mt-3 text-3xl font-bold ${stat.color}`}>

                  {stat.value}

                </p>

              </div>

            ))}

          </div>

          {data.statistics.unknown > 0 && (

            <div className="flex items-start gap-3 rounded-xl border border-app-border bg-white p-4 text-sm text-app-muted">

              <AlertCircle
                size={19}
                className="shrink-0 text-brand-secondary"
              />

              <p>
                {data.statistics.unknown} assigned tool(s)
                have not been inspected.
                Verify their condition before use.
              </p>

            </div>

          )}

          {/* SEARCH AND FILTER */}

          <div className="space-y-3 rounded-xl border border-app-border bg-white p-4">

            <div className="relative">

              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
              />

              <input
                type="search"
                aria-label="Search assigned tools"
                placeholder="Search equipment or ID..."
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                className="w-full rounded-lg border border-app-border bg-app-background py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-secondary"
              />

            </div>

            <select
              aria-label="Filter by condition"
              value={conditionFilter}
              onChange={event =>
                setConditionFilter(event.target.value)
              }
              className="w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text"
            >

              <option value="all">
                All Conditions
              </option>

              {conditions.map(item => (

                <option
                  key={item.value}
                  value={item.value}
                >

                  {item.label}

                </option>

              ))}

            </select>

          </div>

          {/* ASSIGNED EQUIPMENT */}

          <section className="space-y-3">

            <div className="flex items-center justify-between gap-3">

              <h2 className="text-lg font-semibold text-app-text">
                Assigned Equipment
              </h2>

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-app-muted">

                {filteredAssets.length} tools

              </span>

            </div>

            {filteredAssets.length === 0 ? (

              <div className={`${panel} py-10 text-center`}>

                <Package
                  size={36}
                  className="mx-auto mb-3 text-app-muted"
                />

                <p className="font-semibold text-app-text">

                  {assets.length === 0
                    ? 'No equipment assigned'
                    : 'No matching equipment'}

                </p>

                <p className="mt-2 text-sm text-app-muted">

                  {assets.length === 0
                    ? 'Tools assigned by management will appear here.'
                    : 'Try changing your search or condition filter.'}

                </p>

              </div>

            ) : (

              filteredAssets.map(asset => (

                <EquipmentCard
                  key={asset.id}
                  asset={asset}
                  expanded={expandedId === asset.id}
                  onToggle={() =>
                    setExpandedId(previous =>
                      previous === asset.id
                        ? null
                        : asset.id
                    )
                  }
                />

              ))

            )}

          </section>

          {/* CUSTODY INFORMATION */}

          <div className="flex items-start gap-3 rounded-xl border border-app-border bg-white p-4">

            <ShieldCheck
              size={21}
              className="shrink-0 text-brand-secondary"
            />

            <p className="text-xs leading-relaxed text-app-muted">

              This list reflects your recorded equipment
              custody. Only management can change
              assignments at this stage. Equipment returns,
              transfer requests and issue reporting will
              be connected in the next development steps.

            </p>

          </div>

        </>

      )}

    </div>

  )

}
