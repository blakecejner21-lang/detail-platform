import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'

import type { FormEvent } from 'react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

import EquipmentOverview
  from '../../components/admin/EquipmentOverview'

import PhysicalEquipmentPanel
  from '../../components/admin/PhysicalEquipmentPanel'

import EquipmentRequestsPanel
  from '../../components/admin/EquipmentRequestsPanel'

import EquipmentCosts
  from '../../components/admin/EquipmentCosts'

// ==========================================
// EQUIPMENT MANAGEMENT
// 49.8L.7
// ==========================================

const names = [
  'Overview',
  'Catalog',
  'Physical Equipment',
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

const physical = {
  'Physical Equipment': 'physical',
  Assignments: 'assignments',
  'Equipment Box': 'locations'
} as const

// ==========================================
// STYLING
// ==========================================

const card =
  'min-w-0 space-y-3 rounded-xl border border-app-border bg-white p-4 text-sm'

const btn =
  'rounded-lg border border-app-border px-4 py-3 text-sm font-semibold disabled:opacity-50'

const primary =
  btn + ' bg-brand-primary text-white'

const field =
  'block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

// ==========================================
// FORMATTING
// ==========================================

const money = (n: number | null) =>

  n == null

    ? 'Unknown'

    : n.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
      })

const date = (d: string) =>

  new Date(d).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone
  })

const message = (e: unknown) =>

  e instanceof Error
    ? e.message
    : 'Unable to load equipment.'

// ==========================================
// ADMIN CONTENT SCROLLING
// ==========================================

function scrollTop() {

  const main =
    document.getElementById('admin-content')

  if (main) {

    main.scrollTop = 0

  } else {

    window.scrollTo(0, 0)

  }

}

// ==========================================
// DATABASE FUNCTIONS
// ==========================================

const maintenance =
  'equipment_maintenance_045'

const finance =
  'equipment_finance_047'

const catalog =
  'manage_equipment_catalog'

// ==========================================
// CATALOG TYPES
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

// ==========================================
// TRANSFER TYPES
// ==========================================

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

// ==========================================
// MAINTENANCE TYPES
// ==========================================

type Ticket = {
  id: string
  assetId: string
  assetCode: string
  equipmentName: string
  updatedAt: string
  reporterName: string | null
  reporterNumber: string | number | null
  description: string
  category: string
  reportedAt: string
  status: string
  reserved: boolean
  clearanceNote: string | null
  clearedAt: string | null
}

// ==========================================
// FINANCIAL TYPES
// ==========================================

type Asset = {
  id: string
  code: string
  name: string

  price: number | null
  purchaseDate: string | null

  version: string

  spent: number
  repairs: number
  estimate: number | null

  retired: string | null
  reason: string | null
  replacement: string | null

  catalogId?: string
  eligible?: boolean

  overrideReason?: string | null
  linkedBy?: string | null
  linkedAt?: string | null

  entries: {
    id: string
    date: string
    amount: number
    note: string
    caseId: string
  }[]
}

// ==========================================
// MOVEMENT HISTORY TYPES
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

// ==========================================
// DISPLAY LABELS
// ==========================================

const kinds: Record<string, string> = {
  initial_assignment: 'Initial assignment',
  admin_relocation: 'Admin relocation',
  custody_correction: 'Custody correction',
  employee_checkout: 'Checkout',
  employee_return: 'Return',
  employee_transfer: 'Employee transfer'
}

const stages: Record<string, string> = {
  open: 'Awaiting review',
  in_repair: 'In repair',
  cleared: 'Cleared',
  retired: 'Retired'
}

const labels: Record<string, string> = {
  all: 'All',
  active: 'Active',
  inactive: 'Inactive',
  pending: 'Pending',
  approved: 'Approved',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  invalidated: 'Invalidated',
  ...stages
}

