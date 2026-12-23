import { useEffect, useState } from 'react'

import {
  ClipboardList,
  RefreshCw
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
  onEditorChange: (open: boolean) => void
}

const states = {

  pending: 'Pending',

  approved: 'Approved',

  reserved: 'Reserved',

  fulfilled: 'Fulfilled',

  denied: 'Denied',

  cancelled: 'Cancelled'

}

type Item = {

  employeeMessage: string | null

  messageAt: string | null

  offListConfirmedAt: string | null



  id: string

  employeeName: string

  employeeNumber: string | number

  jobId: string | null

  jobNumber: number | null

  jobStatus: string | null

  serviceName: string | null

  scheduledStart: string | null

  customerName: string | null

  vesselName: string | null

  equipmentId: string

  equipmentName: string

  quantity: number

  pickedUp: number

  neededAt: string

  notes: string | null

  status: keyof typeof states

  reviewNote: string | null

  reviewedAt: string | null

  updatedAt: string

  createdAt: string

  preferred: {
    id: string
    code: string
  }[]

}

type Asset = {

  id: string

  equipmentId: string

  assetCode: string

  locationName: string

  locationActive: boolean

  condition: string

  requestId: string | null

}

type Queue = {

  companyId: string

  requests: Item[]

  assets: Asset[]

}

type Action =
  | 'approve'
  | 'deny'
  | 'reserve'
  | 'release'

// ==========================================
// ACTION LABELS
// ==========================================

const labels = {

  approve: 'Approve',

  deny: 'Deny',

  reserve: 'Reserve Equipment',

  release: 'Release Reservation'

}

// ==========================================
// STYLING
// ==========================================

const card =
  'space-y-4 rounded-xl border border-app-border bg-white p-5'

const field =
  'rounded-lg border border-app-border bg-white p-3 text-sm'

const btn =
  field + ' font-semibold disabled:opacity-50'

const primary =
  'rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

// ==========================================
// DATE FORMATTING
// ==========================================

