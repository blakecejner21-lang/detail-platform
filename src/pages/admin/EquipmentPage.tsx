import {
  useEffect,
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

// ==========================================
// EQUIPMENT MANAGEMENT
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
  'space-y-3 rounded-xl border border-app-border bg-white p-4 text-sm'

const btn =
  'rounded-lg border border-app-border px-4 py-3 text-sm font-semibold disabled:opacity-50'

const primary =
  btn + ' bg-brand-primary text-white'

const field =
  'block w-full rounded-lg border border-app-border bg-white p-3 text-base'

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
  senderNote: string
  recipientNote: string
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
  reporterName: string
  reporterNumber: string
  description: string
  category: string
  reportedAt: string
  status: string
  reserved: boolean
  clearanceNote: string
  clearedAt: string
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
    throw Error(error.message)
  }

  if (!company || data?.companyId !== company) {
    throw Error('Company verification failed.')
  }

  return data
}

function list<T>(value: unknown): T[] {
  if (!Array.isArray(value)) {
    throw Error('Unexpected equipment response.')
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

  const tabs = names.map(name => ({
    name,
    available: !demo || name === 'Catalog'
  }))

  return (
    <div className="space-y-5 text-app-text">

      {/* PAGE HEADER */}

      <h1 className="text-3xl font-bold">
        Equipment Management
      </h1>

      {/* NAVIGATION */}

      <nav
        aria-label="Equipment sections"
        className="flex flex-wrap gap-2"
      >

        {tabs.map(t => (

          <button
            type="button"
            key={t.name}
            disabled={locked || !t.available}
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

      {/* OVERVIEW DASHBOARD */}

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
// EQUIPMENT DATA
// ==========================================

type Data = {
  items: Item[]
  counts: Record<string, number>
  transfers: Transfer[]
  cases: Ticket[]
  assets: Asset[]
}

// ==========================================
// LOAD EQUIPMENT RECORDS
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

  // Demonstration catalog.

  if (demo) {

    out.items = [
      'Blue Brush',
      'Buffer',
      'Cleaning Pads'
    ].map((name, i) => ({
      name,
      id: String(i),
      description: 'Demo',
      type: i === 2 ? 'consumable' : 'tool',
      unit: 'each',
      updatedAt: '',
      requirementCount: 0,
      isActive: true
    }))

  } else if (tab === 'Catalog') {

    // Physical equipment and catalog.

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

  } else if (tab === 'Transfers') {

    // Employee transfers.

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
      throw Error('Admin access required.')
    }

  } else {

    // Maintenance records.

    const m = await call(
      company,
      maintenance,
      {
        p_action: 'read'
      }
    )

    if (m.role !== 'admin') {
      throw Error('Admin access required.')
    }

    out.cases = list<Ticket>(m.cases)

    // Financial records.

    if (tab === 'Costs') {

      out.assets = list<Asset>(
        (
          await call(
            company,
            finance,
            {
              p_action: 'read'
            }
          )
        ).assets
      )

    }

  }

  return out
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

  const [data, set] =
    useState<Data | null>(null)

  const [query, search] =
    useState('')

  const [status, filter] = useState(
    tab === 'Catalog' || tab === 'Maintenance'
      ? 'active'
      : 'all'
  )

  const [type, kind] = useState('all')

  const [id, select] = useState('')

  const [error, fail] = useState('')

  const [notice, tell] = useState('')

  const [rev, reload] = useState(0)

  const [busy, save] = useState(false)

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

    window.addEventListener('focus', load)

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

  }, [company, tab, demo, id, rev])

  // ========================================
  // OPEN AND CLOSE EDITORS
  // ========================================

  function open(key: string) {

    lock(!!key)

    select(key)

    fail('')

    tell('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })

  }

  // ========================================
  // SAVE DATABASE CHANGES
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
      .includes(query.trim().toLowerCase())

  const item =
    d?.items.find(x => x.id === id)

  const protectedItem =
    !!item &&
    (
      item.requirementCount > 0 ||
      (d?.counts[item.id] ?? 0) > 0
    )

  const t =
    d?.cases.find(x => x.id === id)

  const asset =
    d?.assets.find(x => x.id === id)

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

  const items = d?.items.filter(
    x =>
      match(x.name, x.description, x.unit) &&
      (
        type === 'all' ||
        x.type === type
      ) &&
      (
        status === 'all' ||
        x.isActive === (status === 'active')
      )
  ) ?? []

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
          ['open', 'in_repair'].includes(x.status)
        )
      )
  ) ?? []

  const assets = d?.assets.filter(
    x =>
      match(
        x.name,
        x.code,
        x.retired ? 'retired' : ''
      ) &&
      (
        status === 'all' ||
        !!x.retired === (status === 'retired')
      )
  ) ?? []

  // ========================================
  // RECORDS INTERFACE
  // ========================================

  return (

    <section className="space-y-4">

      <div className={card}>

        <div className="flex flex-wrap items-center gap-3">

          <h2 className="mr-auto text-xl font-bold">
            {tab}
          </h2>

          {!id && tab === 'Catalog' && !demo && d && (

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

            {id
              ? 'Back without saving'
              : 'Refresh'}

          </button>

        </div>

        {error && (
          <p
            role="alert"
            className="text-red-700"
          >
            {error}
          </p>
        )}

        {notice && (
          <p role="status">
            {notice}
          </p>
        )}

        {!d && !error && (
          <p>Loading...</p>
        )}

        {d && !id && (

          <>

            {/* CATALOG STATISTICS */}

            {tab === 'Catalog' && (

              <p>

                {d.items.filter(x => x.isActive).length}
                {' '}active items ·

                {' '}

                {Object.values(d.counts).reduce(
                  (n, x) => n + x,
                  0
                )}

                {' '}registered tools

              </p>

            )}

            {/* FINANCIAL STATISTICS */}

            {tab === 'Costs' && (

              <p>

                Recorded spending

                {' '}

                {money(
                  d.assets.reduce(
                    (n, x) => n + x.spent,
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
                    onClick={() => {
                      filter(k)
                      show(20)
                    }}
                  >

                    {stages[k] ?? k}

                    {count != null
                      ? ' · ' + count
                      : ''}

                  </button>

                )

              })}

            </div>

            {/* SEARCH */}

            <input
              className={field}
              type="search"
              placeholder={'Search ' + tab}
              value={query}
              onChange={e => {
                search(e.target.value)
                show(20)
              }}
            />

            {tab === 'Catalog' && (

              <select
                aria-label="Item type"
                className={field}
                value={type}
                onChange={e => kind(e.target.value)}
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

            {!(items.length +
              transfers.length +
              (
                tab === 'Costs'
                  ? assets.length
                  : cases.length
              )) && (

              <p>No matching records.</p>

            )}

          </>

        )}

      </div>

      {/* ==================================== */}
      {/* CATALOG LIST                         */}
      {/* ==================================== */}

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

        ))

      }

      {/* ==================================== */}
      {/* CATALOG EDITOR                       */}
      {/* ==================================== */}

      {id && tab === 'Catalog' && (

        <form
          className={card}
          onSubmit={e => {

            const f = new FormData(e.currentTarget)

            const name =
              String(f.get('name') ?? '').trim()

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
            className="space-y-3"
          >

            <label>
              Name

              <input
                name="name"
                className={field}
                required
                defaultValue={item?.name}
              />
            </label>

            <label>
              Description

              <textarea
                name="description"
                className={field}
                defaultValue={
                  item?.description ?? ''
                }
              />
            </label>

            <label>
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

            <label>
              Default unit

              <input
                name="unit"
                className={field}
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
                  protectedItem && item?.isActive
                }
              />

              {' '}Active

            </label>

            {protectedItem && (

              <p>
                Linked equipment has restricted editing.
              </p>

            )}

            <button className={primary}>
              Save equipment
            </button>

          </fieldset>

        </form>

      )}

      {/* ==================================== */}
      {/* EMPLOYEE TRANSFERS                   */}
      {/* ==================================== */}

      {transfers.slice(0, limit).map(x => (

        <article
          className={card}
          key={x.id}
        >

          <strong>

            {x.equipmentName} · {x.assetCode}

            {' · '}

            {x.status}

          </strong>

          <p>

            {x.fromEmployeeName} #{x.fromEmployeeNumber}

            {' → '}

            {x.toEmployeeName} #{x.toEmployeeNumber}

          </p>

          {x.senderNote && (
            <p>Sender: {x.senderNote}</p>
          )}

          {x.recipientNote && (
            <p>Recipient: {x.recipientNote}</p>
          )}

          <p>

            Sent {date(x.createdAt)}

            {x.resolvedAt &&
              ' · Resolved ' + date(x.resolvedAt)}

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

      {/* ==================================== */}
      {/* MAINTENANCE QUEUE                    */}
      {/* ==================================== */}

      {tab === 'Maintenance' && !id &&

        cases.map(x => (

          <article
            key={x.id}
            className={card}
          >

            <strong>

              {x.equipmentName} · {x.assetCode}

              {' · '}

              {stages[x.status]}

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

      {/* ==================================== */}
      {/* MAINTENANCE REVIEW                   */}
      {/* ==================================== */}

      {t && tab === 'Maintenance' && (

        <article className={card}>

          <strong>

            {t.equipmentName} · {t.assetCode}

            {' · '}

            {stages[t.status]}

          </strong>

          <p>

            {t.reporterName} {t.reporterNumber}

            {' · '}

            {date(t.reportedAt)}

          </p>

          <p>
            {t.category} · {t.description}
          </p>

          {t.reserved && (

            <p>
              Review the active reservation in Requests.
            </p>

          )}

          <Photos folder={company + '/' + t.id} />

          {t.status === 'retired' ? (

            <p>
              See Costs for retirement details.
            </p>

          ) : t.status === 'cleared' ? (

            <p>

              {date(t.clearedAt)}

              {' · '}

              {t.clearanceNote}

            </p>

          ) : (

            <>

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
                  className="space-y-3"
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

                  <label className="block">

                    <input
                      type="checkbox"
                      required
                    />

                    {' '}I confirm this tool was inspected
                    and is safe to use.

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

      {/* ==================================== */}
      {/* FINANCIAL RECORDS                    */}
      {/* ==================================== */}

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
              Replacement estimate {money(x.estimate)}
            </p>

            <button
              className={btn}
              onClick={() => open(x.id)}
            >
              Manage costs
            </button>

          </article>

        ))

      }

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
// EQUIPMENT COST EDITOR
// ==========================================

function Costs({
  item: x,
  data,
  busy,
  submit
}: {
  item: Asset
  data: Data
  busy: boolean

  submit: (
    e: FormEvent<HTMLFormElement>,
    fn: string,
    action: string,
    args: Record<string, unknown>,
    text?: string
  ) => Promise<void>
}) {

  const cases = data.cases.filter(
    c => c.assetId === x.id
  )

  const replacement = data.assets.find(
    y => y.id === x.replacement
  )

  function send(
    e: FormEvent<HTMLFormElement>,
    action: string,
    text = ''
  ) {

    const f = new FormData(e.currentTarget)

    const get = (k: string) =>
      String(f.get(k) ?? '').trim() || null

    void submit(
      e,
      finance,
      action,
      {
        p_asset_id: x.id,
        p_version: x.version,
        p_date: get('date'),
        p_amount: get('amount'),
        p_estimate: get('estimate'),
        p_note: get('note'),
        p_case_id: get('case'),
        p_replacement_id: get('replacement')
      },
      text
    )

  }

  return (

    <fieldset
      disabled={busy}
      className={card}
    >

      <strong>

        {x.name} · {x.code}

        {' · Total '}

        {money(x.spent)}

      </strong>

      <p>

        Purchased {x.purchaseDate}

        {' · '}

        {money(x.price)}

        {' · Repairs '}

        {money(x.repairs)}

        {' · Estimate '}

        {money(x.estimate)}

      </p>

      {x.entries.map(k => (

        <p key={k.id}>

          {k.date} · {money(k.amount)}

          {' · '}

          {k.note}

          {' · Case '}

          {k.caseId.slice(0, 8)}

        </p>

      ))}

      {/* RETIRED TOOL */}

      {x.retired ? (

        <>

          <p>

            Retired {date(x.retired)}

            {' · '}

            {x.reason}

          </p>

          {replacement ? (

            <p>

              Replaced by {replacement.name}

              {' '}

              {replacement.code}

              {' · '}

              {money(replacement.price)}

            </p>

          ) : (

            <form
              onSubmit={e =>
                send(
                  e,
                  'replace',
                  'Permanently link this replacement?'
                )
              }
            >

              <select
                name="replacement"
                className={field}
                required
                aria-label="Replacement"
              >

                <option value="">
                  Select registered replacement
                </option>

                {data.assets
                  .filter(
                    y =>
                      !y.retired &&
                      !data.assets.some(
                        z => z.replacement === y.id
                      )
                  )
                  .map(y => (

                    <option
                      key={y.id}
                      value={y.id}
                    >
                      {y.name} · {y.code}
                    </option>

                  ))}

              </select>

              <button className={btn}>
                Link replacement
              </button>

            </form>

          )}

        </>

      ) : (

        <>

          {/* PURCHASE DETAILS */}

          <form
            className="space-y-3"
            onSubmit={e => send(e, 'save')}
          >

            <label>

              Purchase date

              <input
                className={field}
                name="date"
                type="date"
                defaultValue={x.purchaseDate ?? ''}
              />

            </label>

            <label>

              Purchase price ($)

              <input
                className={field}
                name="amount"
                type="number"
                min="0"
                step=".01"
                defaultValue={x.price ?? ''}
              />

            </label>

            <label>

              Replacement estimate ($)

              <input
                className={field}
                name="estimate"
                type="number"
                min="0"
                step=".01"
                defaultValue={x.estimate ?? ''}
              />

            </label>

            <button className={primary}>
              Save purchase details
            </button>

          </form>

          {/* REPAIR EXPENSES */}

          <h3 className="font-bold">
            Repair expenses
          </h3>

          {cases.length ? (

            <form
              className="space-y-2"
              onSubmit={e =>
                send(
                  e,
                  'expense',
                  'Record this expense permanently?'
                )
              }
            >

              <select
                className={field}
                name="case"
                required
                aria-label="Maintenance case"
              >

                <option value="">
                  Select case
                </option>

                {cases.map(c => (

                  <option
                    key={c.id}
                    value={c.id}
                  >

                    {date(c.reportedAt)}

                    {' · '}

                    {c.description.slice(0, 70)}

                  </option>

                ))}

              </select>

              <label>

                Expense date

                <input
                  className={field}
                  name="date"
                  type="date"
                  required
                />

              </label>

              <input
                className={field}
                name="amount"
                type="number"
                min=".01"
                step=".01"
                placeholder="Repair cost ($)"
                required
              />

              <input
                className={field}
                name="note"
                placeholder="Expense description"
                maxLength={500}
                required
              />

              <button className={btn}>
                Record expense
              </button>

            </form>

          ) : (

            <p>No maintenance cases.</p>

          )}

          {/* EQUIPMENT RETIREMENT */}

          <details>

            <summary className="text-red-700">
              Retire equipment
            </summary>

            <form
              onSubmit={e =>
                send(
                  e,
                  'retire',
                  'Permanently retire ' +
                  x.code +
                  ' and close all unresolved cases?'
                )
              }
            >

              <p>
                Return to storage and save all expenses
                first. This is permanent.
              </p>

              <input
                className={field}
                name="note"
                placeholder="Retirement reason"
                required
                maxLength={500}
              />

              <button className={btn}>
                Retire tool
              </button>

            </form>

          </details>

        </>

      )}

    </fieldset>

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

  const [error, fail] = useState('')

  const [rev, reload] = useState(0)

  const [index, show] = useState(0)

  useEffect(() => {

    let live = true

    const urls: string[] = []

    async function load() {

      try {

        const bucket =
          supabase.storage.from('equipment-damage')

        const files =
          await bucket.list(folder)

        if (files.error) {
          throw Error(files.error.message)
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
            throw Error('Photo unavailable.')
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

      {error && (
        <p role="alert">{error}</p>
      )}

      {!photos ? (

        <p>Loading photos...</p>

      ) : photos.length ? (

        <>

          <img
            className="max-h-96 w-full object-contain"
            src={photos[index]}
            alt="Damage"
          />

          {photos.map((url, i) => (

            <button
              key={url}
              onClick={() => show(i)}
            >

              <img
                className="h-16 w-20 object-cover"
                src={url}
                alt={'Photo ' + (i + 1)}
              />

            </button>

          ))}

        </>

      ) : (

        !error && <p>No photos uploaded.</p>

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

  const [query, search] = useState('')

  const [type, kind] = useState('')

  const [asset, focus] =
    useState<Move | null>(null)

  const [rows, set] =
    useState<Move[]>([])

  const [more, next] = useState(false)

  const [loading, wait] = useState(true)

  const [error, fail] = useState('')

  const [rev, reload] = useState(0)

  const [cursor, page] =
    useState<Move | null>(null)

  function reset() {

    page(null)

    set([])

    next(false)

    wait(true)

    fail('')

    reload(n => n + 1)

  }

  // ========================================
  // LOAD MOVEMENTS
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

  function select(x: Move | null) {

    focus(x)

    kind('')

    search('')

    reset()

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })

  }

  // ========================================
  // HISTORY INTERFACE
  // ========================================

  return (

    <section className="space-y-3">

      <div className={card}>

        <h2 className="font-bold">

          Movement history

          {asset &&
            ' · ' + asset.tool + ' ' + asset.asset_code}

        </h2>

        <input
          type="search"
          className={field}
          placeholder="Search equipment, employee or location"
          value={query}
          onChange={e => {
            search(e.target.value)
            reset()
          }}
        />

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

      {/* MOVEMENT RECORDS */}

      {rows.map(m => (

        <article
          className={card}
          key={m.id}
        >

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

      {/* PAGINATION */}

      {loading ? (

        <p>Loading...</p>

      ) : error ? (

        <p role="alert">

          {error}

          <button
            className={btn}
            onClick={() => {
              wait(true)
              reload(n => n + 1)
            }}
          >
            Retry
          </button>

        </p>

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