// ==========================================
// DATABASE REQUEST HELPER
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

  if (error) {

    throw new Error(error.message)

  }

  if (
    !company ||
    data?.companyId !== company
  ) {

    throw new Error(
      'Company verification failed.'
    )

  }

  return data

}

function list<T>(value: unknown): T[] {

  if (!Array.isArray(value)) {

    throw new Error(
      'Unexpected equipment response.'
    )

  }

  return value

}

// ==========================================
// MAIN EQUIPMENT PAGE
// ==========================================

export default function EquipmentPage({
  companyId,
  demo = false
}: Props) {

  if (!companyId && !demo) {

    return (

      <p role="alert">

        No company selected.

      </p>

    )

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

  const [locked, lock] =
    useState(false)

  // Reset the actual administration
  // scrolling container when navigating.

  useLayoutEffect(scrollTop, [tab, locked])

  const tabs = names.map(name => ({
    name,
    available: !demo || name === 'Catalog'
  }))

  return (

    <div className="min-w-0 space-y-5 text-app-text [overflow-wrap:anywhere]">

      {/* PAGE HEADER */}

      <h1 className="text-2xl font-bold sm:text-3xl">

        Equipment Management

      </h1>

      {/* ==================================
          MOBILE NAVIGATION
      ================================== */}

      <label className="block text-sm font-semibold sm:hidden">

        Equipment section

        <select
          className={field + ' mt-2'}
          disabled={locked}
          value={tab}

          onChange={e =>

            go(e.target.value as Tab)

          }
        >

          {tabs.map(t => (

            <option
              key={t.name}
              value={t.name}
              disabled={!t.available}
            >

              {t.name}

            </option>

          ))}

        </select>

      </label>

      {/* ==================================
          DESKTOP NAVIGATION
      ================================== */}

      <nav
        aria-label="Equipment sections"
        className="hidden flex-wrap gap-2 sm:flex"
      >

        {tabs.map(t => (

          <button
            type="button"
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

      {/* ==================================
          EQUIPMENT OVERVIEW
      ================================== */}

      {tab === 'Overview' ? (

        <EquipmentOverview
          companyId={company}
          demo={demo}
          tabs={tabs}
          onNavigate={go}
        />

      ) : tab === 'Requests' ? (

        <EquipmentRequestsPanel
          companyId={company}
          demo={demo}
          onEditorChange={lock}
        />

      ) : (

        tab === 'Physical Equipment' ||

        tab === 'Assignments' ||

        tab === 'Equipment Box'

      ) ? (

        <PhysicalEquipmentPanel
          key={tab}
          companyId={company}
          demo={demo}
          view={physical[tab]}
          onEditorChange={lock}
        />

      ) : tab === 'History' ? (

        <History company={company} />

      ) : (

        <Records
          key={tab}
          company={company}
          demo={demo}
          tab={tab}
          lock={lock}
        />

      )}

    </div>

  )

}

// ==========================================
// EQUIPMENT RECORD TYPES
// ==========================================

type Data = {
  items: Item[]
  counts: Record<string, number>
  transfers: Transfer[]
  cases: Ticket[]
  assets: Asset[]
}

// ==========================================
// READ EQUIPMENT RECORDS
// ==========================================

async function read(
  company: string,
  tab: Tab,
  demo: boolean
) {

  const out: Data = {
    items: [],
    counts: {},
    transfers: [],
    cases: [],
    assets: []
  }

  // ========================================
  // DEMONSTRATION CATALOG
  // ========================================

  if (demo) {

    out.items = [

      'Blue Brush',
      'Buffer',
      'Cleaning Pads'

    ].map((name, i) => ({

      name,

      id: String(i),

      description: 'Demo',

      type: i === 2
        ? 'consumable'
        : 'tool',

      unit: 'each',

      updatedAt: '',

      requirementCount: 0,

      isActive: true

    }))

  // ========================================
  // CATALOG AND INVENTORY COUNTS
  // ========================================

  } else if (tab === 'Catalog') {

    const [c, a] = await Promise.all(

      [
        catalog,
        'manage_equipment_assets'
      ].map(fn =>

        call(company, fn, {
          p_action: 'read'
        })

      )

    )

    out.items = list<Item>(c.items)

    for (

      const x of list<{
        equipmentId: string
      }>(a.assets)

    ) {

      out.counts[x.equipmentId] =

        (out.counts[x.equipmentId] ?? 0) + 1

    }

  // ========================================
  // EMPLOYEE TRANSFERS
  // ========================================

  } else if (tab === 'Transfers') {

    const r = await call(

      company,

      'employee_equipment_transfers_043',

      {
        p_action: 'admin_read'
      }

    )

    out.transfers =
      list<Transfer>(r.transfers)

    if (

      out.transfers.some(

        t => t.direction !== 'management'

      )

    ) {

      throw new Error(
        'Admin access required.'
      )

    }

  // ========================================
  // MAINTENANCE AND COSTS
  // ========================================

  } else {

    const m = await call(

      company,

      maintenance,

      {
        p_action: 'read'
      }

    )

    if (m.role !== 'admin') {

      throw new Error(
        'Admin access required.'
      )

    }

    out.cases = list<Ticket>(m.cases)

    if (tab === 'Costs') {

      const financial = await call(

        company,

        finance,

        {
          p_action: 'read'
        }

      )

      out.assets =
        list<Asset>(financial.assets)

    }

  }

  return out

}

// ==========================================
// EQUIPMENT RECORDS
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

  const [data, set] =
    useState<Data | null>(null)

  const [query, search] =
    useState('')

  const [status, filter] = useState(

    tab === 'Catalog' ||
    tab === 'Maintenance'

      ? 'active'

      : 'all'

  )

  const [type, kind] =
    useState('all')

  const [id, select] =
    useState('')

  const [error, fail] =
    useState('')

  const [notice, tell] =
    useState('')

  const [rev, reload] =
    useState(0)

  const [busy, save] =
    useState(false)

  const [limit, show] =
    useState(20)

  const guard = useRef(false)

  // ========================================
  // AUTOMATIC REFRESH
  // ========================================

  useEffect(() => {

    if (id) return

    let live = true

    let loading = false

    async function load() {

      if (loading || document.hidden) {
        return
      }

      loading = true

      try {

        const result = await read(
          company,
          tab,
          demo
        )

        if (live) {

          set(result)

          fail('')

        }

      } catch (e) {

        if (live) {

          set(null)

          fail(message(e))

        }

      } finally {

        loading = false

      }

    }

    void load()

    const timer =
      window.setInterval(load, 30000)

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
    company,
    tab,
    demo,
    id,
    rev
  ])

  // ========================================
  // OPEN AND CLOSE EDITORS
  // ========================================

  function open(key: string) {

    lock(!!key)

    select(key)

    fail('')

    tell('')

    scrollTop()

  }

  // ========================================
  // SAVE EQUIPMENT CHANGES
  // ========================================

  async function submit(
    e: FormEvent<HTMLFormElement>,
    fn: string,
    action: string,
    args: Record<string, unknown>,
    confirmText = ''
  ) {

    e.preventDefault()

    if (

      guard.current ||

      demo ||

      (
        confirmText &&
        !window.confirm(confirmText)
      )

    ) return

    guard.current = true

    save(true)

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

        throw new Error(
          'Refresh to verify the change.'
        )

      }

      set(null)

      open('')

      search('')

      filter('all')

      kind('all')

      show(20)

      tell('Saved successfully.')

    } catch (err) {

      fail(message(err))

    } finally {

      guard.current = false

      save(false)

    }

  }

  // ========================================
  // SEARCH AND FILTERING
  // ========================================

  const d = data

  const match = (...values: unknown[]) =>

    values
      .join(' ')
      .toLowerCase()
      .includes(
        query.trim().toLowerCase()
      )

  const item =
    d?.items.find(x => x.id === id)

  const protectedItem =

    !!item && (

      item.requirementCount > 0 ||

      (d?.counts[item.id] ?? 0) > 0

    )

  const t =
    d?.cases.find(x => x.id === id)

  const asset =
    d?.assets.find(x => x.id === id)

  // ========================================
  // TRANSFER FILTERS
  // ========================================

  const transfers = d?.transfers.filter(

    x =>

      (
        status === 'all' ||
        x.status === status
      ) &&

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

  const options =

    tab === 'Catalog'

      ? ['active', 'inactive']

      : tab === 'Maintenance'

        ? ['active', ...Object.keys(stages)]

        : tab === 'Transfers'

          ? [

              'pending',
              'accepted',
              'declined',
              'cancelled',
              'invalidated'

            ]

          : ['active', 'retired']

  // ========================================
  // CATALOG FILTERS
  // ========================================

  const items = d?.items.filter(

    x =>

      match(
        x.name,
        x.description,
        x.unit
      ) &&

      (
        type === 'all' ||
        x.type === type
      ) &&

      (
        status === 'all' ||
        x.isActive === (status === 'active')
      )

  ) ?? []

  // ========================================
  // MAINTENANCE FILTERS
  // ========================================

  const cases = d?.cases.filter(

    x =>

      match(

        x.equipmentName,
        x.assetCode,

        x.reporterName,
        '#' + x.reporterNumber,

        x.category,
        x.description

      ) &&

      (

        status === 'all' ||

        status === x.status ||

        (
          status === 'active' &&

          ['open', 'in_repair']
            .includes(x.status)
        )

      )

  ) ?? []

  // ========================================
  // FINANCIAL FILTERS
  // ========================================

  const assets = d?.assets.filter(

    x =>

      match(

        x.name,
        x.code,

        x.retired ? 'retired' : '',

        x.overrideReason

      ) &&

      (

        status === 'all' ||

        !!x.retired === (status === 'retired')

      )

  ) ?? []

  return (

    <section className="min-w-0 space-y-4">

      {/* ==================================
          SECTION HEADER
      ================================== */}

      <div className={card}>

        <div className="flex flex-wrap items-center gap-3">

          <h2 className="mr-auto text-xl font-bold">

            {tab}

          </h2>

          {!id &&
            tab === 'Catalog' &&
            !demo &&
            d && (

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

            {

              id

                ? 'Back without saving'

                : 'Refresh'

            }

          </button>

        </div>

        {/* ERROR AND SUCCESS MESSAGES */}

        {error && (

          <p
            role="alert"
            className="text-red-700"
          >

            {error}

          </p>

        )}

        {notice && (

          <p
            role="status"
            className="text-emerald-700"
          >

            {notice}

          </p>

        )}

        {!d && !error && (

          <p>Loading equipment...</p>

        )}

        {d && !id && (

          <>

            {/* CATALOG STATISTICS */}

            {tab === 'Catalog' && (

              <p>

                {
                  d.items.filter(
                    x => x.isActive
                  ).length
                }

                {' '}active items ·{' '}

                {
                  Object.values(d.counts)
                    .reduce(
                      (n, x) => n + x,
                      0
                    )
                }

                {' '}registered tools

              </p>

            )}

            {/* FINANCIAL STATISTICS */}

            {tab === 'Costs' && (

              <p>

                Recorded spending{' '}

                {money(

                  d.assets.reduce(

                    (n, x) => n + x.spent,

                    0

                  )

                )}

                {' · '}

                {
                  d.assets.filter(
                    x => x.price == null
                  ).length
                }

                {' '}missing prices

              </p>

            )}

            {/* FILTER BUTTONS */}

            <div className="flex flex-wrap gap-2">

              {['all', ...options].map(k => {

                const count =

                  tab === 'Transfers'

                    ? d.transfers.filter(

                        x =>

                          k === 'all' ||

                          x.status === k

                      ).length

                    : tab === 'Maintenance'

                      ? d.cases.filter(

                          x =>

                            k === 'all' ||

                            x.status === k ||

                            (

                              k === 'active' &&

                              ['open', 'in_repair']
                                .includes(x.status)

                            )

                        ).length

                      : null

                return (

                  <button
                    key={k}

                    className={

                      status === k
                        ? primary
                        : btn

                    }

                    aria-pressed={status === k}

                    onClick={() => {

                      filter(k)

                      show(20)

                    }}
                  >

                    {labels[k] ?? k}

                    {

                      count != null

                        ? ' · ' + count

                        : ''

                    }

                  </button>

                )

              })}

            </div>

            {/* SEARCH */}

            <input
              className={field}
              type="search"
              aria-label={'Search ' + tab}
              placeholder={'Search ' + tab}
              value={query}

              onChange={e => {

                search(e.target.value)

                show(20)

              }}
            />

            {/* CATALOG ITEM TYPE */}

            {tab === 'Catalog' && (

              <select
                aria-label="Item type"
                className={field}
                value={type}

                onChange={e =>
                  kind(e.target.value)
                }
              >

                <option value="all">
                  All types
                </option>

                <option value="tool">
                  Tools
                </option>

                <option value="consumable">
                  Consumables
                </option>

              </select>

            )}

            {/* EMPTY RESULTS */}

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

      {d && !id && tab === 'Catalog' &&

        items.map(x => (

          <article
            key={x.id}
            className={card}
          >

            <strong>

              {x.name}

              {' · '}

              {x.isActive ? 'Active' : 'Inactive'}

            </strong>

            {x.description && (

              <p>{x.description}</p>

            )}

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

        ))

      }

      {/* ==================================
          CATALOG EDITOR
      ================================== */}

      {id && tab === 'Catalog' && (

        <form
          className={card}

          onSubmit={e => {

            const f =
              new FormData(e.currentTarget)

            const name =

              String(
                f.get('name') ?? ''
              ).trim()

            if (!name) {

              e.preventDefault()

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

                p_name:
                  name,

                p_description:

                  String(
                    f.get('description') ?? ''
                  ).trim() || null,

                p_default_unit:

                  String(
                    f.get('unit') ?? ''
                  ).trim() || null,

                p_item_type:

                  protectedItem

                    ? item?.type

                    : f.get('type'),

                p_is_active:

                  protectedItem && item?.isActive

                    ? true

                    : f.has('active')

              }

            )

          }}
        >

          <fieldset
            disabled={busy}
            className="min-w-0 space-y-3"
          >

            <label className="block">

              Name

              <input
                name="name"
                className={field}
                required
                defaultValue={item?.name}
              />

            </label>

            <label className="block">

              Description

              <textarea
                name="description"
                className={field}
                defaultValue={
                  item?.description ?? ''
                }
              />

            </label>

            <label className="block">

              Type

              <select
                name="type"
                className={field}
                disabled={protectedItem}
                defaultValue={item?.type}
              >

                <option value="tool">
                  Tool
                </option>

                <option value="consumable">
                  Consumable
                </option>

              </select>

            </label>

            <label className="block">

              Default unit

              <input
                name="unit"
                className={field}
                defaultValue={item?.unit ?? ''}
              />

            </label>

            <label className="flex items-center gap-2">

              <input
                type="checkbox"
                name="active"

                defaultChecked={
                  item?.isActive ?? true
                }

                disabled={
                  protectedItem && item?.isActive
                }
              />

              Active

            </label>

            {protectedItem && (

              <p className="text-app-muted">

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

        <article
          className={card}
          key={x.id}
        >

          <strong>

            {x.equipmentName} · {x.assetCode}

            {' · '}

            {labels[x.status] ?? x.status}

          </strong>

          <p>

            {x.fromEmployeeName}
            {' #'}
            {x.fromEmployeeNumber}

            {' → '}

            {x.toEmployeeName}
            {' #'}
            {x.toEmployeeNumber}

          </p>

          {x.senderNote && (

            <p>Sender · {x.senderNote}</p>

          )}

          {x.recipientNote && (

            <p>Recipient · {x.recipientNote}</p>

          )}

          <p className="text-app-muted">

            Sent {date(x.createdAt)}

            {x.resolvedAt &&

              ' · Resolved ' +
              date(x.resolvedAt)

            }

          </p>

          <details>

            <summary className="cursor-pointer">

              Record IDs

            </summary>

            <p>Transfer {x.id}</p>

            {x.movementId && (

              <p>Movement {x.movementId}</p>

            )}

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
          MAINTENANCE QUEUE
      ================================== */}

      {tab === 'Maintenance' && !id &&

        cases.map(x => (

          <article
            key={x.id}
            className={card}
          >

            <strong>

              {x.equipmentName} · {x.assetCode}

              {' · '}

              {stages[x.status] ?? x.status}

            </strong>

            <p>

              {x.reporterName ?? 'Inventory'}

              {x.reporterNumber != null &&

                ' #' + x.reporterNumber

              }

              {' · '}

              {date(x.reportedAt)}

            </p>

            <p>

              {x.category} · {x.description}

            </p>

            {x.reserved && (

              <p className="text-amber-800">

                Active reservation

              </p>

            )}

            <button
              className={btn}
              onClick={() => open(x.id)}
            >

              Review case

            </button>

          </article>

        ))

      }

      {/* ==================================
          MAINTENANCE REVIEW
      ================================== */}

      {t && tab === 'Maintenance' && (

        <article className={card}>

          <strong>

            {t.equipmentName} · {t.assetCode}

            {' · '}

            {stages[t.status] ?? t.status}

          </strong>

          <p>

            {t.reporterName ?? 'Inventory'}

            {t.reporterNumber != null &&

              ' #' + t.reporterNumber

            }

            {' · '}

            {date(t.reportedAt)}

          </p>

          <p>

            {t.category} · {t.description}

          </p>

          {t.reserved && (

            <p className="text-amber-800">

              Review the active reservation
              in Requests.

            </p>

          )}

          {/* DAMAGE PHOTOGRAPHS */}

          <Photos
            key={t.id}
            folder={company + '/' + t.id}
          />

          {/* RETIRED EQUIPMENT */}

          {t.status === 'retired' ? (

            <p>

              See Costs for retirement details.

            </p>

          ) : t.status === 'cleared' ? (

            <p>

              {t.clearedAt && date(t.clearedAt)}

              {' · '}

              {t.clearanceNote}

            </p>

          ) : (

            <>

              {/* START REPAIR */}

              {t.status === 'open' && (

                <form

                  onSubmit={e =>

                    void submit(

                      e,

                      maintenance,

                      'start_repair',

                      {
                        p_case_id: id,

                        p_expected_updated_at:
                          t.updatedAt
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

              {/* CLEAR MAINTENANCE */}

              <form

                onSubmit={e => {

                  const f =
                    new FormData(e.currentTarget)

                  void submit(

                    e,

                    maintenance,

                    'clear',

                    {
                      p_case_id: id,

                      p_expected_updated_at:
                        t.updatedAt,

                      p_condition:
                        f.get('condition'),

                      p_description:
                        f.get('note')
                    },

                    'Return ' +
                    t.assetCode +
                    ' to service?'

                  )

                }}
              >

                <fieldset
                  disabled={busy}
                  className="min-w-0 space-y-3"
                >

                  <select
                    className={field}
                    name="condition"
                    required
                    aria-label="Inspected condition"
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
                    className={field}
                    name="note"
                    placeholder="Inspection and repair notes"
                    required
                    maxLength={2000}
                  />

                  <label className="flex items-start gap-2">

                    <input
                      className="mt-1"
                      type="checkbox"
                      required
                    />

                    I confirm this tool was
                    inspected and is safe to use.

                  </label>

                  <button className={primary}>

                    Approve return to service

                  </button>

                </fieldset>

              </form>

            </>

          )}

        </article>

      )}

      {/* ==================================
          FINANCIAL RECORDS
      ================================== */}

      {tab === 'Costs' && !id &&

        assets.map(x => (

          <article
            className={card}
            key={x.id}
          >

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

              Replacement estimate{' '}

              {money(x.estimate)}

            </p>

            {x.overrideReason && (

              <p className="text-amber-800">

                Management replacement override

              </p>

            )}

            <button
              className={btn}
              onClick={() => open(x.id)}
            >

              Manage costs

            </button>

          </article>

        ))

      }

      {/* ==================================
          SEPARATE EQUIPMENT COST EDITOR
      ================================== */}

      {tab === 'Costs' && d && asset && (

        <EquipmentCosts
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
// PRIVATE DAMAGE PHOTOGRAPH VIEWER
// ==========================================

function Photos({
  folder
}: {
  folder: string
}) {

  const [photos, set] =
    useState<string[] | null>(null)

  const [error, fail] =
    useState('')

  const [rev, reload] =
    useState(0)

  const [index, show] =
    useState(0)

  useEffect(() => {

    let live = true

    const urls: string[] = []

    async function load() {

      try {

        const bucket =

          supabase.storage.from(
            'equipment-damage'
          )

        const files =
          await bucket.list(folder)

        if (files.error) {

          throw new Error(files.error.message)

        }

        for (const f of files.data ?? []) {

          if (!live) return

          if (!/^[1-6][.]jpg$/.test(f.name)) {

            continue

          }

          const r = await bucket.download(

            folder + '/' + f.name

          )

          if (!live) return

          if (r.error || !r.data) {

            throw new Error(
              'Photo unavailable.'
            )

          }

          urls.push(

            URL.createObjectURL(r.data)

          )

        }

      } catch (e) {

        if (live) fail(message(e))

      } finally {

        if (live) set([...urls])

      }

    }

    void load()

    return () => {

      live = false

      urls.forEach(

        u => URL.revokeObjectURL(u)

      )

    }

  }, [folder, rev])

  return (

    <div className="min-w-0 space-y-3">

      <button
        type="button"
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

      {error && (

        <p
          role="alert"
          className="text-red-700"
        >

          {error}

        </p>

      )}

      {!photos ? (

        <p>Loading photos...</p>

      ) : photos.length ? (

        <>

          <img
            className="max-h-96 w-full rounded-xl object-contain"
            src={photos[index]}
            alt="Equipment damage"
          />

          <div className="flex flex-wrap gap-2">

            {photos.map((url, i) => (

              <button
                type="button"
                key={url}

                onClick={() => show(i)}

                aria-pressed={index === i}

                className={

                  'overflow-hidden rounded-lg border-2 ' +

                  (

                    index === i

                      ? 'border-brand-secondary'

                      : 'border-app-border'

                  )

                }
              >

                <img
                  className="h-16 w-20 object-cover"
                  src={url}
                  alt={'Photo ' + (i + 1)}
                />

              </button>

            ))}

          </div>

        </>

      ) : (

        !error && (

          <p>No photos uploaded.</p>

        )

      )}

    </div>

  )

}

// ==========================================
// EQUIPMENT MOVEMENT HISTORY
// ==========================================

function History({
  company
}: {
  company: string
}) {

  const [query, search] =
    useState('')

  const [type, kind] =
    useState('')

  const [asset, focus] =
    useState<Move | null>(null)

  const [rows, set] =
    useState<Move[]>([])

  const [more, next] =
    useState(false)

  const [loading, wait] =
    useState(true)

  const [error, fail] =
    useState('')

  const [rev, reload] =
    useState(0)

  const [cursor, page] =
    useState<Move | null>(null)

  // ========================================
  // RESET HISTORY SEARCH
  // ========================================

  function reset() {

    page(null)

    set([])

    next(false)

    wait(true)

    fail('')

    reload(n => n + 1)

  }

  // ========================================
  // LOAD MOVEMENT HISTORY
  // ========================================

  useEffect(() => {

    let live = true

    async function load() {

      try {

        const r = await call(

          company,

          'equipment_movement_history_044',

          {
            p_search:
              query.trim() || null,

            p_type:
              type || null,

            p_asset_id:
              asset?.asset_id ?? null,

            p_before_time:
              cursor?.performed_at ?? null,

            p_before_id:
              cursor?.id ?? null,

            p_limit:
              50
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

          throw new Error('Unexpected asset.')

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

        if (live) fail(message(e))

      } finally {

        if (live) wait(false)

      }

    }

    const timer =
      window.setTimeout(load, 250)

    return () => {

      live = false

      window.clearTimeout(timer)

    }

  }, [
    company,
    asset,
    query,
    type,
    cursor,
    rev
  ])

  // ========================================
  // SELECT INDIVIDUAL ASSET HISTORY
  // ========================================

  function select(x: Move | null) {

    focus(x)

    kind('')

    search('')

    reset()

    scrollTop()

  }

  return (

    <section className="min-w-0 space-y-3">

      <div className={card}>

        <h2 className="text-xl font-bold">

          Movement history

          {asset &&

            ' · ' +

            asset.tool +

            ' ' +

            asset.asset_code

          }

        </h2>

        {/* SEARCH MOVEMENTS */}

        <input
          type="search"
          className={field}
          aria-label="Search movement history"
          placeholder="Search equipment, employee or location"
          value={query}

          onChange={e => {

            search(e.target.value)

            reset()

          }}
        />

        {/* MOVEMENT TYPE FILTER */}

        <select
          className={field}
          value={type}
          aria-label="Movement type"

          onChange={e => {

            kind(e.target.value)

            reset()

          }}
        >

          <option value="">

            All movements

          </option>

          {Object.entries(kinds).map(

            ([k, v]) => (

              <option
                key={k}
                value={k}
              >

                {v}

              </option>

            )

          )}

        </select>

        <div className="flex flex-wrap gap-2">

          <button
            className={btn}
            onClick={() => select(null)}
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

      {/* ==================================
          MOVEMENT RECORDS
      ================================== */}

      {rows.map(m => (

        <article
          className={card}
          key={m.id}
        >

          <strong>

            {m.tool} · {m.asset_code}

            {' · '}

            {
              kinds[m.movement_type] ??
              m.movement_type
            }

          </strong>

          <p>

            {date(m.performed_at)}

            {' · '}

            {m.origin} → {m.destination}

          </p>

          <p>{m.reason}</p>

          {m.serial_number && (

            <p>

              Serial {m.serial_number}

            </p>

          )}

          {!asset && (

            <button
              className={btn}
              onClick={() => select(m)}
            >

              View full tool history

            </button>

          )}

          <details>

            <summary className="cursor-pointer">

              Audit details

            </summary>

            <div className="mt-2 space-y-1 text-app-muted">

              <p>Movement {m.id}</p>

              <p>Asset {m.asset_id}</p>

              {m.performed_by && (

                <p>User {m.performed_by}</p>

              )}

              {m.transfer_id && (

                <p>Transfer {m.transfer_id}</p>

              )}

            </div>

          </details>

        </article>

      ))}

      {/* ==================================
          PAGINATION
      ================================== */}

      {loading ? (

        <p role="status">

          Loading movements...

        </p>

      ) : error ? (

        <div
          role="alert"
          className={card}
        >

          <p className="text-red-700">

            {error}

          </p>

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