function date(value: string | null) {

  if (
    !value ||
    !Number.isFinite(Date.parse(value))
  ) {

    return 'Not recorded'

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
// MAIN COMPONENT
// ==========================================

export default function EquipmentRequestsPanel({
  companyId,
  demo,
  onEditorChange
}: Props) {

  if (demo) {

    return (

      <div className={card}>

        Request review is disabled in demo mode.

      </div>

    )

  }

  if (!companyId) {

    return (

      <p
        role="alert"
        className="rounded-xl bg-red-50 p-4 text-red-700"
      >

        Company information is unavailable.

      </p>

    )

  }

  return (

    <QueueView

      key={companyId}

      companyId={companyId}

      lock={onEditorChange}

    />

  )

}

// ==========================================
// ADMINISTRATIVE EQUIPMENT REQUESTS
// ==========================================

function QueueView({
  companyId,
  lock
}: {
  companyId: string
  lock: Props['onEditorChange']
}) {

  // ========================================
  // DATABASE STATE
  // ========================================

  const [queue, setQueue] =
    useState<Queue | null>(null)

  const [revision, reload] =
    useState(0)

  // ========================================
  // SEARCH AND FILTERS
  // ========================================

  const [search, setSearch] =
    useState('')

  const [filter, setFilter] =
    useState('all')

  // ========================================
  // REQUEST EDITOR STATE
  // ========================================

  const [selected, select] =
    useState('')

  const [action, setAction] =
    useState<Action | null>(null)

  const [picks, setPicks] =
    useState<string[]>([])

  const [reply, setReply] = useState('')

  const [note, setNote] =
    useState('')

  // ========================================
  // TRANSACTION STATE
  // ========================================

  const [saving, setSaving] =
    useState(false)

  const [error, fail] =
    useState('')

  const [notice, notify] =
    useState('')

  // ========================================
  // LOAD REQUESTS AND PHYSICAL INVENTORY
  // ========================================

  useEffect(() => {

    let active = true

    async function load() {

      try {

        const {

          data,

          error

        } = await supabase.rpc(

          'equipment_requests_040',

          {

            p_company_id: companyId,

            p_action: 'admin_read'

          }

        )

        if (error) {

          throw new Error(error.message)

        }

        if (

          data?.companyId !== companyId ||

          !Array.isArray(data.requests) ||

          !Array.isArray(data.assets)

        ) {

          throw new Error(
            'Invalid response. Check SQL 038.'
          )

        }

        if (active) {

          setQueue(data)

        }

      } catch (err) {

        if (active) {

          fail(

            err instanceof Error

              ? err.message

              : 'Could not load requests.'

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
  // PROTECT ACTIVE EDITOR
  // ========================================

  useEffect(() => {

    if (!action) return

    lock(true)

    return () => {

      lock(false)

    }

  }, [
    action,
    lock
  ])

  // ========================================
  // OPEN OR CLOSE ADMINISTRATIVE EDITOR
  // ========================================

  function edit(
    next: Action | null,
    ids: string[] = []
  ) {

    setAction(next)

    setPicks(ids)

    setReply('')

    setNote('')

    fail('')

    notify('')

  }

  // ========================================
  // REFRESH INVENTORY
  // ========================================

  function refresh(message = '') {

    edit(null)

    notify(message)

    setQueue(null)

    reload(previous => previous + 1)

  }

  // ========================================
  // SAVE ADMINISTRATIVE ACTION
  // ========================================

  async function save(r: Item) {

    if (

      !action ||

      saving ||

      !r.updatedAt

    ) {

      return

    }

    // Verify exact outstanding quantity.

    if (

      action === 'reserve' &&

      picks.length !==
        r.quantity - r.pickedUp

    ) {

      return

    }

    setSaving(true)

    fail('')

    try {

      const {

        data,

        error

      } = await supabase.rpc(

        'equipment_requests_040',

        {

          p_company_id:
            companyId,

          p_action:
            action,

          p_request_id:
            r.id,

          p_note:
            note.trim() || null,

          p_message:

            reply.trim() || null,



          p_asset_ids:

            action === 'reserve'

              ? picks

              : null,

          p_expected_updated_at:
            r.updatedAt

        }

      )

      if (error) {

        throw new Error(error.message)

      }

      if (data?.savedId !== r.id) {

        throw new Error(
          'Refresh to verify the result.'
        )

      }

      const messages = {

        approve:
          'Approved. Select physical tools to reserve them.',

        deny:
          'Request denied.',

        reserve:
          'Equipment reserved. Pickup is still required.',

        release:
          'Uncollected tools released. Request is approved again.'

      }

      setFilter('all')

      refresh(

        r.employeeName +

        ' · ' +

        messages[action]

      )

    } catch (err) {

      fail(

        err instanceof Error

          ? err.message

          : 'Refresh to verify the result.'

      )

    } finally {

      setSaving(false)

    }

  }

  // ========================================
  // SEARCH AND FILTER REQUESTS
  // ========================================

  const rows = queue?.requests ?? []

  const query = search

    .trim()

    .toLowerCase()

    .replace(/^#/, '')

  const visible = rows.filter(r =>

    (

      filter === 'all' ||

      r.status === filter

    )

    &&

    [

      r.employeeName,

      r.employeeNumber,

      r.jobNumber,

      r.customerName,

      r.vesselName,

      r.equipmentName,

      r.serviceName

    ]

      .join(' ')

      .toLowerCase()

      .includes(query)

  )

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (

    <section className="space-y-4 text-sm text-app-text">

      {/* REQUEST HEADER */}

      <div className={card}>

        <div className="flex flex-wrap items-center gap-3">

          <div className="rounded-xl bg-app-background p-3">

            <ClipboardList
              size={26}
              className="text-brand-secondary"
            />

          </div>

          <h2 className="flex-1 text-xl font-bold">

            Equipment Requests

          </h2>

          <button
            type="button"
            className={btn}
            disabled={

              !!action ||

              (!queue && !error)

            }
            onClick={() =>
              refresh()
            }
          >

            <RefreshCw
              size={16}
              className="mr-2 inline"
            />

            Refresh

          </button>

        </div>

        {/* REQUEST SUMMARY */}

        {queue && (

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

            <div className="rounded-xl bg-amber-50 p-4">

              <p className="text-xs font-medium text-amber-700">

                Pending Review

              </p>

              <p className="mt-2 text-2xl font-bold text-amber-800">

                {rows.filter(
                  r => r.status === 'pending'
                ).length}

              </p>

            </div>

            <div className="rounded-xl bg-blue-50 p-4">

              <p className="text-xs font-medium text-blue-700">

                Awaiting Reservation

              </p>

              <p className="mt-2 text-2xl font-bold text-blue-800">

                {rows.filter(
                  r => r.status === 'approved'
                ).length}

              </p>

            </div>

            <div className="rounded-xl bg-violet-50 p-4">

              <p className="text-xs font-medium text-violet-700">

                Reserved

              </p>

              <p className="mt-2 text-2xl font-bold text-violet-800">

                {rows.filter(
                  r => r.status === 'reserved'
                ).length}

              </p>

            </div>

            <div className="rounded-xl bg-green-50 p-4">

              <p className="text-xs font-medium text-green-700">

                Fulfilled

              </p>

              <p className="mt-2 text-2xl font-bold text-green-800">

                {rows.filter(
                  r => r.status === 'fulfilled'
                ).length}

              </p>

            </div>

          </div>

        )}

        {/* SEARCH AND FILTER */}

        <div className="flex flex-wrap gap-3">

          <input
            type="search"
            aria-label="Search requests"
            placeholder="Employee, job, customer, vessel or tool"
            className={field + ' min-w-0 flex-1'}
            disabled={!!action}
            value={search}
            onChange={event =>
              setSearch(event.target.value)
            }
          />

          <select
            className={field}
            aria-label="Request status"
            value={filter}
            disabled={!!action}
            onChange={event =>
              setFilter(event.target.value)
            }
          >

            <option value="all">

              All statuses

            </option>

            {Object.entries(states).map(
              ([id, label]) => (

                <option
                  key={id}
                  value={id}
                >

                  {label}

                </option>

              )
            )}

          </select>

        </div>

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

      {error && !action && (

        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-700"
        >

          {error}

        </p>

      )}

      {/* LOADING */}

      {!queue && !error && (

        <div className={card}>

          <div className="flex items-center justify-center gap-3 py-8">

            <RefreshCw
              size={22}
              className="animate-spin text-brand-secondary"
            />

            Loading requests...

          </div>

        </div>

      )}

      {/* EMPTY STATE */}

      {queue && !visible.length && (

        <div className={card + ' py-10 text-center'}>

          <ClipboardList
            size={36}
            className="mx-auto text-app-muted"
          />

          <p className="font-semibold">

            {rows.length

              ? 'No matching requests.'

              : 'No equipment requests yet.'}

          </p>

        </div>

      )}

      {/* EQUIPMENT REQUESTS */}

      {visible.map(r => {

        const expanded =
          selected === r.id

        if (!expanded && action) {

          return null

        }

        // ==================================
        // VERIFY JOB ELIGIBILITY
        // ==================================

        const blocked =

          !r.jobId ||

          !r.jobStatus ||

          [

            'completed',

            'cancelled'

          ].includes(r.jobStatus)

        // ==================================
        // PHYSICAL INVENTORY
        // ==================================

        const assets =
          queue?.assets ?? []

        const remaining =
          r.quantity - r.pickedUp

        // ==================================
        // EMPLOYEE PREFERRED EQUIPMENT
        // ==================================

        const preferred = new Set(

          r.preferred.map(
            preference => preference.id
          )

        )

        // ==================================
        // AVAILABLE PHYSICAL TOOLS
        // ==================================

        const stock = assets

          .filter(asset =>

            asset.equipmentId ===
              r.equipmentId &&

            asset.locationActive &&

            !asset.requestId &&

            [

              'new',

              'good',

              'fair'

            ].includes(asset.condition)

          )

          .sort((a, b) =>

            Number(preferred.has(b.id)) -

            Number(preferred.has(a.id))

          )

        // ==================================
        // CURRENT RESERVATIONS
        // ==================================

        const held = assets.filter(

          asset => asset.requestId === r.id

        )

        // ==================================
        // AUTOMATICALLY SELECT AVAILABLE
        // EMPLOYEE PREFERENCES
        // ==================================

        const suggested = stock

          .filter(asset =>

            preferred.has(asset.id)

          )

          .slice(0, remaining)

          .map(asset => asset.id)

        // ==================================
        // CURRENT ADMINISTRATOR SELECTION
        // ==================================

        const chosen = stock.filter(

          asset => picks.includes(asset.id)

        )

        const enough =

          remaining > 0 &&

          stock.length >= remaining

        const reserving =
          action === 'reserve'

        const releasing =
          action === 'release'

        return (

          <article
            key={r.id}
            className={card}
          >

            {/* REQUEST SUMMARY */}

            <button
              type="button"
              className="flex w-full flex-wrap items-center gap-3 text-left"
              aria-expanded={expanded}
              disabled={!!action}
              onClick={() =>

                select(

                  expanded ? '' : r.id

                )

              }
            >

              <span className="min-w-0 flex-1">

                <strong className="block text-base">

                  {r.equipmentName}

                  {' × '}

                  {r.quantity}

                </strong>

                <span className="mt-1 block">

                  #{r.employeeNumber}

                  {' '}

                  {r.employeeName}

                  {' · '}

                  {r.jobId

                    ? 'Job #' + r.jobNumber

                    : 'No linked job'}

                </span>

                <span className="mt-1 block text-app-muted">

                  Needed {date(r.neededAt)}

                </span>

              </span>

              {/* STATUS */}

              <span className="rounded-full bg-app-background px-3 py-1 font-medium">

                {states[r.status]}

              </span>

              <span className="font-semibold text-brand-secondary">

                {expanded
                  ? 'Close'
                  : 'Details'}

              </span>

            </button>

            {/* EXPANDED REQUEST DETAILS */}

            {expanded && (

              <>

                <div className="grid gap-4 rounded-lg bg-app-background p-4 sm:grid-cols-2">

                  {/* JOB INFORMATION */}

                  <div className="space-y-2">

                    <strong>

                      {r.serviceName ||
                        'No linked service'}

                    </strong>

                    <p>

                      {r.customerName}

                      {r.vesselName &&

                        ' · ' + r.vesselName

                      }

                    </p>

                    <p>

                      Appointment

                      {' · '}

                      {date(r.scheduledStart)}

                    </p>

                    <p>

                      Submitted

                      {' · '}

                      {date(r.createdAt)}

                    </p>

                  </div>

                  {/* EQUIPMENT STATUS */}

                  <div className="space-y-2">

                    <strong>

                      {stock.length} available in storage

                    </strong>

                    <p>

                      Collected

                      {' · '}

                      {r.pickedUp} / {r.quantity}

                    </p>

                    {/* COLLECTION PROGRESS */}

                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">

                      <div
                        className="h-full rounded-full bg-green-600"
                        style={{
                          width:
                            `${(r.pickedUp / r.quantity) * 100}%`
                        }}
                      />

                    </div>

                    {/* ACTIVE RESERVATIONS */}

                    {held.map(asset => (

                      <p
                        key={asset.id}
                        className="font-semibold text-blue-800"
                      >

                        Reserved

                        {' · '}

                        {asset.assetCode}

                        {' · '}

                        {asset.locationName}

                        {' · '}

                        {asset.condition}

                      </p>

                    ))}

                  </div>

                </div>

                {/* EMPLOYEE NOTES */}

                

          {/* JOB EQUIPMENT INTELLIGENCE */}

          <RequirementCheck

            key={r.id}

            companyId={companyId}

            item={r}

          />

          {/* EMPLOYEE-FACING MANAGEMENT RESPONSE */}

          {r.employeeMessage && (

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-900">

              <strong>

                Message to Employee

              </strong>

              <p className="mt-2 whitespace-pre-wrap break-words">

                {r.employeeMessage}

              </p>

            </div>

          )}

          {r.notes && (

                  <p className="whitespace-pre-wrap break-words">

                    <strong>
                      Employee notes
                    </strong>

                    {' · '}

                    {r.notes}

                  </p>

                )}

                {/* MANAGEMENT REVIEW */}

                {r.reviewedAt && (

                  <p className="whitespace-pre-wrap break-words">

                    Reviewed {date(r.reviewedAt)}

                    {' · '}

                    {r.reviewNote ||
                      'No comment'}

                  </p>

                )}

                {/* EMPLOYEE PHYSICAL PREFERENCES */}

                {!!r.preferred.length && (

                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-900">

                    <strong>

                      Employee Preference

                      {' · '}

                      {r.preferred.map(

                        preference => preference.code

                      ).join(', ')}

                    </strong>

                    {r.status === 'approved' && (

                      <p className="mt-2">

                        {suggested.length} preferred
                        units available for this
                        reservation.

                      </p>

                    )}

                  </div>

                )}

                {/* INVENTORY ELIGIBILITY */}

                {['pending', 'approved'].includes(
                  r.status
                ) && (

                  <>

                    {blocked && (

                      <p className="rounded-lg bg-amber-50 p-4 text-amber-800">

                        Approval and reservation
                        require an open, linked job.

                      </p>

                    )}

                    {!enough && (

                      <p className="rounded-lg bg-amber-50 p-4 text-amber-800">

                        Need {remaining} units.
                        Only {stock.length} available.
                        Refresh after inventory changes.

                      </p>

                    )}

                    {!action && stock.map(asset => (

                      <div
                        key={asset.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-app-border p-3"
                      >

                        <div>

                          <p className="font-semibold">

                            {asset.assetCode}

                          </p>

                          <p className="mt-1 text-xs text-app-muted">

                            {asset.locationName}

                          </p>

                        </div>

                        <span className="rounded-full bg-app-background px-3 py-1 text-xs font-medium capitalize">

                          {asset.condition}

                        </span>

                      </div>

                    ))}

                  </>

                )}

                {/* ADMINISTRATIVE ACTIONS */}

                {!action ? (

                  <div className="flex flex-wrap gap-3 border-t border-app-border pt-4">

                    {/* APPROVE */}

                    {r.status === 'pending' && (

                      <button
                        type="button"
                        className={primary}
                        disabled={blocked}
                        onClick={() =>
                          edit('approve')
                        }
                      >

                        Approve

                      </button>

                    )}

                    {/* RESERVE EQUIPMENT */}

                    {r.status === 'approved' && (

                      <button
                        type="button"
                        className={primary}
                        disabled={
                          blocked || !enough
                        }
                        onClick={() =>

                          edit(
                            'reserve',
                            suggested
                          )

                        }
                      >

                        Reserve Equipment

                      </button>

                    )}

                    {/* RELEASE RESERVATION */}

                    {r.status === 'reserved' && (

                      <button
                        type="button"
                        className={btn}
                        onClick={() =>
                          edit('release')
                        }
                      >

                        Release Reservation

                      </button>

                    )}

                    {/* DENY REQUEST */}

                    {(

                      r.status === 'pending' ||

                      (

                        r.status === 'approved' &&

                        !r.pickedUp

                      )

                    ) && (

                      <button
                        type="button"
                        className={btn + ' text-red-700'}
                        onClick={() =>
                          edit('deny')
                        }
                      >

                        Deny

                      </button>

                    )}

                  </div>

                ) : (

                  <fieldset
                    disabled={saving}
                    className="space-y-4 rounded-xl bg-app-background p-4"
                  >

                    <h3 className="text-base font-semibold">

                      {labels[action]}

                      {' · '}

                      {r.employeeName}

                    </h3>

                    {/* PHYSICAL EQUIPMENT SELECTOR */}

                    {reserving ? (

                      <>

                        <p>

                          Select {remaining}

                          {' × '}

                          {r.equipmentName}.

                          {' '}

                          A reservation holds these
                          tools immediately.

                        </p>

                        <div className="grid gap-3 sm:grid-cols-2">

                          {stock.map(asset => {

                            const checked =
                              picks.includes(asset.id)

                            return (

                              <label
                                key={asset.id}
                                className={

                                  'flex cursor-pointer items-center gap-3 rounded-lg border p-3 ' +

                                  (

                                    checked

                                      ? 'border-blue-500 bg-blue-50'

                                      : 'border-app-border bg-white'

                                  )

                                }
                              >

                                <input
                                  type="checkbox"
                                  className="h-5 w-5 shrink-0 accent-brand-primary"
                                  checked={checked}
                                  disabled={

                                    !checked &&

                                    picks.length >= remaining

                                  }
                                  onChange={() =>

                                    setPicks(old =>

                                      old.includes(asset.id)

                                        ? old.filter(

                                            id => id !== asset.id

                                          )

                                        : [

                                            ...old,

                                            asset.id

                                          ]

                                    )

                                  }
                                />

                                <span className="min-w-0">

                                  <strong>

                                    {asset.assetCode}

                                  </strong>

                                  {/* PREFERRED EQUIPMENT */}

                                  {preferred.has(asset.id) && (

                                    <span className="ml-2 text-xs font-semibold text-blue-700">

                                      Preferred

                                    </span>

                                  )}

                                  <span className="mt-1 block text-sm">

                                    {asset.locationName}

                                    {' · '}

                                    {asset.condition}

                                  </span>

                                </span>

                              </label>

                            )

                          })}

                        </div>

                        {/* SELECTION SUMMARY */}

                        <div
                          role="status"
                          className="rounded-lg border border-app-border bg-white p-4"
                        >

                          <p className="font-semibold">

                            {chosen.length} / {remaining}
                            {' '}selected

                          </p>

                          <p className="mt-2 text-brand-secondary">

                            {chosen.map(

                              asset => asset.assetCode

                            ).join(', ') || 'None'}

                          </p>

                        </div>

                      </>

                    ) : releasing ? (

                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">

                        <p className="font-semibold">

                          Release

                          {' '}

                          {held.map(

                            asset => asset.assetCode

                          ).join(', ') ||

                            'all remaining reservations'}?

                        </p>

                        <p className="mt-2">

                          Already collected tools
                          stay with the employee.

                        </p>

                      </div>

                    ) : (

                      <>

                        {/* APPROVAL INFORMATION */}

                        {action === 'approve' && (

                          <p>

                            Approval does not reserve
                            equipment.

                          </p>

                        )}

                        {/* MANAGEMENT COMMENT */}

                        <label className="block">

                          Message to Employee (Optional)

                <textarea

                  rows={3}

                  maxLength={1000}

                  className={field + ' mt-2 block w-full'}

                  placeholder="Pickup instructions, alternatives or reason for denial"

                  value={reply}

                  onChange={event =>
                    setReply(event.target.value)
                  }

                />

                <span className="mt-2 block text-xs text-blue-700">

                  This message will be visible
                  to the requesting employee.

                </span>

              </label>

              <label className="block mt-3">

                Private Management Note (Optional)

                          <textarea
                            rows={3}
                            maxLength={1000}
                            className={field + ' mt-2 block w-full'}
                            value={note}
                            onChange={event =>
                              setNote(event.target.value)
                            }
                          />

                        </label>

                      </>

                    )}

                    {/* TRANSACTION ERROR */}

                    {error && (

                      <p
                        role="alert"
                        className="rounded-lg bg-red-50 p-4 text-red-700"
                      >

                        {error}

                      </p>

                    )}

                    {/* ADMINISTRATIVE CONFIRMATION */}

                    <div className="flex flex-wrap gap-3">

                      <button
                        type="button"
                        className={

                          action === 'deny' ||

                          releasing

                            ? btn + ' text-red-700'

                            : primary

                        }
                        disabled={

                          saving ||

                          !!error ||

                          (

                            reserving &&

                            chosen.length !== remaining

                          )

                        }
                        onClick={() =>
                          void save(r)
                        }
                      >

                        {saving

                          ? 'Saving...'

                          : reserving

                            ? 'Confirm Reservation'

                            : releasing

                              ? 'Confirm Release'

                              : action === 'approve'

                                ? 'Confirm Approval'

                                : 'Confirm Denial'}

                      </button>

                      <button
                        type="button"
                        className={btn}
                        onClick={() =>
                          edit(null)
                        }
                      >

                        Cancel

                      </button>

                      {error && (

                        <button
                          type="button"
                          className={btn}
                          onClick={() =>
                            refresh()
                          }
                        >

                          Refresh Inventory

                        </button>

                      )}

                    </div>

                  </fieldset>

                )}

              </>

            )}

          </article>

        )

      })}

    </section>

  )

}

// ==========================================
// JOB EQUIPMENT REQUIREMENT CHECK
// ==========================================

function RequirementCheck({

  companyId,

  item

}: {

  companyId: string

  item: Item

}) {

  const [result, setResult] =

    useState<{

      text: string

      style: string

    } | null>(null)

  const [attempt, retry] =
    useState(0)

  const {

    jobId,

    jobStatus,

    equipmentId,

    equipmentName,

    quantity

  } = item

  const openJob =

    !!jobId &&

    !!jobStatus &&

    ![

      'completed',

      'cancelled'

    ].includes(jobStatus)

  // ========================================
  // READ CURRENT JOB REQUIREMENTS
  // ========================================

  useEffect(() => {

    if (!jobId || !openJob) return

    let active = true

    const warn =
      'border border-amber-200 bg-amber-50 text-amber-900'

    const neutral =
      'border border-slate-200 bg-slate-100 text-slate-700'

    function show(
      text: string,
      style: string
    ) {

      if (active) {

        setResult({

          text,

          style

        })

      }

    }

    async function read() {

      try {

        const {

          data,

          error

        } = await supabase.rpc(

          'manage_job_equipment_readiness',

          {

            p_company_id: companyId,

            p_job_id: jobId,

            p_action: 'read'

          }

        )

        // ==================================
        // VALIDATE REQUIREMENT RESPONSE
        // ==================================

        if (

          error ||

          data?.jobId !== jobId ||

          !Array.isArray(data.equipment)

        ) {

          throw new Error(
            'Checklist unavailable'
          )

        }

        type Rule = {

          type: string

          equipmentId: string

          required: boolean

          quantity: number | null

        }

        // ==================================
        // PHYSICAL EQUIPMENT ONLY
        // ==================================

        const tools: Rule[] =

          data.equipment.filter(

            (tool: Rule) =>

              tool?.type !== 'consumable'

          )

        // ==================================
        // MISSING EQUIPMENT CONFIGURATION
        // ==================================

        if (

          data.configured !== true ||

          !tools.length

        ) {

          return show(

            'No tool checklist configured. Verify with the crew.',

            neutral

          )

        }

        // ==================================
        // VALIDATE EQUIPMENT REQUIREMENTS
        // ==================================

        if (

          tools.some(tool =>

            tool?.type !== 'tool' ||

            !tool.equipmentId ||

            typeof tool.required !== 'boolean'

          )

        ) {

          throw new Error(
            'Invalid checklist'
          )

        }

        // ==================================
        // MATCH REQUESTED EQUIPMENT
        // ==================================

        const matches = tools.filter(

          tool => tool.equipmentId === equipmentId

        )

        // ==================================
        // EQUIPMENT NOT REQUIRED
        // ==================================

        if (!matches.length) {

          return show(

            equipmentName +

            ' is not on this job checklist. Review before approval.',

            warn

          )

        }

        // ==================================
        // REQUIRED OR OPTIONAL EQUIPMENT
        // ========================================

        const required = matches.some(

          tool => tool.required

        )

        const status = required

          ? 'Required'

          : 'Optional'

        // ==================================
        // REQUESTED QUANTITY VALIDATION
        // ==================================

        const expected =

          matches.length === 1

            ? matches[0].quantity

            : null

        if (

          typeof expected === 'number' &&

          expected > 0 &&

          quantity > expected

        ) {

          return show(

            status +

            ' tool. Checklist quantity ' +

            expected +

            ', requested ' +

            quantity +

            '. Verify the extra units.',

            warn

          )

        }

        // ==================================
        // EQUIPMENT REQUIREMENT CONFIRMED
        // ==================================

        show(

          status + ' tool for this job.',

          required

            ? 'border border-green-200 bg-green-50 text-green-800'

            : 'border border-blue-200 bg-blue-50 text-blue-800'

        )

      } catch {

        show(

          'Checklist unavailable. Verify the requirement manually.',

          neutral

        )

      }

    }

    void read()

    return () => {

      active = false

    }

  }, [

    companyId,

    jobId,

    openJob,

    equipmentId,

    equipmentName,

    quantity,

    attempt

  ])

  // ========================================
  // ADMINISTRATOR WARNING INTERFACE
  // ========================================

  return (

    <div

      className={

        'space-y-2 rounded-xl p-4 ' +

        (

          result?.style ||

          'bg-slate-100'

        )

      }

    >

      <strong>

        Job Equipment Check

      </strong>

      <p role="status">

        {openJob

          ? result?.text ||

            'Checking requirements...'

          : 'No open job to check.'}

      </p>

      {/* EMPLOYEE REQUIREMENT ACKNOWLEDGEMENT */}

      {item.offListConfirmedAt && (

        <div className="mt-3 rounded-lg bg-white/60 p-3">

          <p className="font-semibold">

            Employee Override Confirmed

          </p>

          <p className="mt-1 text-sm">

            Employee confirmed an off-list tool
            when submitting on

            {' '}

            {date(item.offListConfirmedAt)}.

          </p>

        </div>

      )}

      {/* RECHECK CURRENT REQUIREMENTS */}

      {openJob && result && (

        <button

          type="button"

          className="text-xs font-semibold underline"

          onClick={() => {

            setResult(null)

            retry(previous => previous + 1)

          }}

        >

          Recheck

        </button>

      )}

    </div>

  )

}
