import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent
} from 'react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'
import MaterialSummary from '../../components/admin/MaterialSummary'

import Overview from '../../components/admin/EquipmentOverview'
import Physical from '../../components/admin/PhysicalEquipmentPanel'
import Requests from '../../components/admin/EquipmentRequestsPanel'
import Costs from '../../components/admin/EquipmentCosts'
import Materials from '../../components/admin/EquipmentMaterials'

// ==========================================
// EQUIPMENT MANAGEMENT
// 49.8N
// ==========================================

const names = [
  'Overview',
  'Catalog',
  'Physical Equipment',
  'Materials',
  'Assignments',
  'Requests',
  'Transfers',
  'Equipment Box',
  'Maintenance',
  'Costs',
  'History'
] as const

type Tab = typeof names[number]

type Props = {
  companyId?: string
  demo?: boolean
}

// ==========================================
// STYLING
// ==========================================

const box =
  'min-w-0 rounded-xl border border-app-border bg-white p-4 text-sm space-y-3'

const btn =
  'rounded-lg border border-app-border px-4 py-3 text-sm font-semibold disabled:opacity-50'

const primary =
  btn + ' bg-brand-primary text-white'

const field =
  'block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

// ==========================================
// HELPERS
// ==========================================

const date = (s: string) =>
  new Date(s).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone
  })

const money = (v: number | null) =>
  v == null
    ? 'Unknown'
    : v.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
      })

const msg = (e: unknown) =>
  e instanceof Error
    ? e.message
    : 'Unable to load records.'

const top = () => {

  const el =
    document.getElementById('admin-content')

  if (el) el.scrollTop = 0

  else window.scrollTo(0, 0)

}

const catalog = 'manage_equipment_catalog'

const maintenance = 'equipment_maintenance_045'

const labels: Record<string, string> = {
  all: 'All',
  active: 'Active',
  inactive: 'Inactive',
  open: 'Awaiting review',
  in_repair: 'In repair',
  retired: 'Retired',
  cleared: 'Cleared',
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  invalidated: 'Invalidated'
}

const kinds: Record<string, string> = {
  initial_assignment: 'Initial assignment',
  admin_relocation: 'Admin relocation',
  custody_correction: 'Custody correction',
  employee_checkout: 'Checkout',
  employee_return: 'Return',
  employee_transfer: 'Employee transfer'
}

// ==========================================
// DATABASE REQUESTS
// ==========================================

async function call(
  company: string,
  fn: string,
  args: Record<string, unknown>
) {

  const { data, error } = await supabase.rpc(

    fn,

    {
      ...args,
      p_company_id: company
    }

  )

  if (error) throw Error(error.message)

  if (!company || data?.companyId !== company) {

    throw Error('Company verification failed.')

  }

  return data

}

function list<T>(v: unknown): T[] {

  if (!Array.isArray(v)) {

    throw Error('Unexpected equipment response.')

  }

  return v

}

// ==========================================
// MAIN PAGE
// ==========================================

export default function EquipmentPage({
  companyId,
  demo = false
}: Props) {

  if (!companyId && !demo) {

    return <p role="alert">No company selected.</p>

  }

  return (

    <Manager
      key={demo ? 'demo' : companyId}
      company={companyId ?? ''}
      demo={demo}
    />

  )

}

// ==========================================
// EQUIPMENT NAVIGATION
// ==========================================

