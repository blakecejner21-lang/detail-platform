import {
  useEffect,
  useRef,
  useState,
  type FormEvent
} from 'react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// 49.8N - MATERIAL MANAGEMENT
// ==========================================

type Item = {
  id: string
  name: string
  description: string | null
  unit: string | null
  rate: number | null
  version: string
}

type Stock = {
  item: string
  place: string
  qty: number
  min: number | null
}

type Job = {
  id: string
  label: string
  cancelled: boolean
  total: number
  lines: number | null
  missing: number | null
}

type Entry = {
  id: string
  item: string
  name: string
  unit: string
  place: string
  dest: string | null
  job: string | null
  number: string | number | null
  action: string
  qty: number
  balance: number
  rate: number | null
  cost: number | null
  at: string
  note: string | null

  pack: {
    packs: number
    size: number
    unit: string
    price: number
  } | null
}

type Data = {
  items: Item[]
  stock: Stock[]
  jobs: Job[]
  history: Entry[]

  places: {
    id: string
    name: string
    active: boolean
  }[]
}

type Props = {
  company: string
  lock: (v: boolean) => void
}

// ==========================================
// STYLING
// ==========================================

const box =
  'min-w-0 space-y-3 rounded-xl border border-app-border bg-white p-4'

const btn =
  'rounded-lg border border-app-border bg-white px-3 py-2 font-semibold disabled:opacity-50'

const blue =
  'rounded-lg bg-brand-primary px-4 py-3 font-semibold text-white disabled:opacity-50'

const field =
  'mt-1 block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

// ==========================================
// MATERIAL ACTIONS
// ==========================================

const actions: Record<string, string> = {
  edit: 'Edit material',
  receive: 'Receive stock',
  use: 'Job usage',
  move: 'Transfer',
  count: 'Correct count',
  minimum: 'Low-stock level',
  opening: 'Value existing stock'
}

// ==========================================
// MEASUREMENT CONVERSIONS
// ==========================================

const volume: Record<string, number> = {
  'US gal': 128,
  'US qt': 32,
  'US pt': 16,
  'fl oz': 1,
  L: 33.814022701843,
  mL: 0.033814022701843
}

const weight: Record<string, number> = {
  kg: 1000,
  g: 1,
  lb: 453.59237,
  'oz wt': 28.349523125
}

const units = [
  ...Object.keys(volume),
  ...Object.keys(weight),
  'each',
  'pair',
  'roll',
  'sheet',
  'pad',
  'bottle'
]

// ==========================================
// FINANCIAL FORMATTING
// ==========================================

const usd = (v: number | null) =>

  v == null

    ? 'Unpriced'

    : v.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
      })

const rate = (v: number | null) =>

  v == null

    ? 'Unpriced'

    : '$' + v.toFixed(6).replace(/0{1,2}$/, '')

const qty = (v: number) =>

  v.toLocaleString('en-US', {
    maximumFractionDigits: 3
  })

const message = (e: unknown) =>

  e instanceof Error
    ? e.message
    : 'Unable to load materials.'

const low = (s: Stock) =>

  s.min != null && s.qty <= s.min

// ==========================================
// DATABASE REQUEST
// ==========================================

async function request(
  company: string,
  a: string,
  p: Record<string, unknown> = {}
) {

  const { data, error } = await supabase.rpc(

    'materials_051',

    {
      c: company,
      a,
      p
    }

  )

  if (error) {

    throw new Error(error.message)

  }

  if (data?.company !== company) {

    throw new Error(
      'Company verification failed.'
    )

  }

  return data

}

// ==========================================
// MATERIAL ACTIVITY HISTORY
// ==========================================

