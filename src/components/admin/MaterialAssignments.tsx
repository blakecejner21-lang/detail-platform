import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent
} from 'react'

import {
  CheckCircle2,
  Droplets,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  UserRound,
  X
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==================================================
// TYPES
// ==================================================

type Employee = {
  id: string
  number: string | number
  name: string
  status: string
}

type Material = {
  id: string
  name: string
  unit: string
  capacity: number | null
}

type Assignment = {
  employee: string
  item: string
  name: string
  unit: string
  qty: number
  capacity: number
  assigned_at: string
}

type KitItem = {
  item: string
  name: string
  unit: string
  capacity: number
}

type Kit = {
  id: string
  name: string
  items: KitItem[]
}

type KitDraftItem = {
  item: string
  capacity: string
}

type Location = {
  id: string
  name: string
}

type WarehouseStock = {
  item: string
  place: string
  name: string
  quantity: number
  unit: string
  warehouseUnit: string
}

type Data = {
  company: string
  employees: Employee[]
  items: Material[]
  assignments: Assignment[]
  kits: Kit[]
  locations: Location[]
  warehouse: WarehouseStock[]
}

type Props = {
  company: string
  lock?: (value: boolean) => void
}

type FillProps = {
  capacity: number
  current: number
  amount: number
  unit: string
  place: string
  sources: WarehouseStock[]
  disabled: boolean
  onAmount: (value: number) => void
  onPlace: (value: string) => void
}

// ==================================================
// STYLING
// ==================================================

const card =
  'min-w-0 space-y-4 rounded-xl border border-app-border bg-white p-4 sm:p-5'

const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-semibold disabled:opacity-50'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

const field =
  'mt-1 block w-full min-w-0 rounded-lg border border-app-border bg-white p-3 text-base'

const muted =
  'text-sm text-app-muted'

// ==================================================
// FORMATTING
// ==================================================

function qty(value: number) {

  return Number(value).toLocaleString(
    'en-US',
    {
      maximumFractionDigits: 3
    }
  )

}

function round3(value: number) {

  return Math.round(value * 1000) / 1000

}

function validCapacity(value: number) {

  return Number.isFinite(value) &&
    value > 0 &&
    value <= 999999999999.999 &&
    round3(value) === value

}

function percent(amount: number, capacity: number) {

  if (!validCapacity(capacity)) return 0

  return Math.min(
    100,
    Math.max(0, amount / capacity * 100)
  )

}

function warehouseLabel(
  stock: WarehouseStock,
  amount = Number(stock.quantity)
) {

  if (
    stock.unit === 'fl oz' &&
    stock.warehouseUnit === 'US gal'
  ) {

    return `${qty(amount / 128)} gal`

  }

  return `${qty(amount)} ${stock.unit}`

}

// ==================================================
// DATABASE
// ==================================================

async function request(
  company: string,
  action: string,
  payload: Record<string, unknown> = {}
) {

  const { data, error } = await supabase.rpc(

    'material_assignments_060',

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
      'Material assignment verification failed.'
    )

  }

  return data

}

// ==================================================
// CONTAINER LEVEL INDICATOR
// ==================================================

function ContainerLevel({
  amount,
  capacity,
  unit
}: {
  amount: number
  capacity: number
  unit: string
}) {

  const level = percent(amount, capacity)

  return (

    <div className="space-y-3">

      <div className="flex items-center justify-between gap-3">

        <div>

          <p className="text-xl font-bold">

            {qty(amount)} / {qty(capacity)} {unit}

          </p>

        </div>

        <span className="text-sm font-semibold text-brand-secondary">

          {Math.round(level)}%

        </span>

      </div>

      <div
        role="progressbar"
        aria-label="Material container level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(level)}
        className="h-3 overflow-hidden rounded-full bg-slate-100"
      >

        <div
          className="h-full rounded-full bg-[#087C8C] transition-all"
          style={{
            width: `${level}%`
          }}
        />

      </div>

      {amount > capacity && (

        <p className="text-sm text-amber-700">

          Recorded quantity exceeds container capacity.
          Correct the inventory before refilling.

        </p>

      )}

    </div>

  )

}