function Manager({
  company,
  demo
}: {
  company: string
  demo: boolean
}) {

  const [tab, go] = useState<Tab>(
    demo ? 'Catalog' : 'Overview'
  )

  const [locked, lock] = useState(false)

  useLayoutEffect(top, [tab, locked])

  const tabs = names.map(name => ({

    name,

    available: !demo || name === 'Catalog'

  }))

  const shared = {
    companyId: company,
    demo,
    onEditorChange: lock
  }

  return (

    <div className="min-w-0 space-y-5 text-app-text [overflow-wrap:anywhere]">

      <h1 className="text-2xl font-bold sm:text-3xl">

        Equipment Management

      </h1>

      {/* MOBILE NAVIGATION */}

      <label className="block sm:hidden">

        Equipment section

        <select
          className={field}
          disabled={locked}
          value={tab}
          onChange={e =>
            go(e.target.value as Tab)
          }
        >

          {tabs.map(t => (

            <option
              key={t.name}
              disabled={!t.available}
            >

              {t.name}

            </option>

          ))}

        </select>

      </label>

      {/* DESKTOP NAVIGATION */}

      <nav
        aria-label="Equipment sections"
        className="hidden flex-wrap gap-2 sm:flex"
      >

        {tabs.map(t => (

          <button
            key={t.name}

            disabled={
              locked || !t.available
            }

            aria-current={
              tab === t.name
                ? 'page'
                : undefined
            }

            className={
              tab === t.name
                ? primary
                : btn
            }

            onClick={() => go(t.name)}
          >

            {t.name}

          </button>

        ))}

      </nav>
      {/* MATERIAL COST REPORT */}

      {tab === 'Costs' && !demo && !locked && (

        <MaterialSummary

          companyId={company}

          mode="costs"

          onManage={() => go('Materials')}

        />

      )}
      {/* EQUIPMENT SECTIONS */}

      {tab === 'Overview' ? (

        <Overview
          companyId={company}
          demo={demo}
          tabs={tabs}
          onNavigate={go}
        />

      ) : tab === 'Materials' ? (

        <Materials
          company={company}
          lock={lock}
        />

      ) : tab === 'Requests' ? (

        <Requests {...shared} />

      ) : (

        tab === 'Physical Equipment' ||

        tab === 'Assignments' ||

        tab === 'Equipment Box'

      ) ? (

        <Physical
          key={tab}
          {...shared}

          view={

            tab === 'Assignments'

              ? 'assignments'

              : tab === 'Equipment Box'

                ? 'locations'

                : 'physical'

          }
        />

      ) : tab === 'History' ? (

        <History company={company} />

      ) : (

        <Records
          key={tab}
          company={company}
          tab={tab}
          demo={demo}
          lock={lock}
        />

      )}

    </div>

  )

}

// ==========================================
// RECORD TYPES
// ==========================================

type Item = {
  id: string
  name: string
  description: string | null
  type: string
  unit: string | null
  isActive: boolean
  updatedAt: string
  requirementCount: number
}

type Transfer = {
  id: string
  direction: string
  status: string
  equipmentName: string
  assetCode: string
  fromEmployeeName: string
  fromEmployeeNumber: string
  toEmployeeName: string
  toEmployeeNumber: string
  senderNote: string | null
  recipientNote: string | null
  createdAt: string
  resolvedAt: string | null
  movementId: string | null
}

type Ticket = {
  id: string
  assetId: string
  assetCode: string
  equipmentName: string
  updatedAt: string
  reporterName: string | null
  reporterNumber: string | null
  description: string
  category: string
  reportedAt: string
  status: string
  reserved: boolean
  clearanceNote: string | null
  clearedAt: string | null
}

type Asset = Parameters<typeof Costs>[0]['item']

type Data = {
  items: Item[]
  counts: Record<string, number>
  transfers: Transfer[]
  cases: Ticket[]
  assets: Asset[]
}

// ==========================================
// LOAD RECORDS
// ==========================================