function Activity({
  entries
}: {
  entries: Entry[]
}) {

  const [limit, more] = useState(25)

  return (

    <div className="space-y-2">

      {!entries.length && (

        <p>No activity recorded.</p>

      )}

      {entries.slice(0, limit).map(h => (

        <article
          key={h.id}
          className={box}
        >

          <strong>

            {h.name}

            {' · '}

            {actions[h.action] ?? h.action}

            {' · '}

            {qty(h.qty)} {h.unit}

          </strong>

          {h.pack && (

            <p>

              {h.pack.packs} × {h.pack.size}

              {' '}

              {h.pack.unit}

              {' at '}

              {usd(h.pack.price)} each

            </p>

          )}

          <p>

            {

              h.action === 'opening'

                ? 'All locations'

                : h.place

            }

            {h.dest && ' → ' + h.dest}

            {h.job && ' · Job #' + h.number}

          </p>

          {['use', 'receive', 'opening']
            .includes(h.action) && (

            <p className="font-semibold">

              {rate(h.rate)} / {h.unit}

              {' · '}

              {usd(h.cost)}

            </p>

          )}

          {h.action !== 'opening' && (

            <p>

              Balance {qty(h.balance)} {h.unit}

            </p>

          )}

          {h.note && (

            <p>{h.note}</p>

          )}

          <p className="text-sm text-app-muted">

            {

              new Date(h.at).toLocaleString(

                'en-US',

                {
                  timeZone:
                    companyConfig.settings.timezone
                }

              )

            }

          </p>

        </article>

      ))}

      {entries.length > limit && (

        <button
          className={btn}
          onClick={() => more(n => n + 25)}
        >

          More activity

        </button>

      )}

    </div>

  )

}

// ==========================================
// MATERIALS PAGE
// ==========================================

