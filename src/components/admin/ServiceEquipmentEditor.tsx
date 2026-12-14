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
  Upload
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

type ItemType = 'tool' | 'consumable'

type CatalogItem = {
  id: string
  name: string
  type: ItemType
  unit: string | null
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
  equipmentId: string | null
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

// ==========================================
// STYLING
// ==========================================

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-slate-100'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text transition hover:bg-app-background disabled:opacity-50'

// ==========================================
// DATA HELPERS
// ==========================================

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

function validateResponse(
  data: unknown
): EquipmentData {
  const result = data as EquipmentData

  if (
    !result ||
    typeof result !== 'object' ||
    !Array.isArray(result.catalog) ||
    !Array.isArray(result.requirements)
  ) {
    throw new Error(
      'Invalid equipment configuration response.'
    )
  }

  return result
}

// ==========================================
// MAIN COMPONENT
// ==========================================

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

  // ========================================
  // LOAD CONFIGURATION
  // ========================================

  useEffect(() => {
    if (demo || !companyId) return

    let active = true

    async function loadEquipment() {
      try {
        const { data, error } =
          await supabase.rpc(
            'manage_service_equipment',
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
            : 'Unable to load equipment.'
        )
      }
    }

    void loadEquipment()

    return () => {
      active = false
    }

  }, [companyId, serviceId, demo, revision])

  // ========================================
  // ADD NEW EQUIPMENT
  // ========================================

  function addEquipment() {
    setItems(previous => [
      ...previous,
      {
        key: crypto.randomUUID(),
        equipmentId: null,
        name: '',
        type: 'tool',
        quantity: '',
        unit: '',
        required: true,
        instructions: ''
      }
    ])

    setDirty(true)
    setMessage('')
  }

  // ========================================
  // ADD EXISTING EQUIPMENT
  // ========================================

  function addExistingEquipment(id: string) {
    const equipment =
      configuration?.catalog.find(
        item => item.id === id
      )

    if (!equipment) return

    if (
      items.some(
        item => item.equipmentId === id
      )
    ) return

    setItems(previous => [
      ...previous,
      {
        key: crypto.randomUUID(),
        equipmentId: equipment.id,
        name: equipment.name,
        type: equipment.type,
        quantity: '',
        unit: equipment.unit ?? '',
        required: true,
        instructions: ''
      }
    ])

    setDirty(true)
    setMessage('')
  }

  // ========================================
  // UPDATE EQUIPMENT
  // ========================================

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

    setDirty(true)
    setMessage('')
  }

  // ========================================
  // REMOVE EQUIPMENT
  // ========================================

  function removeItem(key: string) {
    setItems(previous =>
      previous.filter(
        item => item.key !== key
      )
    )

    setDirty(true)
    setMessage('')
  }

  // ========================================
  // REORDER EQUIPMENT
  // ========================================

  function moveItem(
    index: number,
    direction: number
  ) {
    setItems(previous => {
      const target = index + direction

      if (
        target < 0 ||
        target >= previous.length
      ) return previous

      const updated = [...previous]

      const current = updated[index]

      updated[index] = updated[target]
      updated[target] = current

      return updated
    })

    setDirty(true)
    setMessage('')
  }

  // ========================================
  // REFRESH CONFIGURATION
  // ========================================

  function refresh() {
    if (
      dirty &&
      !window.confirm(
        'Discard unsaved equipment changes?'
      )
    ) return

    setConfiguration(null)
    setItems([])
    setError('')
    setMessage('')
    setDirty(false)

    setRevision(previous => previous + 1)
  }

  // ========================================
  // SAVE EQUIPMENT CONFIGURATION
  // ========================================

  async function saveEquipment() {
    if (
      !companyId ||
      !configuration ||
      demo ||
      saving
    ) return

    setError('')
    setMessage('')

    try {
      const names = new Set<string>()

      const payload = items.map(item => {
        const name = item.name.trim()

        if (!name) {
          throw new Error(
            'Every equipment item requires a name.'
          )
        }

        if (name.length > 150) {
          throw new Error(
            'Equipment names cannot exceed 150 characters.'
          )
        }

        const normalized =
          name.toLowerCase()

        if (names.has(normalized)) {
          throw new Error(
            `Duplicate equipment: ${name}`
          )
        }

        names.add(normalized)

        const quantity =
          item.quantity.trim() === ''
            ? null
            : Number(item.quantity)

        if (
          quantity !== null &&
          (
            !Number.isFinite(quantity) ||
            quantity < 0.001 ||
            quantity > 999999999.999 ||
            !/^\d+(\.\d{1,3})?$/.test(
              item.quantity.trim()
            )
          )
        ) {
          throw new Error(
            `Invalid quantity for ${name}.`
          )
        }

        return {
          equipmentId: item.equipmentId,
          name,
          type: item.type,
          quantity,
          unit: item.unit.trim() || null,
          required: item.required,
          instructions:
            item.instructions.trim() || null
        }
      })

      setSaving(true)

      const { data, error } =
        await supabase.rpc(
          'manage_service_equipment',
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
        `Equipment configuration saved for ${serviceName}.`
      )

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save equipment.'
      )

    } finally {
      setSaving(false)
    }
  }

  // ========================================
  // PUBLISH SERVICE CONFIGURATION
  // ========================================

  async function publishConfiguration() {
    if (
      !companyId ||
      !configuration ||
      !configuration.templateId ||
      !configuration.updatedAt ||
      configuration.status !== 'draft' ||
      configuration.requirements.length === 0 ||
      dirty ||
      demo ||
      saving
    ) return

    const confirmed = window.confirm(
      `Publish version ${configuration.version} of ${serviceName}? Published requirements are locked. Further changes will create a new draft.`
    )

    if (!confirmed) return

    setError('')
    setMessage('')
    setPublishing(true)
    setSaving(true)

    try {
      const { data, error } =
        await supabase.rpc(
          'publish_service_workflow',
          {
            p_company_id: companyId,
            p_service_id: serviceId,

            p_template_id:
              configuration.templateId,

            p_expected_updated_at:
              configuration.updatedAt
          }
        )

      if (error) {
        throw new Error(error.message)
      }

      const published = data as {
        serviceId?: string
        templateId?: string
        version?: number
        status?: string
        updatedAt?: string
      } | null

      if (
        !published ||
        published.serviceId !== serviceId ||
        published.templateId !== configuration.templateId ||
        published.version !== configuration.version ||
        published.status !== 'published' ||
        typeof published.updatedAt !== 'string'
      ) {
        throw new Error(
          'Unexpected publish response. Refresh to verify the saved status.'
        )
      }

      setConfiguration({
        ...configuration,
        status: 'published',
        updatedAt: published.updatedAt
      })

      setMessage(
        `Version ${configuration.version} of ${serviceName} published successfully.`
      )

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to publish configuration.'
      )

    } finally {
      setPublishing(false)
      setSaving(false)
    }
  }

  // ========================================
  // DEMONSTRATION MODE
  // ========================================

  if (demo) {
    return (
      <div className="rounded-xl border border-app-border bg-app-background p-5">
        <h2 className="font-semibold text-app-text">
          Equipment Configuration
        </h2>

        <p className="mt-2 text-sm text-app-muted">
          Sign in as an administrator to configure
          service equipment.
        </p>
      </div>
    )
  }

  // ========================================
  // MISSING COMPANY
  // ========================================

  if (!companyId) {
    return (
      <p className="text-sm text-red-700">
        No company account is available.
      </p>
    )
  }

  // ========================================
  // INITIAL LOADING STATE
  // ========================================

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

            Loading equipment...
          </div>
        )}
      </div>
    )
  }

  // ========================================
  // DERIVED CONFIGURATION
  // ========================================

  const availableEquipment =
    configuration.catalog.filter(
      equipment =>
        !items.some(
          item => item.equipmentId === equipment.id
        )
    )

  const requiredCount =
    items.filter(item => item.required).length

  // ========================================
  // EDITOR INTERFACE
  // ========================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-app-text">
            Equipment Requirements
          </h2>

          <p className="mt-2 text-sm text-app-muted">
            Configure the equipment and supplies
            required to perform {serviceName}.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={refresh}
          className={secondaryButton}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* SUMMARY */}

      <div className="grid gap-3 sm:grid-cols-3">

        <div className="rounded-xl bg-app-background p-4">
          <p className="text-xs text-app-muted">
            Equipment Items
          </p>

          <p className="mt-2 text-2xl font-bold text-brand-primary">
            {items.length}
          </p>
        </div>

        <div className="rounded-xl bg-app-background p-4">
          <p className="text-xs text-app-muted">
            Required Items
          </p>

          <p className="mt-2 text-2xl font-bold text-brand-primary">
            {requiredCount}
          </p>
        </div>

        <div className="rounded-xl bg-app-background p-4">
          <p className="text-xs text-app-muted">
            Template Version
          </p>

          <p className="mt-2 text-lg font-semibold text-brand-primary">
            {configuration.version
              ? `Version ${configuration.version}`
              : 'Not Created'}
          </p>

          <p className="mt-1 text-xs capitalize text-app-muted">
            {configuration.status ?? 'Unsaved'}
          </p>
        </div>

      </div>

      {/* CONFIGURATION INFORMATION */}

      <div className="rounded-lg border border-app-border bg-app-background p-4 text-sm text-app-muted">
        Configure equipment once for this service.
        Saved equipment can be reused across other services.
        Employee appointment integration will be enabled
        in a later step.
      </div>

      {/* EQUIPMENT LIST */}

      <fieldset
        disabled={saving}
        className="space-y-4"
      >

        {items.length === 0 && (
          <div className="rounded-xl border border-dashed border-app-border p-10 text-center">
            <Wrench
              size={32}
              className="mx-auto mb-3 text-brand-secondary"
            />

            <h3 className="font-semibold text-app-text">
              No Equipment Configured
            </h3>

            <p className="mt-2 text-sm text-app-muted">
              Add the first piece of equipment or
              cleaning product required for this service.
            </p>
          </div>
        )}

        {items.map((item, index) => (
          <article
            key={item.key}
            className="space-y-4 rounded-xl border border-app-border bg-white p-4 sm:p-5"
          >

            {/* ITEM HEADER */}

            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">

                <div className="shrink-0 rounded-lg bg-app-background p-3 text-brand-secondary">
                  {item.type === 'tool'
                    ? <Wrench size={21} />
                    : <Package size={21} />}
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-app-muted">
                    ITEM {index + 1}
                  </p>

                  <h3 className="break-words font-semibold text-app-text">
                    {item.name || 'New Equipment'}
                  </h3>
                </div>

              </div>

              <div className="flex shrink-0 items-center gap-1">

                <button
                  type="button"
                  aria-label="Move item up"
                  disabled={index === 0}
                  onClick={() => moveItem(index, -1)}
                  className="rounded-lg p-2 text-app-muted hover:bg-app-background disabled:opacity-30"
                >
                  <ArrowUp size={17} />
                </button>

                <button
                  type="button"
                  aria-label="Move item down"
                  disabled={index === items.length - 1}
                  onClick={() => moveItem(index, 1)}
                  className="rounded-lg p-2 text-app-muted hover:bg-app-background disabled:opacity-30"
                >
                  <ArrowDown size={17} />
                </button>

                <button
                  type="button"
                  aria-label="Remove equipment"
                  onClick={() => removeItem(item.key)}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={17} />
                </button>

              </div>
            </div>

            {/* EQUIPMENT NAME */}

            <label className={labelClass}>
              Equipment Name

              <input
                value={item.name}
                disabled={Boolean(item.equipmentId)}
                onChange={event =>
                  updateItem(item.key, {
                    name: event.target.value
                  })
                }
                placeholder="Example: Blue Brush"
                className={inputClass}
              />
            </label>

            {/* EQUIPMENT TYPE */}

            <label className={labelClass}>
              Equipment Type

              <select
                value={item.type}
                disabled={Boolean(item.equipmentId)}
                onChange={event =>
                  updateItem(item.key, {
                    type: event.target.value as ItemType
                  })
                }
                className={inputClass}
              >
                <option value="tool">
                  Reusable Tool / Equipment
                </option>

                <option value="consumable">
                  Consumable Product
                </option>
              </select>
            </label>

            {item.equipmentId && (
              <p className="text-xs text-app-muted">
                Linked to the company equipment catalog.
              </p>
            )}

            {/* QUANTITY AND UNIT */}

            <div className="grid gap-4 sm:grid-cols-2">

              <label className={labelClass}>
                Required Quantity

                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={item.quantity}
                  onChange={event =>
                    updateItem(item.key, {
                      quantity: event.target.value
                    })
                  }
                  placeholder="As needed"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Unit

                <input
                  value={item.unit}
                  onChange={event =>
                    updateItem(item.key, {
                      unit: event.target.value
                    })
                  }
                  placeholder="Pads, bottles, towels..."
                  className={inputClass}
                />
              </label>

            </div>

            {/* REQUIRED */}

            <label className="flex items-center gap-3 rounded-lg bg-app-background p-3">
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

            <label className={labelClass}>
              Equipment Instructions

              <textarea
                rows={3}
                value={item.instructions}
                onChange={event =>
                  updateItem(item.key, {
                    instructions: event.target.value
                  })
                }
                placeholder="Additional equipment requirements or preparation instructions..."
                className={inputClass}
              />
            </label>

            <p className="text-xs text-app-muted">
              Equipment reference images will be
              supported in a future update.
            </p>

          </article>
        ))}

        {/* CREATE NEW EQUIPMENT */}

        <button
          type="button"
          onClick={addEquipment}
          className={`${secondaryButton} w-full`}
        >
          <Plus size={18} />
          Create Equipment or Product
        </button>

        {/* ADD EXISTING EQUIPMENT */}

        <label className={labelClass}>
          Add Existing Equipment

          <select
            value=""
            disabled={availableEquipment.length === 0}
            onChange={event =>
              addExistingEquipment(
                event.target.value
              )
            }
            className={inputClass}
          >
            <option value="">
              {availableEquipment.length
                ? 'Select from equipment catalog'
                : 'No additional equipment available'}
            </option>

            {availableEquipment.map(equipment => (
              <option
                key={equipment.id}
                value={equipment.id}
              >
                {equipment.name}
              </option>
            ))}
          </select>
        </label>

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
            ? 'Unsaved equipment changes'
            : 'No unsaved changes'}
        </p>

        <button
          type="button"
          disabled={saving || !dirty}
          onClick={saveEquipment}
          className={primaryButton}
        >
          {saving
            ? <LoaderCircle size={18} className="animate-spin" />
            : <Save size={18} />}

          {saving && !publishing
            ? 'Saving...'
            : configuration.status === 'published' && dirty
              ? 'Save New Draft'
              : 'Save Equipment Configuration'}
        </button>
      </div>

      {/* PUBLISH SERVICE CONFIGURATION */}

      <section className="space-y-3 rounded-xl border border-app-border bg-app-background p-4">

        <h3 className="font-semibold text-app-text">
          Publish Service Configuration
        </h3>

        <p className="text-sm text-app-muted">
          {configuration.status === 'published'
            ? 'This version is published. Existing published requirements are retained.'
            : dirty
              ? 'Save your changes before publishing.'
              : configuration.requirements.length === 0
                ? 'Add and save at least one equipment item before publishing.'
                : 'Approve the saved requirements for future appointment assignment.'}
        </p>

        <button
          type="button"
          className={primaryButton}
          disabled={
            saving ||
            dirty ||
            configuration.status !== 'draft' ||
            !configuration.templateId ||
            !configuration.updatedAt ||
            configuration.requirements.length === 0
          }
          onClick={publishConfiguration}
        >
          {publishing
            ? <LoaderCircle size={18} className="animate-spin" />
            : configuration.status === 'published'
              ? <CheckCircle2 size={18} />
              : <Upload size={18} />}

          {publishing
            ? 'Publishing...'
            : configuration.status === 'published'
              ? 'Published'
              : 'Publish Service Configuration'}
        </button>

      </section>

    </div>
  )
}