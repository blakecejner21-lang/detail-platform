import { useEffect, useRef, useState } from 'react'

import {
  Wrench,
  Package,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Circle,
  ShoppingBasket,
  LockKeyhole,
  ClipboardList
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

type ReadinessState = 'have' | 'need' | 'pending'

type EquipmentItem = {
  id: string
  equipmentId: string
  name: string
  type: 'tool' | 'consumable'
  quantity: number | null
  unit: string | null
  required: boolean
  instructions: string | null
  sortOrder: number
}

type EquipmentCheck = {
  requirementId: string
  checkedAt: string
  requestedAt: string | null
  updatedAt: string
}

type EquipmentRequest = {
  requirementId: string
  requestedAt: string
  updatedAt: string
}

type EmployeeReadiness = {
  employeeId: string
  employeeName: string
  assignmentRole: string
  employmentStatus: string
  checks: EquipmentCheck[]
  requests: EquipmentRequest[]
}

type EquipmentData = {
  jobId: string
  configured: boolean
  templateId: string | null
  version: number | null
  viewerRole: 'admin' | 'employee'
  viewerEmployeeId: string | null
  canEdit: boolean
  equipment: EquipmentItem[]
  employees: EmployeeReadiness[]
}

type Props = {
  companyId?: string
  jobId: string
  demo?: boolean
}

type LoadResult = {
  key: string
  data: EquipmentData | null
  error?: string
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'space-y-4 rounded-xl border border-app-border bg-white p-5'

const baseOption =
  'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60'

const inactiveOption =
  'border-app-border bg-white text-app-muted hover:bg-app-background'

// ==========================================
// FORMATTING
// ==========================================

function formatDateTime(value: string) {

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Time unavailable'
  }

  return date.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })

}

function formatQuantity(item: EquipmentItem) {

  if (item.quantity === null) {
    return 'As needed'
  }

  return `${item.quantity}${item.unit ? ` ${item.unit}` : ''}`

}

function getReadinessState(
  itemId: string,
  employee?: EmployeeReadiness
): ReadinessState {

  if (
    employee?.checks.some(
      check => check.requirementId === itemId
    )
  ) {
    return 'have'
  }

  if (
    employee?.requests.some(
      request => request.requirementId === itemId
    )
  ) {
    return 'need'
  }

  return 'pending'

}

// ==========================================
// VALIDATE DATABASE RESPONSE
// ==========================================

