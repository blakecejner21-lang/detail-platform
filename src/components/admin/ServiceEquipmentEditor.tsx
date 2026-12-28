import { useEffect, useState } from 'react'

import {
  Plus,
  Save,
  Wrench,
  Package,
  Trash2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Upload,
  Calculator,
  ArrowRight
} from 'lucide-react'

import { Link } from 'react-router'

import { supabase } from '../../lib/supabase'

// ============================================================
// TYPES
// ============================================================

type ItemType = 'tool' | 'consumable'

type CatalogItem = {
  id: string
  name: string
  type: ItemType
  unit: string | null
  rate: number | string | null
}

type Requirement = {
  id: string
  equipmentId: string
  name: string
  type: ItemType
  quantity: number | null
  unit: string | null
  required: boolean
  instructions: string | null
  sortOrder: number
}

type EquipmentData = {
  serviceId: string
  templateId: string | null
  version: number | null
  status: 'draft' | 'published' | null
  updatedAt: string | null
  catalog: CatalogItem[]
  requirements: Requirement[]
}

type EditorItem = {
  key: string
  equipmentId: string
  name: string
  type: ItemType
  quantity: string
  unit: string
  required: boolean
  instructions: string
}

type Props = {
  companyId?: string
  serviceId: string
  serviceName: string
  demo?: boolean
  saving: boolean
  setSaving: (value: boolean) => void
}

// ============================================================
// STYLING
// ============================================================

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:cursor-not-allowed disabled:bg-slate-100'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text transition hover:bg-app-background disabled:cursor-not-allowed disabled:opacity-50'

const cardClass =
  'rounded-xl border border-app-border bg-white p-4 sm:p-5'

// ============================================================
// DATA HELPERS
// ============================================================

function money(value: number, digits = 2) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value)
}

function validQuantity(value: string) {
  const normalized = value.trim()

  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) {
    return false
  }

  const quantity = Number(normalized)

  return (
    Number.isFinite(quantity) &&
    quantity >= 0.001 &&
    quantity <= 999999999.999
  )
}

function getRate(item?: CatalogItem): number | null {
  if (
    !item ||
    item.rate === null ||
    item.rate === undefined ||
    item.rate === ''
  ) {
    return null
  }

  const rate = Number(item.rate)

  return Number.isFinite(rate) && rate >= 0
    ? rate
    : null
}

function toEditorItems(
  requirements: Requirement[]
): EditorItem[] {
  return requirements.map(item => ({
    key: item.id,
    equipmentId: item.equipmentId,
    name: item.name,
    type: item.type,
    quantity:
      item.quantity === null
        ? ''
        : String(item.quantity),
    unit: item.unit ?? '',
    required: item.required,
    instructions: item.instructions ?? ''
  }))
}

function validateResponse(data: unknown): EquipmentData {
  const result = data as EquipmentData

  if (
    !result ||
    !Array.isArray(result.catalog) ||
    !Array.isArray(result.requirements)
  ) {
    throw new Error(
      'Invalid service configuration response.'
    )
  }

  return result
}

function materialIssue(
  item: EditorItem,
  catalog?: CatalogItem
): string | null {

  if (!catalog) {
    return 'This item is no longer active in the catalog.'
  }

  if (catalog.type !== item.type) {
    return 'The catalog item type has changed.'
  }

  if (item.type !== 'consumable') {
    return null
  }

  if (!catalog.unit) {
    return 'Configure the inventory unit in Materials first.'
  }

  if (item.unit !== catalog.unit) {
    return `Review the previous unit and change it to ${catalog.unit}.`
  }

  if (!validQuantity(item.quantity)) {
    return 'Enter the amount required per service.'
  }

  return null
}