// ==================================================
// SHARED MATERIAL FILL CONTROLS
// ==================================================

function FillControls({
  capacity,
  current,
  amount,
  unit,
  place,
  sources,
  disabled,
  onAmount,
  onPlace
}: FillProps) {

  const remaining = Math.max(
    0,
    round3(capacity - current)
  )

  const next = round3(current + amount)

  const source = sources.find(
    item => item.place === place
  )

  const insufficient = Boolean(
    source &&
    amount > Number(source.quantity)
  )

  const presets = [0, 25, 50, 75, 100]

  return (

    <div className="space-y-4 rounded-xl bg-app-background p-4">

      <div className="flex items-center justify-between gap-2">

        <p className="font-semibold">

          {current > 0
            ? 'New Fill Level'
            : 'Starting Fill Level'}

        </p>

        <span className="text-sm text-app-muted">

          {Math.round(percent(next, capacity))}%

        </span>

      </div>

      <ContainerLevel
        amount={next}
        capacity={capacity}
        unit={unit}
      />

      <input
        type="range"
        min={0}
        max={remaining}
        step={0.001}
        value={Math.min(remaining, amount)}
        disabled={disabled || remaining <= 0}
        aria-label="Amount of material to add"
        className="w-full accent-[#087C8C]"
        onChange={event => onAmount(
          Number(event.target.value)
        )}
      />

      <div className="grid grid-cols-5 gap-1">

        {presets.map(value => {

          const target = round3(
            capacity * value / 100
          )

          const addition = Math.max(
            0,
            round3(target - current)
          )

          const selected =
            Math.abs(amount - addition) < 0.0005

          return (

            <button
              key={value}
              type="button"
              disabled={
                disabled ||
                target < current ||
                remaining <= 0
              }
              className={

                'rounded-lg border px-1 py-2 text-xs font-semibold disabled:opacity-40 ' +

                (selected

                  ? 'border-[#087C8C] bg-[#087C8C] text-white'

                  : 'border-app-border bg-white text-app-text')

              }
              onClick={() => onAmount(addition)}
            >

              {value === 0
                ? 'Empty'
                : value === 100
                  ? 'Full'
                  : `${value}%`}

            </button>

          )

        })}

      </div>

      <label className="block text-sm font-semibold">

        Quantity to add ({unit})

        <input
          type="number"
          min={0}
          max={remaining}
          step={0.001}
          className={field}
          value={amount}
          disabled={disabled}
          onChange={event => {

            const entered = Number(event.target.value)

            if (!Number.isFinite(entered)) return

            onAmount(

              round3(
                Math.min(
                  remaining,
                  Math.max(0, entered)
                )
              )

            )

          }}
        />

      </label>

      {amount > 0 && (

        <>

          <label className="block text-sm font-semibold">

            Source Location

            <select
              required
              className={field}
              value={place}
              disabled={disabled}
              onChange={event =>
                onPlace(event.target.value)
              }
            >

              <option value="">

                Select storage location

              </option>

              {sources.map(stock => (

                <option
                  key={stock.place}
                  value={stock.place}
                >

                  {stock.name}
                  {' · '}
                  {warehouseLabel(stock)} available

                </option>

              ))}

            </select>

          </label>

          {!sources.length && (

            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

              No warehouse stock is recorded
              for this material.

            </p>

          )}

          {insufficient && (

            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

              The selected location does not have
              enough material for this transfer.

            </p>

          )}

          <div className="space-y-2 rounded-lg bg-white p-3 text-sm">

            <div className="flex justify-between gap-2">

              <span className="text-app-muted">

                Transfer from storage

              </span>

              <strong>

                {qty(amount)} {unit}

              </strong>

            </div>

            <div className="flex justify-between gap-2">

              <span className="text-app-muted">

                Employee balance after transfer

              </span>

              <strong>

                {qty(next)} {unit}

              </strong>

            </div>

            {source && !insufficient && (

              <div className="flex justify-between gap-2">

                <span className="text-app-muted">

                  Remaining at {source.name}

                </span>

                <strong>

                  {warehouseLabel(
                    source,
                    Number(source.quantity) - amount
                  )}

                </strong>

              </div>

            )}

          </div>

        </>

      )}

      {amount === 0 && current === 0 && (

        <p className={muted}>

          An empty container will be assigned.
          No warehouse stock will be deducted.

        </p>

      )}

    </div>

  )

}

