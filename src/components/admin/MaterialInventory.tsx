import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode
} from 'react'

import {
  ArrowLeft,
  ArrowDownUp,
  CheckCircle2,
  Droplets,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  Warehouse
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==================================================
// 49.8O.2.3 - SHARED MATERIAL INVENTORY
// SQL 054 - UNIT CONVERSION AND PARTIAL REFILLS
// ==================================================

type Item = {
  id: string
  name: string
  description: string | null
  unit: string | null
  warehouse_unit: string | null
  employee_unit: string | null
  rate: number | null
  version: string
  employee_capacity: number | null
}

type Stock = {
  item: string
  place: string | null
  employee: string | null
  qty: number
  min: number | null
  capacity: number | null
  percentage: number | null
}

type Place = {
  id: string
  name: string
  active: boolean
}

type Employee = {
  id: string
  number: number | string
  name: string
  status: string
}

type Job = {
  id: string
  label: string
  cancelled?: boolean
  total?: number
  lines?: number | null
  missing?: number | null
}

type Entry = {
  id: string
  item: string
  name: string
  unit: string
  place: string
  dest: string | null
  employee: string | null
  destination_employee: string | null
  action: string
  qty: number
  balance: number
  destination_balance: number | null
  job: string | null
  number: string | number | null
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
  company: string
  role: 'admin' | 'employee'
  employee: string | null
  items: Item[]
  stock: Stock[]
  places: Place[]
  employees: Employee[]
  jobs: Job[]
  history: Entry[]
}

type Action =
  | 'add'
  | 'edit'
  | 'receive'
  | 'opening'
  | 'configure'
  | 'capacity'
  | 'minimum'
  | 'count'
  | 'move'
  | 'refill'
  | 'level'
  | 'return'
  | 'use'

type Draft = {
  action: Action
  item: string
  name: string
  description: string
  unit: string
  warehouseUnit: string
  source: string
  place: string
  employee: string
  destination: string
  job: string
  quantity: string
  refill: string
  note: string
  packs: string
  size: string
  price: string
  minimum: string
  container: string
}

type Props = {
  company: string
  lock?: (value: boolean) => void
}

// ==================================================
// STYLING
// ==================================================

const card =
  'min-w-0 rounded-xl border border-app-border bg-white p-4'

const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-semibold disabled:opacity-50'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

const field =
  'mt-1 block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

const muted =
  'text-sm text-app-muted'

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

const baseUnits = [
  'fl oz',
  'g',
  'kg',
  'lb',
  'oz wt',
  'each',
  'roll',
  'pair',
  'sheet',
  'pad',
  'bottle'
]

const titles: Record<Action, string> = {
  add: 'Add Material',
  edit: 'Edit Material',
  receive: 'Receive Stock',
  opening: 'Value Existing Stock',
  configure: 'Default Employee Bottle',
  capacity: 'Set Full Level',
  minimum: 'Low Stock Warning',
  count: 'Correct Stock Count',
  move: 'Transfer Stock',
  refill: 'Refill Bottle',
  level: 'Update Bottle Level',
  return: 'Return Material',
  use: 'Record Job Usage'
}

// ==================================================
// AUTOMATIC MEASUREMENT CONVERSIONS
// ==================================================

function convert(
  value: number,
  from: string,
  to: string
): number {

  if (from === to) return value

  if (from in volume && to in volume) {

    return value * volume[from] / volume[to]

  }

  if (from in weight && to in weight) {

    return value * weight[from] / weight[to]

  }

  throw new Error('Incompatible measurement units.')

}

function compatibleUnits(unit: string): string[] {

  if (unit in volume) {

    return Object.keys(volume)

  }

  if (unit in weight) {

    return Object.keys(weight)

  }

  return [unit]

}

const round = (value: number) =>

  Math.round(value * 1000) / 1000

const amount = (value: number) =>

  Number(value).toLocaleString('en-US', {

    maximumFractionDigits: 6

  })

const money = (value: number | null) =>

  value == null

    ? 'Unpriced'

    : value.toLocaleString('en-US', {

        style: 'currency',

        currency: 'USD'

      })

const rate = (value: number | null) =>

  value == null

    ? 'Unpriced'

    : '$' + value.toLocaleString('en-US', {

        minimumFractionDigits: 2,

        maximumFractionDigits: 8

      })

const nullable = (value: string) =>

  value.trim() || null

const formatDate = (value: string) =>

  new Date(value).toLocaleString('en-US', {

    timeZone: companyConfig.settings.timezone,

    month: 'short',

    day: 'numeric',

    hour: 'numeric',

    minute: '2-digit'

  })

// ==================================================
// DATABASE
// ==================================================

async function request(
  company: string,
  action: string,
  payload: Record<string, unknown> = {}
) {

  const { data, error } = await supabase.rpc(

    'materials_052',

    {

      c: company,

      a: action,

      p: payload

    }

  )

  if (error) {

    throw new Error(error.message)

  }

  if (!data || data.company !== company) {

    throw new Error(
      'Material inventory verification failed.'
    )

  }

  return data

}

// ==================================================
// SHARED FORM FIELD
// ==================================================

function Field({
  label,
  children
}: {
  label: string
  children: ReactNode
}) {

  return (

    <label className="block min-w-0">

      <span className="text-sm font-semibold">

        {label}

      </span>

      {children}

    </label>

  )

}

// ==================================================
// SHARED INVENTORY LEVEL
// ==================================================

function MaterialLevel({
  quantity,
  capacity,
  baseUnit,
  displayUnit,
  minimum
}: {
  quantity: number
  capacity: number | null
  baseUnit: string
  displayUnit: string
  minimum?: number | null
}) {

  const displayed = convert(

    quantity,

    baseUnit,

    displayUnit

  )

  const displayedCapacity =

    capacity == null

      ? null

      : convert(
          capacity,
          baseUnit,
          displayUnit
        )

  const percent =

    capacity != null && capacity > 0

      ? Math.min(
          100,
          Math.max(
            0,
            quantity / capacity * 100
          )
        )

      : null

  const low =

    quantity === 0 ||

    (
      minimum != null &&
      quantity <= minimum
    ) ||

    (
      percent != null &&
      percent <= 25
    )

  return (

    <div className="space-y-2">

      <div className="flex items-end justify-between gap-2">

        <div>

          <div className="text-2xl font-bold tabular-nums">

            {amount(displayed)} {displayUnit}

          </div>

          {displayedCapacity != null && (

            <p className={muted}>

              Capacity:
              {' '}
              {amount(displayedCapacity)}
              {' '}
              {displayUnit}

            </p>

          )}

          {displayUnit !== baseUnit && (

            <p className={muted}>

              {amount(quantity)} {baseUnit}

            </p>

          )}

        </div>

        {percent != null && (

          <span className="text-sm font-semibold">

            {Math.round(percent)}%

          </span>

        )}

      </div>

      {percent != null ? (

        <>

          <div
            role="progressbar"
            aria-label="Inventory remaining"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            className="h-3 overflow-hidden rounded-full bg-slate-100"
          >

            <div

              className={`
                h-full rounded-full transition-all

                ${
                  quantity === 0

                    ? 'bg-red-500'

                    : low

                      ? 'bg-amber-500'

                      : 'bg-[#087C8C]'
                }
              `}

              style={{

                width: `${percent}%`

              }}

            />

          </div>

          <div className="flex justify-between text-xs text-app-muted">

            <span>Empty</span>

            <span>

              {
                quantity > (capacity ?? 0)

                  ? 'Above target'

                  : 'Full'
              }

            </span>

          </div>

        </>

      ) : (

        <p className="text-xs text-app-muted">

          Set a full-stock level to enable
          the inventory indicator.

        </p>

      )}

      {low && (

        <span className="inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">

          {quantity === 0 ? 'Empty' : 'Running low'}

        </span>

      )}

    </div>

  )

}

// ==================================================
// SHARED QUANTITY SLIDER
// ==================================================

function QuantitySlider({
  value,
  maximum,
  unit,
  onChange,
  label
}: {
  value: number
  maximum: number
  unit: string
  onChange: (value: number) => void
  label: string
}) {

  return (

    <div className="space-y-3 rounded-xl bg-slate-50 p-4">

      <div className="text-center">

        <p className={muted}>

          {label}

        </p>

        <p className="text-3xl font-bold tabular-nums">

          {amount(value)} {unit}

        </p>

      </div>

      <input
        type="range"
        aria-label={label}
        min={0}
        max={maximum}
        step={0.001}
        disabled={maximum <= 0}
        value={
          Math.min(
            maximum,
            Math.max(0, value)
          )
        }
        onChange={event =>

          onChange(
            round(Number(event.target.value))
          )

        }
        className="h-9 w-full cursor-pointer accent-[#087C8C]"
      />

      <div className="flex justify-between text-xs text-app-muted">

        <span>0 {unit}</span>

        <span>

          {amount(maximum)} {unit}

        </span>

      </div>

      <Field label={`Exact amount (${unit})`}>

        <input
          type="number"
          min={0}
          max={maximum}
          step={0.001}
          className={field}
          value={value}
          onChange={event =>

            onChange(

              round(

                Math.min(

                  maximum,

                  Math.max(
                    0,
                    Number(event.target.value)
                  )

                )

              )

            )

          }
        />

      </Field>

    </div>

  )

}

// ==================================================
// MATERIAL INVENTORY COMPONENT
// ==================================================

export function MaterialInventory({
  company,
  lock
}: Props) {

  const [data, setData] =
    useState<Data | null>(null)

  const [selected, setSelected] =
    useState('')

  const [search, setSearch] =
    useState('')

  const [draft, setDraft] =
    useState<Draft | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [busy, setBusy] =
    useState(false)

  const [error, setError] =
    useState('')

  const [notice, setNotice] =
    useState('')

  const [showHistory, setShowHistory] =
    useState(false)

  const [showCosts, setShowCosts] =
    useState(false)

  const transactionToken = useRef('')

  const saving = useRef(false)

  // ================================================
  // LOAD LIVE INVENTORY
  // ================================================

  const refresh = useCallback(async () => {

    setLoading(true)

    setError('')

    try {

      const response = await request(

        company,

        'read'

      )

      setData(response as Data)

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to load material inventory.'

      )

    } finally {

      setLoading(false)

    }

  }, [company])

  useEffect(() => {

    void refresh()

  }, [refresh])

  const admin = data?.role === 'admin'

  const places =

    data?.places.filter(
      place => place.active
    ) ?? []

  const rows = (

    data?.items ?? []

  ).map(material => {

    const stock = data?.stock.filter(

      row => row.item === material.id

    ) ?? []

    const warehouse = stock.reduce(

      (total, row) =>

        total + (
          row.place ? row.qty : 0
        ),

      0

    )

    const held = stock.reduce(

      (total, row) =>

        total + (
          row.employee ? row.qty : 0
        ),

      0

    )

    return {

      ...material,

      stock,

      warehouse,

      held,

      total: warehouse + held,

      displayUnit:

        material.warehouse_unit ||

        material.unit ||

        'each'

    }

  })

  const item = rows.find(

    row => row.id === selected

  )

  const editingItem = rows.find(

    row => row.id === draft?.item

  )

  const employeeStock = editingItem?.stock.find(

    row => row.employee === draft?.employee

      && Boolean(draft?.employee)

  )

  const warehouseStock = editingItem?.stock.find(

    row => row.place === draft?.place

      && Boolean(draft?.place)

  )

  const selectedStock = draft?.employee

    ? employeeStock

    : warehouseStock

  const capacity = employeeStock?.capacity ?? 0

  const heldBalance = employeeStock?.qty ?? 0

  const remainingSpace = Math.max(

    0,

    round(capacity - heldBalance)

  )

  const maximumRefill = Math.max(

    0,

    Math.min(

      remainingSpace,

      warehouseStock?.qty ?? 0

    )

  )

  const refillAmount = draft?.refill

    ? Number(draft.refill)

    : maximumRefill

  const validRefill =

    Boolean(employeeStock) &&

    Boolean(draft?.place) &&

    refillAmount > 0 &&

    refillAmount <= maximumRefill

  const quantityUnit = draft &&

    !draft.employee &&

    [
      'capacity',
      'minimum',
      'count',
      'move'
    ].includes(draft.action)

      ? draft.warehouseUnit

      : draft?.unit ?? 'each'

  const received = draft

    ? convert(

        Number(draft.packs) *
        Number(draft.size),

        draft.source,

        draft.unit

      )

    : 0

  const purchaseTotal = draft

    ? Number(draft.packs) *
      Number(draft.price)

    : 0

  const inventoryValue = rows.reduce(

    (total, row) =>

      total + row.total * (row.rate ?? 0),

    0

  )

  const jobCost = data?.jobs.reduce(

    (total, row) =>

      total + (row.total ?? 0),

    0

  ) ?? 0

  const unpriced = rows.filter(

    row => row.total > 0 && row.rate == null

  ).length

  // ================================================
  // OPEN ACTION FORM
  // ================================================

  function open(
    action: Action,
    material?: Item,
    stock?: Stock
  ) {

    const unit = material?.unit || 'fl oz'

    const warehouseUnit =

      material?.warehouse_unit ||

      (
        unit === 'fl oz'
          ? 'US gal'
          : unit
      )

    const employee =

      stock?.employee ||

      (
        !admin
          ? data?.employee
          : null
      ) ||

      ''

    const possiblePlaces =

      action === 'refill' && material

        ? places.filter(place =>

            data?.stock.some(

              s =>

                s.item === material.id &&

                s.place === place.id &&

                s.qty > 0

            )

          )

        : places

    const place =

      stock?.place ||

      (
        possiblePlaces.length === 1
          ? possiblePlaces[0].id
          : ''
      )

    let initial = 1

    if (
      action === 'count' ||
      action === 'level' ||
      action === 'return'
    ) {

      initial = stock?.qty ?? 0

    }

    if (action === 'minimum') {

      initial = stock?.min ?? 0

    }

    if (action === 'capacity') {

      initial =

        stock?.capacity ??

        (
          stock?.employee

            ? material?.employee_capacity ?? 1

            : stock?.qty || convert(
                1,
                warehouseUnit,
                unit
              )
        )

    }

    if (action === 'configure') {

      initial =

        material?.employee_capacity ??

        (
          unit === 'fl oz'
            ? 16
            : 1
        )

    }

    if (action === 'use') {

      initial = Math.min(

        1,

        stock?.qty ?? 1

      )

    }

    if (action === 'move') {

      initial = Math.min(

        stock?.qty ?? 0,

        convert(1, warehouseUnit, unit)

      )

    }

    if (

      !employee &&

      [
        'capacity',
        'minimum',
        'count',
        'move'
      ].includes(action)

    ) {

      initial = convert(

        initial,

        unit,

        warehouseUnit

      )

    }

    transactionToken.current =
      crypto.randomUUID()

    setError('')

    setNotice('')

    setDraft({

      action,

      item: material?.id ?? '',

      name: material?.name ?? '',

      description: material?.description ?? '',

      unit,

      warehouseUnit,

      source: warehouseUnit,

      place,

      employee,

      destination: '',

      job: '',

      quantity: String(

        Number(initial.toFixed(9))

      ),

      refill: '',

      note: '',

      packs: '1',

      size: '1',

      price: '',

      minimum: '',

      container:

        material?.employee_capacity == null

          ? ''

          : String(
              material.employee_capacity
            )

    })

    lock?.(true)

  }

  function close() {

    setDraft(null)

    setError('')

    lock?.(false)

  }

  function change(
    key: Exclude<keyof Draft, 'action'>,
    value: string
  ) {

    setDraft(previous =>

      previous

        ? {

            ...previous,

            [key]: value,

            ...(
              key === 'employee' ||
              key === 'place'

                ? { refill: '' }

                : {}
            )

          }

        : previous

    )

  }

  // ================================================
  // SAVE TRANSACTION
  // ================================================

  async function save(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (!draft || saving.current) return

    if (
      draft.action === 'refill' &&
      !validRefill
    ) {

      setError(
        'Select a valid refill amount and location.'
      )

      return

    }

    if (

      draft.action === 'level' &&

      !admin &&

      Number(draft.quantity) > heldBalance

    ) {

      setError(
        'Use Refill Bottle to increase your stock.'
      )

      return

    }

    saving.current = true

    setBusy(true)

    setError('')

    try {

      const baseQuantity = round(

        convert(

          Number(draft.quantity),

          quantityUnit,

          draft.unit

        )

      )

      const minimum =

        draft.minimum.trim()

          ? round(

              convert(

                Number(draft.minimum),

                draft.warehouseUnit,

                draft.unit

              )

            )

          : null

      const payload: Record<string, unknown> = {

        item: nullable(draft.item),

        name: nullable(draft.name),

        description: nullable(draft.description),

        unit: draft.unit,

        version: editingItem?.version,

        place: nullable(draft.place),

        employee: nullable(draft.employee),

        to: nullable(draft.destination),

        job: nullable(draft.job),

        qty: baseQuantity,

        note: nullable(draft.note),

        packs: Number(draft.packs),

        size: Number(draft.size),

        source: draft.source,

        price: nullable(draft.price),

        min: minimum,

        expected: selectedStock?.qty ?? 0,

        expectedTotal: editingItem?.total ?? 0,

        token: transactionToken.current

      }

      if (

        draft.action === 'add' ||

        draft.action === 'edit'

      ) {

        payload.warehouse_unit =
          draft.warehouseUnit

        payload.employee_capacity =
          nullable(draft.container)

      }

      if (draft.action === 'refill') {

        payload.refill_qty =
          round(refillAmount)

        payload.refill_unit =
          draft.unit

        payload.expected_employee_qty =
          heldBalance

      }

      const result = await request(

        company,

        draft.action,

        payload

      )

      if (!result.saved && !result.duplicate) {

        throw new Error(
          'Transaction was not confirmed.'
        )

      }

      setNotice(

        result.duplicate

          ? 'Transaction already recorded.'

          : draft.action === 'refill'

            ? `${amount(refillAmount)} ${draft.unit} transferred to the employee container.`

            : `${titles[draft.action]} completed.`

      )

      setDraft(null)

      lock?.(false)

      await refresh()

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to save material transaction.'

      )

    } finally {

      saving.current = false

      setBusy(false)

    }

  }

  // ================================================
  // DISPLAY HELPERS
  // ================================================

  function employeeName(id: string | null) {

    const employee = data?.employees.find(

      e => e.id === id

    )

    return employee

      ? `#${employee.number} ${employee.name}`

      : 'Employee'

  }

  function placeName(id: string | null) {

    return data?.places.find(

      p => p.id === id

    )?.name ?? 'Storage'

  }

  function historyLabel(entry: Entry) {

    if (
      entry.action === 'move' &&
      entry.destination_employee
    ) {

      return 'Bottle refill'

    }

    if (
      entry.action === 'move' &&
      entry.employee
    ) {

      return 'Material return'

    }

    const labels: Record<string, string> = {

      assign: 'Container assigned',

      unassign: 'Assignment removed',

      receive: 'Stock received',

      opening: 'Opening valuation',

      count: 'Inventory correction',

      minimum: 'Low stock warning updated',

      move: 'Stock transferred',

      use: 'Job material usage'

    }

    return labels[entry.action] ?? entry.action

  }

  const history = (

    data?.history ?? []

  ).filter(

    entry =>

      !selected ||

      entry.item === selected

  )

  const action = draft?.action

  const catalogForm =

    action === 'add' ||

    action === 'edit'

  const purchase =

    action === 'add' ||

    action === 'receive'

  const quantityForm =

    action === 'count' ||

    action === 'minimum' ||

    action === 'configure' ||

    action === 'capacity' ||

    action === 'move' ||

    action === 'return' ||

    action === 'use'

  const requiresPlace =

    purchase ||

    action === 'refill' ||

    action === 'return' ||

    action === 'move' ||

    (

      (
        action === 'count' ||
        action === 'minimum' ||
        action === 'capacity' ||
        action === 'use'
      ) &&

      !draft?.employee

    )

  const employeeOptions = (

    data?.employees ?? []

  ).filter(employee =>

    employee.status === 'active' &&

    editingItem?.stock.some(

      stock =>
        stock.employee === employee.id

    )

  )

  // ================================================
  // PAGE
  // ================================================

  return (

    <section className="min-w-0 space-y-4">

      <div className="flex flex-wrap items-center gap-2">

        {(item || draft) && (

          <button

            type="button"

            className={button}

            disabled={busy}

            onClick={() => {

              if (draft) {

                close()

              } else {

                setSelected('')

              }

            }}

          >

            <ArrowLeft size={17} />

            Back

          </button>

        )}

        <div className="mr-auto">

          <h2 className="text-xl font-bold">

            {
              draft

                ? titles[draft.action]

                : item

                  ? item.name

                  : admin

                    ? 'Materials'

                    : 'My Materials'
            }

          </h2>

          {!draft && (

            <p className={muted}>

              {admin

                ? 'Manage stock and employee materials.'

                : 'Manage your assigned supplies.'}

            </p>

          )}

        </div>

        {!draft && (

          <button

            type="button"

            className={button}

            disabled={loading}

            onClick={() => void refresh()}

          >

            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />

            Refresh

          </button>

        )}

        {admin && !item && !draft && (

          <button

            type="button"

            className={primary}

            disabled={!data}

            onClick={() => open('add')}

          >

            <Plus size={17} />

            Add Material

          </button>

        )}

      </div>

      {error && (

        <p
          role="alert"
          className="rounded-lg bg-red-50 p-4 text-sm text-red-800"
        >

          {error}

        </p>

      )}

      {notice && (

        <div
          role="status"
          className="flex items-center gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800"
        >

          <CheckCircle2 size={18} />

          {notice}

        </div>

      )}

      {loading && !data && (

        <div className={card}>

          Loading inventory...

        </div>

      )}

      {/* ============================================
          TRANSACTION FORM
      ============================================ */}

      {draft && data && (

        <form
          className={`${card} space-y-5`}
          onSubmit={save}
        >

          {catalogForm && (

            <>

              <Field label="Material name">

                <input
                  required
                  className={field}
                  value={draft.name}
                  onChange={e =>
                    change('name', e.target.value)
                  }
                />

              </Field>

              <Field label="Description">

                <textarea
                  rows={2}
                  className={field}
                  value={draft.description}
                  onChange={e =>
                    change(
                      'description',
                      e.target.value
                    )
                  }
                />

              </Field>

              <Field label="Usage and employee measurement">

                <select

                  className={field}

                  value={draft.unit}

                  disabled={

                    action === 'edit' &&

                    Boolean(editingItem?.stock.length)

                  }

                  onChange={event => {

                    const unit = event.target.value

                    setDraft(previous =>

                      previous

                        ? {

                            ...previous,

                            unit,

                            warehouseUnit:

                              unit === 'fl oz'

                                ? 'US gal'

                                : unit,

                            source:

                              unit === 'fl oz'

                                ? 'US gal'

                                : unit

                          }

                        : previous

                    )

                  }}

                >

                  {Array.from(

                    new Set([

                      ...baseUnits,

                      draft.unit

                    ])

                  ).map(unit => (

                    <option key={unit} value={unit}>

                      {unit}

                    </option>

                  ))}

                </select>

              </Field>

              <Field label="Warehouse display unit">

                <select
                  required
                  className={field}
                  value={draft.warehouseUnit}
                  onChange={e =>
                    change(
                      'warehouseUnit',
                      e.target.value
                    )
                  }
                >

                  {compatibleUnits(draft.unit).map(

                    unit => (

                      <option
                        key={unit}
                        value={unit}
                      >

                        {unit}

                      </option>

                    )

                  )}

                </select>

              </Field>

              <Field
                label={`Standard employee container (${draft.unit})`}
              >

                <input
                  type="number"
                  min={0.001}
                  step={0.001}
                  placeholder="Example: 16"
                  className={field}
                  value={draft.container}
                  onChange={e =>
                    change('container', e.target.value)
                  }
                />

              </Field>

            </>

          )}

          {/* EMPLOYEE SELECTION */}

          {admin && action === 'refill' && (

            <Field label="Employee">

              <select
                required
                className={field}
                value={draft.employee}
                onChange={e =>
                  change('employee', e.target.value)
                }
              >

                <option value="">

                  Select assigned employee

                </option>

                {employeeOptions.map(employee => (

                  <option
                    key={employee.id}
                    value={employee.id}
                  >

                    #{employee.number} {employee.name}

                  </option>

                ))}

              </select>

              {!employeeOptions.length && (

                <p className="mt-2 text-sm text-amber-700">

                  Assign a container using
                  Assignments & Kits first.

                </p>

              )}

            </Field>

          )}

          {/* STORAGE SELECTION */}

          {requiresPlace && (

            <Field
              label={
                action === 'refill'
                  ? 'Refill from'
                  : action === 'return'
                    ? 'Return to'
                    : 'Storage location'
              }
            >

              <select
                required
                className={field}
                value={draft.place}
                onChange={e =>
                  change('place', e.target.value)
                }
              >

                <option value="">

                  Select location

                </option>

                {(data.places ?? [])

                  .filter(place =>

                    place.active ||

                    place.id === draft.place

                  )

                  .map(place => {

                    const stock =
                      editingItem?.stock.find(

                        s => s.place === place.id

                      )

                    const available = convert(

                      stock?.qty ?? 0,

                      draft.unit,

                      draft.warehouseUnit

                    )

                    return (

                      <option
                        key={place.id}
                        value={place.id}
                      >

                        {place.name}

                        {editingItem &&

                          ` · ${amount(available)} ${draft.warehouseUnit}`}

                      </option>

                    )

                  })}

              </select>

            </Field>

          )}

          {/* PURCHASE DETAILS */}

          {purchase && (

            <>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <Field label="Number of packages">

                  <input
                    required
                    type="number"
                    min={1}
                    step={1}
                    className={field}
                    value={draft.packs}
                    onChange={e =>
                      change('packs', e.target.value)
                    }
                  />

                </Field>

                <Field label="Size per package">

                  <input
                    required
                    type="number"
                    min={0.001}
                    step={0.001}
                    className={field}
                    value={draft.size}
                    onChange={e =>
                      change('size', e.target.value)
                    }
                  />

                </Field>

                <Field label="Purchase measurement">

                  <select
                    className={field}
                    value={draft.source}
                    onChange={e =>
                      change('source', e.target.value)
                    }
                  >

                    {compatibleUnits(draft.unit).map(

                      unit => (

                        <option
                          key={unit}
                          value={unit}
                        >

                          {unit}

                        </option>

                      )

                    )}

                  </select>

                </Field>

                <Field label="Purchase price per package ($)">

                  <input
                    required
                    type="number"
                    min={0}
                    step={0.01}
                    className={field}
                    value={draft.price}
                    onChange={e =>
                      change('price', e.target.value)
                    }
                  />

                </Field>

              </div>

              <Field
                label={`Low stock warning (${draft.warehouseUnit})`}
              >

                <input
                  type="number"
                  min={0}
                  step="any"
                  className={field}
                  value={draft.minimum}
                  onChange={e =>
                    change('minimum', e.target.value)
                  }
                />

              </Field>

              <div className="space-y-3 rounded-xl bg-slate-50 p-4">

                <div className="flex justify-between gap-2">

                  <span className={muted}>

                    Warehouse quantity received

                  </span>

                  <strong>

                    {amount(

                      convert(

                        received,

                        draft.unit,

                        draft.warehouseUnit

                      )

                    )}

                    {' '}

                    {draft.warehouseUnit}

                  </strong>

                </div>

                <div className="flex justify-between gap-2">

                  <span className={muted}>

                    Inventory measurement

                  </span>

                  <strong>

                    {amount(received)} {draft.unit}

                  </strong>

                </div>

                <div className="flex justify-between gap-2">

                  <span className={muted}>

                    Total purchase price

                  </span>

                  <strong>

                    {money(purchaseTotal)}

                  </strong>

                </div>

                <div className="flex justify-between gap-2">

                  <span className={muted}>

                    Purchase cost per {draft.unit}

                  </span>

                  <strong>

                    {

                      received > 0

                        ? rate(
                            purchaseTotal / received
                          )

                        : '—'

                    }

                  </strong>

                </div>

              </div>

            </>

          )}

          {/* ========================================
              PARTIAL EMPLOYEE REFILL
          ======================================== */}

          {action === 'refill' && (

            <div className="space-y-4">

              <div className={`${card} space-y-3`}>

                <div className="flex items-center gap-2">

                  <Warehouse
                    size={20}
                    className="text-[#087C8C]"
                  />

                  <h3 className="font-bold">

                    Warehouse

                  </h3>

                </div>

                <MaterialLevel

                  quantity={warehouseStock?.qty ?? 0}

                  capacity={
                    warehouseStock?.capacity ?? null
                  }

                  minimum={warehouseStock?.min}

                  baseUnit={draft.unit}

                  displayUnit={draft.warehouseUnit}

                />

              </div>

              <div className={`${card} space-y-3`}>

                <div className="flex items-center gap-2">

                  <Droplets
                    size={20}
                    className="text-[#087C8C]"
                  />

                  <h3 className="font-bold">

                    Employee Bottle

                  </h3>

                </div>

                <MaterialLevel

                  quantity={heldBalance}

                  capacity={capacity || null}

                  baseUnit={draft.unit}

                  displayUnit={draft.unit}

                />

              </div>

              {employeeStock && draft.place && (

                <>

                  <QuantitySlider

                    label="Amount to add"

                    value={refillAmount}

                    maximum={maximumRefill}

                    unit={draft.unit}

                    onChange={value =>

                      change(
                        'refill',
                        String(value)
                      )

                    }

                  />

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

                    {[

                      {
                        label: '¼ Bottle',
                        value: round(capacity / 4)
                      },

                      {
                        label: '½ Bottle',
                        value: round(capacity / 2)
                      },

                      {
                        label: '¾ Bottle',
                        value: round(capacity * 0.75)
                      },

                      {
                        label: 'Fill to Full',
                        value: remainingSpace
                      }

                    ].map(preset => (

                      <button

                        key={preset.label}

                        type="button"

                        disabled={

                          preset.value <= 0 ||

                          preset.value > maximumRefill

                        }

                        className={

                          refillAmount === preset.value

                            ? primary

                            : button

                        }

                        onClick={() =>

                          change(

                            'refill',

                            String(preset.value)

                          )

                        }

                      >

                        {preset.label}

                      </button>

                    ))}

                  </div>

                  <div className="space-y-4 rounded-xl bg-slate-50 p-4">

                    <div className="flex justify-between gap-2">

                      <span className={muted}>

                        Amount transferred

                      </span>

                      <strong>

                        {amount(refillAmount)}

                        {' '}

                        {draft.unit}

                      </strong>

                    </div>

                    <div className="flex justify-between gap-2">

                      <span className={muted}>

                        Warehouse after refill

                      </span>

                      <strong>

                        {amount(

                          convert(

                            Math.max(

                              0,

                              (
                                warehouseStock?.qty ?? 0
                              ) - refillAmount

                            ),

                            draft.unit,

                            draft.warehouseUnit

                          )

                        )}

                        {' '}

                        {draft.warehouseUnit}

                      </strong>

                    </div>

                    <div className="border-t border-app-border pt-3">

                      <p className="mb-2 text-sm font-semibold">

                        Employee bottle after refill

                      </p>

                      <MaterialLevel

                        quantity={
                          heldBalance + refillAmount
                        }

                        capacity={capacity}

                        baseUnit={draft.unit}

                        displayUnit={draft.unit}

                      />

                    </div>

                    {admin &&
                      editingItem?.rate != null && (

                        <div className="flex justify-between gap-2">

                          <span className={muted}>

                            Inventory value transferred

                          </span>

                          <strong>

                            {money(

                              refillAmount *
                              editingItem.rate

                            )}

                          </strong>

                        </div>

                      )}

                  </div>

                  <p className={muted}>

                    This transfers material to the
                    employee. Job costs are recorded
                    separately when the material is used.

                  </p>

                </>

              )}

            </div>

          )}

          {/* EXISTING MATERIAL OPERATIONS */}

          {action === 'opening' && (

            <Field label="Total existing inventory value ($)">

              <input
                required
                type="number"
                min={0}
                step={0.01}
                className={field}
                value={draft.price}
                onChange={e =>
                  change('price', e.target.value)
                }
              />

            </Field>

          )}

          {action === 'level' ||

            (

              Boolean(draft.employee) &&

              (
                action === 'use' ||
                action === 'return'
              )

            )

            ? (

              <QuantitySlider

                value={Number(draft.quantity) || 0}

                maximum={

                  action === 'level'

                    ? capacity

                    : heldBalance

                }

                unit={draft.unit}

                label={

                  action === 'level'

                    ? 'Amount remaining'

                    : 'Amount to transfer or use'

                }

                onChange={value =>

                  change(

                    'quantity',

                    String(value)

                  )

                }

              />

            )

            : quantityForm ? (

              <Field
                label={`${titles[draft.action]} (${quantityUnit})`}
              >

                <input

                  required

                  type="number"

                  min={

                    action === 'count' ||

                    action === 'minimum'

                      ? 0

                      : 0.000001

                  }

                  step="any"

                  className={field}

                  value={draft.quantity}

                  onChange={e =>

                    change(

                      'quantity',

                      e.target.value

                    )

                  }

                />

                {quantityUnit !== draft.unit && (

                  <span className={muted}>

                    {amount(

                      convert(

                        Number(draft.quantity),

                        quantityUnit,

                        draft.unit

                      )

                    )}

                    {' '}

                    {draft.unit}

                  </span>

                )}

              </Field>

            ) : null}

          {action === 'move' && (

            <Field label="Transfer to">

              <select
                required
                className={field}
                value={draft.destination}
                onChange={e =>
                  change(
                    'destination',
                    e.target.value
                  )
                }
              >

                <option value="">

                  Select destination

                </option>

                {places
                  .filter(p => p.id !== draft.place)
                  .map(place => (

                    <option
                      key={place.id}
                      value={place.id}
                    >

                      {place.name}

                    </option>

                  ))}

              </select>

            </Field>

          )}

          {action === 'use' && (

            <>

              <Field label="Job">

                <select
                  required
                  className={field}
                  value={draft.job}
                  onChange={e =>
                    change('job', e.target.value)
                  }
                >

                  <option value="">

                    Select job

                  </option>

                  {data.jobs

                    .filter(job => !job.cancelled)

                    .map(job => (

                      <option
                        key={job.id}
                        value={job.id}
                      >

                        {job.label}

                      </option>

                    ))}

                </select>

              </Field>

              {admin && (

                <div className="rounded-xl bg-slate-50 p-4">

                  <p className={muted}>

                    Job material cost

                  </p>

                  <p className="text-2xl font-bold">

                    {
                      editingItem?.rate == null

                        ? 'Unpriced'

                        : money(

                            Number(draft.quantity) *

                            editingItem.rate

                          )
                    }

                  </p>

                </div>

              )}

            </>

          )}

          {!catalogForm &&

            action !== 'configure' &&

            action !== 'capacity' &&

            action !== 'minimum' && (

              <Field

                label={

                  action === 'count' ||

                  (action === 'level' && admin)

                    ? 'Reason for correction'

                    : 'Notes (optional)'

                }

              >

                <textarea

                  rows={2}

                  maxLength={500}

                  required={

                    action === 'count' ||

                    (action === 'level' && admin)

                  }

                  className={field}

                  value={draft.note}

                  onChange={e =>
                    change('note', e.target.value)
                  }

                />

              </Field>

            )}

          <div className="flex flex-wrap gap-2">

            <button

              type="submit"

              className={primary}

              disabled={

                busy ||

                (

                  action === 'refill' &&

                  !validRefill

                )

              }

            >

              {

                busy

                  ? 'Saving...'

                  : action === 'refill'

                    ? `Transfer ${amount(refillAmount)} ${draft.unit}`

                    : titles[draft.action]

              }

            </button>

            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={close}
            >

              Cancel

            </button>

          </div>

        </form>

      )}

      {/* ============================================
          MATERIAL OVERVIEW
      ============================================ */}

      {!draft && !item && data && (

        <>

          {admin && (

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              <div className={card}>

                <p className={muted}>

                  Active materials

                </p>

                <p className="text-3xl font-bold">

                  {rows.length}

                </p>

              </div>

              <div className={card}>

                <p className={muted}>

                  Current inventory value

                </p>

                <p className="text-3xl font-bold">

                  {money(inventoryValue)}

                </p>

                {unpriced > 0 && (

                  <p className="text-xs text-amber-700">

                    {unpriced} unpriced material(s)

                  </p>

                )}

              </div>

              <div className={card}>

                <p className={muted}>

                  Recorded job material costs

                </p>

                <p className="text-3xl font-bold">

                  {money(jobCost)}

                </p>

              </div>

            </div>

          )}

          <div className={`${card} flex items-center gap-2`}>

            <Search
              size={18}
              className="text-app-muted"
            />

            <input

              aria-label="Search materials"

              placeholder="Search materials..."

              className="w-full bg-transparent outline-none"

              value={search}

              onChange={e =>
                setSearch(e.target.value)
              }

            />

          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">

            {rows

              .filter(row =>

                row.name.toLowerCase().includes(

                  search.toLowerCase()

                )

              )

              .map(row => {

                const held = row.stock.find(

                  s =>

                    Boolean(s.employee) &&

                    s.employee === data.employee

                )

                const warehouseRows = row.stock.filter(

                  s => s.place

                )

                const warehouseCapacity =

                  warehouseRows.length > 0 &&

                  warehouseRows.every(

                    s => s.capacity != null

                  )

                    ? warehouseRows.reduce(

                        (total, s) =>
                          total + (s.capacity ?? 0),

                        0

                      )

                    : null

                return (

                  <button

                    key={row.id}

                    type="button"

                    className={`${card} space-y-4 text-left hover:border-[#087C8C]`}

                    onClick={() => {

                      setSelected(row.id)

                      setShowHistory(false)

                    }}

                  >

                    <div className="flex items-center gap-3">

                      <div className="rounded-xl bg-slate-50 p-3 text-[#087C8C]">

                        <Droplets size={24} />

                      </div>

                      <div>

                        <h3 className="font-bold">

                          {row.name}

                        </h3>

                        <p className={muted}>

                          {admin

                            ? `${rate(row.rate)} / ${row.unit}`

                            : 'Assigned material'}

                        </p>

                      </div>

                    </div>

                    <MaterialLevel

                      quantity={

                        admin

                          ? row.warehouse

                          : held?.qty ?? 0

                      }

                      capacity={

                        admin

                          ? warehouseCapacity

                          : held?.capacity ?? null

                      }

                      baseUnit={row.unit ?? 'each'}

                      displayUnit={

                        admin

                          ? row.displayUnit

                          : row.unit ?? 'each'

                      }

                    />

                    {admin && (

                      <div className="flex justify-between gap-2 border-t border-app-border pt-3 text-sm">

                        <span className={muted}>

                          With employees

                        </span>

                        <strong>

                          {amount(row.held)} {row.unit}

                        </strong>

                      </div>

                    )}

                  </button>

                )

              })}

          </div>

          {!rows.length && (

            <div className={card}>

              {admin

                ? 'No materials configured.'

                : 'Management has not assigned any materials to you.'}

            </div>

          )}

        </>

      )}

      {/* ============================================
          INDIVIDUAL MATERIAL
      ============================================ */}

      {!draft && item && data && (

        <>

          <div className={`${card} space-y-4`}>

            {item.description && (

              <p className={muted}>

                {item.description}

              </p>

            )}

            {admin && (

              <>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">

                  <div>

                    <p className={muted}>Warehouse</p>

                    <strong className="text-lg">

                      {amount(

                        convert(

                          item.warehouse,

                          item.unit ?? 'each',

                          item.displayUnit

                        )

                      )}

                      {' '}

                      {item.displayUnit}

                    </strong>

                  </div>

                  <div>

                    <p className={muted}>

                      With employees

                    </p>

                    <strong className="text-lg">

                      {amount(item.held)} {item.unit}

                    </strong>

                  </div>

                  <div>

                    <p className={muted}>

                      Cost per {item.unit}

                    </p>

                    <strong className="text-lg">

                      {rate(item.rate)}

                    </strong>

                  </div>

                  <div>

                    <p className={muted}>

                      Inventory value

                    </p>

                    <strong className="text-lg">

                      {money(

                        item.rate == null

                          ? null

                          : item.total * item.rate

                      )}

                    </strong>

                  </div>

                </div>

                <div className="flex flex-wrap gap-2">

                  <button

                    type="button"

                    className={primary}

                    onClick={() =>
                      open('receive', item)
                    }

                  >

                    <Plus size={17} />

                    Receive Stock

                  </button>

                  <button

                    type="button"

                    className={button}

                    onClick={() =>
                      open('edit', item)
                    }

                  >

                    Edit Material

                  </button>

                  <button

                    type="button"

                    className={button}

                    onClick={() =>
                      open('configure', item)
                    }

                  >

                    Standard Bottle Size

                  </button>

                  {item.rate == null &&
                    item.total > 0 && (

                      <button

                        type="button"

                        className={button}

                        onClick={() =>
                          open('opening', item)
                        }

                      >

                        Value Existing Stock

                      </button>

                    )}

                </div>

              </>

            )}

          </div>

          {/* ========================================
              WAREHOUSE BALANCES
          ======================================== */}

          {admin && (

            <>

              <h3 className="flex items-center gap-2 text-lg font-bold">

                <Warehouse size={20} />

                Storage Inventory

              </h3>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">

                {item.stock

                  .filter(stock => stock.place)

                  .map(stock => (

                    <div

                      key={stock.place}

                      className={`${card} space-y-4`}

                    >

                      <h4 className="font-bold">

                        {placeName(stock.place)}

                      </h4>

                      <MaterialLevel

                        quantity={stock.qty}

                        capacity={stock.capacity}

                        minimum={stock.min}

                        baseUnit={item.unit ?? 'each'}

                        displayUnit={item.displayUnit}

                      />

                      <div className="flex flex-wrap gap-2">

                        <button

                          type="button"

                          className={button}

                          onClick={() =>
                            open('capacity', item, stock)
                          }

                        >

                          Set Full Level

                        </button>

                        <button

                          type="button"

                          className={button}

                          onClick={() =>
                            open('count', item, stock)
                          }

                        >

                          Correct Count

                        </button>

                        <button

                          type="button"

                          className={button}

                          onClick={() =>
                            open('minimum', item, stock)
                          }

                        >

                          Low Stock Warning

                        </button>

                        <button

                          type="button"

                          className={button}

                          disabled={stock.qty <= 0}

                          onClick={() =>
                            open('move', item, stock)
                          }

                        >

                          <ArrowDownUp size={16} />

                          Transfer

                        </button>

                        <button

                          type="button"

                          className={button}

                          disabled={stock.qty <= 0}

                          onClick={() =>
                            open('use', item, stock)
                          }

                        >

                          Job Usage

                        </button>

                      </div>

                    </div>

                  ))}

              </div>

            </>

          )}

          {/* ========================================
              EMPLOYEE CONTAINERS
          ======================================== */}

          <h3 className="flex items-center gap-2 text-lg font-bold">

            <UserRound size={20} />

            {admin
              ? 'Employee Containers'
              : 'My Container'}

          </h3>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">

            {item.stock

              .filter(stock =>

                stock.employee &&

                (

                  admin ||

                  stock.employee === data.employee

                )

              )

              .map(stock => (

                <div

                  key={stock.employee}

                  className={`${card} space-y-4`}

                >

                  <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-slate-50 p-3 text-[#087C8C]">

                      <Droplets size={24} />

                    </div>

                    <strong>

                      {admin

                        ? employeeName(stock.employee)

                        : item.name}

                    </strong>

                  </div>

                  <MaterialLevel

                    quantity={stock.qty}

                    capacity={stock.capacity}

                    baseUnit={item.unit ?? 'each'}

                    displayUnit={item.unit ?? 'each'}

                  />

                  <button

                    type="button"

                    className={`${primary} w-full`}

                    disabled={

                      stock.qty >=
                        (stock.capacity ?? 0)

                    }

                    onClick={() =>

                      open(

                        'refill',

                        item,

                        stock

                      )

                    }

                  >

                    <Droplets size={17} />

                    Refill Bottle

                  </button>

                  <div className="flex flex-wrap gap-2">

                    <button

                      type="button"

                      className={button}

                      onClick={() =>
                        open('level', item, stock)
                      }

                    >

                      Update Level

                    </button>

                    <button

                      type="button"

                      className={button}

                      disabled={stock.qty <= 0}

                      onClick={() =>
                        open('use', item, stock)
                      }

                    >

                      Job Usage

                    </button>

                    <button

                      type="button"

                      className={button}

                      disabled={stock.qty <= 0}

                      onClick={() =>
                        open('return', item, stock)
                      }

                    >

                      Return Material

                    </button>

                    {admin && (

                      <button

                        type="button"

                        className={button}

                        onClick={() =>
                          open('capacity', item, stock)
                        }

                      >

                        Set Capacity

                      </button>

                    )}

                  </div>

                </div>

              ))}

          </div>

          {!item.stock.some(s => s.employee) && (

            <div className={card}>

              No assigned employee containers.
              {admin && ' Use Assignments & Kits to assign one.'}

            </div>

          )}

        </>

      )}

      {/* ============================================
          JOB MATERIAL COSTS
      ============================================ */}

      {!draft && !item && admin && data && (

        <div className={`${card} space-y-3`}>

          <div className="flex justify-between gap-2">

            <h3 className="font-bold">

              Job Material Costs

            </h3>

            <button
              type="button"
              className={button}
              onClick={() =>
                setShowCosts(previous => !previous)
              }
            >

              {showCosts ? 'Hide' : 'View Costs'}

            </button>

          </div>

          {showCosts && (

            <div className="divide-y divide-app-border">

              {data.jobs

                .filter(

                  job => (job.lines ?? 0) > 0

                )

                .map(job => (

                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >

                    <div>

                      <p className="font-semibold">

                        {job.label}

                      </p>

                      <p className={muted}>

                        {job.lines} usage record(s)

                        {(job.missing ?? 0) > 0 &&

                          ' · Includes unpriced usage'}

                      </p>

                    </div>

                    <strong>

                      {money(job.total ?? 0)}

                    </strong>

                  </div>

                ))}

              {!data.jobs.some(

                job => (job.lines ?? 0) > 0

              ) && (

                <p className={muted}>

                  No job usage recorded.

                </p>

              )}

            </div>

          )}

        </div>

      )}

      {/* ============================================
          MATERIAL HISTORY
      ============================================ */}

      {!draft && data && (

        <div className={`${card} space-y-3`}>

          <div className="flex items-center justify-between gap-2">

            <h3 className="font-bold">

              Material History

            </h3>

            <button
              type="button"
              className={button}
              onClick={() =>
                setShowHistory(previous => !previous)
              }
            >

              {showHistory ? 'Hide' : 'View History'}

            </button>

          </div>

          {showHistory && (

            <div className="divide-y divide-app-border">

              {history.map(entry => (

                <article
                  key={entry.id}
                  className="space-y-2 py-4"
                >

                  <div className="flex flex-wrap justify-between gap-2">

                    <div>

                      <h4 className="font-semibold">

                        {historyLabel(entry)}

                      </h4>

                      <p className={muted}>

                        {entry.name}

                      </p>

                    </div>

                    <strong>

                      {amount(entry.qty)} {entry.unit}

                    </strong>

                  </div>

                  <p className="text-sm">

                    {entry.place}

                    {entry.dest && ` → ${entry.dest}`}

                    {entry.number != null &&

                      ` · Job #${entry.number}`}

                  </p>

                  {admin && entry.pack && (

                    <p className={muted}>

                      {entry.pack.packs} ×
                      {' '}
                      {entry.pack.size}
                      {' '}
                      {entry.pack.unit}
                      {' at '}
                      {money(entry.pack.price)}
                      {' each'}

                    </p>

                  )}

                  {entry.note && (

                    <p className={muted}>

                      {entry.note}

                    </p>

                  )}

                  <div className="flex justify-between gap-2 text-xs text-app-muted">

                    <span>

                      {formatDate(entry.at)}

                    </span>

                    {admin &&
                      entry.cost != null && (

                        <span>

                          Cost: {money(entry.cost)}

                        </span>

                      )}

                  </div>

                </article>

              ))}

              {!history.length && (

                <p className={muted}>

                  No transactions recorded.

                </p>

              )}

            </div>

          )}

        </div>

      )}

    </section>

  )

}

// ==================================================
// EXPORT
// ==================================================

export default MaterialInventory