import { useEffect, useState } from 'react'

import {
  Wrench,
  Package,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  ClipboardList
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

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

type EquipmentData = {
  jobId: string
  configured: boolean
  templateId: string | null
  version: number | null
  equipment: EquipmentItem[]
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
// MAIN COMPONENT
// ==========================================

export default function EmployeeJobEquipment({
  companyId,
  jobId,
  demo = false
}: Props) {

  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const requestKey =
    `${companyId ?? ''}:${jobId}:${revision}`

  // ========================================
  // LOAD ASSIGNED EQUIPMENT
  // ========================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    async function loadEquipment() {

      try {

        const { data, error } =
          await supabase.rpc(
            'get_employee_job_equipment',
            {
              p_company_id: companyId,
              p_job_id: jobId
            }
          )

        if (error) {
          throw new Error(error.message)
        }

        const response = data as EquipmentData

        if (
          !response ||
          response.jobId !== jobId ||
          typeof response.configured !== 'boolean' ||
          !Array.isArray(response.equipment)
        ) {

          throw new Error(
            'Invalid equipment configuration response.'
          )

        }

        if (!active) return

        setResult({
          key: requestKey,
          data: response
        })

      } catch (err) {

        if (!active) return

        setResult({
          key: requestKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to load equipment requirements.'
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

  const error =
    result?.key === requestKey
      ? result.error
      : undefined

  const equipment =
    configuration?.equipment ?? []

  const requiredCount =
    equipment.filter(item => item.required).length

  // ========================================
  // EQUIPMENT SECTION
  // ========================================

  return (

    <section className="space-y-4 rounded-xl border border-app-border bg-white p-5">

      {/* HEADER */}

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <Wrench
            size={21}
            className="shrink-0 text-brand-secondary"
          />

          <h2 className="text-lg font-semibold text-app-text">

            Equipment & Supplies

          </h2>

        </div>

        {!demo && companyId && (

          <button
            type="button"
            aria-label="Refresh equipment"
            disabled={loading}
            onClick={() =>
              setRevision(previous => previous + 1)
            }
            className="rounded-lg p-2 text-app-muted hover:bg-app-background disabled:opacity-40"
          >

            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />

          </button>

        )}

      </div>

      {/* DEMO MODE */}

      {demo && (

        <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">

          Equipment requirements are available on
          assigned company appointments.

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

          Loading equipment requirements...

        </div>

      )}

      {/* ERROR */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle
            size={19}
            className="shrink-0"
          />

          <div>

            <p className="font-medium">

              Unable to load equipment

            </p>

            <p className="mt-1 text-xs">
              {error}
            </p>

          </div>

        </div>

      )}

      {/* UNCONFIGURED APPOINTMENT */}

      {configuration && !configuration.configured && (

        <div className="rounded-lg border border-app-border bg-app-background p-4">

          <div className="flex items-center gap-2">

            <ClipboardList
              size={18}
              className="text-app-muted"
            />

            <p className="text-sm font-medium text-app-text">

              No Equipment Configuration Assigned

            </p>

          </div>

          <p className="mt-2 text-xs leading-relaxed text-app-muted">

            Management has not assigned a published
            equipment configuration to this appointment.

            Follow the existing service instructions
            and confirm requirements with management.

          </p>

        </div>

      )}

      {/* CONFIGURED APPOINTMENT */}

      {configuration?.configured && (

        <>

          <p className="text-sm leading-relaxed text-app-muted">

            Review the equipment and supplies required
            for this service before beginning work.

          </p>

          {/* SUMMARY */}

          <div className="grid grid-cols-2 gap-3">

            <div className="rounded-lg bg-app-background p-3">

              <p className="text-xs text-app-muted">

                Equipment Items

              </p>

              <p className="mt-1 text-xl font-bold text-brand-primary">

                {equipment.length}

              </p>

            </div>

            <div className="rounded-lg bg-app-background p-3">

              <p className="text-xs text-app-muted">

                Required Items

              </p>

              <p className="mt-1 text-xl font-bold text-brand-primary">

                {requiredCount}

              </p>

            </div>

          </div>

          {/* EMPTY CONFIGURATION */}

          {equipment.length === 0 && (

            <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">

              No equipment items are listed in the
              assigned configuration.

            </p>

          )}

          {/* EQUIPMENT ITEMS */}

          <div className="divide-y divide-app-border rounded-xl border border-app-border">

            {equipment.map(item => (

              <div
                key={item.id}
                className="flex items-start gap-3 p-3 sm:p-4"
              >

                {/* EQUIPMENT ICON */}

                <div className="shrink-0 rounded-lg bg-app-background p-3 text-brand-secondary">

                  {item.type === 'consumable'
                    ? <Package size={19} />
                    : <Wrench size={19} />}

                </div>

                {/* EQUIPMENT INFORMATION */}

                <div className="min-w-0 flex-1">

                  <div className="flex flex-wrap items-center gap-2">

                    <p className="break-words text-sm font-semibold text-app-text">

                      {item.name}

                    </p>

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

                    {item.type === 'consumable'
                      ? 'Consumable'
                      : 'Reusable equipment'}

                  </p>

                  <p className="mt-1 text-xs font-medium text-app-text">

                    {item.quantity !== null
                      ? `Quantity: ${item.quantity}${item.unit ? ` ${item.unit}` : ''}`
                      : 'Quantity: As needed'}

                  </p>

                  {item.instructions && (

                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-app-background p-2 text-xs leading-relaxed text-app-muted">

                      {item.instructions}

                    </p>

                  )}

                </div>

              </div>

            ))}

          </div>

          {/* VERSION INFORMATION */}

          <div className="space-y-1 border-t border-app-border pt-3">

            <p className="text-xs text-app-muted">

              Service configuration version {configuration.version}

            </p>

            <p className="text-xs text-app-muted">

              Requirements are automatically loaded
              from the management-approved service
              configuration assigned to this appointment.

            </p>

            <p className="text-xs text-app-muted">

              Equipment readiness confirmations
              will be enabled in the next update.

            </p>

          </div>

        </>

      )}

    </section>

  )

}