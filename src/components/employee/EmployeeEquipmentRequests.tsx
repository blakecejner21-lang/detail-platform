import { useEffect, useState } from 'react'

import {
  ClipboardList,
  Plus,
  X,
  Clock3,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
  CalendarDays,
  Package,
  ChevronDown,
  ChevronUp,
  Ban,
  ShieldCheck,
  BriefcaseBusiness,
  UserRound,
  Ship,
  Wrench
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// TYPES
// ==========================================

type RequestStatus =
  | 'pending'
  | 'approved'
  | 'reserved'
  | 'fulfilled'
  | 'denied'
  | 'cancelled'

type EquipmentTool = {
  id: string
  name: string
  description: string | null
}

type AssignedJob = {
  id: string
  jobNumber: number
  serviceName: string
  scheduledStart: string | null
  customerName: string
  vesselName: string | null
  vesselLength: number | null
}

type EquipmentRequest = {
  id: string
  jobId: string | null
  jobNumber: number | null
  equipmentId: string
  equipmentName: string
  quantity: number
  neededAt: string
  reason: string | null
  status: RequestStatus
  createdAt: string
  updatedAt: string
  cancelledAt: string | null
}

type RequestData = {
  companyId: string
  employeeId: string
  savedId: string | null
  jobs: AssignedJob[]
  tools: EquipmentTool[]
  requests: EquipmentRequest[]
}

type LoadResult = {
  key: string
  data?: RequestData
  error?: string
}

type Props = {
  companyId: string
}

// ==========================================
// CONFIGURATION
// ==========================================

const pickupLeadMinutes = 60

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-5'

const field =
  'w-full min-w-0 rounded-lg border border-app-border bg-white px-3 py-3 text-base text-app-text outline-none focus:border-brand-secondary disabled:opacity-50'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const labelStyle =
  'mb-2 block text-sm font-medium text-app-text'

// ==========================================
// REQUEST STATUS CONFIGURATION
// ==========================================

const statusConfig = {

  pending: {
    label: 'Pending',
    style: 'bg-amber-50 text-amber-700',
    icon: Clock3
  },

  approved: {
    label: 'Approved',
    style: 'bg-green-50 text-green-700',
    icon: CheckCircle2
  },

  reserved: {
    label: 'Reserved',
    style: 'bg-blue-50 text-blue-700',
    icon: ShieldCheck
  },

  fulfilled: {
    label: 'Fulfilled',
    style: 'bg-emerald-50 text-emerald-700',
    icon: CheckCircle2
  },

  denied: {
    label: 'Denied',
    style: 'bg-red-50 text-red-700',
    icon: Ban
  },

  cancelled: {
    label: 'Cancelled',
    style: 'bg-slate-100 text-slate-600',
    icon: X
  }

}

// ==========================================
// DATE FORMATTING
// ==========================================

function formatDate(value: string | null) {

  if (!value) return 'Not scheduled'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Not scheduled'
  }

  return date.toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  })

}

// ==========================================
// LOCAL DATE INPUT FORMAT
// ==========================================

function localInput(ms: number) {

  const date = new Date(ms)

  return new Date(
    ms - date.getTimezoneOffset() * 60000
  )
    .toISOString()
    .slice(0, 16)

}

// ==========================================
// AUTOMATIC PICKUP SUGGESTION
// ==========================================

function suggestedPickup(
  start: string | null
) {

  const now = Date.now()

  const pickup =
    Date.parse(start ?? '') -
    pickupLeadMinutes * 60000

  if (
    !Number.isFinite(pickup) ||
    pickup <= now
  ) {
    return ''
  }

  const value = localInput(pickup)

  return Date.parse(value) > now
    ? value
    : ''

}

// ==========================================
// VESSEL DESCRIPTION
// ==========================================

function vesselDescription(job: AssignedJob) {

  const length =
    job.vesselLength !== null
      ? `${job.vesselLength} ft`
      : ''

  const name =
    job.vesselName || 'Unnamed Vessel'

  return [length, name]
    .filter(Boolean)
    .join(' ')

}

