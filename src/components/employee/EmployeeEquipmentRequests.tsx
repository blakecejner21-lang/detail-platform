import { useEffect, useState } from 'react'

import {
  ClipboardList,
  RefreshCw,
  Plus,
  X
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId: string
}

type Job = {
  id: string
  jobNumber: number
  serviceName: string
  scheduledStart: string | null
  customerName: string
  vesselName: string | null
  vesselLength: number | null
}

type Tool = {
  id: string
  name: string
  description: string | null
}

type RequestItem = {

  employeeMessage: string | null

  messageAt: string | null

  offListConfirmedAt: string | null


  preferred: { id: string; code: string }[]

  id: string

  jobId: string | null

  jobNumber: number | null

  equipmentName: string

  quantity: number

  neededAt: string

  reason: string | null

  status:
    | 'pending'
    | 'approved'
    | 'reserved'
    | 'fulfilled'
    | 'denied'
    | 'cancelled'

  createdAt: string

  cancelledAt: string | null

}



type Unit = {

  id: string

  code: string

  equipmentId: string

  condition: string

  location: string | null

  mine: boolean

  held: boolean

  reserved: boolean

  forMe: boolean

  usable: boolean

  crewJobs: string[]

}

function available(u: Unit) {

  return (

    u.usable &&

    !u.held &&

    !u.reserved

  )

}

function unitStatus(
  u: Unit,
  jobId: string
) {

  if (u.mine) {

    return 'With you'

  }

  if (u.held) {

    return u.crewJobs.includes(jobId)

      ? 'With your crew'

      : 'Checked out'

  }

  if (u.reserved) {

    return u.forMe

      ? 'Reserved for you'

      : 'Reserved'

  }

  if (!u.usable) {

    return 'Unavailable'

  }

  return 'Available now'

}

type Data = {

  inventory: Unit[]



  companyId: string

  employeeId: string

  jobs: Job[]

  tools: Tool[]

  requests: RequestItem[]

  savedId: string | null

}

type Check = {

  jobId: string

  rules: Map<string, boolean> | null

  failed: boolean

}

// ==========================================
// STYLING
// ==========================================

const panel =
  'space-y-4 rounded-xl border border-app-border bg-white p-4'

const field =
  'mt-2 block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

const primary =
  'w-full rounded-lg bg-brand-primary p-3 font-semibold text-white disabled:opacity-50'

const button =
  'rounded-lg border border-app-border bg-white p-3 font-medium disabled:opacity-50'

const muted =
  'text-sm text-app-muted'

// ==========================================
// EQUIPMENT REQUIREMENT GROUPS
// ==========================================

const groups = {

  required: 'Required equipment',

  optional: 'Optional equipment',

  extra: 'Other equipment',

  unknown: 'All equipment'

}

// ==========================================
// REQUEST STATUS COLORS
// ==========================================

const colors = {

  pending:
    'bg-amber-50 text-amber-800',

  approved:
    'bg-green-50 text-green-800',

  reserved:
    'bg-blue-50 text-blue-800',

  fulfilled:
    'bg-green-50 text-green-800',

  denied:
    'bg-red-50 text-red-800',

  cancelled:
    'bg-slate-100 text-slate-600'

}

// ==========================================
// COMPANY DATE FORMATTING
// ==========================================

function date(value: string | null) {

  if (
    !value ||
    !Number.isFinite(Date.parse(value))
  ) {

    return 'Not scheduled'

  }

  return new Date(value).toLocaleString(
    'en-US',
    {
      timeZone: companyConfig.settings.timezone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short'
    }
  )

}

// ==========================================
// LOCAL DATE INPUT FORMATTING
// ==========================================

function localTime(ms: number) {

  return new Date(

    ms -

    new Date(ms).getTimezoneOffset() * 60000

  )

    .toISOString()

    .slice(0, 16)

}

// ==========================================
// VALIDATE REQUEST DATABASE RESPONSE
// ==========================================