function estimatedCost(
  item: EditorItem,
  catalog?: CatalogItem
): number | null {

  if (item.type !== 'consumable') {
    return null
  }

  if (materialIssue(item, catalog)) {
    return null
  }

  const rate = getRate(catalog)

  if (rate === null) {
    return null
  }

  return Number(item.quantity) * rate
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function ServiceEquipmentEditor({
  companyId,
  serviceId,
  serviceName,
  demo = false,
  saving,
  setSaving
}: Props) {

  const [configuration, setConfiguration] =
    useState<EquipmentData | null>(null)

  const [items, setItems] =
    useState<EditorItem[]>([])

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [revision, setRevision] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const [addType, setAddType] =
    useState<ItemType>('tool')

  const [selectedCatalogId, setSelectedCatalogId] =
    useState('')

  // ==========================================================
  // LOAD CONNECTED SERVICE CONFIGURATION
  // ==========================================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    async function loadConfiguration() {

      try {

        const { data, error } = await supabase.rpc(
          'service_equipment_056',
          {
            p_company_id: companyId,
            p_service_id: serviceId,
            p_action: 'read'
          }
        )

        if (error) {
          throw new Error(error.message)
        }

        const result = validateResponse(data)

        if (!active) return

        setConfiguration(result)

        setItems(
          toEditorItems(result.requirements)
        )

        setDirty(false)
        setError('')

      } catch (err) {

        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load service requirements.'
        )

      }

    }

    void loadConfiguration()

    return () => {
      active = false
    }

  }, [companyId, serviceId, demo, revision])

  // ==========================================================
  // WARN ABOUT UNSAVED CHANGES
  // ==========================================================

  useEffect(() => {

    if (!dirty) return

    function preventClose(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener(
      'beforeunload',
      preventClose
    )

    return () => {
      window.removeEventListener(
        'beforeunload',
        preventClose
      )
    }

  }, [dirty])

  // ==========================================================
  // EDITOR ACTIONS
  // ==========================================================

  function markDirty() {
    setDirty(true)
    setMessage('')
    setError('')
  }

  function addItem() {

    const catalogItem =
      configuration?.catalog.find(
        item => item.id === selectedCatalogId
      )

    if (!catalogItem) return

    if (
      items.some(
        item => item.equipmentId === catalogItem.id
      )
    ) {
      return
    }

    setItems(previous => [
      ...previous,
      {
        key: crypto.randomUUID(),
        equipmentId: catalogItem.id,
        name: catalogItem.name,
        type: catalogItem.type,

        quantity:
          catalogItem.type === 'tool'
            ? '1'
            : '',

        unit:
          catalogItem.unit ??
          (
            catalogItem.type === 'tool'
              ? 'each'
              : ''
          ),

        required: true,
        instructions: ''
      }
    ])

    setSelectedCatalogId('')
    markDirty()

  }

  function updateItem(
    key: string,
    changes: Partial<EditorItem>
  ) {

    setItems(previous =>
      previous.map(item =>
        item.key === key
          ? { ...item, ...changes }
          : item
      )
    )

    markDirty()

  }

  function removeItem(key: string) {

    setItems(previous =>
      previous.filter(item => item.key !== key)
    )

    markDirty()

  }

  function moveItem(
    index: number,
    direction: number
  ) {

    setItems(previous => {

      const target = index + direction

      if (
        target < 0 ||
        target >= previous.length
      ) {
        return previous
      }

      const updated = [...previous]

      const current = updated[index]
      const next = updated[target]

      if (!current || !next) {
        return previous
      }

      updated[index] = next
      updated[target] = current

      return updated

    })

    markDirty()

  }

  // ==========================================================
  // CORRECT LEGACY MEASUREMENT
  // ==========================================================

  function correctUnit(
    item: EditorItem,
    catalog: CatalogItem
  ) {

    if (!catalog.unit) return

    updateItem(item.key, {
      unit: catalog.unit,
      quantity: ''
    })

  }

  // ==========================================================
  // REFRESH
  // ==========================================================

  function refresh() {

    if (
      dirty &&
      !window.confirm(
        'Discard unsaved service requirement changes?'
      )
    ) {
      return
    }

    setConfiguration(null)
    setItems([])
    setError('')
    setMessage('')
    setDirty(false)
    setSelectedCatalogId('')

    setRevision(previous => previous + 1)

  }

  // ==========================================================
  // SAVE SERVICE CONFIGURATION
  // ==========================================================

  async function saveConfiguration() {

    if (
      !companyId ||
      !configuration ||
      demo ||
      saving
    ) {
      return
    }

    setError('')
    setMessage('')

    try {

      const seen = new Set<string>()

      const payload = items.map(item => {

        const catalog =
          configuration.catalog.find(
            entry => entry.id === item.equipmentId
          )

        if (!catalog) {

          throw new Error(
            `${item.name} is no longer available.`
          )

        }

        if (seen.has(catalog.id)) {

          throw new Error(
            `Duplicate requirement: ${catalog.name}`
          )

        }

        seen.add(catalog.id)

        const issue = materialIssue(item, catalog)

        if (issue) {

          throw new Error(
            `${catalog.name}: ${issue}`
          )

        }

        if (
          item.quantity.trim() !== '' &&
          !validQuantity(item.quantity)
        ) {

          throw new Error(
            `Invalid quantity for ${catalog.name}.`
          )

        }

        return {
          equipmentId: catalog.id,
          name: catalog.name,
          type: catalog.type,

          quantity:
            item.quantity.trim() === ''
              ? null
              : Number(item.quantity),

          unit:
            catalog.type === 'consumable'
              ? catalog.unit
              : item.unit.trim() || null,

          required: item.required,

          instructions:
            item.instructions.trim() || null
        }

      })

      setSaving(true)

      const { data, error } = await supabase.rpc(
        'service_equipment_056',
        {
          p_company_id: companyId,
          p_service_id: serviceId,
          p_action: 'save',
          p_items: payload,

          p_expected_template_id:
            configuration.templateId,

          p_expected_updated_at:
            configuration.updatedAt
        }
      )

      if (error) {
        throw new Error(error.message)
      }

      const result = validateResponse(data)

      setConfiguration(result)

      setItems(
        toEditorItems(result.requirements)
      )

      setDirty(false)

      setMessage(
        `Requirements saved for ${serviceName}.`
      )

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save requirements.'
      )

    } finally {

      setSaving(false)

    }

  }

  // ==========================================================
  // PUBLISH SERVICE CONFIGURATION
  // ==========================================================

  async function publishConfiguration() {

    if (
      !companyId ||
      !configuration ||
      !configuration.templateId ||
      !configuration.updatedAt ||
      configuration.status !== 'draft' ||
      dirty ||
      demo ||
      saving ||
      items.length === 0 ||
      reviewCount > 0
    ) {
      return
    }

    const confirmed = window.confirm(
      `Publish version ${configuration.version} of ${serviceName}? Published requirements are retained. Future changes will create a new draft.`
    )

    if (!confirmed) return

    setError('')
    setMessage('')
    setPublishing(true)
    setSaving(true)

    try {

      const { data, error } =
        await supabase.rpc(
          'service_equipment_056',
          {
            p_company_id: companyId,
            p_service_id: serviceId,
            p_action: 'publish',

            p_expected_template_id:
              configuration.templateId,

            p_expected_updated_at:
              configuration.updatedAt
          }
        )

      if (error) {
        throw new Error(error.message)
      }

      const result = validateResponse(data)

      if (result.status !== 'published') {

        throw new Error(
          'Unexpected publishing status. Refresh to verify.'
        )

      }

      setConfiguration(result)

      setItems(
        toEditorItems(result.requirements)
      )

      setDirty(false)

      setMessage(
        `Version ${result.version} of ${serviceName} published successfully.`
      )

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to publish requirements.'
      )

    } finally {

      setPublishing(false)
      setSaving(false)

    }

  }

  // ==========================================================
  // DERIVED VALUES
  // ==========================================================

  const catalog = configuration?.catalog ?? []

  const tools = items.filter(
    item => item.type === 'tool'
  )

  const materials = items.filter(
    item => item.type === 'consumable'
  )

  const requiredCount = items.filter(
    item => item.required
  ).length

  const availableCatalog = catalog.filter(
    item =>
      item.type === addType &&
      !items.some(
        selected => selected.equipmentId === item.id
      )
  )

  const reviewCount = items.filter(item => {

    const entry = catalog.find(
      product => product.id === item.equipmentId
    )

    return Boolean(
      materialIssue(item, entry)
    )

  }).length

  const unpricedCount = materials.filter(item => {

    const entry = catalog.find(
      product => product.id === item.equipmentId
    )

    return getRate(entry) === null

  }).length

  const requiredMaterialCost = materials
    .filter(item => item.required)
    .reduce((total, item) => {

      const entry = catalog.find(
        product => product.id === item.equipmentId
      )

      return (
        total +
        (estimatedCost(item, entry) ?? 0)
      )

    }, 0)

  const optionalMaterialCost = materials
    .filter(item => !item.required)
    .reduce((total, item) => {

      const entry = catalog.find(
        product => product.id === item.equipmentId
      )

      return (
        total +
        (estimatedCost(item, entry) ?? 0)
      )

    }, 0)

  const incompleteRequiredCost = materials
    .filter(item => item.required)
    .some(item => {

      const entry = catalog.find(
        product => product.id === item.equipmentId
      )

      return estimatedCost(item, entry) === null

    })

  const incompleteOptionalCost = materials
    .filter(item => !item.required)
    .some(item => {

      const entry = catalog.find(
        product => product.id === item.equipmentId
      )

      return estimatedCost(item, entry) === null

    })

  // ==========================================================
  // DEMO AND LOADING STATES
  // ==========================================================

  if (demo) {

    return (

      <div className={cardClass}>

        <h2 className="font-semibold text-app-text">
          Equipment & Materials
        </h2>

        <p className="mt-2 text-sm text-app-muted">
          Sign in as an administrator to configure
          service requirements and material costs.
        </p>

      </div>

    )

  }

  if (!companyId) {

    return (
      <p className="text-sm text-red-700">
        No company account is available.
      </p>
    )

  }

  if (!configuration) {

    return (

      <div className="space-y-4 py-8">

        {error ? (

          <>

            <p className="text-sm text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={refresh}
              className={secondaryButton}
            >
              <RefreshCw size={17} />
              Try Again
            </button>

          </>

        ) : (

          <div className="flex items-center justify-center gap-3 text-app-muted">

            <LoaderCircle
              size={22}
              className="animate-spin text-brand-secondary"
            />

            Loading service requirements...

          </div>

        )}

      </div>

    )

  }

  // ==========================================================
  // MAIN INTERFACE
  // ==========================================================

  return (

    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h2 className="text-xl font-semibold text-app-text">
            Equipment & Materials
          </h2>

          <p className="mt-2 text-sm text-app-muted">
            Configure the tools and materials required
            for {serviceName}.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={saving}
          className={secondaryButton}
        >
          <RefreshCw size={17} />
          Refresh
        </button>

      </div>

      {/* SERVICE REQUIREMENT SUMMARY */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        <div className="rounded-xl bg-app-background p-4">

          <Wrench
            size={21}
            className="text-brand-secondary"
          />

          <p className="mt-3 text-sm text-app-muted">
            Reusable Tools
          </p>

          <p className="mt-1 text-2xl font-semibold text-app-text">
            {tools.length}
          </p>

        </div>

        <div className="rounded-xl bg-app-background p-4">

          <Package
            size={21}
            className="text-brand-secondary"
          />

          <p className="mt-3 text-sm text-app-muted">
            Materials
          </p>

          <p className="mt-1 text-2xl font-semibold text-app-text">
            {materials.length}
          </p>

        </div>

        <div className="rounded-xl bg-app-background p-4">

          <CheckCircle2
            size={21}
            className="text-brand-secondary"
          />

          <p className="mt-3 text-sm text-app-muted">
            Required Items
          </p>

          <p className="mt-1 text-2xl font-semibold text-app-text">
            {requiredCount}
          </p>

        </div>

        <div className="rounded-xl bg-app-background p-4">

          <p className="text-sm text-app-muted">
            Service Version
          </p>

          <p className="mt-2 text-2xl font-semibold text-app-text">

            {configuration.version
              ? `V${configuration.version}`
              : 'New'}

          </p>

          <p className="mt-1 text-xs capitalize text-app-muted">
            {configuration.status ?? 'Unsaved'}
          </p>

        </div>

      </div>

      {/* MATERIAL COST ESTIMATE */}

      <section className={cardClass}>

        <div className="flex items-center gap-3">

          <div className="rounded-lg bg-app-background p-3 text-brand-secondary">
            <Calculator size={23} />
          </div>

          <div>

            <h3 className="font-semibold text-app-text">
              Estimated Material Cost
            </h3>

            <p className="text-sm text-app-muted">
              Per service, using current inventory prices
            </p>

          </div>

        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">

          <div className="rounded-xl bg-app-background p-4">

            <p className="text-sm text-app-muted">
              Required Materials
            </p>

            <p className="mt-2 text-3xl font-semibold text-brand-primary">
              {money(requiredMaterialCost)}
            </p>

            <p className="mt-1 text-xs text-app-muted">

              {incompleteRequiredCost
                ? 'Partial estimate — some costs are missing'
                : 'Estimated cost per service'}

            </p>

          </div>

          <div className="rounded-xl bg-app-background p-4">

            <p className="text-sm text-app-muted">
              Optional Materials
            </p>

            <p className="mt-2 text-3xl font-semibold text-app-text">
              {money(optionalMaterialCost)}
            </p>

            <p className="mt-1 text-xs text-app-muted">

              {incompleteOptionalCost
                ? 'Partial estimate — some costs are missing'
                : 'Additional cost if used'}

            </p>

          </div>

        </div>

        {unpricedCount > 0 && (

          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">

            {unpricedCount} material(s) do not have
            an inventory cost configured.

          </div>

        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

          <p className="text-xs text-app-muted">
            Excludes labor, reusable equipment and overhead.
          </p>

          <Link
            to="/admin/equipment"
            onClick={event => {
              if (
                dirty &&
                !window.confirm(
                  'Leave without saving your requirements?'
                )
              ) {
                event.preventDefault()
              }
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
          >
            Equipment Management
            <ArrowRight size={16} />
          </Link>

        </div>

      </section>

      {/* LEGACY REQUIREMENTS WARNING */}

      {reviewCount > 0 && (

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          <div>

            <p className="font-semibold">
              {reviewCount} requirement(s) need review
            </p>

            <p className="mt-1">
              Confirm the correct quantity and inventory
              unit before saving or publishing.
              Existing measurements have not been
              automatically converted.
            </p>

          </div>

        </div>

      )}

      {/* REQUIREMENTS EDITOR */}

      <fieldset
        disabled={saving}
        className="space-y-4"
      >

        {items.length === 0 && (

          <div className="rounded-xl border border-dashed border-app-border p-8 text-center">

            <Package
              size={32}
              className="mx-auto text-brand-secondary"
            />

            <h3 className="mt-3 font-semibold text-app-text">
              No Requirements Configured
            </h3>

            <p className="mt-2 text-sm text-app-muted">
              Add tools or materials from your inventory.
            </p>

          </div>

        )}

        {items.map((item, index) => {

          const entry = catalog.find(
            product => product.id === item.equipmentId
          )

          const issue = materialIssue(item, entry)

          const rate = getRate(entry)

          const cost = estimatedCost(item, entry)

          const isMaterial =
            item.type === 'consumable'

          const unitMismatch =
            isMaterial &&
            Boolean(entry?.unit) &&
            item.unit !== entry?.unit

          return (

            <article
              key={item.key}
              className={cardClass}
            >

              {/* ITEM HEADER */}

              <div className="flex items-center justify-between gap-3">

                <div className="flex min-w-0 items-center gap-3">

                  <div className="shrink-0 rounded-xl bg-app-background p-3 text-brand-secondary">

                    {isMaterial
                      ? <Package size={22} />
                      : <Wrench size={22} />}

                  </div>

                  <div className="min-w-0">

                    <h3 className="break-words font-semibold text-app-text">
                      {entry?.name ?? item.name}
                    </h3>

                    <p className="text-xs text-app-muted">

                      {isMaterial
                        ? 'Consumable material'
                        : 'Reusable equipment'}

                    </p>

                  </div>

                </div>

                <div className="flex shrink-0 items-center gap-1">

                  <button
                    type="button"
                    aria-label="Move item up"
                    disabled={index === 0 || saving}
                    onClick={() => moveItem(index, -1)}
                    className="rounded-lg p-2 text-app-muted hover:bg-app-background disabled:opacity-30"
                  >
                    <ArrowUp size={17} />
                  </button>

                  <button
                    type="button"
                    aria-label="Move item down"
                    disabled={
                      index === items.length - 1 ||
                      saving
                    }
                    onClick={() => moveItem(index, 1)}
                    className="rounded-lg p-2 text-app-muted hover:bg-app-background disabled:opacity-30"
                  >
                    <ArrowDown size={17} />
                  </button>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.key)}
                    className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={17} />
                  </button>

                </div>

              </div>

              {/* CATALOG CONNECTION */}

              <div className="mt-4">

                {entry ? (

                  <div className="inline-flex items-center gap-2 text-xs text-green-700">

                    <CheckCircle2 size={15} />
                    Connected to company inventory

                  </div>

                ) : (

                  <div className="text-xs text-red-700">
                    Catalog item is unavailable.
                    Remove this requirement and select
                    an active replacement.
                  </div>

                )}

              </div>

              {/* LEGACY UNIT CORRECTION */}

              {unitMismatch && entry && (

                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">

                  <p className="text-sm font-medium text-amber-900">
                    Measurement needs review
                  </p>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">

                    <div>

                      <p className="text-xs text-amber-800">
                        Previous requirement
                      </p>

                      <p className="mt-1 font-semibold text-amber-900">

                        {item.quantity || 'Not specified'}
                        {' '}
                        {item.unit || 'No unit'}

                      </p>

                    </div>

                    <div>

                      <p className="text-xs text-amber-800">
                        Current inventory unit
                      </p>

                      <p className="mt-1 font-semibold text-amber-900">
                        {entry.unit}
                      </p>

                    </div>

                  </div>

                  <button
                    type="button"
                    className={`${secondaryButton} mt-3`}
                    onClick={() => correctUnit(item, entry)}
                  >

                    Use {entry.unit}

                  </button>

                  <p className="mt-2 text-xs text-amber-800">
                    Enter the intended quantity again
                    in the correct unit.
                  </p>

                </div>

              )}

              {/* QUANTITY AND UNIT */}

              <div className="mt-4 grid gap-4 sm:grid-cols-2">

                <label className={labelClass}>

                  {isMaterial
                    ? 'Estimated Quantity Per Service'
                    : 'Required Quantity'}

                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    disabled={
                      !entry ||
                      unitMismatch ||
                      (
                        isMaterial &&
                        !entry.unit
                      )
                    }
                    value={item.quantity}
                    placeholder={
                      isMaterial
                        ? 'Enter amount'
                        : 'As needed'
                    }
                    onChange={event =>
                      updateItem(item.key, {
                        quantity: event.target.value
                      })
                    }
                    className={inputClass}
                  />

                </label>

                <label className={labelClass}>

                  Inventory Unit

                  <input
                    value={
                      isMaterial
                        ? entry?.unit ?? 'Not configured'
                        : entry?.unit || item.unit || 'each'
                    }
                    readOnly
                    className={`${inputClass} bg-slate-100`}
                  />

                </label>

              </div>

              {/* MATERIAL LINE COST */}

              {isMaterial && (

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-app-background p-4">

                  <div>

                    <p className="text-xs text-app-muted">

                      Cost per {entry?.unit || 'unit'}

                    </p>

                    <p className="mt-1 font-semibold text-app-text">

                      {rate === null
                        ? 'Not priced'
                        : money(rate, 6)}

                    </p>

                  </div>

                  <div className="text-right">

                    <p className="text-xs text-app-muted">
                      Estimated Cost
                    </p>

                    <p className="mt-1 text-lg font-semibold text-brand-primary">

                      {cost === null
                        ? 'Not available'
                        : money(cost)}

                    </p>

                  </div>

                </div>

              )}

              {/* REQUIRED CHECKBOX */}

              <label className="mt-4 flex items-center gap-3 rounded-lg bg-app-background p-3">

                <input
                  type="checkbox"
                  checked={item.required}
                  onChange={event =>
                    updateItem(item.key, {
                      required: event.target.checked
                    })
                  }
                  className="h-5 w-5 accent-brand-secondary"
                />

                <span className="text-sm font-medium text-app-text">
                  Required for this service
                </span>

              </label>

              {/* INSTRUCTIONS */}

              <label className={`${labelClass} mt-4`}>

                {isMaterial
                  ? 'Material Usage Instructions'
                  : 'Equipment Instructions'}

                <textarea
                  rows={3}
                  value={item.instructions}
                  placeholder="Preparation, usage or application instructions..."
                  onChange={event =>
                    updateItem(item.key, {
                      instructions: event.target.value
                    })
                  }
                  className={inputClass}
                />

              </label>

              {issue && !unitMismatch && (

                <p className="mt-3 text-sm text-amber-800">
                  {issue}
                </p>

              )}

            </article>

          )

        })}

        {/* ADD CATALOG REQUIREMENT */}

        <section className={cardClass}>

          <h3 className="font-semibold text-app-text">
            Add Requirement
          </h3>

          <div className="mt-4 grid grid-cols-2 gap-2">

            <button
              type="button"
              onClick={() => {
                setAddType('tool')
                setSelectedCatalogId('')
              }}
              className={
                addType === 'tool'
                  ? primaryButton
                  : secondaryButton
              }
            >

              <Wrench size={18} />
              Equipment

            </button>

            <button
              type="button"
              onClick={() => {
                setAddType('consumable')
                setSelectedCatalogId('')
              }}
              className={
                addType === 'consumable'
                  ? primaryButton
                  : secondaryButton
              }
            >

              <Package size={18} />
              Materials

            </button>

          </div>

          <label className={`${labelClass} mt-4`}>

            Select from Inventory

            <select
              value={selectedCatalogId}
              onChange={event =>
                setSelectedCatalogId(event.target.value)
              }
              className={inputClass}
            >

              <option value="">

                {availableCatalog.length > 0
                  ? 'Select an item'
                  : 'No additional items available'}

              </option>

              {availableCatalog.map(item => (

                <option
                  key={item.id}
                  value={item.id}
                >

                  {item.name}

                  {item.type === 'consumable' && item.unit
                    ? ` · ${item.unit}`
                    : ''}

                </option>

              ))}

            </select>

          </label>

          <button
            type="button"
            disabled={!selectedCatalogId || saving}
            onClick={addItem}
            className={`${primaryButton} mt-4 w-full`}
          >

            <Plus size={18} />

            {addType === 'tool'
              ? 'Add Equipment'
              : 'Add Material'}

          </button>

          <p className="mt-3 text-xs text-app-muted">
            New products and equipment are created
            in Equipment Management.
          </p>

        </section>

      </fieldset>

      {/* ERROR MESSAGE */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle
            size={19}
            className="shrink-0"
          />

          {error}

        </div>

      )}

      {/* SUCCESS MESSAGE */}

      {message && (

        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >

          <CheckCircle2
            size={19}
            className="shrink-0"
          />

          {message}

        </div>

      )}

      {/* SAVE CONFIGURATION */}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-app-border pt-5">

        <p className="text-xs text-app-muted">

          {dirty
            ? 'Unsaved requirement changes'
            : 'No unsaved changes'}

        </p>

        <button
          type="button"
          disabled={
            saving ||
            !dirty ||
            reviewCount > 0
          }
          onClick={saveConfiguration}
          className={primaryButton}
        >

          {saving && !publishing

            ? <LoaderCircle
                size={18}
                className="animate-spin"
              />

            : <Save size={18} />

          }

          {saving && !publishing

            ? 'Saving...'

            : configuration.status === 'published' && dirty

              ? 'Save New Draft'

              : 'Save Requirements'

          }

        </button>

      </div>

      {/* PUBLISH CONFIGURATION */}

      <section className="space-y-3 rounded-xl border border-app-border bg-app-background p-4">

        <h3 className="font-semibold text-app-text">
          Publish Service Configuration
        </h3>

        <p className="text-sm text-app-muted">

          {dirty

            ? 'Save your changes before publishing.'

            : configuration.status === 'published'

              ? 'This version is published. Saved changes will create a new draft.'

              : reviewCount > 0

                ? 'Resolve the flagged requirements before publishing.'

                : items.length === 0

                  ? 'Add at least one requirement.'

                  : 'Approve these requirements for future job assignments.'

          }

        </p>

        <button
          type="button"
          className={primaryButton}
          disabled={
            saving ||
            dirty ||
            reviewCount > 0 ||
            configuration.status !== 'draft' ||
            !configuration.templateId ||
            !configuration.updatedAt ||
            items.length === 0
          }
          onClick={publishConfiguration}
        >

          {publishing

            ? <LoaderCircle
                size={18}
                className="animate-spin"
              />

            : configuration.status === 'published'

              ? <CheckCircle2 size={18} />

              : <Upload size={18} />

          }

          {publishing

            ? 'Publishing...'

            : configuration.status === 'published'

              ? 'Published'

              : 'Publish Service Configuration'

          }

        </button>

      </section>

    </div>

  )

}