// ==========================================
// VALIDATE DATABASE RESPONSE
// ==========================================

function validateResponse(
  response: unknown,
  companyId: string
): RequestData {

  const data = response as RequestData

  if (
    !data ||
    data.companyId !== companyId ||
    !data.employeeId ||
    !Array.isArray(data.jobs) ||
    !Array.isArray(data.tools) ||
    !Array.isArray(data.requests)
  ) {

    throw new Error(
      'Invalid equipment request response. Verify SQL 036 has been installed.'
    )

  }

  return data

}

// ==========================================
// REQUEST STATUS BADGE
// ==========================================

function RequestStatusBadge({
  status
}: {
  status: RequestStatus
}) {

  const config = statusConfig[status]

  if (!config) {

    return (

      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">

        Unknown

      </span>

    )

  }

  const Icon = config.icon

  return (

    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${config.style}`}
    >

      <Icon size={14} />

      {config.label}

    </span>

  )

}

// ==========================================
// SELECTED JOB INFORMATION
// ==========================================

function SelectedJobCard({
  job
}: {
  job: AssignedJob
}) {

  const details = [

    {
      label: 'Customer',
      value: job.customerName || 'Not recorded',
      icon: UserRound
    },

    {
      label: 'Vessel',
      value: vesselDescription(job),
      icon: Ship
    },

    {
      label: 'Service',
      value: job.serviceName,
      icon: Wrench
    },

    {
      label: 'Appointment',
      value: formatDate(job.scheduledStart),
      icon: CalendarDays
    }

  ]

  return (

    <div className="overflow-hidden rounded-xl border border-app-border">

      <div className="flex items-center gap-3 bg-brand-primary p-4 text-white">

        <div className="rounded-lg bg-white/10 p-2">

          <BriefcaseBusiness size={21} />

        </div>

        <div>

          <p className="text-xs font-medium text-white/70">

            Assigned Job

          </p>

          <p className="mt-0.5 font-semibold">

            Job #{job.jobNumber}

          </p>

        </div>

      </div>

      <div className="divide-y divide-app-border bg-app-background px-4">

        {details.map(detail => (

          <div
            key={detail.label}
            className="flex items-start gap-3 py-3"
          >

            <detail.icon
              size={19}
              className="mt-0.5 shrink-0 text-brand-secondary"
            />

            <div className="min-w-0">

              <p className="text-xs font-medium text-app-muted">

                {detail.label}

              </p>

              <p className="mt-1 break-words text-sm font-semibold text-app-text">

                {detail.value}

              </p>

            </div>

          </div>

        ))}

      </div>

    </div>

  )

}

// ==========================================
// INDIVIDUAL REQUEST CARD
// ==========================================

function RequestCard({
  request,
  job,
  expanded,
  onToggle,
  onCancel,
  saving
}: {
  request: EquipmentRequest
  job?: AssignedJob
  expanded: boolean
  onToggle: () => void
  onCancel: () => void
  saving: boolean
}) {

  const [confirmCancel, setConfirmCancel] =
    useState(false)

  return (

    <article className="overflow-hidden rounded-xl border border-app-border bg-white">

      <button
        type="button"
        aria-expanded={expanded}
        disabled={saving}
        onClick={() => {

          setConfirmCancel(false)
          onToggle()

        }}
        className="flex w-full items-center gap-3 p-4 text-left"
      >

        <div className="shrink-0 rounded-xl bg-app-background p-3 text-brand-secondary">

          <Package size={22} />

        </div>

        <div className="min-w-0 flex-1">

          <h3 className="break-words text-base font-semibold text-app-text">

            {request.equipmentName}

          </h3>

          <p className="mt-1 text-sm text-app-muted">

            Quantity: {request.quantity}

          </p>

          {request.jobNumber !== null && (

            <p className="mt-1 text-sm font-medium text-brand-secondary">

              Job #{request.jobNumber}

            </p>

          )}

          <div className="mt-2">

            <RequestStatusBadge
              status={request.status}
            />

          </div>

        </div>

        {expanded ? (

          <ChevronUp
            size={20}
            className="shrink-0 text-app-muted"
          />

        ) : (

          <ChevronDown
            size={20}
            className="shrink-0 text-app-muted"
          />

        )}

      </button>

      {/* REQUESTED PICKUP TIME */}

      <div className="flex items-center gap-2 px-4 pb-4 text-sm text-app-muted">

        <CalendarDays
          size={17}
          className="shrink-0 text-brand-secondary"
        />

        <span>

          Needed {formatDate(request.neededAt)}

        </span>

      </div>

      {/* EXPANDED INFORMATION */}

      {expanded && (

        <div className="space-y-4 border-t border-app-border p-4">

          {/* ASSOCIATED JOB */}

          {job ? (

            <SelectedJobCard job={job} />

          ) : request.jobId ? (

            <div className="rounded-lg bg-app-background p-4">

              <p className="text-sm font-semibold text-app-text">

                Job #{request.jobNumber ?? 'Unknown'}

              </p>

              <p className="mt-1 text-xs text-app-muted">

                This job is no longer in your
                active assignments.

              </p>

            </div>

          ) : (

            <div className="rounded-lg bg-app-background p-4">

              <p className="text-sm text-app-muted">

                This request was created before
                job linking was introduced.

              </p>

            </div>

          )}

          {/* OPTIONAL NOTES */}

          {request.reason && (

            <div>

              <p className="text-xs font-medium text-app-muted">

                Additional Notes

              </p>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-app-text">

                {request.reason}

              </p>

            </div>

          )}

          {/* SUBMISSION DATE */}

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs font-medium text-app-muted">

              Submitted

            </p>

            <p className="mt-1 text-sm font-medium text-app-text">

              {formatDate(request.createdAt)}

            </p>

          </div>

          {/* CANCELLATION DATE */}

          {request.cancelledAt && (

            <div className="rounded-lg bg-app-background p-3">

              <p className="text-xs font-medium text-app-muted">

                Cancelled

              </p>

              <p className="mt-1 text-sm font-medium text-app-text">

                {formatDate(request.cancelledAt)}

              </p>

            </div>

          )}

          {/* PENDING REQUEST */}

          {request.status === 'pending' && (

            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">

              <Clock3
                size={19}
                className="shrink-0 text-amber-700"
              />

              <p className="text-sm text-amber-800">

                Your request is awaiting management
                review. Equipment has not yet been
                reserved.

              </p>

            </div>

          )}

          {/* CANCEL REQUEST */}

          {request.status === 'pending' && (

            confirmCancel ? (

              <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4">

                <p className="text-sm font-semibold text-red-800">

                  Cancel this equipment request?

                </p>

                <p className="text-sm text-red-700">

                  You will need to submit a new
                  request if you change your mind.

                </p>

                <div className="grid grid-cols-2 gap-3">

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      setConfirmCancel(false)
                    }
                    className={secondary}
                  >

                    Keep Request

                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={onCancel}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >

                    {saving && (

                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />

                    )}

                    {saving
                      ? 'Cancelling...'
                      : 'Confirm'}

                  </button>

                </div>

              </div>

            ) : (

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setConfirmCancel(true)
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm font-medium text-red-700"
              >

                <X size={18} />

                Cancel Request

              </button>

            )

          )}

        </div>

      )}

    </article>

  )

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeEquipmentRequests({
  companyId
}: Props) {

  return (

    <EquipmentRequestsContent
      key={companyId}
      companyId={companyId}
    />

  )

}

// ==========================================
// EMPLOYEE EQUIPMENT REQUEST CONTENT
// ==========================================

function EquipmentRequestsContent({
  companyId
}: Props) {

  // ========================================
  // DATA STATE
  // ========================================

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  // ========================================
  // INTERFACE STATE
  // ========================================

  const [showForm, setShowForm] =
    useState(false)

  const [showHistory, setShowHistory] =
    useState(false)

  const [expandedId, setExpandedId] =
    useState<string | null>(null)

  // ========================================
  // REQUEST FORM STATE
  // ========================================

  const [jobId, setJobId] =
    useState('')

  const [equipmentId, setEquipmentId] =
    useState('')

  const [quantity, setQuantity] =
    useState('1')

  const [neededAt, setNeededAt] =
    useState('')

  const [notes, setNotes] =
    useState('')

  const [pickupSuggested, setPickupSuggested] =
    useState(false)

  // ========================================
  // ACTION STATE
  // ========================================

  const [saving, setSaving] =
    useState(false)

  const [actionError, setActionError] =
    useState('')

  const [success, setSuccess] =
    useState('')

  const requestKey =
    `${companyId}:${revision}`

  // ========================================
  // LOAD EQUIPMENT REQUESTS
  // ========================================

  useEffect(() => {

    if (!companyId) return

    let active = true

    async function loadRequests() {

      try {

        const {

          data,

          error

        } = await supabase.rpc(

          'employee_equipment_requests',

          {
            p_company_id: companyId,
            p_action: 'read'
          }

        )

        if (error) {

          throw new Error(error.message)

        }

        const response = validateResponse(
          data,
          companyId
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
                : 'Unable to load equipment requests.'

          })

        }

      }

    }

    void loadRequests()

    return () => {
      active = false
    }

  }, [
    companyId,
    requestKey
  ])

  // ========================================
  // CURRENT DATA
  // ========================================

  const currentResult =
    result?.key === requestKey
      ? result
      : null

  const data = currentResult?.data

  const loading =
    Boolean(companyId) && !currentResult

  const jobs = data?.jobs ?? []

  const tools = data?.tools ?? []

  const requests = data?.requests ?? []

  // ========================================
  // SELECTED JOB AND EQUIPMENT
  // ========================================

  const selectedJob = jobs.find(
    job => job.id === jobId
  )

  const selectedTool = tools.find(
    tool => tool.id === equipmentId
  )

  // ========================================
  // REQUEST FILTERING
  // ========================================

  const activeRequests = requests.filter(
    request =>

      request.status === 'pending' ||
      request.status === 'approved' ||
      request.status === 'reserved'

  )

  const previousRequests = requests.filter(
    request =>

      request.status === 'cancelled' ||
      request.status === 'fulfilled' ||
      request.status === 'denied'

  )

  const pendingCount = requests.filter(
    request => request.status === 'pending'
  ).length

  // ========================================
  // DATE AND QUANTITY VALIDATION
  // ========================================

  const quantityNumber = Number(quantity)

  const requestedDate = neededAt
    ? new Date(neededAt)
    : null

  const validDate = Boolean(

    requestedDate &&

    Number.isFinite(requestedDate.getTime()) &&

    localInput(requestedDate.getTime()) === neededAt

  )

  const scheduledStart =
    selectedJob?.scheduledStart
      ? Date.parse(selectedJob.scheduledStart)
      : null

  const pickupAfterAppointment = Boolean(

    validDate &&

    requestedDate &&

    scheduledStart !== null &&

    Number.isFinite(scheduledStart) &&

    requestedDate.getTime() > scheduledStart

  )

  const canSubmit = Boolean(

    selectedJob &&

    selectedTool &&

    Number.isSafeInteger(quantityNumber) &&

    quantityNumber >= 1 &&

    quantityNumber <= 2147483647 &&

    validDate &&

    !saving

  )

  // ========================================
  // HANDLE JOB SELECTION
  // ========================================

  function changeJob(id: string) {

    setJobId(id)

    setActionError('')

    const job = jobs.find(
      item => item.id === id
    )

    if (!job) {

      setNeededAt('')

      setPickupSuggested(false)

      return

    }

    const suggestion = suggestedPickup(
      job.scheduledStart
    )

    setNeededAt(suggestion)

    setPickupSuggested(Boolean(suggestion))

  }

  // ========================================
  // RESET FORM
  // ========================================

  function resetForm() {

    setJobId('')

    setEquipmentId('')

    setQuantity('1')

    setNeededAt('')

    setNotes('')

    setPickupSuggested(false)

    setActionError('')

  }

  // ========================================
  // REFRESH REQUESTS
  // ========================================

  function refresh() {

    setActionError('')

    setSuccess('')

    setRevision(previous => previous + 1)

  }

  // ========================================
  // SUBMIT EQUIPMENT REQUEST
  // ========================================

  async function submitRequest() {

    if (

      !canSubmit ||

      !requestedDate ||

      !selectedJob ||

      !selectedTool ||

      saving

    ) {
      return
    }

    if (requestedDate.getTime() <= Date.now()) {

      setActionError(
        'Please select a future pickup date and time.'
      )

      return

    }

    setSaving(true)

    setActionError('')

    setSuccess('')

    try {

      const {

        data: response,

        error

      } = await supabase.rpc(

        'employee_equipment_requests',

        {

          p_company_id: companyId,

          p_action: 'submit',

          p_job_id: selectedJob.id,

          p_equipment_id: selectedTool.id,

          p_quantity: quantityNumber,

          p_needed_at:
            requestedDate.toISOString(),

          p_reason:
            notes.trim() || null

        }

      )

      if (error) {

        throw new Error(error.message)

      }

      const updatedData = validateResponse(
        response,
        companyId
      )

      if (!updatedData.savedId) {

        throw new Error(
          'Unable to verify the request. Refresh before submitting again.'
        )

      }

      setResult({

        key: requestKey,

        data: updatedData

      })

      setSuccess(
        `${selectedTool.name} requested successfully for Job #${selectedJob.jobNumber}.`
      )

      setExpandedId(updatedData.savedId)

      resetForm()

      setShowForm(false)

    } catch (err) {

      setActionError(

        err instanceof Error
          ? err.message
          : 'Unable to submit equipment request.'

      )

    } finally {

      setSaving(false)

    }

  }

  // ========================================
  // CANCEL EQUIPMENT REQUEST
  // ========================================

  async function cancelRequest(
    requestId: string
  ) {

    if (saving) return

    setSaving(true)

    setActionError('')

    setSuccess('')

    try {

      const {

        data: response,

        error

      } = await supabase.rpc(

        'employee_equipment_requests',

        {

          p_company_id: companyId,

          p_action: 'cancel',

          p_request_id: requestId

        }

      )

      if (error) {

        throw new Error(error.message)

      }

      const updatedData = validateResponse(
        response,
        companyId
      )

      if (updatedData.savedId !== requestId) {

        throw new Error(
          'Unable to verify cancellation. Refresh your requests.'
        )

      }

      setResult({

        key: requestKey,

        data: updatedData

      })

      setExpandedId(null)

      setSuccess(
        'Equipment request cancelled successfully.'
      )

    } catch (err) {

      setActionError(

        err instanceof Error
          ? err.message
          : 'Unable to cancel equipment request.'

      )

    } finally {

      setSaving(false)

    }

  }

  // ========================================
  // LOADING
  // ========================================

  if (loading) {

    return (

      <div className={`${panel} flex items-center justify-center gap-3`}>

        <LoaderCircle
          size={22}
          className="animate-spin text-brand-secondary"
        />

        <p className="text-sm text-app-muted">

          Loading equipment requests...

        </p>

      </div>

    )

  }

  // ========================================
  // LOAD ERROR
  // ========================================

  if (!data) {

    return (

      <div className={`${panel} space-y-4`}>

        <div
          role="alert"
          className="flex items-start gap-3 text-sm text-red-700"
        >

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          {currentResult?.error ||
            'Equipment requests are unavailable.'}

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

    )

  }

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (

    <section className="space-y-4">

      {/* REQUEST HEADER */}

      <div className={`${panel} space-y-4`}>

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-app-background p-3 text-brand-secondary">

            <ClipboardList size={24} />

          </div>

          <div className="min-w-0 flex-1">

            <h2 className="text-lg font-semibold text-app-text">

              My Requests

            </h2>

            <p className="mt-1 text-xs text-app-muted">

              {pendingCount} pending management review

            </p>

          </div>

          <button
            type="button"
            aria-label="Refresh equipment requests"
            disabled={saving}
            onClick={refresh}
            className="rounded-lg border border-app-border p-3 text-brand-secondary"
          >

            <RefreshCw size={18} />

          </button>

        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => {

            setActionError('')

            setSuccess('')

            setShowForm(previous => !previous)

          }}
          className={`${primary} w-full`}
        >

          {showForm ? (

            <X size={19} />

          ) : (

            <Plus size={19} />

          )}

          {showForm
            ? 'Close Request Form'
            : 'Request Equipment'}

        </button>

      </div>

      {/* SUCCESS MESSAGE */}

      {success && (

        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4"
        >

          <CheckCircle2
            size={20}
            className="shrink-0 text-green-600"
          />

          <p className="min-w-0 flex-1 text-sm text-green-800">

            {success}

          </p>

          <button
            type="button"
            aria-label="Dismiss confirmation"
            onClick={() => setSuccess('')}
            className="text-green-700"
          >

            <X size={18} />

          </button>

        </div>

      )}

      {/* ACTION ERROR */}

      {actionError && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >

          <AlertCircle
            size={20}
            className="shrink-0 text-red-600"
          />

          <p className="min-w-0 flex-1 text-sm text-red-800">

            {actionError}

          </p>

        </div>

      )}

      {/* REQUEST FORM */}

      {showForm && (

        <div className={`${panel} space-y-5`}>

          <div>

            <h3 className="text-lg font-semibold text-app-text">

              Request Equipment

            </h3>

            <p className="mt-1 text-sm leading-relaxed text-app-muted">

              Select an assigned job and the
              equipment you need to complete it.

            </p>

          </div>

          {/* NO ASSIGNED JOBS */}

          {jobs.length === 0 ? (

            <div className="rounded-xl border border-app-border bg-app-background p-6 text-center">

              <BriefcaseBusiness
                size={36}
                className="mx-auto mb-3 text-app-muted"
              />

              <p className="font-semibold text-app-text">

                No active assignments

              </p>

              <p className="mt-2 text-sm leading-relaxed text-app-muted">

                Equipment requests require an
                active job assignment. Contact
                management if a job is missing.

              </p>

            </div>

          ) : tools.length === 0 ? (

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

              No active tools are available in
              the equipment catalog.

            </div>

          ) : (

            <fieldset
              disabled={saving}
              className="min-w-0 space-y-5"
            >

              {/* ASSIGNED JOB SELECTION */}

              <label className="block">

                <span className={labelStyle}>

                  Assigned Job

                </span>

                <select
                  value={selectedJob ? jobId : ''}
                  onChange={event =>
                    changeJob(event.target.value)
                  }
                  className={field}
                >

                  <option value="">

                    Select an assigned job

                  </option>

                  {jobs.map(job => (

                    <option
                      key={job.id}
                      value={job.id}
                    >

                      #{job.jobNumber}

                      {' - '}

                      {job.serviceName}

                      {' - '}

                      {job.vesselName ||
                        job.customerName}

                      {' - '}

                      {formatDate(job.scheduledStart)}

                    </option>

                  ))}

                </select>

                <span className="mt-2 block text-xs text-app-muted">

                  {jobs.length} active assignment(s)

                </span>

              </label>

              {/* JOB REMOVED AFTER REFRESH */}

              {jobId && !selectedJob && (

                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                  Your previous job selection is
                  no longer available. Select another
                  active assignment.

                </div>

              )}

              {/* SELECTED JOB DETAILS */}

              {selectedJob && (

                <>

                  <SelectedJobCard
                    job={selectedJob}
                  />

                  {/* EQUIPMENT SELECTION */}

                  <label className="block">

                    <span className={labelStyle}>

                      Equipment Needed

                    </span>

                    <select
                      value={selectedTool ? equipmentId : ''}
                      onChange={event => {

                        setEquipmentId(
                          event.target.value
                        )

                        setActionError('')

                      }}
                      className={field}
                    >

                      <option value="">

                        Select equipment

                      </option>

                      {tools.map(tool => (

                        <option
                          key={tool.id}
                          value={tool.id}
                        >

                          {tool.name}

                        </option>

                      ))}

                    </select>

                  </label>

                  {/* EQUIPMENT INFORMATION */}

                  {selectedTool && (

                    <div className="flex items-start gap-3 rounded-xl bg-app-background p-4">

                      <Package
                        size={22}
                        className="shrink-0 text-brand-secondary"
                      />

                      <div className="min-w-0">

                        <p className="break-words font-semibold text-app-text">

                          {selectedTool.name}

                        </p>

                        {selectedTool.description && (

                          <p className="mt-1 break-words text-sm leading-relaxed text-app-muted">

                            {selectedTool.description}

                          </p>

                        )}

                      </div>

                    </div>

                  )}

                  {/* QUANTITY */}

                  <label className="block">

                    <span className={labelStyle}>

                      Quantity Needed

                    </span>

                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={quantity}
                      onChange={event =>
                        setQuantity(event.target.value)
                      }
                      className={field}
                    />

                  </label>

                  {/* PICKUP DATE AND TIME */}

                  <label className="block">

                    <span className={labelStyle}>

                      Needed By

                    </span>

                    <input
                      type="datetime-local"
                      value={neededAt}
                      onChange={event => {

                        setNeededAt(
                          event.target.value
                        )

                        setPickupSuggested(false)

                        setActionError('')

                      }}
                      className={field}
                    />

                    {pickupSuggested && (

                      <span className="mt-2 flex items-start gap-2 text-xs text-green-700">

                        <CheckCircle2
                          size={15}
                          className="shrink-0"
                        />

                        Suggested pickup is one hour
                        before your appointment.
                        You can adjust this time.

                      </span>

                    )}

                    {!neededAt && (

                      <span className="mt-2 block text-xs text-app-muted">

                        Select a future pickup
                        date and time.

                      </span>

                    )}

                    <span className="mt-2 block text-xs text-app-muted">

                      Enter pickup time in your
                      device's local time zone.

                    </span>

                  </label>

                  {/* COMPANY TIME PREVIEW */}

                  {validDate && requestedDate && (

                    <div className="flex items-center gap-3 rounded-lg bg-app-background p-3">

                      <CalendarDays
                        size={20}
                        className="shrink-0 text-brand-secondary"
                      />

                      <div>

                        <p className="text-xs text-app-muted">

                          Pickup in Company Time

                        </p>

                        <p className="mt-1 text-sm font-medium text-app-text">

                          {formatDate(
                            requestedDate.toISOString()
                          )}

                        </p>

                      </div>

                    </div>

                  )}

                  {/* LATE PICKUP WARNING */}

                  {pickupAfterAppointment && (

                    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

                      <AlertCircle
                        size={19}
                        className="shrink-0 text-amber-700"
                      />

                      <p className="text-sm text-amber-800">

                        Your requested pickup is after
                        the scheduled start of this job.
                        Verify the time before submitting.

                      </p>

                    </div>

                  )}

                  {/* OPTIONAL NOTES */}

                  <label className="block">

                    <span className={labelStyle}>

                      Additional Notes (Optional)

                    </span>

                    <textarea
                      rows={3}
                      maxLength={1000}
                      placeholder="Specific attachments, accessories or special instructions..."
                      value={notes}
                      onChange={event =>
                        setNotes(event.target.value)
                      }
                      className={`${field} resize-none`}
                    />

                    <span className="mt-1 block text-right text-xs text-app-muted">

                      {notes.length} / 1000

                    </span>

                  </label>

                  {/* REQUEST INFORMATION */}

                  <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

                    <AlertCircle
                      size={19}
                      className="shrink-0 text-blue-600"
                    />

                    <p className="text-sm leading-relaxed text-blue-800">

                      This request will be attached
                      to Job #{selectedJob.jobNumber}.
                      Management must review the request
                      before equipment is reserved.

                    </p>

                  </div>

                  {/* SUBMIT REQUEST */}

                  <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={() =>
                      void submitRequest()
                    }
                    className={`${primary} w-full`}
                  >

                    {saving ? (

                      <LoaderCircle
                        size={19}
                        className="animate-spin"
                      />

                    ) : (

                      <ClipboardList size={19} />

                    )}

                    {saving
                      ? 'Submitting...'
                      : 'Submit Request'}

                  </button>

                </>

              )}

              {/* CANCEL FORM */}

              <button
                type="button"
                disabled={saving}
                onClick={() => {

                  resetForm()

                  setShowForm(false)

                }}
                className={`${secondary} w-full`}
              >

                Cancel

              </button>

            </fieldset>

          )}

        </div>

      )}

      {/* ACTIVE REQUESTS */}

      {activeRequests.length > 0 && (

        <div className="space-y-3">

          <div className="flex items-center justify-between">

            <h3 className="text-base font-semibold text-app-text">

              Active Requests

            </h3>

            <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-app-muted">

              {activeRequests.length}

            </span>

          </div>

          {activeRequests.map(request => (

            <RequestCard

              key={request.id}

              request={request}

              job={jobs.find(
                job => job.id === request.jobId
              )}

              expanded={
                expandedId === request.id
              }

              saving={saving}

              onToggle={() =>

                setExpandedId(previous =>

                  previous === request.id
                    ? null
                    : request.id

                )

              }

              onCancel={() =>
                void cancelRequest(request.id)
              }

            />

          ))}

        </div>

      )}

      {/* NO REQUESTS */}

      {!showForm &&
        activeRequests.length === 0 &&
        previousRequests.length === 0 && (

          <div className={`${panel} py-10 text-center`}>

            <ClipboardList
              size={36}
              className="mx-auto mb-3 text-app-muted"
            />

            <p className="font-semibold text-app-text">

              No equipment requests

            </p>

            <p className="mt-2 text-sm text-app-muted">

              Equipment requests for your assigned
              jobs will appear here.

            </p>

          </div>

        )}

      {/* REQUEST HISTORY */}

      {previousRequests.length > 0 && (

        <div className="space-y-3">

          <button
            type="button"
            aria-expanded={showHistory}
            onClick={() =>
              setShowHistory(previous => !previous)
            }
            className="flex w-full items-center justify-between rounded-xl border border-app-border bg-white p-4 text-left"
          >

            <div className="flex items-center gap-3">

              <Clock3
                size={20}
                className="text-brand-secondary"
              />

              <span className="text-sm font-semibold text-app-text">

                Request History ({previousRequests.length})

              </span>

            </div>

            {showHistory ? (

              <ChevronUp size={19} />

            ) : (

              <ChevronDown size={19} />

            )}

          </button>

          {showHistory && previousRequests.map(request => (

            <RequestCard

              key={request.id}

              request={request}

              job={jobs.find(
                job => job.id === request.jobId
              )}

              expanded={
                expandedId === request.id
              }

              saving={saving}

              onToggle={() =>

                setExpandedId(previous =>

                  previous === request.id
                    ? null
                    : request.id

                )

              }

              onCancel={() =>
                void cancelRequest(request.id)
              }

            />

          ))}

        </div>

      )}

    </section>

  )

}