async function read(
  company: string,
  tab: Tab,
  demo: boolean
) {

  const d: Data = {
    items: [],
    counts: {},
    transfers: [],
    cases: [],
    assets: []
  }

  const get = (
    fn: string,
    p_action = 'read'
  ) => call(company, fn, { p_action })

  if (demo) {

    d.items = [

      'Blue Brush',
      'Buffer',
      'Cleaning Pads'

    ].map((name, i) => ({

      id: String(i),

      name,

      description: 'Demo',

      type: i === 2
        ? 'consumable'
        : 'tool',

      unit: 'each',

      updatedAt: '',

      requirementCount: 0,

      isActive: true

    }))

  } else if (tab === 'Catalog') {

    const [c, r] = await Promise.all([

      get(catalog),

      get('manage_equipment_assets')

    ])

    d.items = list(c.items)

    for (

      const x of list<{
        equipmentId: string
      }>(r.assets)

    ) {

      d.counts[x.equipmentId] =

        (d.counts[x.equipmentId] ?? 0) + 1

    }

  } else if (tab === 'Transfers') {

    d.transfers = list(

      (

        await get(

          'employee_equipment_transfers_043',

          'admin_read'

        )

      ).transfers

    )

    if (

      d.transfers.some(

        x => x.direction !== 'management'

      )

    ) {

      throw Error('Administrator required.')

    }

  } else {

    const m = await get(maintenance)

    if (m.role !== 'admin') {

      throw Error('Administrator required.')

    }

    d.cases = list(m.cases)

    if (tab === 'Costs') {

      d.assets = list(

        (

          await get(
            'equipment_finance_047'
          )

        ).assets

      )

    }

  }

  return d

}

// ==========================================
// CATALOG, TRANSFERS, MAINTENANCE AND COSTS
// ==========================================

