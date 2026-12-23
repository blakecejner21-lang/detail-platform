import { useEffect, useRef, useState } from 'react'

import {
  RefreshCw,
  Wrench
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  jobId: string
  demo?: boolean
}

type Action = 'have' | 'need' | 'pending'

type Item = {
  id: string
  equipmentId: string | null
  name: string
  type: 'tool' | 'consumable'
  required: boolean
  quantity: number | null
  unit: string | null
  instructions: string | null
}

type Entry = {
  requirementId: string
}

type Employee = {
  employeeId: string
  employeeName: string
  checks: Entry[]
  requests: Entry[]
}

type JobData = {
  jobId: string
  templateId: string | null
  viewerRole: string
  viewerEmployeeId: string
  configured: boolean
  canEdit: boolean
  employees: Employee[]
  equipment: Item[]
}

type Held = Entry & {
  equipmentId: string | null
  requiredQuantity: number
  heldQuantity: number
  missingQuantity: number
  automaticallyReady: boolean
  damagedQuantity: number

  assets: {
    assetId: string
    assetCode: string
    condition: string
  }[]
}

type Scope = {
  companyId: string
  employeeId: string
}

type Custody = Scope & {
  jobId: string
  templateId: string | null
  equipment: Held[]
}

// ==========================================
// REQUEST STATUS LABELS
// ==========================================

const labels = {
  pending: 'Awaiting approval',
  approved: 'Approved · awaiting reservation',
  reserved: 'Reserved · complete pickup in My Equipment',
  fulfilled: 'Pickup completed',
  denied: 'Request denied',
  cancelled: 'Request cancelled'
}

type ToolRequest = {
  jobId: string | null
  equipmentId: string
  status: keyof typeof labels
  quantity: number
  createdAt: string
  neededAt: string
  employeeMessage?: string | null
}

type Snapshot = {
  job: JobData
  employee: Employee
  custody: Held[]
  requests: ToolRequest[]
}

// ==========================================
// STYLING
// ==========================================

const button =
  'min-h-11 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50'

const selected =
  button + ' bg-brand-primary text-white'

const plain =
  button + ' border-app-border bg-white text-app-text'

// ==========================================
// DATE FORMATTING
// ==========================================

function time(value: string) {

  return new Date(value).toLocaleString('en-US', {

    timeZone: 'America/New_York',

    month: 'short',

    day: 'numeric',

    hour: 'numeric',

    minute: '2-digit'

  })

}

// ==========================================
// ACTIVE REQUEST DETECTION
// ==========================================

function active(r: ToolRequest) {

  return [
    'pending',
    'approved',
    'reserved'
  ].includes(r.status)

}

// ==========================================
// AUTOMATIC EQUIPMENT READINESS
// ==========================================

function row(
  item: Item,
  data: Snapshot
) {

  const tool =
    item.type === 'tool'

  // Find physical inventory assigned
  // to the current employee.

  const held = tool
    ? data.custody.find(
        c =>
          c.requirementId === item.id &&
          c.equipmentId === item.equipmentId
      )
    : undefined

  // Find requests for this specific
  // job and equipment catalog entry.

  const matches =
    tool && item.equipmentId

      ? data.requests.filter(
          r =>
            r.equipmentId === item.equipmentId
        )

      : []

  const open =
    matches.filter(active)

  // Existing checklist selection.

  const marked =
    data.employee.requests.some(
      r => r.requirementId === item.id
    )

  // Physical tools use actual custody.
  // Consumables retain manual confirmation.

  const have = tool

    ? held?.automaticallyReady === true

    : data.employee.checks.some(
        c => c.requirementId === item.id
      )

  const state: Action = have

    ? 'have'

    : open.length || marked

      ? 'need'

      : 'pending'

  return {

    item,

    tool,

    held,

    open,

    latest: matches[0],

    marked,

    state

  }

}

// ==========================================
// LOAD JOB EQUIPMENT AND ACTUAL CUSTODY
// ==========================================