// ==================================================
// MAIN COMPONENT
// ==================================================

export default function MaterialAssignments({
  company,
  lock
}: Props) {

  const [data, setData] =
    useState<Data | null>(null)

  const [employeeId, setEmployeeId] =
    useState('')

  const [materialId, setMaterialId] =
    useState('')

  const [capacity, setCapacity] =
    useState('')

  const [initialFill, setInitialFill] =
    useState(0)

  const [issuePlace, setIssuePlace] =
    useState('')

  const [refillItem, setRefillItem] =
    useState('')

  const [refillAmount, setRefillAmount] =
    useState(0)

  const [refillPlace, setRefillPlace] =
    useState('')

  const [kitId, setKitId] =
    useState('')

  const [loading, setLoading] =
    useState(true)

  const [busy, setBusy] =
    useState(false)

  const [error, setError] =
    useState('')

  const [notice, setNotice] =
    useState('')

  const [editingKit, setEditingKit] =
    useState(false)

  const [draftId, setDraftId] =
    useState('')

  const [draftName, setDraftName] =
    useState('')

  const [draftItems, setDraftItems] =
    useState<KitDraftItem[]>([])

  const saving = useRef(false)

  // ================================================
  // LOAD EXISTING INVENTORY
  // ================================================

  const refresh = useCallback(async () => {

    setLoading(true)
    setError('')

    try {

      const result = await request(
        company,
        'read'
      )

      if (

        !Array.isArray(result.employees) ||

        !Array.isArray(result.items) ||

        !Array.isArray(result.assignments) ||

        !Array.isArray(result.kits) ||

        !Array.isArray(result.warehouse)

      ) {

        throw new Error(
          'Invalid material inventory response.'
        )

      }

      setData(result as Data)

      return true

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to load material assignments.'

      )

      return false

    } finally {

      setLoading(false)

    }

  }, [company])

  useEffect(() => {

    void refresh()

  }, [refresh])

  // ================================================
  // CURRENT SELECTIONS
  // ================================================

  const employee = data?.employees.find(
    entry => entry.id === employeeId
  )

  const material = data?.items.find(
    entry => entry.id === materialId
  )

  const selectedKit = data?.kits.find(
    entry => entry.id === kitId
  )

  const assignments = (
    data?.assignments ?? []
  ).filter(
    entry => entry.employee === employeeId
  )

  const issueSources = (
    data?.warehouse ?? []
  ).filter(
    entry => entry.item === materialId
  )

  const selectedSource = issueSources.find(
    entry => entry.place === issuePlace
  )

  const activeRefill = assignments.find(
    entry => entry.item === refillItem
  )

  const refillSources = (
    data?.warehouse ?? []
  ).filter(
    entry => entry.item === refillItem
  )

  const selectedRefillSource = refillSources.find(
    entry => entry.place === refillPlace
  )

  const activeCount =
    data?.assignments.length ?? 0

  const assignedEmployees = new Set(
    data?.assignments.map(
      entry => entry.employee
    ) ?? []
  ).size

  const capacityNumber = Number(capacity)

  const canIssue = Boolean(

    employee?.status === 'active' &&

    material &&

    validCapacity(capacityNumber) &&

    initialFill >= 0 &&

    initialFill <= capacityNumber &&

    (

      initialFill === 0 ||

      (

        selectedSource &&

        initialFill <= Number(selectedSource.quantity)

      )

    )

  )

  const canRefill = Boolean(

    employee?.status === 'active' &&

    activeRefill &&

    validCapacity(Number(activeRefill.capacity)) &&

    refillAmount > 0 &&

    refillAmount <= round3(
      Number(activeRefill.capacity) -
      Number(activeRefill.qty)
    ) &&

    selectedRefillSource &&

    refillAmount <= Number(
      selectedRefillSource.quantity
    )

  )

  // ================================================
  // SAVE TRANSACTION
  // ================================================

  async function save(
    action: string,
    payload: Record<string, unknown>,
    message: string
  ) {

    if (saving.current || loading) {
      return false
    }

    saving.current = true

    setBusy(true)

    lock?.(true)

    setError('')
    setNotice('')

    try {

      const result = await request(
        company,
        action,
        payload
      )

      if (result.saved !== true) {

        throw new Error(
          'The transaction was not confirmed.'
        )

      }

      setNotice(

        action === 'assign_kit' &&
        typeof result.assigned === 'number'

          ? `${result.assigned} new container(s) assigned.`

          : message

      )

      const refreshed = await refresh()

      if (!refreshed) {

        setNotice(
          `${message} Refresh inventory before making another change.`
        )

      }

      return true

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to verify transaction.'

      )

      return false

    } finally {

      saving.current = false

      setBusy(false)

      lock?.(false)

    }

  }

  // ================================================
  // ISSUE NEW MATERIAL
  // ================================================

  async function assignMaterial(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (!canIssue || !material) return

    const success = await save(

      'issue',

      {
        employee: employeeId,

        item: materialId,

        capacity: capacityNumber,

        fill: initialFill,

        place: initialFill > 0
          ? issuePlace
          : null,

        token: crypto.randomUUID()
      },

      initialFill > 0

        ? `${qty(initialFill)} ${material.unit} of ${material.name} assigned and transferred.`

        : `${material.name} container assigned empty.`

    )

    if (success) {

      setMaterialId('')
      setCapacity('')
      setInitialFill(0)
      setIssuePlace('')

    }

  }

  // ================================================
  // REFILL EXISTING CONTAINER
  // ================================================

  function openRefill(assignment: Assignment) {

    setRefillItem(assignment.item)

    setRefillAmount(

      Math.max(
        0,
        round3(
          Number(assignment.capacity) -
          Number(assignment.qty)
        )
      )

    )

    const sources = (
      data?.warehouse ?? []
    ).filter(
      item =>
        item.item === assignment.item &&
        Number(item.quantity) > 0
    )

    setRefillPlace(

      sources.length === 1

        ? sources[0].place

        : ''

    )

  }

  function closeRefill() {

    setRefillItem('')
    setRefillAmount(0)
    setRefillPlace('')

  }

  async function refillMaterial(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (!activeRefill || !canRefill) return

    const success = await save(

      'refill',

      {
        employee: employeeId,

        item: activeRefill.item,

        fill: refillAmount,

        place: refillPlace,

        expected_employee_qty:
          Number(activeRefill.qty),

        token: crypto.randomUUID()
      },

      `${qty(refillAmount)} ${activeRefill.unit} of ${activeRefill.name} transferred to employee.`

    )

    if (success) closeRefill()

  }

  // ================================================
  // ASSIGN EXISTING KIT
  // ================================================

  async function applyKit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (

      !employeeId ||

      !kitId ||

      employee?.status !== 'active'

    ) return

    const success = await save(

      'assign_kit',

      {
        employee: employeeId,
        kit: kitId
      },

      'Material kit assigned.'

    )

    if (success) {

      setKitId('')

    }

  }

  // ================================================
  // KIT EDITOR
  // ================================================

  function openKit(kit?: Kit) {

    setDraftId(kit?.id ?? '')

    setDraftName(kit?.name ?? '')

    setDraftItems(

      kit?.items.map(item => ({

        item: item.item,

        capacity: String(item.capacity)

      })) ?? [

        {
          item: '',
          capacity: ''
        }

      ]

    )

    setEditingKit(true)

  }

  function changeKitItem(
    index: number,
    patch: Partial<KitDraftItem>
  ) {

    setDraftItems(previous =>

      previous.map((item, i) =>

        i === index

          ? { ...item, ...patch }

          : item

      )

    )

  }

  async function saveKit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (

      !draftName.trim() ||

      !draftItems.length ||

      draftItems.some(item =>

        !item.item ||

        !validCapacity(Number(item.capacity))

      )

    ) return

    const success = await save(

      'save_kit',

      {
        kit: draftId || null,

        name: draftName.trim(),

        items: draftItems.map(item => ({

          item: item.item,

          capacity: Number(item.capacity)

        }))
      },

      'Material kit saved.'

    )

    if (success) setEditingKit(false)

  }

  // ================================================
  // PAGE
  // ================================================

  return (

    <section className="min-w-0 space-y-4">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h2 className="text-xl font-bold">

            Material Assignments

          </h2>

          <p className={muted}>

            Assign materials and manage employee fill levels.

          </p>

        </div>

        <button
          type="button"
          className={button}
          disabled={loading || busy}
          onClick={() => void refresh()}
        >

          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh

        </button>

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

          <CheckCircle2
            size={18}
            className="shrink-0"
          />

          {notice}

        </div>

      )}

      {loading && !data && (

        <div className={card}>

          Loading material assignments...

        </div>

      )}

      {data && (

        <>

          {/* SUMMARY */}

          <div className="grid gap-3 sm:grid-cols-3">

            <div className={card}>

              <p className={muted}>
                Assigned Containers
              </p>

              <p className="text-3xl font-bold">
                {activeCount}
              </p>

            </div>

            <div className={card}>

              <p className={muted}>
                Employees with Materials
              </p>

              <p className="text-3xl font-bold">
                {assignedEmployees}
              </p>

            </div>

            <div className={card}>

              <p className={muted}>
                Standard Kits
              </p>

              <p className="text-3xl font-bold">
                {data.kits.length}
              </p>

            </div>

          </div>

          {/* EMPLOYEE SELECTION */}

          <div className={card}>

            <h3 className="flex items-center gap-2 font-bold">

              <UserRound
                size={20}
                className="text-[#087C8C]"
              />

              Select Employee

            </h3>

            <select
              aria-label="Select employee"
              className={field}
              value={employeeId}
              disabled={busy || loading}
              onChange={event => {

                setEmployeeId(event.target.value)

                setMaterialId('')
                setCapacity('')
                setInitialFill(0)
                setIssuePlace('')
                setKitId('')

                closeRefill()

              }}
            >

              <option value="">

                Select employee

              </option>

              {data.employees.map(entry => (

                <option
                  key={entry.id}
                  value={entry.id}
                >

                  #{entry.number} {entry.name}

                  {entry.status !== 'active' &&
                    ` (${entry.status})`}

                </option>

              ))}

            </select>

          </div>

          {employee && (

            <>

              {/* EXISTING EMPLOYEE ASSIGNMENTS */}

              <div className={card}>

                <h3 className="text-lg font-bold">

                  Assigned Materials

                </h3>

                <p className={muted}>

                  Employee #{employee.number}
                  {' '}
                  {employee.name}

                </p>

                {!assignments.length && (

                  <p className={muted}>

                    No materials assigned to this employee.

                  </p>

                )}

                <div className="grid gap-4 lg:grid-cols-2">

                  {assignments.map(assignment => (

                    <article
                      key={assignment.item}
                      className="space-y-4 rounded-xl border border-app-border p-4"
                    >

                      <h4 className="flex items-center gap-2 font-semibold">

                        <Droplets
                          size={20}
                          className="text-[#087C8C]"
                        />

                        {assignment.name}

                      </h4>

                      <ContainerLevel
                        amount={Number(assignment.qty)}
                        capacity={Number(assignment.capacity)}
                        unit={assignment.unit}
                      />

                      {refillItem === assignment.item ? (

                        <form
                          className="space-y-3"
                          onSubmit={refillMaterial}
                        >

                          <FillControls

                            capacity={
                              Number(assignment.capacity)
                            }

                            current={
                              Number(assignment.qty)
                            }

                            amount={refillAmount}

                            unit={assignment.unit}

                            place={refillPlace}

                            sources={refillSources}

                            disabled={busy || loading}

                            onAmount={setRefillAmount}

                            onPlace={setRefillPlace}

                          />

                          <div className="flex flex-wrap gap-2">

                            <button
                              type="submit"
                              className={primary}
                              disabled={
                                busy ||
                                loading ||
                                !canRefill
                              }
                            >

                              Confirm Refill

                            </button>

                            <button
                              type="button"
                              className={button}
                              disabled={busy}
                              onClick={closeRefill}
                            >

                              <X size={16} />

                              Cancel

                            </button>

                          </div>

                        </form>

                      ) : (

                        <div className="flex flex-wrap gap-2">

                          <button
                            type="button"
                            className={primary}
                            disabled={

                              busy ||

                              loading ||

                              employee.status !== 'active' ||

                              !validCapacity(
                                Number(assignment.capacity)
                              ) ||

                              Number(assignment.qty) >=
                                Number(assignment.capacity)

                            }
                            onClick={() =>
                              openRefill(assignment)
                            }
                          >

                            <Droplets size={17} />

                            Refill Material

                          </button>

                          <button
                            type="button"
                            className={button}
                            disabled={

                              busy ||

                              loading ||

                              Number(assignment.qty) !== 0

                            }
                            onClick={() => {

                              if (!window.confirm(

                                `Remove ${assignment.name} from employee #${employee.number}?`

                              )) return

                              void save(

                                'unassign',

                                {

                                  employee: employee.id,

                                  item: assignment.item

                                },

                                'Container assignment removed.'

                              )

                            }}
                          >

                            <Trash2 size={16} />

                            Remove

                          </button>

                        </div>

                      )}

                      {Number(assignment.qty) > 0 &&
                        refillItem !== assignment.item && (

                          <p className="text-xs text-app-muted">

                            Return remaining material before
                            removing the container.

                          </p>

                        )}

                    </article>

                  ))}

                </div>

              </div>

              {/* ASSIGNMENT FORMS */}

              {employee.status === 'active' && (

                <div className="grid gap-4 lg:grid-cols-2">

                  {/* INDIVIDUAL MATERIAL */}

                  <form
                    className={card}
                    onSubmit={assignMaterial}
                  >

                    <h3 className="font-bold">

                      Assign Material

                    </h3>

                    <label className="block text-sm font-semibold">

                      Material

                      <select
                        required
                        className={field}
                        value={materialId}
                        disabled={busy || loading}
                        onChange={event => {

                          const id = event.target.value

                          const selected = data.items.find(
                            item => item.id === id
                          )

                          const nextCapacity = Number(
                            selected?.capacity ?? 0
                          )

                          setMaterialId(id)

                          setCapacity(

                            nextCapacity > 0

                              ? String(nextCapacity)

                              : ''

                          )

                          setInitialFill(

                            validCapacity(nextCapacity)

                              ? nextCapacity

                              : 0

                          )

                          const sources =
                            data.warehouse.filter(

                              stock =>
                                stock.item === id &&
                                Number(stock.quantity) > 0

                            )

                          setIssuePlace(

                            sources.length === 1

                              ? sources[0].place

                              : ''

                          )

                        }}
                      >

                        <option value="">

                          Select material

                        </option>

                        {data.items.filter(item =>

                          !assignments.some(
                            entry => entry.item === item.id
                          )

                        ).map(item => (

                          <option
                            key={item.id}
                            value={item.id}
                          >

                            {item.name}

                          </option>

                        ))}

                      </select>

                    </label>

                    <label className="block text-sm font-semibold">

                      Container Capacity

                      {material && ` (${material.unit})`}

                      <input
                        required
                        type="number"
                        min={0.001}
                        step={0.001}
                        className={field}
                        value={capacity}
                        disabled={busy || loading}
                        onChange={event => {

                          setCapacity(event.target.value)

                          const next = Number(
                            event.target.value
                          )

                          setInitialFill(

                            validCapacity(next)

                              ? next

                              : 0

                          )

                        }}
                      />

                    </label>

                    {material &&
                      validCapacity(capacityNumber) && (

                        <FillControls

                          capacity={capacityNumber}

                          current={0}

                          amount={initialFill}

                          unit={material.unit}

                          place={issuePlace}

                          sources={issueSources}

                          disabled={busy || loading}

                          onAmount={setInitialFill}

                          onPlace={setIssuePlace}

                        />

                      )}

                    <button
                      type="submit"
                      className={primary}
                      disabled={
                        busy ||
                        loading ||
                        !canIssue
                      }
                    >

                      <Plus size={17} />

                      {busy

                        ? 'Saving...'

                        : initialFill > 0

                          ? 'Assign and Transfer Material'

                          : 'Assign Empty Container'}

                    </button>

                  </form>

                  {/* STANDARD KIT */}

                  <form
                    className={card}
                    onSubmit={applyKit}
                  >

                    <h3 className="font-bold">

                      Assign Standard Kit

                    </h3>

                    <label className="block text-sm font-semibold">

                      Material Kit

                      <select
                        required
                        className={field}
                        value={kitId}
                        disabled={busy || loading}
                        onChange={event =>
                          setKitId(event.target.value)
                        }
                      >

                        <option value="">

                          Select kit

                        </option>

                        {data.kits.map(kit => (

                          <option
                            key={kit.id}
                            value={kit.id}
                          >

                            {kit.name}

                          </option>

                        ))}

                      </select>

                    </label>

                    {selectedKit && (

                      <div className="space-y-3 rounded-lg bg-app-background p-3">

                        {selectedKit.items.map(item => {

                          const existing = assignments.find(
                            entry => entry.item === item.item
                          )

                          return (

                            <div
                              key={item.item}
                              className="flex justify-between gap-3 text-sm"
                            >

                              <div>

                                <p>{item.name}</p>

                                {existing && (

                                  <p className="text-xs text-app-muted">

                                    Already assigned

                                  </p>

                                )}

                              </div>

                              <strong>

                                {qty(item.capacity)}
                                {' '}
                                {item.unit}

                              </strong>

                            </div>

                          )

                        })}

                      </div>

                    )}

                    <p className={muted}>

                      New kit containers are assigned empty.
                      Existing assignments and balances are
                      preserved. You can refill each container
                      directly above.

                    </p>

                    <button
                      type="submit"
                      className={primary}
                      disabled={
                        busy ||
                        loading ||
                        !kitId
                      }
                    >

                      <Package size={17} />

                      Assign Kit

                    </button>

                  </form>

                </div>

              )}

            </>

          )}

          {/* EXISTING KIT MANAGEMENT */}

          <div className={card}>

            <div className="flex flex-wrap items-center justify-between gap-3">

              <h3 className="text-lg font-bold">

                Standard Material Kits

              </h3>

              {!editingKit && (

                <button
                  type="button"
                  className={primary}
                  disabled={busy || loading}
                  onClick={() => openKit()}
                >

                  <Plus size={17} />

                  Create Kit

                </button>

              )}

            </div>

            {editingKit ? (

              <form
                className="space-y-4"
                onSubmit={saveKit}
              >

                <label className="block text-sm font-semibold">

                  Kit Name

                  <input
                    required
                    maxLength={120}
                    placeholder="Standard Wash Kit"
                    className={field}
                    value={draftName}
                    disabled={busy}
                    onChange={event =>
                      setDraftName(event.target.value)
                    }
                  />

                </label>

                {draftItems.map((row, index) => {

                  const selected = data.items.find(
                    item => item.id === row.item
                  )

                  const original = data.kits
                    .find(kit => kit.id === draftId)
                    ?.items.find(
                      item => item.item === row.item
                    )

                  return (

                    <div
                      key={index}
                      className="space-y-3 rounded-lg border border-app-border p-3"
                    >

                      <label className="block text-sm font-semibold">

                        Material

                        <select
                          required
                          className={field}
                          value={row.item}
                          disabled={busy}
                          onChange={event => {

                            const id = event.target.value

                            const entry = data.items.find(
                              item => item.id === id
                            )

                            changeKitItem(index, {

                              item: id,

                              capacity:
                                entry?.capacity == null

                                  ? ''

                                  : String(entry.capacity)

                            })

                          }}
                        >

                          <option value="">

                            Select material

                          </option>

                          {!selected && original && (

                            <option
                              disabled
                              value={original.item}
                            >

                              {original.name} (unavailable)

                            </option>

                          )}

                          {data.items.filter(item =>

                            item.id === row.item ||

                            !draftItems.some(

                              (other, i) =>
                                i !== index &&
                                other.item === item.id

                            )

                          ).map(item => (

                            <option
                              key={item.id}
                              value={item.id}
                            >

                              {item.name}

                            </option>

                          ))}

                        </select>

                      </label>

                      <label className="block text-sm font-semibold">

                        Container Capacity

                        {selected &&
                          ` (${selected.unit})`}

                        <input
                          required
                          type="number"
                          min={0.001}
                          step={0.001}
                          className={field}
                          value={row.capacity}
                          disabled={busy}
                          onChange={event =>

                            changeKitItem(index, {

                              capacity: event.target.value

                            })

                          }
                        />

                      </label>

                      <button
                        type="button"
                        className={button}
                        disabled={busy}
                        onClick={() =>

                          setDraftItems(previous =>

                            previous.filter(
                              (_, i) => i !== index
                            )

                          )

                        }
                      >

                        <Trash2 size={16} />

                        Remove

                      </button>

                    </div>

                  )

                })}

                <button
                  type="button"
                  className={button}
                  disabled={busy}
                  onClick={() =>

                    setDraftItems(previous => [

                      ...previous,

                      {
                        item: '',
                        capacity: ''
                      }

                    ])

                  }
                >

                  <Plus size={17} />

                  Add Material to Kit

                </button>

                <div className="flex flex-wrap gap-2">

                  <button
                    type="submit"
                    className={primary}
                    disabled={

                      busy ||

                      loading ||

                      !draftName.trim() ||

                      !draftItems.length

                    }
                  >

                    Save Kit

                  </button>

                  <button
                    type="button"
                    className={button}
                    disabled={busy}
                    onClick={() => setEditingKit(false)}
                  >

                    Cancel

                  </button>

                </div>

              </form>

            ) : (

              <div className="grid gap-3 lg:grid-cols-2">

                {data.kits.map(kit => (

                  <article
                    key={kit.id}
                    className="space-y-3 rounded-xl border border-app-border p-4"
                  >

                    <h4 className="flex items-center gap-2 font-bold">

                      <Package
                        size={20}
                        className="text-[#087C8C]"
                      />

                      {kit.name}

                    </h4>

                    {kit.items.map(item => (

                      <div
                        key={item.item}
                        className="flex justify-between gap-2 text-sm"
                      >

                        <span>

                          {item.name}

                        </span>

                        <strong>

                          {qty(item.capacity)}
                          {' '}
                          {item.unit}

                        </strong>

                      </div>

                    ))}

                    <div className="flex flex-wrap gap-2">

                      <button
                        type="button"
                        className={button}
                        disabled={busy || loading}
                        onClick={() => openKit(kit)}
                      >

                        Edit Kit

                      </button>

                      <button
                        type="button"
                        className={button}
                        disabled={busy || loading}
                        onClick={() => {

                          if (!window.confirm(

                            `Archive ${kit.name}? Existing employee assignments will remain.`

                          )) return

                          void save(

                            'archive_kit',

                            { kit: kit.id },

                            'Material kit archived.'

                          )

                        }}
                      >

                        Archive

                      </button>

                    </div>

                  </article>

                ))}

                {!data.kits.length && (

                  <p className={muted}>

                    No standard material kits configured.

                  </p>

                )}

              </div>

            )}

          </div>

        </>

      )}

    </section>

  )

}