function Records({
  company,
  tab,
  demo,
  lock
}: {
  company: string
  tab: Tab
  demo: boolean
  lock: (v: boolean) => void
}) {

  const [d, set] =
    useState<Data | null>(null)

  const [id, select] = useState('')

  const [q, search] = useState('')

  const [type, kind] = useState('all')

  const [status, filter] = useState(

    tab === 'Catalog' ||
    tab === 'Maintenance'

      ? 'active'

      : 'all'

  )

  const [error, fail] = useState('')

  const [notice, tell] = useState('')

  const [busy, wait] = useState(false)

  const [rev, reload] = useState(0)

  const [limit, show] = useState(20)

  const guard = useRef(false)

  // ========================================
  // AUTOMATIC REFRESH
  // ========================================

  useEffect(() => {

    if (id) return

    let live = true

    let loading = false

    async function load() {

      if (loading || document.hidden) return

      loading = true

      try {

        const r = await read(
          company,
          tab,
          demo
        )

        if (live) {

          set(r)
          fail('')

        }

      } catch (e) {

        if (live) {

          set(null)
          fail(msg(e))

        }

      } finally {

        loading = false

      }

    }

    void load()

    const timer =
      window.setInterval(load, 30000)

    window.addEventListener('focus', load)

    document.addEventListener(
      'visibilitychange',
      load
    )

    return () => {

      live = false

      clearInterval(timer)

      window.removeEventListener(
        'focus',
        load
      )

      document.removeEventListener(
        'visibilitychange',
        load
      )

    }

  }, [company, tab, demo, id, rev])

  // ========================================
  // EDITOR CONTROLS
  // ========================================

  function open(k: string) {

    lock(!!k)

    select(k)

    fail('')

    tell('')

    top()

  }

  async function submit(
    e: FormEvent<HTMLFormElement>,
    fn: string,
    action: string,
    args: Record<string, unknown>,
    text = ''
  ) {

    e.preventDefault()

    if (

      guard.current ||

      demo ||

      (text && !window.confirm(text))

    ) return

    guard.current = true

    wait(true)

    fail('')

    try {

      const r = await call(

        company,

        fn,

        {
          ...args,
          p_action: action
        }

      )

      if (

        fn === catalog

          ? !Array.isArray(r.items)

          : r.savedId !== id ||
            r.action !== action

      ) {

        throw Error(
          'Refresh to verify the change.'
        )

      }

      set(null)

      open('')

      search('')

      filter('all')

      kind('all')

      tell('Saved successfully.')

    } catch (err) {

      fail(msg(err))

    } finally {

      wait(false)

      guard.current = false

    }

  }

  // ========================================
  // FILTERING
  // ========================================

  const match = (...values: unknown[]) =>

    values
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase())

  const item =
    d?.items.find(x => x.id === id)

  const t =
    d?.cases.find(x => x.id === id)

  const asset =
    d?.assets.find(x => x.id === id)

  const fixed =

    !!item && (

      item.requirementCount > 0 ||

      (d?.counts[item.id] ?? 0) > 0

    )

  const options =

    tab === 'Catalog'

      ? ['active', 'inactive']

      : tab === 'Costs'

        ? ['active', 'retired']

        : tab === 'Maintenance'

          ? [
              'active',
              'open',
              'in_repair',
              'cleared',
              'retired'
            ]

          : [
              'pending',
              'accepted',
              'declined',
              'cancelled',
              'invalidated'
            ]

  const ok = (
    s: string,
    k = status
  ) =>

    k === 'all' ||

    s === k ||

    (

      k === 'active' &&

      ['open', 'in_repair'].includes(s)

    )

  const items = d?.items.filter(

    x =>

      ok(x.isActive ? 'active' : 'inactive') &&

      (type === 'all' || x.type === type) &&

      match(x.name, x.description, x.unit)

  ) ?? []

  const transfers = d?.transfers.filter(

    x =>

      ok(x.status) &&

      match(

        x.equipmentName,

        x.assetCode,

        x.fromEmployeeName,

        '#' + x.fromEmployeeNumber,

        x.toEmployeeName,

        '#' + x.toEmployeeNumber,

        x.id,

        x.movementId

      )

  ) ?? []

  const cases = d?.cases.filter(

    x =>

      ok(x.status) &&

      match(

        x.equipmentName,

        x.assetCode,

        x.reporterName,

        '#' + x.reporterNumber,

        x.category,

        x.description

      )

  ) ?? []

  const assets = d?.assets.filter(

    x =>

      ok(x.retired ? 'retired' : 'active') &&

      match(

        x.name,

        x.code,

        x.retired ? 'retired' : '',

        x.overrideReason

      )

  ) ?? []

  return (

    <section className="space-y-4">

      {/* SECTION HEADER */}

      <div className={box}>

        <div className="flex flex-wrap items-center gap-2">

          <h2 className="mr-auto text-xl font-bold">

            {tab}

          </h2>

          {d && !demo && !id &&
            tab === 'Catalog' && (

            <button
              className={primary}
              onClick={() => open('new')}
            >

              Add equipment

            </button>

          )}

          <button
            className={btn}
            disabled={busy}

            onClick={() =>

              id
                ? open('')
                : reload(n => n + 1)

            }
          >

            {id ? 'Back without saving' : 'Refresh'}

          </button>

        </div>

        {error && (

          <p role="alert" className="text-red-700">

            {error}

          </p>

        )}

        {notice && <p role="status">{notice}</p>}

        {!d && !error && <p>Loading...</p>}

        {d && !id && (

          <>

            {tab === 'Catalog' && (

              <p>

                {d.items.filter(x => x.isActive).length}

                {' '}active items ·{' '}

                {Object.values(d.counts).reduce(
                  (a, b) => a + b,
                  0
                )}

                {' '}registered tools.

                {' '}Use Materials for supply
                purchases and job usage.

              </p>

            )}

            {tab === 'Costs' && (

              <p>

                Tool spending{' '}

                {money(

                  d.assets.reduce(
                    (v, x) => v + x.spent,
                    0
                  )

                )}

                {' · '}

                {d.assets.filter(
                  x => x.price == null
                ).length}

                {' '}missing prices

              </p>

            )}

            {/* FILTER BUTTONS */}

            <div className="flex flex-wrap gap-2">

              {['all', ...options].map(k => (

                <button
                  key={k}

                  className={
                    status === k ? primary : btn
                  }

                  onClick={() => {

                    filter(k)

                    show(20)

                  }}
                >

                  {labels[k] ?? k}

                  {

                    tab === 'Transfers'

                      ? ' · ' +

                        d.transfers.filter(

                          x => ok(x.status, k)

                        ).length

                      : tab === 'Maintenance'

                        ? ' · ' +

                          d.cases.filter(

                            x => ok(x.status, k)

                          ).length

                        : ''

                  }

                </button>

              ))}

            </div>

            {/* SEARCH */}

            <input
              className={field}
              type="search"
              placeholder={'Search ' + tab}
              value={q}

              onChange={e => {

                search(e.target.value)

                show(20)

              }}
            />

            {tab === 'Catalog' && (

              <select
                className={field}
                aria-label="Item type"
                value={type}

                onChange={e =>
                  kind(e.target.value)
                }
              >

                <option value="all">All types</option>

                <option value="tool">Tools</option>

                <option value="consumable">
                  Consumables
                </option>

              </select>

            )}

            {!(

              items.length +

              transfers.length +

              (

                tab === 'Costs'

                  ? assets.length

                  : cases.length

              )

            ) && (

              <p>No matching records.</p>

            )}

          </>

        )}

      </div>

      {/* ==================================
          CATALOG LIST
      ================================== */}

      {d && !id && items.map(x => (

        <article className={box} key={x.id}>

          <strong>

            {x.name}

            {' · '}

            {x.isActive ? 'Active' : 'Inactive'}

          </strong>

          <p>{x.description}</p>

          <p>

            {x.type} · {x.unit}

            {' · '}

            {x.requirementCount} requirements

            {' · '}

            {d.counts[x.id] ?? 0} registered

          </p>

          {!demo && (

            <button
              className={btn}
              onClick={() => open(x.id)}
            >

              Edit

            </button>

          )}

        </article>

      ))}

      {/* ==================================
          CATALOG EDITOR
      ================================== */}

      {id && tab === 'Catalog' && (

        <form
          className={box}

          onSubmit={e => {

            e.preventDefault()

            const f = new FormData(
              e.currentTarget
            )

            const get = (k: string) =>

              String(
                f.get(k) ?? ''
              ).trim() || null

            if (!get('name')) {

              fail('Enter a name.')

              return

            }

            void submit(

              e,

              catalog,

              'save',

              {

                p_equipment_id:
                  item?.id ?? null,

                p_expected_updated_at:
                  item?.updatedAt ?? null,

                p_name: get('name'),

                p_description:
                  get('description'),

                p_default_unit:
                  get('unit'),

                p_item_type:

                  fixed
                    ? item?.type
                    : get('type'),

                p_is_active:

                  fixed && item?.isActive
                    ? true
                    : f.has('active')

              }

            )

          }}
        >

          <fieldset
            className="min-w-0 space-y-3"
            disabled={busy}
          >

            <label className="block">

              Name

              <input
                className={field}
                name="name"
                defaultValue={item?.name}
                required
              />

            </label>

            <label className="block">

              Description

              <textarea
                className={field}
                name="description"
                defaultValue={
                  item?.description ?? ''
                }
              />

            </label>

            <label className="block">

              Type

              <select
                className={field}
                name="type"
                defaultValue={item?.type}
                disabled={fixed}
              >

                <option value="tool">Tool</option>

                <option value="consumable">
                  Consumable
                </option>

              </select>

            </label>

            <label className="block">

              Default unit

              <input
                className={field}
                name="unit"
                defaultValue={item?.unit ?? ''}
              />

            </label>

            <label className="block">

              <input
                type="checkbox"
                name="active"
                defaultChecked={
                  item?.isActive ?? true
                }
                disabled={
                  fixed && item?.isActive
                }
              />

              {' '}Active

            </label>

            {fixed && (

              <p>

                Linked equipment has restricted
                editing.

              </p>

            )}

            <button className={primary}>

              Save equipment

            </button>

          </fieldset>

        </form>

      )}

      {/* ==================================
          EMPLOYEE TRANSFERS
      ================================== */}

      {transfers.slice(0, limit).map(x => (

        <article key={x.id} className={box}>

          <strong>

            {x.equipmentName} · {x.assetCode}

            {' · '}

            {labels[x.status] ?? x.status}

          </strong>

          <p>

            {x.fromEmployeeName} #{x.fromEmployeeNumber}

            {' → '}

            {x.toEmployeeName} #{x.toEmployeeNumber}

          </p>

          {x.senderNote && (

            <p>Sender · {x.senderNote}</p>

          )}

          {x.recipientNote && (

            <p>Recipient · {x.recipientNote}</p>

          )}

          <p>

            Sent {date(x.createdAt)}

            {

              x.resolvedAt &&

              ' · Resolved ' + date(x.resolvedAt)

            }

          </p>

          <details>

            <summary>Record IDs</summary>

            {x.id} {x.movementId}

          </details>

        </article>

      ))}

      {transfers.length > limit && (

        <button
          className={btn}
          onClick={() => show(n => n + 20)}
        >

          Show more

        </button>

      )}

      {/* ==================================
          MAINTENANCE
      ================================== */}

      {tab === 'Maintenance' &&

        (id ? (t ? [t] : []) : cases)

          .map(x => (

            <article key={x.id} className={box}>

              <strong>

                {x.equipmentName} · {x.assetCode}

                {' · '}

                {labels[x.status]}

              </strong>

              <p>

                {x.reporterName ?? 'Inventory'}

                {' '}

                {x.reporterNumber}

                {' · '}

                {date(x.reportedAt)}

              </p>

              <p>

                {x.category} · {x.description}

              </p>

              {x.reserved && (

                <p className="text-amber-800">

                  Review the active reservation
                  in Requests.

                </p>

              )}

              {!id ? (

                <button
                  className={btn}
                  onClick={() => open(x.id)}
                >

                  Review case

                </button>

              ) : (

                <>

                  <Photos folder={company + '/' + id} />

                  {x.status === 'retired' ? (

                    <p>

                      See Costs for retirement details.

                    </p>

                  ) : x.status === 'cleared' ? (

                    <p>

                      {x.clearedAt &&
                        date(x.clearedAt)}

                      {' · '}

                      {x.clearanceNote}

                    </p>

                  ) : (

                    <>

                      {x.status === 'open' && (

                        <form

                          onSubmit={e =>

                            void submit(

                              e,

                              maintenance,

                              'start_repair',

                              {
                                p_case_id: id,

                                p_expected_updated_at:
                                  x.updatedAt
                              }

                            )

                          }
                        >

                          <button
                            disabled={busy}
                            className={btn}
                          >

                            Start repair

                          </button>

                        </form>

                      )}

                      <form

                        onSubmit={e => {

                          const f = new FormData(
                            e.currentTarget
                          )

                          void submit(

                            e,

                            maintenance,

                            'clear',

                            {
                              p_case_id: id,

                              p_expected_updated_at:
                                x.updatedAt,

                              p_condition:
                                f.get('condition'),

                              p_description:
                                f.get('note')
                            },

                            'Return ' +
                            x.assetCode +
                            ' to service?'

                          )

                        }}
                      >

                        <fieldset
                          className="min-w-0 space-y-3"
                          disabled={busy}
                        >

                          <select
                            name="condition"
                            className={field}
                            required
                          >

                            <option value="">
                              Inspected condition
                            </option>

                            <option value="good">
                              Good
                            </option>

                            <option value="fair">
                              Fair
                            </option>

                          </select>

                          <textarea
                            name="note"
                            className={field}
                            placeholder="Inspection and repair notes"
                            maxLength={2000}
                            required
                          />

                          <label className="block">

                            <input
                              type="checkbox"
                              required
                            />

                            {' '}I confirm this tool
                            was inspected and is safe
                            to use.

                          </label>

                          <button className={primary}>

                            Approve return to service

                          </button>

                        </fieldset>

                      </form>

                    </>

                  )}

                </>

              )}

            </article>

          ))

      }

      {/* ==================================
          PHYSICAL EQUIPMENT COSTS
      ================================== */}

      {!id && assets.map(x => (

        <article className={box} key={x.id}>

          <strong>

            {x.name} · {x.code}

            {x.retired && ' · Retired'}

          </strong>

          <p>

            Purchase {money(x.price)}

            {' · Repairs '}

            {money(x.repairs)}

            {' · Total '}

            {money(x.spent)}

          </p>

          <p>

            Replacement estimate {money(x.estimate)}

          </p>

          {x.overrideReason && (

            <p>Management replacement override</p>

          )}

          <button
            className={btn}
            onClick={() => open(x.id)}
          >

            Manage costs

          </button>

        </article>

      ))}

      {d && asset && (

        <Costs
          item={asset}
          data={d}
          busy={busy}
          submit={submit}
        />

      )}

    </section>

  )

}

