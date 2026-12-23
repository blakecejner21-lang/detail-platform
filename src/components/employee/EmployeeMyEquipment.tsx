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

          setData(response)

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

  function refresh(message = '') {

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