function validate(
  value: Data,
  companyId: string
) {

  if (

    value?.companyId !== companyId ||

    !value.employeeId ||

    !Array.isArray(value.inventory) || !Array.isArray(value.jobs) ||

    !Array.isArray(value.tools) ||

    !Array.isArray(value.requests)

  ) {

    throw new Error(
      'Unable to read job requests. Check SQL 038.'
    )

  }

  return value

}

// ==========================================
// SELECTED JOB INFORMATION
// ==========================================

function JobInfo({
  job
}: {
  job: Job
}) {

  return (

    <div className="overflow-hidden rounded-xl border border-app-border">

      <div className="bg-brand-primary p-4 text-white">

        <p className="text-xs text-white/70">

          Assigned Job

        </p>

        <h3 className="mt-1 text-lg font-semibold">

          Job #{job.jobNumber}

        </h3>

        <p className="mt-1 text-sm text-white/80">

          {job.serviceName}

        </p>

      </div>

      <div className="space-y-4 bg-app-background p-4">

        <div>

          <p className="text-xs text-app-muted">

            Customer

          </p>

          <p className="mt-1 font-semibold">

            {job.customerName}

          </p>

        </div>

        <div>

          <p className="text-xs text-app-muted">

            Vessel

          </p>

          <p className="mt-1 font-semibold">

            {job.vesselLength != null &&
              job.vesselLength + ' ft '}

            {job.vesselName || 'Unnamed vessel'}

          </p>

        </div>

        <div>

          <p className="text-xs text-app-muted">

            Scheduled Appointment

          </p>

          <p className="mt-1 font-semibold">

            {date(job.scheduledStart)}

          </p>

        </div>

      </div>

    </div>

  )

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeEquipmentRequests({
  companyId
}: Props) {

  return (

    <Requests
      key={companyId}
      companyId={companyId}
    />

  )

}

// ==========================================
// EMPLOYEE EQUIPMENT REQUESTS
// ==========================================

function Requests({
  companyId
}: Props) {

  // ========================================
  // DATA STATE
  // ========================================

  const [data, setData] =
    useState<Data | null>(null)

  const [revision, reload] =
    useState(0)

  // ========================================
  // REQUEST FORM STATE
  // ========================================

  const [open, setOpen] =
    useState(false)

  const [jobId, setJob] =
    useState('')

  const [picks, pick] = useState<string[]>([])
  const [toolId, setTool] =
    useState('')

  const [quantity, setQuantity] =
    useState('1')

  const [pickup, setPickup] =
    useState('')

  const [notes, setNotes] =
    useState('')

  // ========================================
  // EQUIPMENT VALIDATION STATE
  // ========================================

  const [check, setCheck] =
    useState<Check | null>(null)

  const [retry, setRetry] =
    useState(0)

  const [confirmed, confirm] =
    useState(false)

  // ========================================
  // TRANSACTION STATE
  // ========================================

  const [saving, setSaving] =
    useState(false)

  const [error, fail] =
    useState('')

  const [notice, notify] =
    useState('')

  const [cancelId, setCancel] =
    useState('')

  // ========================================
  // LOAD REQUESTS AND ASSIGNED JOBS
  // ========================================

  useEffect(() => {

    let active = true

    async function load() {

      try {

        const result = await supabase.rpc(

          'equipment_requests_040',

          {

            p_company_id: companyId,

            p_action: 'read'

          }

        )

        if (result.error) {

          throw new Error(
            result.error.message
          )

        }

        if (active) {

          setData(

            validate(
              result.data,
              companyId
            )

          )

        }

      } catch (err) {

        if (active) {

          fail(

            err instanceof Error
              ? err.message
              : 'Unable to load requests.'

          )

        }

      }

    }

    void load()

    return () => {

      active = false

    }

  }, [
    companyId,
    revision
  ])

  // ========================================
  // SELECTED JOB AND TOOL
  // ========================================

  const job = data?.jobs.find(
    item => item.id === jobId
  )

  const tool = data?.tools.find(
    item => item.id === toolId
  )

  const checkId = open
    ? job?.id
    : undefined

  // ========================================
  // LOAD JOB EQUIPMENT REQUIREMENTS
  // ========================================

  useEffect(() => {

    if (!checkId) return

    const id = checkId

    let active = true

    async function loadRules() {

      try {

        const {

          data: result,

          error

        } = await supabase.rpc(

          'manage_job_equipment_readiness',

          {

            p_company_id: companyId,

            p_job_id: id,

            p_action: 'read'

          }

        )

        // ==================================
        // VERIFY JOB RESPONSE
        // ==================================

        if (

          error ||

          result?.jobId !== id ||

          !Array.isArray(result.equipment)

        ) {

          throw new Error(
            'Equipment checklist unavailable.'
          )

        }

        // ==================================
        // BUILD EQUIPMENT REQUIREMENT MAP
        // ==================================

        const rules = new Map<string, boolean>()

        for (const item of result.equipment) {

          // Consumables will be handled
          // separately in a future update.

          if (item?.type === 'consumable') {

            continue

          }

          if (

            item?.type !== 'tool' ||

            !item.equipmentId ||

            typeof item.required !== 'boolean'

          ) {

            throw new Error(
              'Invalid equipment checklist.'
            )

          }

          // Required takes priority if an
          // equipment type appears multiple times.

          rules.set(

            item.equipmentId,

            item.required ||

            rules.get(item.equipmentId) === true

          )

        }

        // ==================================
        // STORE VERIFIED REQUIREMENTS
        // ==================================

        if (active) {

          setCheck({

            jobId: id,

            failed: false,

            rules:

              result.configured === true &&

              rules.size > 0

                ? rules

                : null

          })

        }

      } catch {

        // Missing requirements must never
        // incorrectly classify a tool.

        if (active) {

          setCheck({

            jobId: id,

            rules: null,

            failed: true

          })

        }

      }

    }

    void loadRules()

    return () => {

      active = false

    }

  }, [
    companyId,
    checkId,
    retry
  ])

  // ========================================
  // CHANGE ASSIGNED JOB
  // ========================================

  function changeJob(id: string) {

    const selected = data?.jobs.find(
      item => item.id === id
    )

    const suggested =

      Date.parse(
        selected?.scheduledStart ?? ''
      )

      - 3600000

    // Suggest pickup one hour before the job.

    setPickup(

      suggested > Date.now() + 60000

        ? localTime(suggested)

        : ''

    )

    setJob(id)

    setTool(''); pick([])

    setCheck(null)

    confirm(false)

    fail('')

  }

  // ========================================
  // RESET REQUEST FORM
  // ========================================

  function reset() {

    changeJob('')

    setQuantity('1')

    setNotes('')

    setOpen(false)

  }

  // ========================================
  // CURRENT JOB REQUIREMENTS
  // ========================================

  const current =

    check?.jobId === jobId

      ? check

      : null

  const rules = current?.rules

  // ========================================
  // CLASSIFY SELECTED EQUIPMENT
  // ========================================

  function group(
    id: string
  ): keyof typeof groups {

    // No verified equipment checklist

    if (!rules) {

      return 'unknown'

    }

    // Equipment is absent from the checklist

    if (!rules.has(id)) {

      return 'extra'

    }

    // Equipment is required or optional

    return rules.get(id)

      ? 'required'

      : 'optional'

  }

  const kind = group(toolId)

  // ========================================
  // FORM VALIDATION
  // ========================================

  const count = Number(quantity)

  const ms = Date.parse(pickup)

  const validDate =

    Number.isFinite(ms) &&

    localTime(ms) === pickup

  

  const units = (

    data?.inventory ?? []

  ).filter(

    u => u.equipmentId === toolId

  )

  const inStock =
    units.filter(available).length

  const eligible =
    units.filter(

      u => u.usable && !u.mine

    )

  const validPicks =

    picks.length <= count &&

    picks.every(

      id => eligible.some(

        u => u.id === id

      )

    )

  const ready =

    validPicks &&

    count <= units.length &&



    job &&

    tool &&

    current &&

    validDate &&

    Number.isInteger(count) &&

    count > 0 &&

    count <= 2147483647 &&

    (
      kind !== 'extra' ||
      confirmed
    )

  // ========================================
  // SUBMIT OR CANCEL EQUIPMENT REQUEST
  // ========================================

  async function save(cancel?: string) {

    if (

      !data ||

      saving ||

      (!cancel && !ready)

    ) {

      return

    }

    if (!cancel && ms <= Date.now()) {

      fail(
        'Choose a future pickup time.'
      )

      return

    }

    setSaving(true)

    fail('')

    notify('')

    try {

      const args = cancel

        ? {

            p_action: 'cancel',

            p_request_id: cancel

          }

        : {

            p_action: 'submit',

            p_job_id: jobId,

            p_equipment_id: toolId,

            p_quantity: count,

            p_off_list_confirmed:

              kind === 'extra' && confirmed,


            p_preferred_ids: picks,

            p_needed_at:
              new Date(ms).toISOString(),

            p_reason:
              notes.trim() || null

          }

      const result = await supabase.rpc(

        'equipment_requests_040',

        {

          p_company_id: companyId,

          ...args

        }

      )

      if (result.error) {

        throw new Error(
          result.error.message
        )

      }

      const updated = validate(
        result.data,
        companyId
      )

      if (

        !updated.savedId ||

        (
          cancel &&
          updated.savedId !== cancel
        )

      ) {

        throw new Error(
          'Refresh to verify your request before trying again.'
        )

      }

      setData(updated)

      setCancel('')

      if (!cancel) {

        reset()

      }

      notify(

        cancel

          ? 'Request cancelled.'

          : 'Request submitted for Job #' +
            job?.jobNumber +
            '.'

      )

    } catch (err) {

      fail(

        err instanceof Error

          ? err.message

          : 'Could not save your request.'

      )

    } finally {

      setSaving(false)

    }

  }

  // ========================================
  // REFRESH REQUESTS
  // ========================================

  function refresh() {

    setData(null)

    setCheck(null)

    confirm(false)

    setCancel('')

    fail('')

    notify('')

    reload(previous => previous + 1)

  }

  // ========================================
  // LOADING AND ERRORS
  // ========================================

  if (!data) {

    return (

      <div className={panel}>

        {error ? (

          <>

            <p
              role="alert"
              className="text-red-700"
            >

              {error}

            </p>

            <button
              type="button"
              className={button}
              onClick={refresh}
            >

              Try Again

            </button>

          </>

        ) : (

          <div className="flex items-center justify-center gap-3 py-5">

            <RefreshCw
              size={20}
              className="animate-spin text-brand-secondary"
            />

            <span className={muted}>

              Loading equipment requests...

            </span>

          </div>

        )}

      </div>

    )

  }

  // ========================================
  // REQUEST FILTERING
  // ========================================

  const pending = data.requests.filter(
    request => request.status === 'pending'
  ).length

  const active = data.requests.filter(
    request =>

      [

        'pending',

        'approved',

        'reserved'

      ].includes(request.status)

  )

  const history = data.requests.filter(
    request => !active.includes(request)
  )

  // ========================================
  // INDIVIDUAL REQUEST CARD
  // ========================================

  function card(request: RequestItem) {

    const linked = data?.jobs.find(
      item => item.id === request.jobId
    )

    return (

      <details
        key={request.id}
        className={panel}
      >

        <summary className="cursor-pointer">

          <strong>

            {request.equipmentName}

            {' × '}

            {request.quantity}

          </strong>

          <span
            className={
              'ml-2 rounded-full px-2 py-1 text-xs capitalize ' +
              colors[request.status]
            }
          >

            {request.status}

          </span>

          {request.employeeMessage && (

            <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">

              Management reply

            </span>

          )}

          <span className="mt-2 block text-sm text-brand-secondary">

            {request.jobNumber != null

              ? 'Job #' + request.jobNumber

              : 'Earlier request'}

            {' · '}

            {date(request.neededAt)}

          </span>

        </summary>

        {/* ASSOCIATED JOB */}

        {linked ? (

          <JobInfo job={linked} />

        ) : (

          <p className={muted}>

            {request.jobId

              ? 'This job is no longer in your active assignments.'

              : 'Created before job linking.'}

          </p>

        )}

        {/* OPTIONAL NOTES */}

        

  {request.preferred.length > 0 && (

    <div className="rounded-lg bg-blue-50 p-3 text-blue-900">

      <p className="font-semibold">

        Preferred Equipment

      </p>

      <p className="mt-1">

        {request.preferred.map(

          u => u.code

        ).join(', ')}

      </p>

    </div>

  )}

  

        {/* MANAGEMENT RESPONSE */}

        {request.employeeMessage && (

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900">

            <strong>

              Message from Management

            </strong>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">

              {request.employeeMessage}

            </p>

            {request.messageAt && (

              <p className="mt-3 text-xs text-blue-700">

                {date(request.messageAt)}

              </p>

            )}

          </div>

        )}

        {request.reason && (

          <div>

            <p className="text-xs text-app-muted">

              Additional Notes

            </p>

            <p className="mt-1 whitespace-pre-wrap break-words">

              {request.reason}

            </p>

          </div>

        )}

        <p className={muted}>

          Submitted {date(request.createdAt)}

        </p>

        {request.cancelledAt && (

          <p className={muted}>

            Cancelled {date(request.cancelledAt)}

          </p>

        )}

        {/* CANCEL PENDING REQUEST */}

        {request.status === 'pending' && (

          cancelId === request.id ? (

            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">

              <p className="font-semibold text-red-800">

                Cancel this request?

              </p>

              <div className="grid grid-cols-2 gap-2">

                <button
                  type="button"
                  className={button}
                  disabled={saving}
                  onClick={() =>
                    setCancel('')
                  }
                >

                  Keep Request

                </button>

                <button
                  type="button"
                  className={button + ' text-red-700'}
                  disabled={saving}
                  onClick={() =>
                    void save(request.id)
                  }
                >

                  Confirm Cancellation

                </button>

              </div>

            </div>

          ) : (

            <button
              type="button"
              disabled={saving}
              className={button + ' w-full text-red-700'}
              onClick={() =>
                setCancel(request.id)
              }
            >

              Cancel Request

            </button>

          )

        )}

      </details>

    )

  }

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (

    <section className="space-y-4 text-sm text-app-text">

      {/* REQUEST HEADER */}

      <div className={panel}>

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-app-background p-3">

            <ClipboardList
              size={24}
              className="text-brand-secondary"
            />

          </div>

          <div className="flex-1">

            <h2 className="text-lg font-semibold">

              My Requests

            </h2>

            <p className={muted}>

              {pending} pending management review

            </p>

          </div>

          <button
            type="button"
            aria-label="Refresh requests"
            className={button}
            disabled={saving}
            onClick={refresh}
          >

            <RefreshCw size={18} />

          </button>

        </div>

        <button
          type="button"
          className={primary}
          disabled={saving}
          onClick={() => {

            setOpen(!open)

            setCheck(null)

            confirm(false)

            fail('')

            notify('')

          }}
        >

          {open ? (

            <X
              className="inline"
              size={18}
            />

          ) : (

            <Plus
              className="inline"
              size={18}
            />

          )}

          {open
            ? ' Close Request Form'
            : ' Request Equipment'}

        </button>

      </div>

      {/* SUCCESS MESSAGE */}

      {notice && (

        <p
          role="status"
          className="rounded-xl bg-green-50 p-4 text-green-800"
        >

          {notice}

        </p>

      )}

      {/* ERROR MESSAGE */}

      {error && (

        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-800"
        >

          {error}

        </p>

      )}

      {/* REQUEST FORM */}

      {open && (

        <fieldset
          className={panel + ' min-w-0'}
          disabled={saving}
        >

          <h3 className="text-lg font-semibold">

            Request Equipment

          </h3>

          {!data.jobs.length ? (

            <div className="rounded-xl bg-app-background p-5">

              <p className="font-semibold">

                No active assignments

              </p>

              <p className="mt-2 text-sm text-app-muted">

                Contact management if a job is missing.

              </p>

            </div>

          ) : !data.tools.length ? (

            <p className="rounded-lg bg-amber-50 p-4 text-amber-800">

              No active tools in the catalog.

            </p>

          ) : (

            <>

              {/* ASSIGNED JOB DROPDOWN */}

              <label className="block font-medium">

                Assigned Job

                <select
                  className={field}
                  value={job?.id ?? ''}
                  onChange={event =>
                    changeJob(event.target.value)
                  }
                >

                  <option value="">

                    Select an assigned job

                  </option>

                  {data.jobs.map(item => (

                    <option
                      key={item.id}
                      value={item.id}
                    >

                      #{item.jobNumber}

                      {' - '}

                      {item.serviceName}

                      {' - '}

                      {item.vesselName ||
                        item.customerName}

                      {' - '}

                      {date(item.scheduledStart)}

                    </option>

                  ))}

                </select>

              </label>

              {/* REMOVED ASSIGNMENT */}

              {jobId && !job && (

                <p className="rounded-lg bg-amber-50 p-4 text-amber-800">

                  This assignment is no longer
                  available. Select another job.

                </p>

              )}

              {job && (

                <>

                  {/* JOB INFORMATION */}

                  <JobInfo job={job} />

                  {/* VERIFY JOB REQUIREMENTS */}

                  {!current ? (

                    <div
                      role="status"
                      className="flex items-center gap-3 rounded-lg bg-app-background p-4"
                    >

                      <RefreshCw
                        size={18}
                        className="animate-spin text-brand-secondary"
                      />

                      Checking job equipment...

                    </div>

                  ) : (

                    <>

                      {/* NO EQUIPMENT CONFIGURATION */}

                      {!rules && (

                        <div className="rounded-lg bg-slate-100 p-4">

                          <p className="font-medium">

                            {current.failed

                              ? 'Could not load this job’s checklist.'

                              : 'No tool checklist is configured for this job.'}

                          </p>

                          <p className="mt-1 text-sm text-slate-600">

                            You can still request equipment.

                          </p>

                          <button
                            type="button"
                            className="mt-3 font-semibold text-brand-secondary underline"
                            onClick={() => {

                              confirm(false)

                              setCheck(null)

                              setRetry(
                                previous => previous + 1
                              )

                            }}
                          >

                            Recheck

                          </button>

                        </div>

                      )}

                      {/* EQUIPMENT DROPDOWN */}

                      <label className="block font-medium">

                        Equipment Needed

                        <select
                          className={field}
                          value={tool?.id ?? ''}
                          onChange={event => {

                            setTool(
                              event.target.value
                            ); pick([])

                            confirm(false)

                            fail('')

                          }}
                        >

                          <option value="">

                            Select equipment

                          </option>

                          {Object.entries(groups).map(

                            ([key, label]) => {

                              const items =
                                data.tools.filter(

                                  item =>
                                    group(item.id) === key

                                )

                              return items.length ? (

                                <optgroup
                                  key={key}
                                  label={label}
                                >

                                  {items.map(item => (

                                    <option
                                      key={item.id}
                                      value={item.id}
                                    >

                                      {item.name} ({data.inventory.filter(u => u.equipmentId === item.id && available(u)).length} available / {data.inventory.filter(u => u.equipmentId === item.id).length} registered)

                                    </option>

                                  ))}

                                </optgroup>

                              ) : null

                            }

                          )}

                        </select>

                      </label>

                      {/* EQUIPMENT INTELLIGENCE */}

                      {tool && (

                        <div
                          aria-live="polite"
                          className="space-y-3"
                        >

                          {/* REQUIRED EQUIPMENT */}

                          {kind === 'required' && (

                            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">

                              <p className="font-semibold">

                                Required Equipment

                              </p>

                              <p className="mt-1">

                                {tool.name} is required
                                for this job.

                              </p>

                            </div>

                          )}

                          {/* OPTIONAL EQUIPMENT */}

                          {kind === 'optional' && (

                            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-800">

                              <p className="font-semibold">

                                Optional Equipment

                              </p>

                              <p className="mt-1">

                                {tool.name} is optional
                                for this job.

                              </p>

                            </div>

                          )}

                          {/* UNLISTED EQUIPMENT WARNING */}

                          {kind === 'extra' && (

                            <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">

                              <p className="font-semibold">

                                This job may not need this tool.

                              </p>

                              <p className="leading-relaxed">

                                {tool.name} isn’t on the
                                equipment checklist for

                                {' '}

                                <strong>
                                  {job.serviceName}
                                </strong>

                                {' '}

                                (Job #{job.jobNumber}).

                              </p>

                              <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-white/60 p-3 font-semibold">

                                <input
                                  className="h-5 w-5 shrink-0 accent-brand-primary"
                                  type="checkbox"
                                  checked={confirmed}
                                  onChange={event =>
                                    confirm(
                                      event.target.checked
                                    )
                                  }
                                />

                                I still need this tool
                                for this job.

                              </label>

                            </div>

                          )}

                          {/* EQUIPMENT DESCRIPTION */}

                          {tool.description && (

                            <p className={muted}>

                              {tool.description}

                            </p>

                          )}

                        </div>

                      )}

                    </>

                  )}

                  {/* QUANTITY */}

                  <label className="block font-medium">

                    Quantity Needed

                    <input
                      className={field}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={quantity}
                      onChange={event =>
                        setQuantity(event.target.value)
                      }
                    />

                  </label>

                  

  {/* PHYSICAL EQUIPMENT INVENTORY */}

  {tool && (

    <section className="space-y-3 rounded-xl border border-app-border p-4">

      <h4 className="text-base font-semibold">

        {tool.name} Inventory

      </h4>

      {!units.length ? (

        <p
          className="rounded-lg bg-amber-50 p-3 text-amber-800"
          role="alert"
        >

          No physical units registered.
          Ask management to register this equipment.

        </p>

      ) : (

        <>

          <div className="rounded-lg bg-app-background p-3">

            <p className="font-semibold text-app-text">

              {inStock} available now / {units.length} registered

            </p>

          </div>

          <p className={muted}>

            Choose preferred units or leave them
            unselected for any suitable tool.
            A request does not reserve equipment.

          </p>

          {units.map(u => {

            const checked =
              picks.includes(u.id)

            const disabled =

              !checked && (

                !u.usable ||

                u.mine ||

                picks.length >= count

              )

            return (

              <label
                key={u.id}
                className="flex items-center gap-3 rounded-lg border border-app-border p-3"
              >

                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-brand-primary"
                  checked={checked}
                  disabled={disabled}
                  onChange={() =>

                    pick(old =>

                      old.includes(u.id)

                        ? old.filter(
                            id => id !== u.id
                          )

                        : [...old, u.id]

                    )

                  }
                />

                <span className="min-w-0 flex-1">

                  <strong className="block break-words">

                    {u.code}

                  </strong>

                  <span className="mt-1 block text-xs text-app-muted">

                    {u.location || (

                      u.held

                        ? 'Employee custody'

                        : 'Location unknown'

                    )}

                    {' / '}

                    {u.condition}

                  </span>

                  <span
                    className={

                      available(u)

                        ? 'mt-1 block font-medium text-green-700'

                        : 'mt-1 block font-medium text-amber-800'

                    }
                  >

                    {unitStatus(u, jobId)}

                  </span>

                </span>

              </label>

            )

          })}

          <div className="flex flex-wrap items-center justify-between gap-2">

            <span className="font-medium">

              {picks.length

                ? picks.length +

                  ' preferred / ' +

                  count +

                  ' requested'

                : 'Any suitable unit'}

            </span>

            {!!picks.length && (

              <button
                type="button"
                className={button}
                onClick={() => pick([])}
              >

                Clear preferences

              </button>

            )}

          </div>

          {!validPicks && (

            <p
              role="alert"
              className="text-red-700"
            >

              Clear unavailable or excess preferences.

            </p>

          )}

          {count > units.length ? (

            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-red-700"
            >

              Quantity exceeds registered inventory.

            </p>

          ) : (

            count > inStock ||

            units.some(

              u =>

                picks.includes(u.id) &&

                !available(u)

            )

          ) && (

            <p className="rounded-lg bg-amber-50 p-3 text-amber-800">

              This request depends on future
              availability. Management must
              confirm pickup.

            </p>

          )}

        </>

      )}

    </section>

  )}

  {/* COLLECTION TIME */}

                  <label className="block font-medium">

                    Needed By

                    <input
                      className={field}
                      type="datetime-local"
                      value={pickup}
                      onChange={event =>
                        setPickup(event.target.value)
                      }
                    />

                    <span className="mt-2 block text-xs font-normal text-app-muted">

                      Pickup time uses your device's
                      local time zone.

                    </span>

                  </label>

                  {/* COMPANY TIME */}

                  {validDate && (

                    <p className={muted}>

                      Company pickup time

                      {' · '}

                      {date(
                        new Date(ms).toISOString()
                      )}

                    </p>

                  )}

                  {pickup && !validDate && (

                    <p
                      role="alert"
                      className="text-red-700"
                    >

                      Choose a valid local time.

                    </p>

                  )}

                  {/* LATE PICKUP WARNING */}

                  {ms > Date.parse(
                    job.scheduledStart ?? ''
                  ) && (

                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">

                      Pickup is after the job starts.
                      Check the time.

                    </div>

                  )}

                  {/* OPTIONAL NOTES */}

                  <label className="block font-medium">

                    Additional Notes (Optional)

                    <textarea
                      className={field}
                      rows={3}
                      maxLength={1000}
                      placeholder="Special requirements or additional instructions..."
                      value={notes}
                      onChange={event =>
                        setNotes(event.target.value)
                      }
                    />

                    <span className="mt-1 block text-right text-xs font-normal text-app-muted">

                      {notes.length} / 1000

                    </span>

                  </label>

                  {/* MANAGEMENT REVIEW */}

                  <p className={muted}>

                    Management will review this request
                    before reserving equipment.

                  </p>

                  {/* SUBMIT REQUEST */}

                  <button
                    type="button"
                    className={primary}
                    disabled={!ready || saving}
                    onClick={() =>
                      void save()
                    }
                  >

                    {saving
                      ? 'Saving...'
                      : 'Submit Request'}

                  </button>

                </>

              )}

            </>

          )}

          {/* CANCEL FORM */}

          <button
            type="button"
            className={button + ' w-full'}
            onClick={reset}
          >

            Cancel

          </button>

        </fieldset>

      )}

      {/* ACTIVE EQUIPMENT REQUESTS */}

      {!!active.length && (

        <h3 className="text-base font-semibold">

          Active Requests ({active.length})

        </h3>

      )}

      {active.map(card)}

      {/* EMPTY REQUEST HISTORY */}

      {!data.requests.length && !open && (

        <div className={panel + ' py-8 text-center'}>

          <ClipboardList
            size={32}
            className="mx-auto text-app-muted"
          />

          <p className="font-semibold">

            No equipment requests yet.

          </p>

          <p className={muted}>

            Requests for your assigned jobs
            will appear here.

          </p>

        </div>

      )}

      {/* PREVIOUS REQUESTS */}

      {!!history.length && (

        <details className="space-y-3">

          <summary className={button + ' cursor-pointer'}>

            Request History ({history.length})

          </summary>

          {history.map(card)}

        </details>

      )}

    </section>

  )

}