// ==========================================
// DAMAGE PHOTOGRAPHS
// ==========================================

function Photos({
  folder
}: {
  folder: string
}) {

  const [urls, set] =
    useState<string[] | null>(null)

  const [error, fail] = useState('')

  const [index, show] = useState(0)

  const [rev, reload] = useState(0)

  useEffect(() => {

    let live = true

    const files: string[] = []

    async function load() {

      const bucket =
        supabase.storage.from('equipment-damage')

      const r = await bucket.list(folder)

      if (r.error) throw Error(r.error.message)

      for (const f of r.data ?? []) {

        if (!live) return

        if (!/^[1-6][.]jpg$/.test(f.name)) {
          continue
        }

        const photo = await bucket.download(

          folder + '/' + f.name

        )

        if (!live) return

        if (photo.error || !photo.data) {

          throw Error('Photo unavailable.')

        }

        files.push(

          URL.createObjectURL(photo.data)

        )

      }

    }

    void load()

      .catch(e => {

        if (live) fail(msg(e))

      })

      .finally(() => {

        if (live) set([...files])

      })

    return () => {

      live = false

      files.forEach(

        url => URL.revokeObjectURL(url)

      )

    }

  }, [folder, rev])

  return (

    <div className="space-y-2">

      <button
        className={btn}

        onClick={() => {

          set(null)

          show(0)

          fail('')

          reload(n => n + 1)

        }}
      >

        Refresh photos

      </button>

      {error && <p role="alert">{error}</p>}

      {!urls ? (

        <p>Loading photos...</p>

      ) : urls.length ? (

        <>

          <img
            className="max-h-96 w-full rounded-xl object-contain"
            src={urls[index]}
            alt="Equipment damage"
          />

          <div className="flex flex-wrap gap-2">

            {urls.map((u, i) => (

              <button
                key={u}
                onClick={() => show(i)}
              >

                <img
                  className="h-16 w-20 rounded-lg object-cover"
                  src={u}
                  alt={'Photo ' + (i + 1)}
                />

              </button>

            ))}

          </div>

        </>

      ) : (

        !error && <p>No photos uploaded.</p>

      )}

    </div>

  )

}

