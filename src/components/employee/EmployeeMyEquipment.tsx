import { useRef } from 'react'
import { useEffect, useState } from 'react'

import {
  Wrench,
  ClipboardList,
  RefreshCw,
  LoaderCircle,
  ChevronDown
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

import EmployeeEquipmentRequests
  from './EmployeeEquipmentRequests'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type Condition =
  | 'new'
  | 'good'
  | 'fair'
  | 'damaged'
  | 'unknown'

type Tool = {

  reservationId?: string | null

  jobNumber?: number | null


  id: string
  equipmentName: string
  assetCode: string
  condition: Condition
  updatedAt: string
  locationId?: string
  locationName?: string
  description?: string | null
  serialNumber?: string | null
  assignedAt?: string | null
}

type Data = {

  pickups: {

    id: string

    assetId: string

    assetCode: string

    equipmentName: string

    locationName: string | null

    jobNumber: number | null

    serviceName: string | null

    neededAt: string

    ready: boolean

    quantity: number

    pickedUp: number

  }[]



  companyId: string

  employee: {
    name: string
    employeeNumber: string
    jobTitle: string | null
  }

  assets: Tool[]

  available: Tool[]

  locations: {
    id: string
    name: string
  }[]

}

type Action =
  | 'checkout'
  | 'return'

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-4 space-y-3'

const field =
  'block mt-2 w-full rounded-lg border border-app-border bg-white p-3 text-base'

const button =
  'rounded-lg border border-app-border bg-white p-3 text-sm font-semibold disabled:opacity-50'

const primary =
  'rounded-lg bg-brand-primary p-3 text-sm font-semibold text-white disabled:opacity-50'

// ==========================================
// CONDITION CONFIGURATION
// ==========================================

const labels = {

  new: 'New',

  good: 'Good',

  fair: 'Fair',

  damaged: 'Damaged',

  unknown: 'Not inspected'

}

const colors = {

  new: 'text-green-700',

  good: 'text-green-700',

  fair: 'text-amber-700',

  damaged: 'text-red-700',

  unknown: 'text-app-muted'

}

// ==========================================
// DEMONSTRATION DATA
// ==========================================

const sample: Data = {
  pickups: [],

  companyId: 'demo',

  employee: {
    name: 'Demo Employee',
    employeeNumber: '33',
    jobTitle: 'Detailer'
  },

  assets: [

    {
      id: '1',
      equipmentName: 'Buffer',
      assetCode: 'Buffer L',
      condition: 'good',
      updatedAt: '',
      description: 'Electric polishing equipment'
    },

    {
      id: '2',
      equipmentName: 'Blue Brush',
      assetCode: 'BB-033',
      condition: 'good',
      updatedAt: '',
      description: 'Reusable cleaning brush'
    },

    {
      id: '3',
      equipmentName: 'Hose',
      assetCode: 'H-033',
      condition: 'fair',
      updatedAt: '',
      description: 'Water supply hose'
    }

  ],

  available: [],

  locations: []

}

// ==========================================
// EQUIPMENT TRANSACTION
// ==========================================

function Transaction({
  data,
  action,
  initial,
  close,
  saved
}: {
  data: Data
  action: Action
  initial: string
  close: () => void
  saved: (message: string) => void
}) {

  const [id, select] =
    useState(initial)

  const [location, setLocation] =
    useState('')

  const [condition, rate] =
    useState('')

  const [notes, write] =
    useState('')

  const [confirmed, confirm] =
    useState(false)

  const [saving, setSaving] =
    useState(false)

  const [error, fail] =
    useState('')

  const checkout = action === 'checkout'

  const tools = checkout
    ? data.available
    : data.assets

  const tool = tools.find(
    item => item.id === id
  )

  const place = data.locations.find(
    item => item.id === (
      checkout
        ? tool?.locationId
        : location
    )
  )

  const valid =

    tool &&

    place &&

    confirmed &&

    (checkout || condition) &&

    (
      condition !== 'damaged' ||
      notes.trim()
    )

  // ========================================
  // SAVE EQUIPMENT TRANSACTION
  // ========================================

  async function save() {

    if (
      !valid ||
      !tool ||
      !place ||
      saving
    ) {
      return
    }

    setSaving(true)

    fail('')

    try {

      const {

        data: result,

        error

      } = await supabase.rpc(

        'employee_pickups_039',

        {

          p_company_id:
            data.companyId,

          p_action:
            action,

          p_asset_id:
            tool.id,

          p_location_id:
            place.id,

          p_expected_updated_at:
            tool.updatedAt,

          p_condition:
            checkout ? null : condition,

          p_note:
            notes.trim(),

          p_confirmed:
            confirmed,

          p_reservation_id:

            checkout

              ? tool.reservationId ?? null

              : null

        }

      )

      if (error) {

        throw new Error(error.message)

      }

      if (result?.savedId !== tool.id) {

        throw new Error(
          'Refresh to verify the current holder.'
        )

      }

      saved(

        tool.assetCode +

        (
          checkout
            ? ' checked out from '
            : ' returned to '
        ) +

        place.name +

        '.'

      )

    } catch (err) {

      fail(

        err instanceof Error
          ? err.message
          : 'Refresh to verify the current holder.'

      )

      confirm(false)

    } finally {

      setSaving(false)

    }

  }

  // ========================================
  // TRANSACTION INTERFACE
  // ========================================

  return (

    <fieldset
      disabled={saving}
      className={panel + ' min-w-0 text-sm'}
    >

      <h2 className="text-lg font-semibold">

        {checkout
          ? 'Check Out'
          : 'Return'} Equipment

      </h2>

      {!data.locations.length ? (

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">

          No active storage locations.
          Contact management.

        </div>

      ) : !tools.length ? (

        <div className="rounded-lg bg-app-background p-5 text-center text-app-muted">

          {checkout
            ? 'No tools available. You can use My Requests.'
            : 'No tools to return.'}

        </div>

      ) : (

        <>

          {/* EQUIPMENT SELECTION */}

          <label className="block">

            Equipment

            <select
              className={field}
              value={id}
              onChange={event => {

                select(event.target.value)

                setLocation('')

                rate('')

                write('')

                confirm(false)

                fail('')

              }}
            >

              <option value="">

                Select equipment

              </option>

              {tools.map(item => (

                <option
                  key={item.id}
                  value={item.id}
                >

                  {item.equipmentName}
                  {' - '}
                  {item.assetCode}
                  {' '}
                  {item.locationName}{item.reservationId ? ' (Reserved for you - Job #' + item.jobNumber + ')' : ''}

                </option>

              ))}

            </select>

          </label>

          {tool && (

            <>

              

  {/* RESERVED EQUIPMENT NOTICE */}

  {checkout && tool.reservationId && (

    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">

      <p className="font-semibold text-blue-900">

        Reserved for You

      </p>

      <p className="mt-1 text-sm text-blue-800">

        Job #{tool.jobNumber}

      </p>

      <p className="mt-2 text-sm text-blue-700">

        Confirm pickup only after physically
        collecting this equipment.

      </p>

    </div>

  )}

  {/* CURRENT CONDITION */}

              <div className="rounded-lg bg-app-background p-4">

                <p className="text-xs text-app-muted">

                  Recorded Condition

                </p>

                <p className={`mt-1 font-semibold ${colors[tool.condition]}`}>

                  {labels[tool.condition]}

                </p>

                {checkout && place && (

                  <div className="mt-3">

                    <p className="text-xs text-app-muted">

                      Collection Location

                    </p>

                    <p className="mt-1 font-semibold">

                      {place.name}

                    </p>

                  </div>

                )}

              </div>

              {/* RETURN INFORMATION */}

              {!checkout && (

                <>

                  <label className="block">

                    Return Location

                    <select
                      className={field}
                      value={location}
                      onChange={event => {

                        setLocation(
                          event.target.value
                        )

                        confirm(false)

                      }}
                    >

                      <option value="">

                        Select storage

                      </option>

                      {data.locations.map(item => (

                        <option
                          key={item.id}
                          value={item.id}
                        >

                          {item.name}

                        </option>

                      ))}

                    </select>

                  </label>

                  {/* RETURN CONDITION */}

                  <label className="block">

                    Equipment Condition

                    <select
                      className={field}
                      value={condition}
                      onChange={event => {

                        rate(event.target.value)

                        confirm(false)

                      }}
                    >

                      <option value="">

                        Select condition

                      </option>

                      {Object.entries(labels)

                        .filter(([key]) =>

                          key !== 'new' &&

                          (
                            tool.condition !== 'damaged' ||
                            key === 'damaged'
                          )

                        )

                        .map(([key, name]) => (

                          <option
                            key={key}
                            value={key}
                          >

                            {name}

                          </option>

                        ))}

                    </select>

                  </label>

                </>

              )}

              {/* DAMAGE WARNING */}

              {condition === 'damaged' && (

                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">

                  Damaged equipment will be unavailable
                  for checkout until management clears
                  its condition.

                </div>

              )}

              {/* TRANSACTION NOTES */}

              <label className="block">

                {condition === 'damaged'
                  ? 'Describe damage (required)'
                  : 'Notes (optional)'}

                <textarea
                  className={field}
                  maxLength={500}
                  rows={3}
                  value={notes}
                  onChange={event =>
                    write(event.target.value)
                  }
                />

                <span className="mt-1 block text-right text-xs text-app-muted">

                  {notes.length} / 500

                </span>

              </label>

              {/* PHYSICAL CONFIRMATION */}

              {place && (

                <label className="flex items-start gap-3 rounded-xl bg-app-background p-4">

                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={event =>
                      confirm(event.target.checked)
                    }
                    className="mt-0.5 h-5 w-5 shrink-0 accent-brand-primary"
                  />

                  <span>

                    I physically

                    {' '}

                    {checkout
                      ? 'collected'
                      : 'returned'}

                    {' '}

                    <strong>
                      {tool.assetCode}
                    </strong>

                    {' '}

                    {checkout
                      ? 'from'
                      : 'to'}

                    {' '}

                    <strong>
                      {place.name}
                    </strong>

                    .

                  </span>

                </label>

              )}

              {/* ERROR */}

              {error && (

                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-red-700"
                >

                  {error}

                </p>

              )}

              {/* CONFIRM TRANSACTION */}

              <button
                type="button"
                className={primary + ' w-full'}
                disabled={!valid || saving}
                onClick={() =>
                  void save()
                }
              >

                {saving
                  ? 'Saving...'
                  : checkout
                    ? 'Confirm Checkout'
                    : 'Confirm Return'}

              </button>

            </>

          )}

        </>

      )}

      <button
        type="button"
        className={button + ' w-full'}
        onClick={close}
      >

        Cancel

      </button>

    </fieldset>

  )

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EmployeeMyEquipment({
  companyId,
  demo = false
}: Props) {

  if (!demo && !companyId) {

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

    <Equipment

      key={demo ? 'demo' : companyId}

      companyId={companyId ?? ''}

      demo={demo}

    />

  )

}

// ==========================================
// EQUIPMENT CONTENT
// ==========================================

function Equipment({
  companyId,
  demo
}: {
  companyId: string
  demo: boolean
}) {

  // ========================================
  // NAVIGATION STATE
  // ========================================

  const [target, setTarget] =
    useState<Tool | null>(null)

  const [issue, setIssue] =
    useState<Tool | null>(null)

  
const [requests, showRequests] =
    useState(false)

  const [opened, setOpened] =
    useState(false)

  // ========================================
  // EQUIPMENT STATE
  // ========================================

  const [revision, reload] =
    useState(0)

  const [data, setData] =
    useState<Data | null>(
      demo ? sample : null
    )

  const [error, fail] =
    useState('')

  const [notice, setNotice] =
    useState('')

  const [search, setSearch] =
    useState('')

  const [filter, setFilter] =
    useState('')

  const [expanded, expand] =
    useState('')

  const [operation, setOperation] =
    useState<{
      action: Action
      id: string
    } | null>(null)

  // ========================================
  // LOAD EQUIPMENT
  // ========================================

  useEffect(() => {

    if (demo) return

    let active = true

    async function load() {

      try {

        const {

          data: response,

          error

        } = await supabase.rpc(

          'employee_pickups_039',

          {

            p_company_id: companyId,

            p_action: 'read'

          }

        )

        if (error) {

          throw new Error(error.message)

        }

        if (

          response?.companyId !== companyId ||

          !response.employee ||

          !Array.isArray(response.assets) ||

          !Array.isArray(response.pickups) || !Array.isArray(response.available) ||

          !Array.isArray(response.locations)

        ) {

          throw new Error(
            'Invalid equipment response.'
          )

        }

        if (active) {

          fail(''); setData(response)

        }

      } catch (err) {

        if (active) {

          fail(

            err instanceof Error
              ? err.message
              : 'Unable to load equipment.'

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
    demo,
    revision
  ])

  // ========================================
  // REFRESH EQUIPMENT
  // ========================================

  useEffect(() => {

    if (
      demo ||
      requests ||
      operation ||
      target
    ) return

    function sync() {

      if (!document.hidden) {
        reload(n => n + 1)
      }

    }

    const id = window.setInterval(
      sync,
      30000
    )

    window.addEventListener('focus', sync)

    return () => {

      window.clearInterval(id)

      window.removeEventListener(
        'focus',
        sync
      )

    }

  }, [
    demo,
    requests,
    operation,
    target
  ])

  function refresh(message = '') {

    setTarget(null)

    setNotice(message)

    setData(null)

    fail('')

    reload(previous => previous + 1)

  }

  // ========================================
  // OPEN EQUIPMENT TRANSACTION
  // ========================================

  function open(
    action: Action,
    id = ''
  ) {

    setNotice('')

    setOperation({
      action,
      id
    })

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })

  }

  // ========================================
  // OPEN EQUIPMENT REQUESTS
  // ========================================

  function viewRequests() {

    setOpened(true)

    showRequests(true)

  }

  // ========================================
  // SEARCH AND FILTER
  // ========================================

  const tools = data?.assets ?? []

  const visible = tools.filter(tool =>

    (
      !filter ||
      tool.condition === filter
    )

    &&

    [

      tool.equipmentName,

      tool.assetCode,

      tool.description,

      tool.serialNumber

    ]

      .join(' ')

      .toLowerCase()

      .includes(
        search.trim().toLowerCase()
      )

  )

  // ========================================
  // EQUIPMENT STATISTICS
  // ========================================

  const stats = {

    'Assigned Tools':
      tools.length,

    'New or Good':
      tools.filter(tool =>
        ['new', 'good'].includes(tool.condition)
      ).length,

    'Fair Condition':
      tools.filter(tool =>
        tool.condition === 'fair'
      ).length,

    'Damaged Tools':
      tools.filter(tool =>
        tool.condition === 'damaged'
      ).length

  }

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (

    <div className="space-y-5 text-app-text">

      
      {!demo && issue && (

        <IssueForm045

          companyId={companyId}

          tool={issue}

          close={() => setIssue(null)}

          saved={() => {

            setIssue(null)

            setSearch('')

            setFilter('')

            refresh(

              'Issue reported. The tool is out of service and remains assigned to you.'

            )

            window.scrollTo({

              top: 0,

              behavior: 'smooth'

            })

          }}

        />

      )}

      
{/* PAGE HEADER */}

      <header className="flex items-center justify-between">

        <div>

          <h1 className="text-2xl font-bold">

            My Equipment

          </h1>

          <p className="mt-1 text-sm text-app-muted">

            Manage your tools, assignments and requests.

          </p>

        </div>

        {!demo && !requests && !operation && (

          <button
            type="button"
            className={button}
            aria-label="Refresh equipment"
            onClick={() => refresh()}
            disabled={!data && !error}
          >

            <RefreshCw size={18} />

          </button>

        )}

      </header>

      {/* DEMONSTRATION MODE */}

      {demo && (

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

          Demonstration equipment.
          Example assignments only.

        </div>

      )}

      {/* NAVIGATION */}

      {!demo && !operation && (

        <nav
          className="grid grid-cols-2 gap-2 rounded-xl border border-app-border bg-white p-2"
          aria-label="Equipment"
        >

          <button
            type="button"
            className={requests ? button : primary}
            aria-pressed={!requests}
            onClick={() =>
              { showRequests(false); if (requests) refresh() }
            }
          >

            <Wrench
              className="mr-1 inline"
              size={17}
            />

            My Equipment

          </button>

          <button
            type="button"
            className={requests ? primary : button}
            aria-pressed={requests}
            onClick={viewRequests}
          >

            <ClipboardList
              className="mr-1 inline"
              size={17}
            />

            My Requests

          </button>

        </nav>

      )}

      {/* ================================== */}
      {/* JOB BASED EQUIPMENT REQUESTS       */}
      {/* ================================== */}

      {!demo && opened && (

        <div hidden={!requests}>

          <EmployeeEquipmentRequests
            companyId={companyId}
          />

        </div>

      )}

      {/* ================================== */}
      {/* ASSIGNED EQUIPMENT                 */}
      {/* ================================== */}

      {!requests && (

        <>

          {/* SUCCESS MESSAGE */}

          {notice && (

            <p
              role="status"
              className="rounded-xl bg-green-50 p-4 text-green-800"
            >

              {notice}

            </p>

          )}

          {/* ERROR STATE */}

          {error ? (

            <div className={panel}>

              <p
                role="alert"
                className="text-red-700"
              >

                {error}

              </p>

              <button
                type="button"
                className={button}
                onClick={() => refresh()}
              >

                Try Again

              </button>

            </div>

          ) : !data ? (

            <div className={`${panel} py-12 text-center`}>

              <LoaderCircle
                className="mx-auto animate-spin text-brand-secondary"
                size={30}
              />

              <p className="text-sm text-app-muted">

                Loading equipment...

              </p>

            </div>

          ) : operation ? (

            <Transaction

              data={data}

              action={operation.action}

              initial={operation.id}

              close={() =>
                setOperation(null)
              }

              saved={message => {

                setOperation(null)

                expand('')

                setSearch('')

                setFilter('')

                refresh(message)

              }}

            />

          ) : (

            <>

              {/* EMPLOYEE INFORMATION */}

              <div className="flex items-center gap-3 rounded-xl bg-brand-primary p-5 text-white">

                <div className="rounded-xl bg-white/10 p-3">

                  <Wrench size={26} />

                </div>

                <div>

                  <p className="text-xs text-white/70">

                    Employee #{data.employee.employeeNumber}

                  </p>

                  <h2 className="mt-1 text-lg font-semibold">

                    {data.employee.name}

                  </h2>

                  <p className="mt-1 text-sm text-white/80">

                    {data.employee.jobTitle}

                  </p>

                </div>

              </div>

              

  {/* ================================== */}
  {/* PERSONAL EQUIPMENT RESERVATIONS    */}
  {/* ================================== */}

  {!demo && data.pickups.length > 0 && (

    <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

      <div>

        <h2 className="text-lg font-semibold text-blue-900">

          Reserved for You ({data.pickups.length})

        </h2>

        <p className="mt-1 text-sm text-blue-700">

          Equipment reserved by management
          for your assigned jobs.

        </p>

      </div>

      {data.pickups.map(p => (

        <article
          key={p.id}
          className={panel}
        >

          {/* EQUIPMENT IDENTIFICATION */}

          <div className="flex flex-wrap items-center justify-between gap-2">

            <div>

              <p className="text-base font-semibold text-app-text">

                {p.equipmentName}

              </p>

              <p className="mt-1 text-sm font-semibold text-brand-secondary">

                {p.assetCode}

              </p>

            </div>

            {p.ready ? (

              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">

                Ready for Pickup

              </span>

            ) : (

              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">

                Review Required

              </span>

            )}

          </div>

          {/* ASSOCIATED JOB */}

          <div className="rounded-lg bg-app-background p-3">

            <p className="text-xs font-medium text-app-muted">

              Assigned Job

            </p>

            <p className="mt-1 text-sm font-semibold text-app-text">

              Job #{p.jobNumber}

            </p>

            <p className="mt-1 text-sm text-app-muted">

              {p.serviceName}

            </p>

          </div>

          {/* COLLECTION LOCATION */}

          <div>

            <p className="text-xs font-medium text-app-muted">

              Pickup Location

            </p>

            <p className="mt-1 text-sm font-semibold text-app-text">

              {p.locationName || 'Unassigned'}

            </p>

          </div>

          {/* COLLECTION DATE */}

          <div>

            <p className="text-xs font-medium text-app-muted">

              Needed By

            </p>

            <p className="mt-1 text-sm font-semibold text-app-text">

              {new Date(p.neededAt).toLocaleString(

                'en-US',

                {

                  timeZone:
                    companyConfig.settings.timezone,

                  month: 'short',

                  day: 'numeric',

                  year: 'numeric',

                  hour: 'numeric',

                  minute: '2-digit',

                  timeZoneName: 'short'

                }

              )}

            </p>

          </div>

          {/* COLLECTION PROGRESS */}

          <div className="space-y-2">

            <div className="flex items-center justify-between">

              <p className="text-xs font-medium text-app-muted">

                Request Collection Progress

              </p>

              <p className="text-xs font-semibold text-app-text">

                {p.pickedUp} / {p.quantity}

              </p>

            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-200">

              <div
                className="h-full rounded-full bg-green-600"
                style={{
                  width:
                    (p.pickedUp / p.quantity * 100) + '%'
                }}
              />

            </div>

          </div>

          {/* PICKUP ACTION */}

          {p.ready ? (

            <button
              type="button"
              className={primary + ' w-full'}
              onClick={() =>
                open('checkout', p.assetId)
              }
            >

              Pick Up {p.assetCode}

            </button>

          ) : (

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">

              <p className="text-sm text-amber-800">

                Pickup unavailable.
                Contact management.

              </p>

            </div>

          )}

        </article>

      ))}

    </section>

  )}

  
              {!demo && (

                <TransferCenter

                  key={target?.id ?? 'inbox'}

                  companyId={companyId}

                  target={target}

                  close={() => setTarget(null)}

                  saved={refresh}

                />

              )}

              
              {!demo && (

                <MyReports045

                  companyId={companyId}

                  revision={revision}

                />

              )}

              
{/* EQUIPMENT ACTIONS */}

              {!demo && (

                <div className="grid grid-cols-2 gap-3">

                  <button
                    type="button"
                    className={primary}
                    onClick={() =>
                      open('checkout')
                    }
                  >

                    Check Out ({data.available.length})

                  </button>

                  <button
                    type="button"
                    className={button}
                    onClick={() =>
                      open('return')
                    }
                  >

                    Return ({tools.length})

                  </button>

                  <button
                    type="button"
                    className={button + ' col-span-2'}
                    onClick={viewRequests}
                  >

                    <ClipboardList
                      size={18}
                      className="mr-2 inline text-brand-secondary"
                    />

                    Request Equipment

                  </button>

                </div>

              )}

              {/* STATISTICS */}

              <div className="grid grid-cols-2 gap-3">

                {Object.entries(stats).map(
                  ([name, count]) => (

                    <div
                      className={panel}
                      key={name}
                    >

                      <p className="text-xs text-app-muted">

                        {name}

                      </p>

                      <strong className="text-2xl">

                        {count}

                      </strong>

                    </div>

                  )
                )}

              </div>

              {/* UNINSPECTED EQUIPMENT */}

              {tools.some(tool =>
                tool.condition === 'unknown'
              ) && (

                <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                  Inspect unverified tools before use.

                </p>

              )}

              {/* SEARCH AND FILTER */}

              <div className={panel}>

                <input
                  className={field}
                  type="search"
                  aria-label="Search equipment"
                  placeholder="Search equipment or ID..."
                  value={search}
                  onChange={event =>
                    setSearch(event.target.value)
                  }
                />

                <select
                  className={field}
                  aria-label="Filter by condition"
                  value={filter}
                  onChange={event =>
                    setFilter(event.target.value)
                  }
                >

                  <option value="">

                    All Conditions

                  </option>

                  {Object.entries(labels).map(
                    ([key, name]) => (

                      <option
                        key={key}
                        value={key}
                      >

                        {name}

                      </option>

                    )
                  )}

                </select>

              </div>

              {/* ASSIGNED EQUIPMENT */}

              <h2 className="text-lg font-semibold">

                Assigned Equipment ({visible.length})

              </h2>

              {!visible.length && (

                <div className={`${panel} py-8 text-center`}>

                  <Wrench
                    size={32}
                    className="mx-auto text-app-muted"
                  />

                  <p className="text-sm text-app-muted">

                    {tools.length
                      ? 'No matching equipment'
                      : 'No equipment assigned'}

                  </p>

                </div>

              )}

              {/* INDIVIDUAL EQUIPMENT CARDS */}

              {visible.map(tool => (

                <article
                  className={panel}
                  key={tool.id}
                >

                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 text-left"
                    aria-expanded={
                      expanded === tool.id
                    }
                    onClick={() =>

                      expand(
                        expanded === tool.id
                          ? ''
                          : tool.id
                      )

                    }
                  >

                    <span className="min-w-0">

                      <strong className="break-words">

                        {tool.equipmentName}

                      </strong>

                      <span className="mt-1 block text-sm font-medium text-brand-secondary">

                        {tool.assetCode}

                      </span>

                      <span className={`mt-1 block text-sm ${colors[tool.condition]}`}>

                        {labels[tool.condition]}

                      </span>

                    </span>

                    <ChevronDown
                      className={
                        expanded === tool.id
                          ? 'rotate-180'
                          : ''
                      }
                    />

                  </button>

                  
                  {!demo &&
                    ['new', 'good', 'fair'].includes(
                      tool.condition
                    ) && (

                    <button

                      type="button"

                      className={button + ' w-full'}

                      onClick={() => {

                        setTarget(tool)

                        setNotice('')

                        document
                          .getElementById('transfers')
                          ?.scrollIntoView({
                            behavior: 'smooth'
                          })

                      }}

                    >

                      Transfer {tool.assetCode}

                    </button>

                  )}

                  
                  {!demo && (

                    <button

                      type="button"

                      className={

                        button + ' w-full text-red-700'

                      }

                      aria-label={

                        'Report issue with ' +

                        tool.equipmentName +

                        ' ' +

                        tool.assetCode

                      }

                      onClick={() => setIssue(tool)}

                    >

                      Report Issue

                    </button>

                  )}

                  
{expanded === tool.id && (

                    <div className="space-y-3 border-t border-app-border pt-4">

                      {tool.description && (

                        <p className="text-sm text-app-muted">

                          {tool.description}

                        </p>

                      )}

                      <div>

                        <p className="text-xs text-app-muted">

                          Serial Number

                        </p>

                        <p className="mt-1 break-words text-sm font-medium">

                          {tool.serialNumber ||
                            'Not recorded'}

                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-app-muted">

                          Assigned

                        </p>

                        <p className="mt-1 text-sm font-medium">

                          {tool.assignedAt

                            ? new Date(
                                tool.assignedAt
                              ).toLocaleString(

                                'en-US',

                                {
                                  timeZone:
                                    companyConfig.settings.timezone
                                }

                              )

                            : 'Not recorded'}

                        </p>

                      </div>

                      {tool.condition === 'damaged' && (

                        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">

                          Do not use until cleared
                          by management.

                        </p>

                      )}

                      {!demo && (

                        <button
                          type="button"
                          className={button + ' w-full'}
                          onClick={() =>
                            open('return', tool.id)
                          }
                        >

                          Return Equipment

                        </button>

                      )}

                    </div>

                  )}

                </article>

              ))}

              {/* CUSTODY INFORMATION */}

              <div className={panel}>

                <p className="text-sm leading-relaxed text-app-muted">

                  Only confirm equipment you have
                  physically collected or returned.
                  Report damage when returning tools.

                </p>

              </div>

            </>

          )}

        </>

      )}

    </div>

  )

}

// ==========================================
// 49.8H.3 EMPLOYEE EQUIPMENT TRANSFERS
// ==========================================

type Recipient = {

  employeeId: string

  employeeName: string

  employeeNumber: string | null

}

type Handoff = {

  id: string

  assetId: string

  equipmentName: string

  assetCode: string

  condition: Condition

  fromEmployeeName: string

  fromEmployeeNumber: string | null

  toEmployeeName: string

  toEmployeeNumber: string | null

  senderNote: string | null

  recipientNote: string | null

  createdAt: string

  resolvedAt: string | null

  direction: 'incoming' | 'outgoing'

  status:
    | 'pending'
    | 'accepted'
    | 'declined'
    | 'cancelled'
    | 'invalidated'

}

type Inbox = {

  companyId: string

  employeeId: string

  employees: Recipient[]

  transfers: Handoff[]

}

type Decision =
  | 'accept'
  | 'decline'
  | 'cancel'

const transferRpc =
  'employee_equipment_transfers_043'

// ==========================================
// TRANSFER CENTER
// ==========================================

function TransferCenter({

  companyId,

  target,

  close,

  saved

}: {

  companyId: string

  target: Tool | null

  close: () => void

  saved: (notice: string) => void

}) {

  const [box, setBox] =
    useState<Inbox | null>(null)

  const [error, setError] =
    useState('')

  const [retry, setRetry] =
    useState(0)

  const [busy, setBusy] =
    useState(false)

  const [failure, setFailure] =
    useState('')

  const [search, setSearch] =
    useState('')

  const [to, setTo] =
    useState('')

  const [note, setNote] =
    useState('')

  const [reply, setReply] =
    useState<Record<string, string>>({})

  const [received, setReceived] =
    useState<Record<string, boolean>>({})

  // ========================================
  // LOAD TRANSFERS
  // ========================================

  useEffect(() => {

    if (busy) return

    let live = true

    let reading = false

    async function load() {

      if (reading || document.hidden) {
        return
      }

      reading = true

      try {

        const r = await supabase.rpc(

          transferRpc,

          {

            p_company_id: companyId,

            p_action: 'read'

          }

        )

        if (r.error) {

          throw new Error(r.error.message)

        }

        const next = r.data as Inbox

        if (

          next?.companyId !== companyId ||

          !next.employeeId ||

          !Array.isArray(next.employees) ||

          !Array.isArray(next.transfers)

        ) {

          throw new Error(
            'Unable to verify transfers.'
          )

        }

        if (live) {

          setBox(next)

          setError('')

        }

      } catch (e) {

        if (live) {

          setError(

            e instanceof Error

              ? e.message

              : 'Refresh transfers.'

          )

        }

      } finally {

        reading = false

      }

    }

    void load()

    const timer = window.setInterval(

      load,

      30000

    )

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

  }, [

    companyId,

    busy,

    retry

  ])

  // ========================================
  // ORGANIZE TRANSFERS
  // ========================================

  const all =
    box?.transfers ?? []

  const pending =
    all.filter(

      t => t.status === 'pending'

    )

  const incoming =
    pending.filter(

      t => t.direction === 'incoming'

    )

  const outgoing =
    pending.filter(

      t => t.direction === 'outgoing'

    )

  const history =
    all.filter(

      t => t.status !== 'pending'

    )

  const existing =
    outgoing.find(

      t => t.assetId === target?.id

    )

  // ========================================
  // EMPLOYEE SEARCH
  // ========================================

  const people =
    (box?.employees ?? []).filter(

      e =>

        (

          e.employeeName +

          ' #' +

          (e.employeeNumber ?? '')

        )

          .toLowerCase()

          .includes(

            search.trim().toLowerCase()

          )

    )

  // ========================================
  // PROCESS TRANSFER ACTION
  // ========================================

  async function act(

    action: Decision | 'send',

    t?: Handoff

  ) {

    if (busy || error || !box) return

    const sending =
      action === 'send'

    if (

      sending &&

      (

        !target ||

        existing ||

        !people.some(

          e => e.employeeId === to

        )

      )

    ) return

    if (!sending && !t) return

    if (

      action === 'accept' &&

      (!t || !received[t.id])

    ) return

    if (

      action === 'cancel' &&

      !window.confirm(
        'Cancel this transfer?'
      )

    ) return

    if (

      action === 'decline' &&

      !window.confirm(
        'Decline this transfer?'
      )

    ) return

    setBusy(true)

    setFailure('')

    try {

      const r = await supabase.rpc(

        transferRpc,

        {

          p_company_id: companyId,

          p_action: action,

          p_asset_id:

            sending
              ? target?.id
              : null,

          p_expected_updated_at:

            sending
              ? target?.updatedAt
              : null,

          p_to_employee_id:

            sending
              ? to
              : null,

          p_transfer_id:

            t?.id ?? null,

          p_confirmed:

            action === 'accept',

          p_note:

            (t ? reply[t.id] : note)
              ?.trim() || null

        }

      )

      if (r.error) {

        throw new Error(r.error.message)

      }

      if (

        !r.data?.savedId ||

        r.data.action !== action ||

        r.data.companyId !== companyId

      ) {

        throw new Error(

          'Refresh My Equipment to verify the transfer.'

        )

      }

      saved({

        send:
          'Transfer sent. You remain responsible until acceptance.',

        accept:
          'Transfer accepted. The tool is now assigned to you.',

        decline:
          'Transfer declined. The sender keeps the tool.',

        cancel:
          'Transfer cancelled. You still hold the tool.'

      }[action])

    } catch (e) {

      setFailure(

        e instanceof Error

          ? e.message

          : 'Refresh to verify the transfer.'

      )

    } finally {

      setBusy(false)

    }

  }

  // ========================================
  // INDIVIDUAL TRANSFER CARD
  // ========================================

  function card(t: Handoff) {

    const inbound =
      t.direction === 'incoming'

    return (

      <article

        key={t.id}

        className="space-y-2 rounded-lg border border-app-border p-3 text-sm"

      >

        <strong>

          {t.equipmentName}

          {' ? '}

          {t.assetCode}

        </strong>

        <p>

          {inbound

            ? 'From ' +
              t.fromEmployeeName +
              ' #' +
              t.fromEmployeeNumber

            : 'To ' +
              t.toEmployeeName +
              ' #' +
              t.toEmployeeNumber}

        </p>

        <p className="capitalize text-app-muted">

          {t.status}

          {' ? '}

          {new Date(

            t.resolvedAt ?? t.createdAt

          ).toLocaleString(

            'en-US',

            {

              timeZone:
                companyConfig.settings.timezone

            }

          )}

        </p>

        {/* TRANSFER NOTES */}

        {t.senderNote && (

          <p className="break-words">

            Sender: {t.senderNote}

          </p>

        )}

        {t.recipientNote && (

          <p className="break-words">

            Recipient: {t.recipientNote}

          </p>

        )}

        {/* PENDING TRANSFER */}

        {t.status === 'pending' && (

          inbound ? (

            <>

              <p>

                Condition: {labels[t.condition]}

              </p>

              <textarea

                className={field}

                aria-label="Reply"

                placeholder="Optional reply"

                maxLength={500}

                value={reply[t.id] ?? ''}

                onChange={e =>

                  setReply({

                    ...reply,

                    [t.id]: e.target.value

                  })

                }

              />

              {/* PHYSICAL RECEIPT */}

              <label className="flex items-center gap-2 py-2">

                <input

                  type="checkbox"

                  checked={!!received[t.id]}

                  onChange={e =>

                    setReceived({

                      ...received,

                      [t.id]: e.target.checked

                    })

                  }

                />

                I physically received{' '}

                {t.equipmentName}

                {' '}

                {t.assetCode}.

              </label>

              {/* ACCEPT OR DECLINE */}

              <div className="flex gap-2">

                <button

                  type="button"

                  className={primary}

                  disabled={!received[t.id]}

                  onClick={() =>

                    void act('accept', t)

                  }

                >

                  Accept

                </button>

                <button

                  type="button"

                  className={button}

                  onClick={() =>

                    void act('decline', t)

                  }

                >

                  Decline

                </button>

              </div>

            </>

          ) : (

            <button

              type="button"

              className={button}

              onClick={() =>

                void act('cancel', t)

              }

            >

              Cancel transfer

            </button>

          )

        )}

      </article>

    )

  }

  // ========================================
  // TRANSFER CENTER INTERFACE
  // ========================================

  return (

    <section

      id="transfers"

      className={panel + ' scroll-mt-24'}

    >

      {/* HEADER */}

      <h3 className="font-bold">

        Equipment Transfers

        {box && !error && (

          <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-sm text-blue-800">

            {incoming.length} incoming

          </span>

        )}

      </h3>

      {/* ACTION ERROR */}

      {failure && (

        <p

          role="alert"

          className="text-red-700"

        >

          {failure}

        </p>

      )}

      {/* LOAD ERROR */}

      {error ? (

        <div role="alert">

          {error}

          <button

            type="button"

            className={button}

            onClick={() =>

              setRetry(n => n + 1)

            }

          >

            Retry

          </button>

        </div>

      ) : !box ? (

        <p>

          Checking transfers?

        </p>

      ) : (

        <fieldset

          disabled={busy}

          className="min-w-0 space-y-3"

        >

          {/* SEND TRANSFER */}

          {target && (

            <div className="space-y-3 rounded-lg bg-app-background p-3">

              <strong>

                Transfer {target.equipmentName}

                {' ? '}

                {target.assetCode}

              </strong>

              {existing ? (

                <p>

                  Already sent to{' '}

                  {existing.toEmployeeName}.

                </p>

              ) : (

                <>

                  {/* EMPLOYEE SEARCH */}

                  <input

                    className={field}

                    placeholder="Search name or employee number"

                    aria-label="Find employee"

                    value={search}

                    onChange={e => {

                      setSearch(e.target.value)

                      setTo('')

                    }}

                  />

                  {/* EMPLOYEE SELECTION */}

                  <select

                    className={field}

                    aria-label="Recipient"

                    value={to}

                    onChange={e =>

                      setTo(e.target.value)

                    }

                  >

                    <option value="">

                      {people.length

                        ? 'Select employee'

                        : 'No matching employees'}

                    </option>

                    {people.map(e => (

                      <option

                        key={e.employeeId}

                        value={e.employeeId}

                      >

                        {e.employeeName}

                        {' #'}

                        {e.employeeNumber}

                      </option>

                    ))}

                  </select>

                  {/* HANDOFF NOTE */}

                  <textarea

                    className={field}

                    maxLength={500}

                    placeholder="Optional handoff note"

                    aria-label="Handoff note"

                    value={note}

                    onChange={e =>

                      setNote(e.target.value)

                    }

                  />

                  <p className="text-sm">

                    You remain responsible until
                    the recipient accepts.

                  </p>

                  {/* SEND BUTTON */}

                  <button

                    type="button"

                    className={primary}

                    disabled={

                      !people.some(

                        e => e.employeeId === to

                      )

                    }

                    onClick={() =>

                      void act('send')

                    }

                  >

                    Send transfer

                  </button>

                </>

              )}

              <button

                type="button"

                className={button}

                onClick={close}

              >

                Close

              </button>

            </div>

          )}

          {/* SAVING */}

          {busy && (

            <p role="status">

              Saving transfer?

            </p>

          )}

          {/* INCOMING TRANSFERS */}

          {incoming.map(card)}

          {/* OUTGOING TRANSFERS */}

          {outgoing.length > 0 && (

            <h4 className="font-semibold">

              Outgoing ({outgoing.length})

            </h4>

          )}

          {outgoing.map(card)}

          {/* EMPTY STATE */}

          {!target && !pending.length && (

            <p className="text-sm text-app-muted">

              Select Transfer on an assigned
              tool to begin.

            </p>

          )}

          {/* TRANSFER HISTORY */}

          <details className="space-y-2">

            <summary className="cursor-pointer font-semibold">

              Transfer history ({history.length})

            </summary>

            {history.map(card)}

          </details>

        </fieldset>

      )}

    </section>

  )

}


// ==========================================
// 49.8J.3 EMPLOYEE DAMAGE REPORTING
// ==========================================

const categories045 = {

  mechanical:
    'Mechanical failure',

  electrical:
    'Electrical issue',

  physical:
    'Physical damage',

  missing_parts:
    'Missing parts',

  performance:
    'Poor performance',

  safety:
    'Safety concern',

  other:
    'Other'

}

// ==========================================
// REPORT TYPES
// ==========================================

type Report045 = {

  id: string

  equipmentName: string

  assetCode: string

  category: keyof typeof categories045

  description: string

  status:
    | 'open'
    | 'in_repair'
    | 'cleared' | 'retired'

  reportedAt: string

}

// ==========================================
// EMPLOYEE ISSUE REPORT HISTORY
// ==========================================

function MyReports045({

  companyId,

  revision

}: {

  companyId: string

  revision: number

}) {

  const [reports, setReports] =
    useState<Report045[]>([])

  const [error, setError] =
    useState('')

  const [ready, setReady] =
    useState(false)

  // ========================================
  // LOAD EMPLOYEE REPORTS
  // ========================================

  useEffect(() => {

    let live = true

    async function read() {

      try {

        const {

          data,

          error

        } = await supabase.rpc(

          'equipment_maintenance_045',

          {

            p_company_id: companyId,

            p_action: 'read'

          }

        )

        if (error) {

          throw new Error(error.message)

        }

        // Verify employee response.

        if (

          data?.companyId !== companyId ||

          data.role !== 'employee' ||

          !data.employeeId ||

          !Array.isArray(data.cases)

        ) {

          throw new Error(

            'Unable to verify maintenance reports.'

          )

        }

        if (live) {

          setReports(data.cases)

          setError('')

          setReady(true)

        }

      } catch (e) {

        if (live) {

          setError(

            e instanceof Error

              ? e.message

              : 'Reports unavailable.'

          )

        }

      }

    }

    void read()

    return () => {

      live = false

    }

  }, [

    companyId,

    revision

  ])

  // ========================================
  // REPORT ERROR
  // ========================================

  if (error) {

    return (

      <p

        role="alert"

        className="text-sm text-red-700"

      >

        My reports unavailable.

        {' '}

        {error}

        {' '}

        Refresh My Equipment to retry.

      </p>

    )

  }

  // Hide section until reports exist.

  if (!ready || !reports.length) {

    return null

  }

  const count = reports.filter(

    r => r.status !== 'cleared' && r.status !== 'retired'

  ).length

  // ========================================
  // REPORT HISTORY INTERFACE
  // ========================================

  return (

    <details className={panel}>

      <summary className="cursor-pointer font-semibold">

        My issue reports ? {count} active

      </summary>

      {reports.map(r => (

        <article

          key={r.id}

          className="space-y-2 border-t border-app-border pt-3 text-sm"

        >

          {/* EQUIPMENT IDENTIFICATION */}

          <strong>

            {r.equipmentName}

            {' ? '}

            {r.assetCode}

          </strong>

          {/* MAINTENANCE STATUS */}

          <p

            className={

              r.status === 'cleared'

                ? 'text-green-700'

                : 'text-amber-800'

            }

          >

            {{

              open: 'Awaiting review',

              in_repair: 'In repair',

              cleared: 'Cleared', retired: 'Retired'

            }[r.status]}

            {' ? '}

            {categories045[r.category]}

          </p>

          {/* ORIGINAL DAMAGE DESCRIPTION */}

          <p className="whitespace-pre-wrap break-words">

            {r.description}

          </p>

          {/* REPORT DATE */}

          <p className="text-xs text-app-muted">

            {new Date(

              r.reportedAt

            ).toLocaleString(

              'en-US',

              {

                timeZone:

                  companyConfig.settings.timezone

              }

            )}

          </p>

        </article>

      ))}

    </details>

  )

}

// ==========================================
// REPORT DAMAGE FORM
// ==========================================

function IssueForm045({

  companyId,

  tool,

  close,

  saved

}: {

  companyId: string

  tool: Tool

  close: () => void

  saved: () => void

}) {

  const [category, setCategory] =
    useState('')

  const [description, setDescription] =
    useState('')

  const [busy, setBusy] =
    useState(false)

  const [error, setError] =
    useState('')

  // ========================================
  // OPEN REPORT DIALOG
  // ========================================

  useEffect(() => {

    const dialog = document.getElementById(

      'issue-045'

    ) as HTMLDialogElement

    dialog.showModal()

    return () => dialog.close()

  }, [])

  // ========================================
  // SUBMIT DAMAGE REPORT
  // ========================================

  
  const [photos, setPhotos] =
    useState<File[]>([])

  const [caseId, setCaseId] =
    useState('')

  const [done, setDone] =
    useState(0)

  async function upload(id: string) {

    setBusy(true)

    setError('')

    try {

      for (

        let i = done;

        i < photos.length;

        i++

      ) {

        const image =
          await jpeg046(photos[i])

        const result =
          await supabase.storage

            .from('equipment-damage')

            .upload(

              companyId +

              '/' +

              id +

              '/' +

              (i + 1) +

              '.jpg',

              image,

              {

                contentType: 'image/jpeg',

                upsert: false

              }

            )

        if (result.error) {

          throw new Error(

            result.error.message

          )

        }

        setDone(i + 1)

      }

      saved()

    } catch (e) {

      setError(

        e instanceof Error

          ? e.message

          : 'Upload failed.'

      )

      setBusy(false)

    }

  }

  async function submit() {

    if (caseId || busy) return

    if (

      busy ||

      !category ||

      !description.trim()

    ) return

    // Verify current equipment version.

    if (!tool.updatedAt) {

      setError(

        'Close this form and refresh My Equipment.'

      )

      return

    }

    setBusy(true)

    setError('')

    try {

      const result = await supabase.rpc(

        'equipment_maintenance_045',

        {

          p_company_id:

            companyId,

          p_action:

            'report',

          p_asset_id:

            tool.id,

          p_category:

            category,

          p_description:

            description.trim(),

          p_expected_updated_at:

            tool.updatedAt

        }

      )

      if (result.error) {

        throw new Error(

          result.error.message

        )

      }

      const data = result.data

      // ====================================
      // VERIFY REPORT WAS SAVED
      // ====================================

      if (

        !data?.savedId ||

        data.companyId !== companyId ||

        data.assetId !== tool.id ||

        data.action !== 'report'

      ) {

        throw new Error(

          'Could not confirm submission. Refresh My Equipment before retrying.'

        )

      }
      if (!photos.length) {

        saved()

        return

      }

      setCaseId(data.savedId)

      await upload(data.savedId)

    } catch (e) {

      setError(

        e instanceof Error

          ? e.message

          : 'Check My issue reports before retrying.'

      )

      setBusy(false)

    }

  }

  // ========================================
  // REPORT DIALOG
  // ========================================

  return (

    <dialog

      id="issue-045"

      aria-labelledby="issue-title-045"

      className="m-auto max-h-[90dvh] w-[92%] max-w-lg overflow-y-auto rounded-xl bg-white p-5 text-app-text shadow-xl backdrop:bg-black/50"

      onCancel={e => {

        e.preventDefault()

        if (!busy) { if (caseId) saved(); else close() }

      }}

    >

      {caseId ? (

        <div className="space-y-3">

          <h2

            id="issue-title-045"

            className="font-bold"

          >

            Report saved

          </h2>

          <p role="status">

            {done} of {photos.length}
            {' '}photos uploaded

          </p>

          {busy ? (

            <p>

              Keep this window open while
              photos upload.

            </p>

          ) : (

            <>

              <p

                role="alert"

                className="text-red-700"

              >

                {error}

              </p>

              <p>

                Closing discards any unsent photos.
                Your report stays saved.

              </p>

              <button

                type="button"

                className={primary}

                onClick={() =>

                  void upload(caseId)

                }

              >

                Retry upload

              </button>

              <button

                type="button"

                className={button}

                onClick={saved}

              >

                Close

              </button>

            </>

          )}

        </div>

      ) : (

      <form className="space-y-4"

        onSubmit={e => {

          e.preventDefault()

          void submit()

        }}

      >

        {/* HEADER */}

        <div>

          <h2

            id="issue-title-045"

            className="text-xl font-bold"

          >

            Report Issue

          </h2>

          {/* EQUIPMENT NAME AND ASSET CODE */}

          <p className="font-semibold text-brand-primary">

            {tool.equipmentName}

            {' ? '}

            {tool.assetCode}

          </p>

          {/* SERIAL NUMBER */}

          {tool.serialNumber && (

            <p className="text-sm">

              Serial number ? {tool.serialNumber}

            </p>

          )}

        </div>

        {/* OUT OF SERVICE WARNING */}

        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">

          Stop using this tool. Submitting
          takes it out of service and cancels
          any pending transfer. It stays
          assigned to you until returned.

        </p>

        {/* DAMAGE CATEGORY */}

        <label className="block text-sm font-semibold">

          Issue category

          <select

            className={field}

            required

            disabled={busy}

            value={category}

            onChange={e =>

              setCategory(e.target.value)

            }

          >

            <option value="">

              Select an issue

            </option>

            {Object.entries(

              categories045

            ).map(

              ([key, label]) => (

                <option

                  key={key}

                  value={key}

                >

                  {label}

                </option>

              )

            )}

          </select>

        </label>

        {/* ISSUE DESCRIPTION */}

        <label className="block text-sm font-semibold">

          What happened?

          <textarea

            className={field}

            rows={4}

            required

            maxLength={2000}

            disabled={busy}

            placeholder="Describe the problem and when you noticed it."

            value={description}

            onChange={e =>

              setDescription(e.target.value)

            }

          />

        </label>

        {/* CHARACTER COUNTER */}

        <p className="text-right text-xs text-app-muted">

          {description.length} / 2000

        </p>

        <PhotoPicker046

          files={photos}

          change={setPhotos}

          busy={busy}

        />

        {/* SUBMISSION ERROR */}

        {error && (

          <p

            role="alert"

            className="text-sm text-red-700"

          >

            {error}

          </p>

        )}

        {/* FORM ACTIONS */}

        <div className="grid grid-cols-2 gap-3">

          <button

            type="button"

            className={button}

            disabled={busy}

            onClick={close}

          >

            Cancel

          </button>

          <button

            type="submit"

            className={primary}

            disabled={

              busy ||

              !category ||

              !description.trim()

            }

          >

            {busy

              ? 'Submitting...'

              : 'Submit Report'}

          </button>

        </div>

      </form>)}
    </dialog>

  )

}


// ==========================================
// 49.8J.4 PHOTO COMPRESSION
// ==========================================

async function jpeg046(

  file: File

): Promise<Blob> {

  const url =
    URL.createObjectURL(file)

  try {

    const img = new Image()

    img.src = url

    await img.decode()

    // Maintain original aspect ratio.

    const scale = Math.min(

      1,

      1920 / Math.max(

        img.naturalWidth,

        img.naturalHeight

      )

    )

    const canvas =
      document.createElement('canvas')

    canvas.width = Math.max(

      1,

      Math.round(

        img.naturalWidth * scale

      )

    )

    canvas.height = Math.max(

      1,

      Math.round(

        img.naturalHeight * scale

      )

    )

    const ctx =
      canvas.getContext('2d')

    if (!ctx) {

      throw Error(
        'Image conversion unavailable.'
      )

    }

    ctx.fillStyle = 'white'

    ctx.fillRect(

      0,

      0,

      canvas.width,

      canvas.height

    )

    ctx.drawImage(

      img,

      0,

      0,

      canvas.width,

      canvas.height

    )

    return await new Promise<Blob>(

      (resolve, reject) => {

        canvas.toBlob(

          b =>

            b && b.size <= 5000000

              ? resolve(b)

              : reject(

                  Error(
                    'Could not prepare this photo.'
                  )

                ),

          'image/jpeg',

          0.85

        )

      }

    )

  } finally {

    URL.revokeObjectURL(url)

  }

}

// ==========================================
// PHOTO PREVIEW
// ==========================================

function Preview046({

  file

}: {

  file: File

}) {

  const ref =
    useRef<HTMLImageElement>(null)

  useEffect(() => {

    const url =
      URL.createObjectURL(file)

    if (ref.current) {

      ref.current.src = url

    }

    return () =>

      URL.revokeObjectURL(url)

  }, [file])

  return (

    <img

      ref={ref}

      alt={file.name}

      className="h-24 w-full rounded-lg object-cover"

    />

  )

}

// ==========================================
// PHOTO SELECTION
// ==========================================

function PhotoPicker046({

  files,

  change,

  busy

}: {

  files: File[]

  change: (next: File[]) => void

  busy: boolean

}) {

  const [warning, warn] =
    useState('')

  const camera =
    useRef<HTMLInputElement>(null)

  const library =
    useRef<HTMLInputElement>(null)

  // ========================================
  // VALIDATE SELECTED PHOTOS
  // ========================================

  function add(input: HTMLInputElement) {

    const picked =
      Array.from(input.files ?? [])

    input.value = ''

    const valid = picked.filter(

      f =>

        [

          'image/jpeg',

          'image/png',

          'image/webp'

        ].includes(f.type)

        && f.size <= 20000000

        && f.size > 0

    )

    const next = [

      ...files,

      ...valid

    ].slice(0, 6)

    warn(

      next.length < files.length + picked.length

        ? 'Some files were skipped. Choose up to six JPEG, PNG or WebP photos under 20 MB each.'

        : ''

    )

    change(next)

  }

  // ========================================
  // PHOTO PICKER INTERFACE
  // ========================================

  return (

    <fieldset

      disabled={busy}

      className="space-y-2"

    >

      <legend className="text-sm font-semibold">

        Photos (optional) ? {files.length}/6

      </legend>

      {/* MOBILE CAMERA */}

      <input

        hidden

        ref={camera}

        type="file"

        accept="image/jpeg,image/png,image/webp"

        capture="environment"

        onChange={e =>

          add(e.currentTarget)

        }

      />

      {/* PHOTO LIBRARY */}

      <input

        hidden

        ref={library}

        type="file"

        multiple

        accept="image/jpeg,image/png,image/webp"

        onChange={e =>

          add(e.currentTarget)

        }

      />

      {/* PHOTO ACTIONS */}

      <div className="grid grid-cols-2 gap-2">

        <button

          type="button"

          className={button}

          disabled={files.length >= 6}

          onClick={() =>

            camera.current?.click()

          }

        >

          Take photo

        </button>

        <button

          type="button"

          className={button}

          disabled={files.length >= 6}

          onClick={() =>

            library.current?.click()

          }

        >

          Choose photos

        </button>

      </div>

      {/* FILE WARNINGS */}

      {warning && (

        <p

          role="alert"

          className="text-sm text-amber-800"

        >

          {warning}

        </p>

      )}

      {/* PHOTO PREVIEWS */}

      <div className="grid grid-cols-2 gap-2">

        {files.map((file, i) => (

          <div key={i}>

            <Preview046 file={file} />

            <button

              type="button"

              className="w-full py-2 text-sm text-red-700"

              onClick={() => {

                change(

                  files.filter(

                    (_, j) => j !== i

                  )

                )

                warn('')

              }}

            >

              Remove

            </button>

          </div>

        ))}

      </div>

    </fieldset>

  )

}