function validateResponse(
  data: unknown,
  jobId: string
): EquipmentData {

  const response = data as EquipmentData

  if (
    !response ||
    response.jobId !== jobId ||
    typeof response.configured !== 'boolean' ||
    typeof response.canEdit !== 'boolean' ||
    response.viewerRole !== 'employee' ||
    !response.viewerEmployeeId ||
    !Array.isArray(response.equipment) ||
    !Array.isArray(response.employees)
  ) {

    throw new Error(
      'Invalid equipment readiness response.'
    )

  }

  const employee = response.employees.find(
    item =>
      item.employeeId === response.viewerEmployeeId
  )

  if (
    !employee ||
    !Array.isArray(employee.checks) ||
    !Array.isArray(employee.requests)
  ) {

    throw new Error(
      'Your equipment readiness records are unavailable.'
    )

  }

  return response

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeJobEquipment({
  companyId,
  jobId,
  demo = false
}: Props) {

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [savingItem, setSavingItem] =
    useState<string | null>(null)

  const [saveError, setSaveError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const mounted = useRef(false)

  const actionLock = useRef(false)

  const requestKey =
    `${companyId ?? ''}:${jobId}:${revision}`

  // ========================================
  // COMPONENT LIFECYCLE
  // ========================================

  useEffect(() => {

    mounted.current = true

    return () => {
      mounted.current = false
    }

  }, [])

  // ========================================
  // LOAD EQUIPMENT AND SAVED READINESS
  // ========================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    async function loadEquipment() {

      try {

        const { data, error } =
          await supabase.rpc(
            'manage_job_equipment_readiness',
            {
              p_company_id: companyId,
              p_job_id: jobId,
              p_action: 'read'
            }
          )

        if (error) {
          throw new Error(error.message)
        }

        const response =
          validateResponse(data, jobId)

        if (!active) return

        setResult({
          key: requestKey,
          data: response
        })

        setSaveError('')

      } catch (err) {

        if (!active) return

        setResult({
          key: requestKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to load equipment readiness.'
        })

      }

    }

    void loadEquipment()

    return () => {
      active = false
    }

  }, [companyId, jobId, demo, requestKey])

  // ========================================
  // DERIVED STATE
  // ========================================

  const configuration =
    result?.key === requestKey
      ? result.data
      : null

  const loading =
    !demo &&
    Boolean(companyId) &&
    result?.key !== requestKey

  const loadError =
    result?.key === requestKey
      ? result.error
      : undefined

  const equipment =
    configuration?.equipment ?? []

  const employee =
    configuration?.employees.find(
      item =>
        item.employeeId ===
        configuration.viewerEmployeeId
    )

  const canEdit =
    Boolean(configuration?.canEdit) &&
    !demo &&
    !loading &&
    Boolean(employee) &&
    !saveError

  const busy = savingItem !== null

  // ========================================
  // READINESS CALCULATIONS
  // ========================================

  const confirmedItems =
    equipment.filter(
      item =>
        getReadinessState(
          item.id,
          employee
        ) === 'have'
    )

  const requestedItems =
    equipment.filter(
      item =>
        getReadinessState(
          item.id,
          employee
        ) === 'need'
    )

  const pendingItems =
    equipment.filter(
      item =>
        getReadinessState(
          item.id,
          employee
        ) === 'pending'
    )

  const requiredItems =
    equipment.filter(item => item.required)

  const confirmedRequiredItems =
    requiredItems.filter(
      item =>
        getReadinessState(
          item.id,
          employee
        ) === 'have'
    )

  const requiredCount =
    requiredItems.length

  const remainingRequired =
    requiredCount -
    confirmedRequiredItems.length

  const readinessPercent =
    requiredCount > 0
      ? Math.round(
          confirmedRequiredItems.length /
          requiredCount * 100
        )
      : 100

  const ready =
    Boolean(configuration?.configured) &&
    remainingRequired === 0

  // ========================================
  // REFRESH EQUIPMENT
  // ========================================

  function refresh() {

    if (busy || loading || actionLock.current) return

    setSaveError('')
    setMessage('')

    setRevision(previous => previous + 1)

  }

  // ========================================
  // SAVE EQUIPMENT READINESS
  // ========================================

  async function updateReadiness(
    item: EquipmentItem,
    state: ReadinessState
  ) {

    if (
      !companyId ||
      !configuration ||
      !canEdit ||
      actionLock.current
    ) return

    const currentState =
      getReadinessState(item.id, employee)

    if (currentState === state) return

    actionLock.current = true

    setSavingItem(item.id)
    setSaveError('')
    setMessage('')

    try {

      const { data, error } =
        await supabase.rpc(
          'manage_job_equipment_readiness',
          {
            p_company_id: companyId,
            p_job_id: jobId,
            p_action: state,
            p_requirement_id: item.id
          }
        )

      if (error) {
        throw new Error(error.message)
      }

      const response =
        validateResponse(data, jobId)

      if (!mounted.current) return

      setResult({
        key: requestKey,
        data: response
      })

      setMessage(
        state === 'have'
          ? `${item.name} confirmed.`
          : state === 'need'
            ? `${item.name} added to your pickup list.`
            : `${item.name} reset to pending.`
      )

    } catch (err) {

      if (!mounted.current) return

      setSaveError(
        err instanceof Error
          ? err.message
          : 'Unable to save equipment readiness.'
      )

    } finally {

      actionLock.current = false

      if (mounted.current) {
        setSavingItem(null)
      }

    }

  }

  // ========================================
  // RENDER
  // ========================================

  return (

    <section className={panel}>

      {/* HEADER */}

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <Wrench
            size={22}
            className="shrink-0 text-brand-secondary"
          />

          <div>

            <h2 className="text-lg font-semibold text-app-text">

              Equipment & Supplies

            </h2>

            <p className="mt-1 text-xs text-app-muted">

              Individual equipment preparation

            </p>

          </div>

        </div>

        {!demo && companyId && (

          <button
            type="button"
            aria-label="Refresh equipment"
            disabled={loading || busy}
            onClick={refresh}
            className="rounded-lg p-2 text-brand-secondary hover:bg-app-background disabled:opacity-40"
          >

            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />

          </button>

        )}

      </div>

      {/* DEMO MODE */}

      {demo && (

        <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">

          Sign in to an employee account to confirm
          and request equipment for your appointments.

        </p>

      )}

      {/* MISSING COMPANY */}

      {!demo && !companyId && (

        <p className="text-sm text-app-muted">

          No company account is available.

        </p>

      )}

      {/* LOADING */}

      {loading && (

        <div className="flex items-center justify-center gap-3 py-6 text-sm text-app-muted">

          <LoaderCircle
            size={20}
            className="animate-spin text-brand-secondary"
          />

          Loading equipment readiness...

        </div>

      )}

      {/* LOAD ERROR */}

      {loadError && (

        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <div className="flex items-center gap-2">

            <AlertCircle size={19} />

            <p className="font-semibold">

              Unable to load equipment

            </p>

          </div>

          <p className="mt-2 text-xs">

            {loadError}

          </p>

          <button
            type="button"
            onClick={refresh}
            className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold"
          >

            Try Again

          </button>

        </div>

      )}

      {/* UNCONFIGURED APPOINTMENT */}

      {configuration && !configuration.configured && (

        <div className="rounded-lg border border-app-border bg-app-background p-4">

          <div className="flex items-center gap-2">

            <ClipboardList
              size={19}
              className="text-app-muted"
            />

            <p className="text-sm font-semibold text-app-text">

              No Equipment Configuration Assigned

            </p>

          </div>

          <p className="mt-2 text-xs leading-relaxed text-app-muted">

            This appointment does not have a published
            equipment configuration.

            Confirm equipment requirements with management.

          </p>

        </div>

      )}

      {/* CONFIGURED APPOINTMENT */}

      {configuration?.configured && (

        <>

          <p className="text-sm leading-relaxed text-app-muted">

            Review the equipment required for this appointment.

            Select Have it for equipment you already have,
            or Need it for items you need to collect
            from the equipment box.

          </p>

          {/* EMPLOYEE INFORMATION */}

          {employee && (

            <div className="rounded-lg bg-app-background p-3">

              <p className="text-xs text-app-muted">

                Equipment preparation for

              </p>

              <p className="mt-1 text-sm font-semibold text-app-text">

                {employee.employeeName}

              </p>

            </div>

          )}

          {/* READINESS SUMMARY */}

          <div className="grid grid-cols-3 gap-2">

            <div className="rounded-lg border border-green-100 bg-green-50 p-3">

              <p className="text-xs font-medium text-green-700">

                Have it

              </p>

              <p className="mt-1 text-2xl font-bold text-green-800">

                {confirmedItems.length}

              </p>

            </div>

            <div className="rounded-lg border border-amber-100 bg-amber-50 p-3">

              <p className="text-xs font-medium text-amber-700">

                Need it

              </p>

              <p className="mt-1 text-2xl font-bold text-amber-800">

                {requestedItems.length}

              </p>

            </div>

            <div className="rounded-lg bg-app-background p-3">

              <p className="text-xs font-medium text-app-muted">

                Pending

              </p>

              <p className="mt-1 text-2xl font-bold text-app-text">

                {pendingItems.length}

              </p>

            </div>

          </div>

          {/* REQUIRED EQUIPMENT PROGRESS */}

          <div className="space-y-3 rounded-xl border border-app-border p-4">

            <div className="flex items-center justify-between">

              <p className="text-sm font-semibold text-app-text">

                Equipment Readiness

              </p>

              <p
                className={`text-xl font-bold ${
                  ready
                    ? 'text-green-700'
                    : 'text-brand-primary'
                }`}
              >

                {readinessPercent}%

              </p>

            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-200">

              <div
                className={`h-full rounded-full transition-all ${
                  ready
                    ? 'bg-green-600'
                    : 'bg-brand-secondary'
                }`}
                style={{
                  width: `${readinessPercent}%`
                }}
              />

            </div>

            <p className="text-xs text-app-muted">

              {confirmedRequiredItems.length} of {requiredCount}
              {' '}required items confirmed.

            </p>

            {ready ? (

              <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm font-medium text-green-700">

                <CheckCircle2
                  size={19}
                  className="shrink-0"
                />

                All required equipment confirmed.

              </div>

            ) : (

              <p className="text-xs text-amber-700">

                {remainingRequired} required equipment
                {remainingRequired === 1 ? ' item' : ' items'}
                {' '}remaining.

              </p>

            )}

          </div>

          {/* LOCKED APPOINTMENT */}

          {!configuration.canEdit && (

            <div className="flex items-start gap-2 rounded-lg bg-app-background p-3 text-xs text-app-muted">

              <LockKeyhole
                size={18}
                className="shrink-0"
              />

              Equipment readiness is read-only
              for this appointment.

            </div>

          )}

          {/* SAVE ERROR */}

          {saveError && (

            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >

              <div className="flex items-center gap-2">

                <AlertCircle
                  size={19}
                  className="shrink-0"
                />

                Unable to save equipment readiness.

              </div>

              <p className="mt-2 text-xs">

                {saveError}

              </p>

              <p className="mt-2 text-xs">

                Refresh to verify the latest saved selection.

              </p>

              <button
                type="button"
                disabled={busy}
                onClick={refresh}
                className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold"
              >

                Refresh Equipment

              </button>

            </div>

          )}

          {/* PICKUP LIST */}

          <div className="space-y-3 rounded-xl border border-app-border bg-app-background p-4">

            <div className="flex items-center gap-2">

              <ShoppingBasket
                size={21}
                className="text-brand-secondary"
              />

              <h3 className="font-semibold text-app-text">

                Equipment Box Pickup List

              </h3>

            </div>

            <p className="text-xs leading-relaxed text-app-muted">

              Collect these items before beginning this appointment.

              Once collected, select Have it to confirm possession.

            </p>

            {requestedItems.length === 0 ? (

              <p className="rounded-lg bg-white p-3 text-sm text-app-muted">

                No outstanding equipment requests
                for this appointment.

              </p>

            ) : (

              requestedItems.map(item => (

                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-app-border bg-white p-3"
                >

                  <div className="min-w-0 flex-1">

                    <p className="break-words text-sm font-semibold text-app-text">

                      {item.name}

                    </p>

                    <p className="mt-1 text-xs text-app-muted">

                      Quantity: {formatQuantity(item)}

                    </p>

                  </div>

                  <button
                    type="button"
                    disabled={!canEdit || busy}
                    onClick={() =>
                      void updateReadiness(item, 'have')
                    }
                    className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 disabled:opacity-50"
                  >

                    {savingItem === item.id ? (

                      <LoaderCircle
                        size={16}
                        className="animate-spin"
                      />

                    ) : (

                      <CheckCircle2 size={16} />

                    )}

                    Collected / Have it

                  </button>

                </div>

              ))

            )}

          </div>

          {/* EQUIPMENT CHECKLIST */}

          <div className="space-y-3">

            <h3 className="font-semibold text-app-text">

              Required Equipment & Products

            </h3>

            {equipment.length === 0 && (

              <p className="text-sm text-app-muted">

                No equipment items are listed.

              </p>

            )}

            {equipment.map(item => {

              const state =
                getReadinessState(
                  item.id,
                  employee
                )

              const confirmation =
                employee?.checks.find(
                  check =>
                    check.requirementId === item.id
                )

              const request =
                employee?.requests.find(
                  entry =>
                    entry.requirementId === item.id
                )

              const isSaving =
                savingItem === item.id

              const disabled =
                !canEdit || busy

              return (

                <article
                  key={item.id}
                  className={`space-y-3 rounded-xl border p-4 ${
                    state === 'have'
                      ? 'border-green-200 bg-green-50/30'
                      : state === 'need'
                        ? 'border-amber-200 bg-amber-50/30'
                        : 'border-app-border bg-white'
                  }`}
                >

                  {/* EQUIPMENT INFORMATION */}

                  <div className="flex items-start gap-3">

                    <div className="shrink-0 rounded-lg bg-app-background p-3 text-brand-secondary">

                      {item.type === 'tool'
                        ? <Wrench size={20} />
                        : <Package size={20} />}

                    </div>

                    <div className="min-w-0 flex-1">

                      <div className="flex flex-wrap items-center gap-2">

                        <h4 className="break-words text-sm font-semibold text-app-text">

                          {item.name}

                        </h4>

                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                            item.required
                              ? 'bg-blue-50 text-blue-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >

                          {item.required
                            ? 'Required'
                            : 'Optional'}

                        </span>

                      </div>

                      <p className="mt-1 text-xs text-app-muted">

                        {item.type === 'tool'
                          ? 'Reusable equipment'
                          : 'Consumable'}

                      </p>

                      <p className="mt-1 text-xs font-medium text-app-text">

                        Quantity: {formatQuantity(item)}

                      </p>

                    </div>

                    <div className="shrink-0">

                      {isSaving ? (

                        <LoaderCircle
                          size={21}
                          className="animate-spin text-brand-secondary"
                        />

                      ) : state === 'have' ? (

                        <CheckCircle2
                          size={21}
                          className="text-green-600"
                        />

                      ) : state === 'need' ? (

                        <ShoppingBasket
                          size={21}
                          className="text-amber-600"
                        />

                      ) : (

                        <Circle
                          size={21}
                          className="text-slate-400"
                        />

                      )}

                    </div>

                  </div>

                  {/* ITEM INSTRUCTIONS */}

                  {item.instructions && (

                    <p className="whitespace-pre-wrap rounded-lg bg-app-background p-3 text-xs leading-relaxed text-app-muted">

                      {item.instructions}

                    </p>

                  )}

                  {/* READINESS BUTTONS */}

                  <div
                    className="flex gap-2"
                    role="group"
                    aria-label={`Equipment readiness for ${item.name}`}
                  >

                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={state === 'have'}
                      onClick={() =>
                        void updateReadiness(item, 'have')
                      }
                      className={`${baseOption} ${
                        state === 'have'
                          ? 'border-green-600 bg-green-600 text-white'
                          : inactiveOption
                      }`}
                    >

                      <CheckCircle2 size={15} />

                      Have it

                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={state === 'need'}
                      onClick={() =>
                        void updateReadiness(item, 'need')
                      }
                      className={`${baseOption} ${
                        state === 'need'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : inactiveOption
                      }`}
                    >

                      <Package size={15} />

                      Need it

                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={state === 'pending'}
                      onClick={() =>
                        void updateReadiness(item, 'pending')
                      }
                      className={`${baseOption} ${
                        state === 'pending'
                          ? 'border-slate-500 bg-slate-500 text-white'
                          : inactiveOption
                      }`}
                    >

                      <Circle size={15} />

                      Pending

                    </button>

                  </div>

                  {/* CONFIRMATION TIMESTAMP */}

                  {state === 'have' && confirmation && (

                    <p className="text-xs text-green-700">

                      Confirmed {formatDateTime(
                        confirmation.checkedAt
                      )}

                    </p>

                  )}

                  {/* REQUEST TIMESTAMP */}

                  {state === 'need' && request && (

                    <p className="text-xs text-amber-700">

                      Requested {formatDateTime(
                        request.requestedAt
                      )}

                      {' · Collect from equipment box'}

                    </p>

                  )}

                  {state === 'pending' && (

                    <p className="text-xs text-app-muted">

                      Equipment not yet reviewed.

                    </p>

                  )}

                </article>

              )

            })}

          </div>

          {/* SAVE STATUS */}

          {busy && (

            <div
              role="status"
              className="flex items-center gap-2 rounded-lg bg-app-background p-3 text-xs text-app-muted"
            >

              <LoaderCircle
                size={17}
                className="animate-spin"
              />

              Saving equipment readiness...

            </div>

          )}

          {message && !busy && !saveError && (

            <div
              role="status"
              className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-700"
            >

              <CheckCircle2
                size={18}
                className="shrink-0"
              />

              {message}

            </div>

          )}

          {/* CONFIGURATION INFORMATION */}

          <div className="space-y-2 border-t border-app-border pt-3">

            <p className="text-xs text-app-muted">

              Service configuration version {configuration.version}

            </p>

            <p className="text-xs leading-relaxed text-app-muted">

              Equipment requirements are provided by management.

              Your selections are saved automatically
              and are specific to your assigned appointment.

            </p>

            <p className="text-xs leading-relaxed text-app-muted">

              Management can review your equipment confirmations
              and outstanding equipment requests.

            </p>

          </div>

        </>

      )}

    </section>

  )

}