// ==========================================
// MOVEMENT HISTORY
// ==========================================

type Move = {
  id: string
  asset_id: string
  asset_code: string
  tool: string
  movement_type: string
  origin: string
  destination: string
  reason: string
  serial_number: string | null
  performed_at: string
  performed_by: string | null
  transfer_id: string | null
}

function History({
  company
}: {
  company: string
}) {

  const [q, search] = useState('')

  const [type, kind] = useState('')

  const [error, fail] = useState('')

  const [asset, focus] =
    useState<Move | null>(null)

  const [cursor, page] =
    useState<Move | null>(null)

  const [rows, set] =
    useState<Move[]>([])

  const [more, next] = useState(false)

  const [loading, wait] = useState(true)

  const [rev, reload] = useState(0)

  function reset() {

    page(null)

    set([])

    next(false)

    wait(true)

    fail('')

    reload(n => n + 1)

  }

  function choose(x: Move | null) {

    focus(x)

    kind('')

    search('')

    reset()

    top()

  }

  useEffect(() => {

    let live = true

    const timer = window.setTimeout(

      async () => {

        try {

          const r = await call(

            company,

            'equipment_movement_history_044',

            {

              p_search:
                q.trim() || null,

              p_type:
                type || null,

              p_asset_id:
                asset?.asset_id ?? null,

              p_before_time:
                cursor?.performed_at ?? null,

              p_before_id:
                cursor?.id ?? null,

              p_limit: 50

            }

          )

          const batch =
            list<Move>(r.movements)

          if (

            asset &&

            batch.some(

              m => m.asset_id !== asset.asset_id

            )

          ) {

            throw Error('Unexpected asset.')

          }

          if (live) {

            set(old =>

              cursor

                ? [...old, ...batch]

                : batch

            )

            next(!!r.hasMore)

            fail('')

          }

        } catch (e) {

          if (live) fail(msg(e))

        } finally {

          if (live) wait(false)

        }

      },

      250

    )

    return () => {

      live = false

      clearTimeout(timer)

    }

  }, [
    company,
    asset,
    q,
    type,
    cursor,
    rev
  ])

  return (

    <section className="space-y-3">

      <div className={box}>

        <h2 className="text-xl font-bold">

          Movement history

          {asset &&

            ' · ' + asset.tool + ' ' +
            asset.asset_code

          }

        </h2>

        <input
          className={field}
          value={q}
          placeholder="Search equipment, employee or location"

          onChange={e => {

            search(e.target.value)

            reset()

          }}
        />

        <select
          className={field}
          value={type}

          onChange={e => {

            kind(e.target.value)

            reset()

          }}
        >

          <option value="">All movements</option>

          {Object.entries(kinds).map(([k, v]) => (

            <option
              key={k}
              value={k}
            >

              {v}

            </option>

          ))}

        </select>

        <div className="flex flex-wrap gap-2">

          <button
            className={btn}
            onClick={() => choose(null)}
          >

            Clear filters

          </button>

          <button
            className={btn}
            onClick={reset}
          >

            Refresh

          </button>

        </div>

      </div>

      {rows.map(m => (

        <article key={m.id} className={box}>

          <strong>

            {m.tool} · {m.asset_code}

            {' · '}

            {kinds[m.movement_type] ??
              m.movement_type}

          </strong>

          <p>

            {date(m.performed_at)}

            {' · '}

            {m.origin} → {m.destination}

          </p>

          <p>{m.reason}</p>

          {m.serial_number && (

            <p>Serial {m.serial_number}</p>

          )}

          {!asset && (

            <button
              className={btn}
              onClick={() => choose(m)}
            >

              View full tool history

            </button>

          )}

          <details>

            <summary>Audit details</summary>

            <p>Movement {m.id}</p>

            <p>Asset {m.asset_id}</p>

            {m.performed_by && (

              <p>User {m.performed_by}</p>

            )}

            {m.transfer_id && (

              <p>Transfer {m.transfer_id}</p>

            )}

          </details>

        </article>

      ))}

      {loading ? (

        <p>Loading...</p>

      ) : error ? (

        <div role="alert" className={box}>

          <p>{error}</p>

          <button
            className={btn}

            onClick={() => {

              wait(true)

              reload(n => n + 1)

            }}
          >

            Retry

          </button>

        </div>

      ) : !rows.length ? (

        <p>No matching movements.</p>

      ) : (

        more && (

          <button
            className={btn}

            onClick={() => {

              wait(true)

              page(rows[rows.length - 1])

            }}
          >

            Load older movements

          </button>

        )

      )}

    </section>

  )

}