async function read(

  companyId: string,

  jobId: string

): Promise<Snapshot> {

  const args = {

    p_company_id: companyId,

    p_job_id: jobId

  }

  // ========================================
  // LOAD JOB CHECKLIST
  // ========================================

  const result = await supabase.rpc(

    'manage_job_equipment_readiness',

    {

      ...args,

      p_action: 'read'

    }

  )

  if (result.error) {

    throw new Error(result.error.message)

  }

  const job = result.data as JobData

  const employee = job?.employees?.find(

    e => e.employeeId === job.viewerEmployeeId

  )

  if (

    !employee ||

    job.jobId !== jobId ||

    job.viewerRole !== 'employee' ||

    !job.viewerEmployeeId ||

    !Array.isArray(job.equipment)

  ) {

    throw new Error(
      'Unable to verify your job assignment.'
    )

  }

  // Preserve saved historical selections
  // for locked appointments.

  if (

    !job.configured ||

    !job.canEdit ||

    !job.equipment.some(
      i => i.type === 'tool'
    )

  ) {

    return {

      job,

      employee,

      custody: [],

      requests: []

    }

  }

  // ========================================
  // LOAD PHYSICAL CUSTODY AND REQUESTS
  // ========================================

  const [a, b] = await Promise.all([

    supabase.rpc(

      'employee_job_equipment_custody_042',

      args

    ),

    supabase.rpc(

      'equipment_requests_040',

      {

        p_company_id: companyId,

        p_action: 'read'

      }

    )

  ])

  if (a.error || b.error) {

    throw new Error(

      a.error?.message ??
      b.error?.message

    )

  }

  const custody =
    a.data as Custody

  const inventory =
    b.data as Scope & {
      requests: ToolRequest[]
    }

  // ========================================
  // VALIDATE COMPANY, EMPLOYEE AND JOB
  // ========================================

  if (

    [custody, inventory].some(

      x =>

        x?.companyId !== companyId ||

        x.employeeId !== employee.employeeId

    ) ||

    custody.jobId !== jobId ||

    custody.templateId !== job.templateId ||

    !Array.isArray(custody.equipment) ||

    !Array.isArray(inventory.requests)

  ) {

    throw new Error(

      'Unable to verify custody and requests for this job.'

    )

  }

  return {

    job,

    employee,

    custody: custody.equipment,

    requests: inventory.requests

      .filter(

        r => r.jobId === jobId

      )

      .sort(

        (x, y) =>

          Date.parse(y.createdAt) -

          Date.parse(x.createdAt)

      )

  }

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeJobEquipment({

  companyId,

  jobId,

  demo

}: Props) {

  if (demo || !companyId) {

    return (

      <p>

        Sign in to view assigned equipment.

      </p>

    )

  }

  return (

    <Checklist

      key={companyId + ':' + jobId}

      companyId={companyId}

      jobId={jobId}

    />

  )

}

// ==========================================
// CHECKLIST
// ==========================================

function Checklist({

  companyId,

  jobId

}: {

  companyId: string

  jobId: string

}) {

  const [data, setData] =
    useState<Snapshot | null>(null)

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [saving, setSaving] =
    useState(false)

  const [revision, setRevision] =
    useState(0)

  const lock = useRef(false)

  const sequence = useRef(0)

  // ========================================
  // AUTOMATIC EQUIPMENT SYNCHRONIZATION
  // ========================================

  useEffect(() => {

    let live = true

    let loading = false

    async function refresh() {

      if (

        loading ||

        lock.current ||

        document.hidden

      ) return

      loading = true

      const id = ++sequence.current

      try {

        const next = await read(

          companyId,

          jobId

        )

        if (

          live &&

          id === sequence.current

        ) {

          setData(next)

          setError('')

        }

      } catch (e) {

        if (

          live &&

          id === sequence.current

        ) {

          setData(null)

          setError(

            e instanceof Error

              ? e.message

              : 'Unable to verify equipment.'

          )

        }

      } finally {

        loading = false

      }

    }

    void refresh()

    // Refresh every 30 seconds.

    const timer = window.setInterval(

      refresh,

      30000

    )

    // Refresh when employee returns
    // to this browser window.

    window.addEventListener(

      'focus',

      refresh

    )

    document.addEventListener(

      'visibilitychange',

      refresh

    )

    return () => {

      live = false

      window.clearInterval(timer)

      window.removeEventListener(

        'focus',

        refresh

      )

      document.removeEventListener(

        'visibilitychange',

        refresh

      )

    }

  }, [

    companyId,

    jobId,

    revision

  ])

  // ========================================
  // SAVE CHECKLIST SELECTION
  // ========================================

  async function save(

    item: Item,

    action: Action

  ) {

    if (

      !data?.job.canEdit ||

      lock.current

    ) return

    lock.current = true

    sequence.current++

    setSaving(true)

    setMessage('')

    try {

      const result = await supabase.rpc(

        'manage_job_equipment_readiness',

        {

          p_company_id: companyId,

          p_job_id: jobId,

          p_action: action,

          p_requirement_id: item.id

        }

      )

      if (result.error) {

        throw new Error(result.error.message)

      }

    } catch (e) {

      setMessage(

        e instanceof Error

          ? e.message

          : 'Unable to verify the change.'

      )

    } finally {

      lock.current = false

      setData(null)

      setSaving(false)

      setRevision(n => n + 1)

    }

  }

  // ========================================
  // CALCULATE READINESS
  // ========================================

  const rows = data

    ? data.job.equipment.map(

        i => row(i, data)

      )

    : []

  const required =
    rows.filter(

      r => r.item.required

    )

  const count =
    required.filter(

      r => r.state === 'have'

    ).length

  const percent =
    required.length

      ? Math.round(

          100 * count / required.length

        )

      : 100

  // ========================================
  // RENDER
  // ========================================

  return (

    <section className="space-y-4 rounded-xl border border-app-border bg-white p-5">

      {/* HEADER */}

      <div className="flex items-center justify-between gap-2">

        <h2 className="flex items-center gap-2 text-lg font-bold">

          <Wrench size={21} />

          Equipment & Supplies

        </h2>

        <button

          type="button"

          className={plain}

          disabled={saving}

          aria-label="Refresh equipment"

          onClick={() =>
            setRevision(n => n + 1)
          }

        >

          <RefreshCw size={18} />

        </button>

      </div>

      {/* ERROR */}

      {(error || message) && (

        <p

          role="alert"

          className="text-sm text-red-700"

        >

          {error || message}

        </p>

      )}

      {/* LOADING */}

      {!data && !error && (

        <p role="status">

          Checking equipment…

        </p>

      )}

      {/* UNCONFIGURED JOB */}

      {data && !data.job.configured && (

        <p>

          No equipment configuration assigned.

        </p>

      )}

      {/* HISTORICAL JOB */}

      {data?.job.configured &&
        !data.job.canEdit && (

        <div>

          <p>

            This checklist is read-only.
            Saved selections are shown below.

          </p>

          {rows.map(({ item, marked }) => (

            <p key={item.id}>

              {item.name}

              {' · '}

              {data.employee.checks.some(

                c => c.requirementId === item.id

              )

                ? 'Confirmed'

                : marked

                  ? 'Needed'

                  : 'Pending'}

            </p>

          ))}

        </div>

      )}

      {/* ACTIVE JOB */}

      {data?.job.configured &&
        data.job.canEdit && (

        <>

          {/* EMPLOYEE INFORMATION */}

          <p className="text-sm text-app-muted">

            {data.employee.employeeName}

            {' · '}

            Checked-out tools count automatically.
            Confirm supplies manually.

          </p>

          {/* SUMMARY */}

          <div className="grid grid-cols-3 gap-2 text-center text-sm">

            {(
              ['have', 'need', 'pending'] as const
            ).map((state, i) => (

              <div

                className="rounded-lg bg-app-background p-3"

                key={state}

              >

                {[
                  'Have it',
                  'Need it',
                  'Pending'
                ][i]}

                <strong className="block text-xl">

                  {rows.filter(

                    r => r.state === state

                  ).length}

                </strong>

              </div>

            ))}

          </div>

          {/* EQUIPMENT PROGRESS */}

          <div>

            <p className="font-semibold">

              Equipment readiness · {percent}%

            </p>

            <progress

              className="w-full accent-teal-600"

              max={100}

              value={percent}

            />

            <p className="text-sm">

              {count} of {required.length}
              {' '}required items confirmed

            </p>

          </div>

          {rows.length === 0 && (

            <p>

              No equipment listed.

            </p>

          )}

          {/* EQUIPMENT CARDS */}

          {rows.map(({

            item,

            tool,

            held,

            state,

            open,

            latest,

            marked

          }) => (

            <article

              key={item.id}

              className="space-y-3 rounded-xl border border-app-border p-4 text-sm"

            >

              {/* ITEM NAME */}

              <h3 className="font-bold">

                {item.name}

                {' · '}

                {item.required
                  ? 'Required'
                  : 'Optional'}

              </h3>

              {/* INSTRUCTIONS */}

              {item.instructions && (

                <p>

                  {item.instructions}

                </p>

              )}

              {/* PHYSICAL TOOLS */}

              {tool ? (

                !held || !item.equipmentId ? (

                  <p className="text-amber-800">

                    Inventory link unavailable.
                    Contact management.

                  </p>

                ) : (

                  <>

                    {/* AUTOMATIC CUSTODY */}

                    <p

                      className={

                        state === 'have'

                          ? 'font-semibold text-green-700'

                          : 'font-semibold'

                      }

                    >

                      {state === 'have'

                        ? 'Have it'

                        : 'Checked out'}

                      {' · '}

                      {held.heldQuantity}

                      {' of '}

                      {held.requiredQuantity}

                    </p>

                    {/* INDIVIDUAL ASSET CODES */}

                    {held.assets.map(asset => (

                      <p

                        key={asset.assetId}

                        className="rounded-lg bg-green-50 p-2 text-green-800"

                      >

                        {item.name}

                        {' '}

                        {asset.assetCode}

                        {' · '}

                        {asset.condition}

                      </p>

                    ))}

                    {/* DAMAGED EQUIPMENT */}

                    {held.damagedQuantity > 0 && (

                      <p className="text-red-700">

                        {held.damagedQuantity}

                        {' '}damaged · excluded from readiness

                      </p>

                    )}

                    {/* ACTIVE INVENTORY REQUESTS */}

                    {open.map((r, index) => (

                      <div

                        key={index}

                        className="rounded-lg bg-blue-50 p-3 text-blue-900"

                      >

                        <strong>

                          {labels[r.status]}

                          {' · Qty '}

                          {r.quantity}

                        </strong>

                        <p>

                          Needed by {time(r.neededAt)}

                        </p>

                        {r.employeeMessage && (

                          <p>

                            Management: {r.employeeMessage}

                          </p>

                        )}

                      </div>

                    ))}

                    {/* PREVIOUS MANAGEMENT DECISIONS */}

                    {!open.length && latest && (

                      <div className="rounded-lg bg-app-background p-3">

                        <p>

                          Last request · {labels[latest.status]}

                          {' · '}

                          {time(latest.createdAt)}

                        </p>

                        {latest.employeeMessage && (

                          <p>

                            Management: {latest.employeeMessage}

                          </p>

                        )}

                      </div>

                    )}

                    {/* OPEN REQUEST WITH SUFFICIENT CUSTODY */}

                    {state === 'have' &&
                      open.length > 0 && (

                      <p>

                        You have enough tools.
                        Review the open request in
                        Equipment Requests.

                      </p>

                    )}

                    {/* REQUEST MISSING EQUIPMENT */}

                    {state !== 'have' &&
                      open.length === 0 && (

                      marked ? (

                        <>

                          <p>

                            No open request.
                            Reset the old selection
                            before requesting again.

                          </p>

                          <button

                            type="button"

                            className={plain}

                            disabled={saving}

                            onClick={() =>

                              void save(item, 'pending')

                            }

                          >

                            Reset selection

                          </button>

                        </>

                      ) : (

                        <button

                          type="button"

                          className={selected}

                          disabled={saving}

                          onClick={() =>

                            void save(item, 'need')

                          }

                        >

                          Need it · Request {held.missingQuantity}

                        </button>

                      )

                    )}

                  </>

                )

              ) : (

                <>

                  {/* MANUAL CONSUMABLES */}

                  <p>

                    Supply · {item.quantity ?? 'As needed'}

                    {' '}

                    {item.unit}

                  </p>

                  <div className="flex flex-wrap gap-2">

                    {(
                      ['have', 'need', 'pending'] as const
                    ).map((action, i) => (

                      <button

                        key={action}

                        type="button"

                        aria-pressed={state === action}

                        className={

                          state === action

                            ? selected

                            : plain

                        }

                        disabled={

                          saving ||

                          state === action

                        }

                        onClick={() =>

                          void save(item, action)

                        }

                      >

                        {[
                          'Have it',
                          'Need it',
                          'Pending'
                        ][i]}

                      </button>

                    ))}

                  </div>

                </>

              )}

            </article>

          ))}

        </>

      )}

    </section>

  )

}