export default function EquipmentMaterials({
  company,
  lock
}: Props) {

  const [d, set] =
    useState<Data | null>(null)

  const [rev, reload] = useState(0)

  const [id, select] = useState('')

  const [a, mode] = useState('')

  const [query, search] = useState('')

  const [job, pickJob] = useState('')

  const [place, pick] = useState('')

  const [unit, setUnit] =
    useState('fl oz')

  const [source, from] =
    useState('US gal')

  const [packs, num] = useState('1')

  const [size, setSize] = useState('1')

  const [price, pay] = useState('')

  const [error, fail] = useState('')

  const [notice, tell] = useState('')

  const [busy, wait] = useState(false)

  const token = useRef('')

  const guard = useRef(false)

  // ========================================
  // LOAD MATERIAL RECORDS
  // ========================================

  useEffect(() => {

    let live = true

    request(company, 'read')

      .then(r => {

        if (live) set(r)

      })

      .catch(e => {

        if (live) fail(message(e))

      })

    return () => {

      live = false

    }

  }, [company, rev])

  function refresh() {

    fail('')

    set(null)

    reload(n => n + 1)

  }

  // ========================================
  // OPEN MATERIAL OR EDITOR
  // ========================================

  function open(
    next: string,
    action = ''
  ) {

    const i = d?.items.find(
      x => x.id === next
    )

    const u = i?.unit || 'fl oz'

    select(next)

    mode(action)

    lock(!!action)

    pick('')

    setUnit(u)

    from(u === 'fl oz' ? 'US gal' : u)

    num('1')

    setSize('1')

    pay('')

    token.current = ''

    fail('')

    tell('')

    document
      .getElementById('admin-content')
      ?.scrollTo(0, 0)

  }

  // ========================================
  // INVENTORY CALCULATIONS
  // ========================================

  const rows = (d?.items ?? []).map(i => {

    const stock = d?.stock.filter(

      s => s.item === i.id

    ) ?? []

    const total = stock.reduce(

      (v, s) => v + s.qty,

      0

    )

    return {

      ...i,

      stock,

      total,

      value:

        total === 0

          ? 0

          : i.rate == null

            ? null

            : total * i.rate

    }

  })

  const x = rows.find(
    i => i.id === id
  )

  const onHand =

    x?.stock.find(
      s => s.place === place
    )?.qty ?? 0

  const entries = d?.history.filter(

    h => h.item === id

  ) ?? []

  const purchase =

    a === 'add' || a === 'receive'

  const group =

    Object.hasOwn(volume, unit)

      ? volume

      : Object.hasOwn(weight, unit)

        ? weight

        : { [unit]: 1 }

  const received =

    Math.round(

      Number(packs) *

      Number(size) *

      group[source] /

      group[unit] *

      1000

    ) / 1000

  const cost =

    Number(packs) * Number(price)

  const selected = d?.jobs.find(

    j => j.id === job

  )

  const buys = entries.filter(

    h => h.action === 'receive'

  )

  // ========================================
  // SAVE MATERIAL TRANSACTION
  // ========================================

  async function save(
    e: FormEvent<HTMLFormElement>
  ) {

    e.preventDefault()

    if (guard.current) return

    const f = new FormData(e.currentTarget)

    const val = (k: string) =>

      String(
        f.get(k) ?? ''
      ).trim() || null

    if (

      a === 'count' &&

      !window.confirm(

        'Replace this location’s balance with the physical count?'

      )

    ) return

    guard.current = true

    wait(true)

    fail('')

    try {

      if (!token.current) {

        token.current =
          crypto.randomUUID()

      }

      const r = await request(

        company,

        a,

        {

          item: id || null,

          version: x?.version,

          unit,

          name: val('name'),

          description: val('description'),

          place: place || null,

          expected: onHand,

          expectedTotal: x?.total,

          qty: val('qty'),

          job: val('job'),

          to: val('to'),

          note: val('note'),

          min: val('min'),

          packs: val('packs'),

          size: val('size'),

          source,

          price: val('price'),

          token: token.current

        }

      )

      if (!r.saved && !r.duplicate) {

        throw new Error(
          'Refresh to check the transaction.'
        )

      }

      if (a === 'use') {

        pickJob(String(f.get('job')))

      }

      open(id)

      search('')

      tell(

        r.duplicate

          ? 'Already recorded.'

          : 'Saved successfully.'

      )

      refresh()

    } catch (err) {

      fail(message(err))

    } finally {

      guard.current = false

      wait(false)

    }

  }

  return (

    <section className="space-y-4 text-sm [overflow-wrap:anywhere]">

      {/* ==================================
          MATERIALS HEADER
      ================================== */}

      <div className="flex flex-wrap items-center gap-2">

        <h2 className="mr-auto text-xl font-bold">

          {

            a === 'add'

              ? 'Add material'

              : x?.name ?? 'Materials'

          }

        </h2>

        {a || x ? (

          <button
            className={btn}
            disabled={busy}

            onClick={() =>

              open(a ? id : '')

            }
          >

            {a ? 'Cancel' : 'All materials'}

          </button>

        ) : (

          d && (

            <button
              className={blue}
              onClick={() => open('', 'add')}
            >

              + Add material

            </button>

          )

        )}

        {!a && (

          <button
            className={btn}
            onClick={refresh}
          >

            Refresh

          </button>

        )}

      </div>

      {/* MESSAGES */}

      {error && (

        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-red-700"
        >

          {error}

        </p>

      )}

      {notice && (

        <p
          role="status"
          className="text-green-800"
        >

          {notice}

        </p>

      )}

      {!d && !error && (

        <p>Loading materials...</p>

      )}

      {/* ==================================
          MATERIAL INVENTORY DASHBOARD
      ================================== */}

      {d && !a && !x && (

        <>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

            {[

              [
                'Materials',
                rows.length
              ],

              [
                'Priced inventory',

                usd(

                  rows.reduce(

                    (v, r) =>
                      v + (r.value ?? 0),

                    0

                  )

                )
              ],

              [
                'Low stock',

                rows.filter(

                  r =>

                    r.total > 0 &&

                    r.stock.some(low)

                ).length
              ],

              [
                'Out of stock',

                rows.filter(
                  r => !r.total
                ).length
              ]

            ].map(([label, value]) => (

              <div
                className={box}
                key={label}
              >

                <p className="text-app-muted">

                  {label}

                </p>

                <strong className="text-xl">

                  {value}

                </strong>

              </div>

            ))}

          </div>

          {/* UNPRICED INVENTORY WARNING */}

          {rows.some(r => r.value == null) && (

            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">

              Unpriced balances are excluded.
              Open each material to value
              existing stock.

            </p>

          )}

          {/* SEARCH */}

          <input
            className={field}
            type="search"
            placeholder="Find a material"
            value={query}

            onChange={e =>

              search(e.target.value)

            }
          />

          {!rows.length && (

            <p>Add your first material to begin.</p>

          )}

          {/* MATERIAL INVENTORY LIST */}

          {rows

            .filter(r =>

              r.name.toLowerCase().includes(

                query.trim().toLowerCase()

              )

            )

            .map(r => (

              <button
                key={r.id}

                className={
                  box +
                  ' block w-full text-left hover:border-brand-secondary'
                }

                onClick={() => open(r.id)}
              >

                <div className="grid items-center gap-3 md:grid-cols-4">

                  <div>

                    <strong className="text-base">

                      {r.name}

                    </strong>

                    <p className="text-app-muted">

                      {qty(r.total)} {r.unit} on hand

                    </p>

                  </div>

                  <div>

                    <p className="text-app-muted">
                      Average unit cost
                    </p>

                    <strong>

                      {rate(r.rate)} / {r.unit}

                    </strong>

                  </div>

                  <div>

                    <p className="text-app-muted">

                      Inventory value

                    </p>

                    <strong>

                      {usd(r.value)}

                    </strong>

                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <span
                      className={

                        'rounded-full px-3 py-1 text-xs font-semibold ' +

                        (

                          !r.total

                            ? 'bg-red-50 text-red-700'

                            : r.stock.some(low)

                              ? 'bg-amber-50 text-amber-800'

                              : 'bg-green-50 text-green-800'

                        )

                      }
                    >

                      {

                        !r.total

                          ? 'Out of stock'

                          : r.stock.some(low)

                            ? 'Low stock'

                            : 'In stock'

                      }

                    </span>

                    <span className="font-semibold text-brand-secondary">

                      Manage →

                    </span>

                  </div>

                </div>

              </button>

            ))}

          {/* ==============================
              JOB MATERIAL COSTS
          ============================== */}

          <div className={box}>

            <h3 className="text-lg font-bold">

              Material costs by job

            </h3>

            <select
              className={field}
              value={job}

              onChange={e =>

                pickJob(e.target.value)

              }
            >

              <option value="">

                Select job

              </option>

              {d.jobs.map(j => (

                <option
                  key={j.id}
                  value={j.id}
                >

                  {j.label}

                  {' · '}

                  {usd(j.total)}

                  {j.missing
                    ? ' + unpriced usage'
                    : ''}

                </option>

              ))}

            </select>

            {selected && (

              <>

                <div className="rounded-xl bg-brand-primary p-4 text-white">

                  <p className="text-sm">

                    Recorded material cost

                  </p>

                  <strong className="text-3xl">

                    {usd(selected.total)}

                  </strong>

                </div>

                {!!selected.missing && (

                  <p className="text-amber-800">

                    {selected.missing}

                    {' '}unpriced entries excluded.
                    Total is incomplete.

                  </p>

                )}

                <Activity
                  key={job}

                  entries={d.history.filter(

                    h =>

                      h.job === job &&

                      h.action === 'use'

                  )}
                />

              </>

            )}

          </div>

        </>

      )}

      {/* ==================================
          INDIVIDUAL MATERIAL MANAGEMENT
      ================================== */}

      {d && x && !a && (

        <>

          <div className={box}>

            {x.description && (

              <p>{x.description}</p>

            )}

            <div className="grid gap-3 sm:grid-cols-3">

              <div>

                <p className="text-app-muted">

                  Quantity on hand

                </p>

                <strong className="text-xl">

                  {qty(x.total)} {x.unit}

                </strong>

              </div>

              <div>

                <p className="text-app-muted">

                  Average unit cost

                </p>

                <strong className="text-xl">

                  {rate(x.rate)} / {x.unit}

                </strong>

              </div>

              <div>

                <p className="text-app-muted">

                  Inventory value

                </p>

                <strong className="text-xl">

                  {usd(x.value)}

                </strong>

              </div>

            </div>

            <p>

              Recorded purchases{' '}

              {usd(

                buys.reduce(

                  (v, h) => v + (h.cost ?? 0),

                  0

                )

              )}

              {buys.some(h => h.cost == null) &&

                ' · Older purchases unpriced'

              }

            </p>

            {/* STOCK BY LOCATION */}

            <h3 className="font-bold">

              Storage locations

            </h3>

            {!x.stock.length && (

              <p>No stock received yet.</p>

            )}

            {x.stock.map(s => (

              <div
                key={s.place}

                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-app-background p-3"
              >

                <strong>

                  {

                    d.places.find(

                      l => l.id === s.place

                    )?.name

                  }

                </strong>

                <span>

                  {qty(s.qty)} {x.unit}

                </span>

                <span>

                  Alert {s.min ?? 'unset'}

                </span>

                {low(s) && (

                  <span className="font-semibold text-amber-800">

                    Low stock

                  </span>

                )}

              </div>

            ))}

            {/* MATERIAL ACTIONS */}

            <div className="flex flex-wrap gap-2">

              {Object.entries(actions)

                .filter(

                  ([k]) =>

                    k !== 'opening' ||

                    x.value == null

                )

                .map(([k, v]) => (

                  <button
                    key={k}

                    className={

                      k === 'receive'

                        ? blue

                        : btn

                    }

                    onClick={() => open(id, k)}
                  >

                    {v}

                  </button>

                ))}

            </div>

          </div>

          <h3 className="text-lg font-bold">

            Purchase and usage history

          </h3>

          <Activity entries={entries} />

        </>

      )}

      {/* ==================================
          MATERIAL EDITOR
      ================================== */}

      {d && a && (

        <form
          key={a + id}

          className={box}

          onSubmit={save}

          onChange={() => {

            token.current = ''

            fail('')

          }}
        >

          <fieldset
            disabled={busy}

            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >

            <legend className="mb-3 text-lg font-bold">

              {

                actions[a] ??

                'Material and first purchase'

              }

            </legend>

            {/* GENERAL INFORMATION */}

            {(a === 'add' || a === 'edit') && (

              <>

                <label>

                  Material name

                  <input
                    className={field}
                    name="name"
                    required
                    defaultValue={x?.name}
                    maxLength={160}
                  />

                </label>

                <label>

                  Usage unit

                  <select
                    className={field}

                    value={unit}

                    disabled={!!x?.stock.length}

                    onChange={e => {

                      setUnit(e.target.value)

                      from(e.target.value)

                    }}
                  >

                    {[

                      ...new Set([
                        ...units,
                        unit
                      ])

                    ].map(v => (

                      <option key={v}>

                        {v}

                      </option>

                    ))}

                  </select>

                </label>

                <label className="sm:col-span-2">

                  Description

                  <input
                    className={field}
                    name="description"

                    defaultValue={
                      x?.description ?? ''
                    }
                  />

                </label>

              </>

            )}

            {/* STORAGE LOCATION */}

            {a !== 'edit' && a !== 'opening' && (

              <label>

                Storage location

                <select
                  className={field}
                  value={place}
                  required

                  onChange={e =>

                    pick(e.target.value)

                  }
                >

                  <option value="">

                    Select location

                  </option>

                  {d.places

                    .filter(l =>

                      l.active ||

                      a === 'move' ||

                      a === 'count'

                    )

                    .map(l => (

                      <option
                        key={l.id}
                        value={l.id}
                      >

                        {l.name}

                        {!l.active && ' (inactive)'}

                      </option>

                    ))}

                </select>

                {place && (

                  <span className="text-app-muted">

                    On hand · {qty(onHand)} {unit}

                  </span>

                )}

                {!d.places.some(l => l.active) && (

                  <span className="text-amber-800">

                    Add a location in Equipment Box.

                  </span>

                )}

              </label>

            )}

            {/* ==============================
                PURCHASE AND RESTOCKING
            ============================== */}

            {purchase && (

              <>

                <label>

                  Containers purchased

                  <input
                    className={field}
                    name="packs"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={packs}

                    onChange={e =>
                      num(e.target.value)
                    }
                  />

                </label>

                <label>

                  Size per container

                  <input
                    className={field}
                    name="size"
                    type="number"
                    min=".001"
                    step=".001"
                    required
                    value={size}

                    onChange={e =>
                      setSize(e.target.value)
                    }
                  />

                </label>

                <label>

                  Purchase unit

                  <select
                    className={field}
                    value={source}

                    onChange={e =>

                      from(e.target.value)

                    }
                  >

                    {Object.keys(group).map(k => (

                      <option key={k}>

                        {k}

                      </option>

                    ))}

                  </select>

                </label>

                <label>

                  Price per container ($)

                  <input
                    className={field}
                    name="price"
                    type="number"
                    min="0"
                    step=".01"
                    required
                    value={price}

                    onChange={e =>

                      pay(e.target.value)

                    }
                  />

                </label>

                <label>

                  Low-stock level ({unit})

                  <input
                    className={field}
                    type="number"
                    name="min"
                    min="0"
                    step=".001"
                    placeholder="Optional"
                  />

                </label>

                {/* LIVE PURCHASE CALCULATIONS */}

                {received > 0 && price !== '' && (

                  <div className="grid gap-4 rounded-xl bg-brand-primary p-4 text-white sm:col-span-2 sm:grid-cols-3">

                    <div>

                      <p className="text-sm">

                        Quantity received

                      </p>

                      <strong className="text-xl">

                        {qty(received)} {unit}

                      </strong>

                    </div>

                    <div>

                      <p className="text-sm">

                        Purchase total

                      </p>

                      <strong className="text-xl">

                        {usd(cost)}

                      </strong>

                    </div>

                    <div>

                      <p className="text-sm">

                        Purchase unit cost

                      </p>

                      <strong className="text-xl">

                        {rate(cost / received)}

                        {' / '}

                        {unit}

                      </strong>

                    </div>

                  </div>

                )}

              </>

            )}

            {/* EXISTING INVENTORY VALUATION */}

            {a === 'opening' && (

              <label className="sm:col-span-2">

                Total value of all{' '}

                {qty(x?.total ?? 0)} {unit}

                {' '}across all locations ($)

                <input
                  className={field}
                  name="price"
                  type="number"
                  min="0"
                  step=".01"
                  required
                />

              </label>

            )}

            {/* INVENTORY QUANTITY */}

            {[
              'count',
              'use',
              'move',
              'minimum'
            ].includes(a) && (

              <label>

                {

                  a === 'count'

                    ? 'Actual count'

                    : a === 'minimum'

                      ? 'Alert at or below'

                      : 'Quantity'

                }

                {' '}({unit})

                <input
                  className={field}
                  name="qty"
                  type="number"

                  min={

                    a === 'use' ||
                    a === 'move'

                      ? 0.001

                      : 0

                  }

                  step=".001"
                  required
                />

              </label>

            )}

            {/* TRANSFER DESTINATION */}

            {a === 'move' && (

              <label>

                Destination

                <select
                  className={field}
                  name="to"
                  required
                  key={place}
                >

                  <option value="">

                    Select destination

                  </option>

                  {d.places

                    .filter(l =>

                      l.active && l.id !== place

                    )

                    .map(l => (

                      <option
                        key={l.id}
                        value={l.id}
                      >

                        {l.name}

                      </option>

                    ))}

                </select>

              </label>

            )}

            {/* JOB MATERIAL USAGE */}

            {a === 'use' && (

              <label>

                Job

                <select
                  className={field}
                  name="job"
                  required
                >

                  <option value="">

                    Select job

                  </option>

                  {d.jobs

                    .filter(j => !j.cancelled)

                    .map(j => (

                      <option
                        key={j.id}
                        value={j.id}
                      >

                        {j.label}

                      </option>

                    ))}

                </select>

                <span className="text-app-muted">

                  Current cost ·{' '}

                  {rate(x?.rate ?? null)}

                  {' / '}

                  {unit}

                </span>

              </label>

            )}

            {/* NOTES */}

            {a !== 'edit' && a !== 'opening' && (

              <label className="sm:col-span-2">

                {

                  a === 'count'

                    ? 'Correction reason'

                    : 'Note (optional)'

                }

                <input
                  className={field}
                  name="note"
                  maxLength={500}
                  required={a === 'count'}
                />

              </label>

            )}

            <button className={blue}>

              {

                busy

                  ? 'Saving...'

                  : a === 'add'

                    ? 'Save material and purchase'

                    : 'Save'

              }

            </button>

          </fieldset>

        </form>

      )}

    </section>

  )

}