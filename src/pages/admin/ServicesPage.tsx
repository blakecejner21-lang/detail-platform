import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  ArrowLeft,
  ClipboardList,
  Plus,
  Pencil,
  Wallet,
  Search,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  Save,
  History,
  Wrench,
  Award,
  BookOpen,
  Clock,
  CloudSun,
  Settings,
  Lock
} from 'lucide-react'

import { companyConfig } from '../../config/company'

import ServiceEquipmentEditor from '../../components/admin/ServiceEquipmentEditor'

import {
  demoServices,
  getServices,
  getCurrentPriceRules,
  saveService,
  saveServicePrice
} from '../../services/serviceCatalogService'

import type {
  CatalogService,
  PricingMethod,
  ServicePriceRule
} from '../../services/serviceCatalogService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  services: CatalogService[]
  error?: string
}

const tabs = [
  { name: 'General', icon: Settings },
  { name: 'Pricing', icon: Wallet },
  { name: 'Checklist', icon: ClipboardList },
  { name: 'Equipment', icon: Wrench },
  { name: 'Qualifications', icon: Award },
  { name: 'Weather', icon: CloudSun },
  { name: 'Scheduling', icon: Clock },
  { name: 'SOPs', icon: BookOpen }
] as const

type Tab = typeof tabs[number]['name']

// ==========================================
// STYLING
// ==========================================

const sectionClass =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

// ==========================================
// FORMATTING HELPERS
// ==========================================

function formatMoney(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function parseMoney(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) {
    throw new Error('Enter a valid dollar amount.')
  }

  const cents = Math.round(Number(value) * 100)

  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error('Invalid dollar amount.')
  }

  return cents
}

function priceLabel(rule: ServicePriceRule) {
  if (rule.pricingMethod === 'custom_quote') {
    return 'Custom quote'
  }

  if (rule.rateCents === null) {
    return 'Rate unavailable'
  }

  return rule.pricingMethod === 'per_foot'
    ? `${formatMoney(rule.rateCents)} / ft`
    : `${formatMoney(rule.rateCents)} flat rate`
}

function lengthLabel(rule: ServicePriceRule) {
  if (
    rule.minimumLength === null &&
    rule.maximumLength === null
  ) {
    return 'Default pricing'
  }

  return [
    rule.minimumLength !== null
      ? `From ${rule.minimumLength} ft`
      : 'No lower limit',

    rule.maximumLength !== null
      ? `Under ${rule.maximumLength} ft`
      : 'No upper limit'
  ].join(' | ')
}

function pricingSummary(service: CatalogService) {
  const rules = getCurrentPriceRules(service)

  if (!rules.length) {
    return 'Pricing not configured'
  }

  if (rules.length > 1) {
    return `${rules.length} active pricing rules`
  }

  return priceLabel(rules[0])
}

// ==========================================
// SHARED COMPONENTS
// ==========================================

function StatusLabel({
  active
}: {
  active: boolean
}) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        active
          ? 'bg-green-50 text-green-700'
          : 'bg-slate-100 text-slate-600'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function ErrorNotice({
  message
}: {
  message: string
}) {
  if (!message) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <AlertCircle size={19} className="shrink-0" />
      {message}
    </div>
  )
}

// ==========================================
// GENERAL SERVICE CONFIGURATION
// ==========================================

function GeneralEditor({
  companyId,
  demo,
  service,
  saving,
  setSaving,
  onSaved,
  onCancel
}: Props & {
  service?: CatalogService
  saving: boolean
  setSaving: (value: boolean) => void
  onSaved: (id: string, message: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(
    service?.name ?? ''
  )

  const [description, setDescription] = useState(
    service?.description ?? ''
  )

  const [active, setActive] = useState(
    service?.isActive ?? true
  )

  const [error, setError] = useState('')

  const generatedCode = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (demo || saving) return

    setSaving(true)
    setError('')

    try {
      if (!companyId) {
        throw new Error(
          'No company account is available.'
        )
      }

      const id = await saveService(
        companyId,
        service?.id ?? null,
        {
          name,
          description,
          serviceCode:
            service?.serviceCode ?? generatedCode,
          isActive: active
        }
      )

      onSaved(
        id,
        service
          ? 'Service information updated.'
          : 'Service created. You can now configure its pricing and equipment.'
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save service.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <div>
        <h2 className="text-xl font-semibold text-app-text">
          General Information
        </h2>

        <p className="mt-1 text-sm text-app-muted">
          Configure the name and description of this service.
        </p>
      </div>

      <fieldset
        disabled={saving}
        className="space-y-5"
      >
        <label className={labelClass}>
          Service Name

          <input
            required
            value={name}
            onChange={event =>
              setName(event.target.value)
            }
            className={inputClass}
            placeholder="Basic Wash"
          />
        </label>

        <div>
          <p className={labelClass}>
            Service Code
          </p>

          <div className="mt-2 rounded-lg bg-app-background p-3 text-sm text-app-muted">
            {service?.serviceCode ||
              generatedCode ||
              'Automatically generated'}
          </div>

          <p className="mt-1 text-xs text-app-muted">
            The service code remains fixed after creation.
          </p>
        </div>

        <label className={labelClass}>
          Description

          <textarea
            rows={5}
            value={description}
            onChange={event =>
              setDescription(event.target.value)
            }
            placeholder="Describe everything included in this service..."
            className={inputClass}
          />
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-app-border p-4">
          <input
            type="checkbox"
            checked={active}
            onChange={event =>
              setActive(event.target.checked)
            }
            className="mt-1 h-4 w-4 accent-brand-secondary"
          />

          <div>
            <p className="text-sm font-semibold text-app-text">
              Active Service
            </p>

            <p className="mt-1 text-xs text-app-muted">
              Controls whether the service is active in the catalog.
              Historical records are retained.
            </p>
          </div>
        </label>
      </fieldset>

      <ErrorNotice message={error} />

      <div className="flex flex-wrap justify-end gap-3 border-t border-app-border pt-5">
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className={secondaryButton}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={demo || saving}
          className={primaryButton}
        >
          {saving
            ? <LoaderCircle size={18} className="animate-spin" />
            : <Save size={18} />}

          {demo
            ? 'Preview Only'
            : saving
              ? 'Saving...'
              : service
                ? 'Save General Information'
                : 'Create Service'}
        </button>
      </div>
    </form>
  )
}

// ==========================================
// PRICING CONFIGURATION
// ==========================================

function PricingEditor({
  companyId,
  demo,
  service,
  saving,
  setSaving,
  onSaved
}: Props & {
  service: CatalogService
  saving: boolean
  setSaving: (value: boolean) => void
  onSaved: (id: string, message: string) => void
}) {
  const currentRules =
    getCurrentPriceRules(service)

  const defaultRule = currentRules.find(rule =>
    rule.minimumLength === null &&
    rule.maximumLength === null
  )

  const advancedRules = service.pricingRules.some(rule =>
    rule.isActive &&
    (
      rule.effectiveUntil === null ||
      Date.parse(rule.effectiveUntil) > Date.now()
    ) &&
    (
      rule.minimumLength !== null ||
      rule.maximumLength !== null ||
      Date.parse(rule.effectiveFrom) > Date.now()
    )
  )

  const [method, setMethod] = useState<PricingMethod>(
    defaultRule?.pricingMethod ?? 'per_foot'
  )

  const [rate, setRate] = useState(
    defaultRule?.rateCents != null
      ? (defaultRule.rateCents / 100).toFixed(2)
      : ''
  )

  const [minimum, setMinimum] = useState(
    defaultRule?.minimumChargeCents != null
      ? (defaultRule.minimumChargeCents / 100).toFixed(2)
      : ''
  )

  const [exampleLength, setExampleLength] =
    useState('32')

  const [error, setError] = useState('')

  let examplePrice: number | null = null

  if (method !== 'custom_quote') {
    try {
      const rateCents = parseMoney(rate)

      const minimumCents = minimum.trim()
        ? parseMoney(minimum)
        : 0

      const length = Number(exampleLength)

      const calculated =
        method === 'per_foot'
          ? (
            Number.isFinite(length) && length > 0
              ? Math.round(rateCents * length)
              : NaN
          )
          : rateCents

      const result = Math.max(
        calculated,
        minimumCents
      )

      if (Number.isSafeInteger(result)) {
        examplePrice = result
      }
    } catch {
      examplePrice = null
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (
      demo ||
      saving ||
      advancedRules ||
      !service.isActive
    ) return

    setSaving(true)
    setError('')

    try {
      if (!companyId) {
        throw new Error(
          'No company account is available.'
        )
      }

      await saveServicePrice(
        companyId,
        service.id,
        {
          pricingMethod: method,

          rateCents:
            method === 'custom_quote'
              ? null
              : parseMoney(rate),

          minimumChargeCents:
            method === 'custom_quote' ||
            !minimum.trim()
              ? null
              : parseMoney(minimum)
        }
      )

      onSaved(
        service.id,
        `Pricing updated for ${service.name}.`
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save pricing.'
      )
    } finally {
      setSaving(false)
    }
  }

  const pricingMethods: {
    value: PricingMethod
    title: string
    description: string
  }[] = [
    {
      value: 'per_foot',
      title: 'Price Per Foot',
      description:
        'Automatically calculates from vessel length.'
    },
    {
      value: 'flat_rate',
      title: 'Flat Rate',
      description:
        'A fixed price for the entire service.'
    },
    {
      value: 'custom_quote',
      title: 'Custom Quote',
      description:
        'Requires an individually approved price.'
    }
  ]

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        <div>
          <h2 className="text-xl font-semibold text-app-text">
            Pricing Configuration
          </h2>

          <p className="mt-1 text-sm text-app-muted">
            Configure the standard pricing structure for {service.name}.
          </p>
        </div>

        {!service.isActive && (
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            Activate this service in General before configuring pricing.
          </p>
        )}

        {advancedRules && (
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            This service contains advanced or future pricing rules.
            Default pricing cannot be replaced here.
          </p>
        )}

        <fieldset
          disabled={
            saving ||
            advancedRules ||
            !service.isActive
          }
          className="space-y-5"
        >
          <div>
            <p className={labelClass}>
              Pricing Method
            </p>

            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              {pricingMethods.map(item => (
                <label
                  key={item.value}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    method === item.value
                      ? 'border-brand-secondary bg-blue-50'
                      : 'border-app-border hover:bg-app-background'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="pricing-method"
                      value={item.value}
                      checked={method === item.value}
                      onChange={() =>
                        setMethod(item.value)
                      }
                      className="accent-brand-secondary"
                    />

                    <p className="text-sm font-semibold text-app-text">
                      {item.title}
                    </p>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-app-muted">
                    {item.description}
                  </p>
                </label>
              ))}
            </div>
          </div>

          {method !== 'custom_quote' && (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className={labelClass}>
                  {method === 'per_foot'
                    ? 'Rate Per Foot ($)'
                    : 'Flat Service Rate ($)'}

                  <input
                    required
                    inputMode="decimal"
                    value={rate}
                    onChange={event =>
                      setRate(event.target.value)
                    }
                    placeholder="Enter approved rate"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  Minimum Service Charge ($)

                  <input
                    inputMode="decimal"
                    value={minimum}
                    onChange={event =>
                      setMinimum(event.target.value)
                    }
                    placeholder="Optional"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="rounded-xl border border-app-border bg-app-background p-5">
                <h3 className="font-semibold text-app-text">
                  Automatic Pricing Preview
                </h3>

                <p className="mt-1 text-xs text-app-muted">
                  Test the pricing rule before saving.
                </p>

                <div className="mt-4 grid items-end gap-5 sm:grid-cols-2">
                  {method === 'per_foot' && (
                    <label className={labelClass}>
                      Example Vessel Length (ft)

                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={exampleLength}
                        onChange={event =>
                          setExampleLength(
                            event.target.value
                          )
                        }
                        className={inputClass}
                      />
                    </label>
                  )}

                  <div>
                    <p className="text-xs text-app-muted">
                      Calculated Service Price
                    </p>

                    <p className="mt-1 text-3xl font-bold text-brand-primary">
                      {examplePrice === null
                        ? 'Awaiting rate'
                        : formatMoney(examplePrice)}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs text-app-muted">
                  Includes the configured minimum charge.
                  The example vessel length is not saved.
                </p>
              </div>
            </>
          )}

          {method === 'custom_quote' && (
            <p className="rounded-xl bg-app-background p-4 text-sm text-app-muted">
              This service has no automatic standard price.
              An approved individual quote will be required.
            </p>
          )}
        </fieldset>

        <ErrorNotice message={error} />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-app-border pt-5">
          <p className="max-w-md text-xs leading-relaxed text-app-muted">
            Updating pricing retains previous pricing rules.
            Existing job prices are not changed.
          </p>

          <button
            type="submit"
            disabled={
              demo ||
              saving ||
              advancedRules ||
              !service.isActive
            }
            className={primaryButton}
          >
            {saving
              ? <LoaderCircle size={18} className="animate-spin" />
              : <Save size={18} />}

            {demo
              ? 'Preview Only'
              : saving
                ? 'Saving...'
                : 'Save Pricing'}
          </button>
        </div>
      </form>

      {/* PRICING HISTORY */}

      <section className="border-t border-app-border pt-6">
        <h3 className="flex items-center gap-2 font-semibold text-app-text">
          <History
            size={20}
            className="text-brand-secondary"
          />

          Pricing Rules & History
        </h3>

        <div className="mt-4 space-y-3">
          {service.pricingRules.length === 0 && (
            <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">
              No pricing rules have been configured.
            </p>
          )}

          {service.pricingRules.map(rule => {
            const current = currentRules.some(
              item => item.id === rule.id
            )

            return (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-app-border p-4"
              >
                <div>
                  <p className="font-semibold text-app-text">
                    {priceLabel(rule)}
                  </p>

                  <p className="mt-1 text-xs text-app-muted">
                    {lengthLabel(rule)}
                  </p>

                  {rule.minimumChargeCents !== null && (
                    <p className="mt-1 text-xs text-app-muted">
                      Minimum: {formatMoney(
                        rule.minimumChargeCents
                      )}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-app-muted">
                    {formatDate(rule.effectiveFrom)}
                    {' - '}
                    {rule.effectiveUntil
                      ? formatDate(rule.effectiveUntil)
                      : 'No end date'}
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    current
                      ? 'bg-green-50 text-green-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {current
                    ? 'Current'
                    : rule.isActive
                      ? 'Not currently effective'
                      : 'Retired'}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* ADVANCED PRICING */}

      <div className="rounded-xl border border-app-border p-5">
        <h3 className="font-semibold text-app-text">
          Advanced Pricing
        </h3>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            {
              title: 'Vessel Length Brackets',
              description:
                'Different rates for different vessel sizes.'
            },
            {
              title: 'Vessel-Specific Agreements',
              description:
                'Negotiated pricing for individual vessels.'
            }
          ].map(item => (
            <div
              key={item.title}
              className="rounded-lg bg-app-background p-4"
            >
              <p className="flex items-center gap-2 text-sm font-medium text-app-text">
                <Lock size={15} />
                {item.title}
              </p>

              <p className="mt-2 text-xs text-app-muted">
                {item.description}
              </p>

              <p className="mt-3 text-xs font-medium text-app-muted">
                Awaiting integration
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ==========================================
// FUTURE CONFIGURATION SECTIONS
// ==========================================

const futureSections = {
  Checklist: {
    description:
      'Define the tasks performed during this specific service.',

    features: [
      'Before-condition survey requirements',
      'Service-specific task checklist',
      'Required photos and walkthrough videos',
      'After-condition survey requirements',
      'Final quality and vessel security checks'
    ]
  },

  Qualifications: {
    description:
      'Define the qualifications needed to perform this service.',

    features: [
      'Required certifications',
      'Required technical skills',
      'Safety qualifications',
      'Crew leader requirements',
      'Service-specific performance history'
    ]
  },

  Weather: {
    description:
      'Configure approved environmental requirements for this service.',

    features: [
      'Rain and precipitation restrictions',
      'Wind restrictions',
      'Temperature requirements',
      'Humidity and product application requirements',
      'Weather-related scheduling warnings'
    ]
  },

  Scheduling: {
    description:
      'Connect service requirements to the Job Planning Panel.',

    features: [
      'Default service duration',
      'Historical duration estimates',
      'Recommended crew size',
      'Crew performance and compatibility',
      'Travel time and customer scheduling preferences'
    ]
  },

  SOPs: {
    description:
      'Connect approved technical and safety procedures to this service.',

    features: [
      'Illustrated service instructions',
      'Safety procedures',
      'Product application instructions',
      'Training videos',
      'Linked training and certifications'
    ]
  }
}

type FutureTab = keyof typeof futureSections

function FutureConfiguration({
  tab
}: {
  tab: FutureTab
}) {
  const section = futureSections[tab]

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-app-text">
          {tab} Configuration
        </h2>

        <p className="mt-2 text-sm text-app-muted">
          {section.description}
        </p>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-blue-900">
          <Lock size={17} />
          Awaiting Database Integration
        </p>

        <p className="mt-2 text-xs text-blue-800">
          This section is part of the service configuration design.
          Its settings will become editable when the corresponding
          system is implemented.
        </p>
      </div>

      <div className="divide-y divide-app-border rounded-xl border border-app-border">
        {section.features.map(feature => (
          <div
            key={feature}
            className="flex items-center justify-between gap-4 p-4"
          >
            <p className="text-sm font-medium text-app-text">
              {feature}
            </p>

            <span className="shrink-0 text-xs text-app-muted">
              Pending
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ==========================================
// MAIN SERVICES PAGE
// ==========================================

export default function ServicesPage({
  companyId,
  demo = false
}: Props) {
  const [search, setSearch] = useState('')

  const [showInactive, setShowInactive] =
    useState(false)

  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [selectedId, setSelectedId] =
    useState<string | null>(null)

  const [creating, setCreating] =
    useState(false)

  const [tab, setTab] =
    useState<Tab>('General')

  const [saving, setSaving] =
    useState(false)

  const [message, setMessage] =
    useState('')

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ========================================
  // LOAD SERVICE CATALOG
  // ========================================

  useEffect(() => {
    if (demo || !companyId) return

    let active = true

    getServices(companyId)
      .then(services => {
        if (active) {
          setResult({
            key: requestKey,
            services
          })
        }
      })
      .catch(error => {
        if (active) {
          setResult({
            key: requestKey,
            services: [],
            error:
              error instanceof Error
                ? error.message
                : 'Unable to load services.'
          })
        }
      })

    return () => {
      active = false
    }
  }, [companyId, demo, requestKey])

  const services = demo
    ? demoServices
    : result?.key === requestKey
      ? result.services
      : []

  const loading =
    !demo &&
    Boolean(companyId) &&
    result?.key !== requestKey

  const error = demo
    ? undefined
    : !companyId
      ? 'No company account is available.'
      : result?.key === requestKey
        ? result.error
        : undefined

  const selectedService = services.find(
    service => service.id === selectedId
  )

  const activeServices = services.filter(
    service => service.isActive
  )

  const configuredServices = activeServices.filter(
    service =>
      getCurrentPriceRules(service).length > 0
  )

  const filteredServices = services.filter(service =>
    (showInactive || service.isActive) &&
    [
      service.name,
      service.serviceCode,
      service.description
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  // ========================================
  // NAVIGATION
  // ========================================

  function openService(
    serviceId: string,
    initialTab: Tab = 'General'
  ) {
    setMessage('')
    setCreating(false)
    setSelectedId(serviceId)
    setTab(initialTab)

    window.scrollTo(0, 0)
  }

  function createService() {
    setMessage('')
    setSelectedId(null)
    setCreating(true)
    setTab('General')
  }

  function closeEditor() {
    if (saving) return

    setCreating(false)
    setSelectedId(null)
    setMessage('')
    setTab('General')
  }

  function handleSaved(
    id: string,
    text: string
  ) {
    const wasCreating = creating

    setCreating(false)
    setSelectedId(id)
    setMessage(text)

    if (wasCreating) {
      setTab('Pricing')
    }

    setRevision(previous => previous + 1)
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 rounded-xl border border-app-border bg-white p-16 text-app-muted">
        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />

        Loading service catalog...
      </div>
    )
  }

  // ========================================
  // ERROR STATE
  // ========================================

  if (error) {
    return (
      <div className="space-y-4 rounded-xl border border-app-border bg-white p-6">
        <h1 className="text-xl font-semibold text-app-text">
          Unable to Load Services
        </h1>

        <ErrorNotice message={error} />

        <button
          type="button"
          onClick={() =>
            setRevision(previous => previous + 1)
          }
          className={secondaryButton}
        >
          <RefreshCw size={17} />
          Try Again
        </button>
      </div>
    )
  }

  // ========================================
  // INDIVIDUAL SERVICE EDITOR
  // ========================================

  if (creating || selectedId) {
    if (!creating && !selectedService) {
      return (
        <div className={`${sectionClass} space-y-4`}>
          <h2 className="font-semibold text-app-text">
            Service not found
          </h2>

          <button
            type="button"
            onClick={closeEditor}
            className={secondaryButton}
          >
            <ArrowLeft size={17} />
            Back to Services
          </button>
        </div>
      )
    }

    return (
      <div className="space-y-6">

        {/* BACK BUTTON */}

        <button
          type="button"
          disabled={saving}
          onClick={closeEditor}
          className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary disabled:opacity-50"
        >
          <ArrowLeft size={17} />
          Back to Services & Pricing
        </button>

        {/* PAGE HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-secondary">
              Service Configuration
            </p>

            <h1 className="mt-1 text-3xl font-bold text-app-text">
              {creating
                ? 'Create New Service'
                : selectedService?.name}
            </h1>

            <p className="mt-1 text-sm text-app-muted">
              {creating
                ? 'Add a service to the company catalog.'
                : selectedService?.serviceCode}
            </p>
          </div>

          {selectedService && (
            <StatusLabel
              active={selectedService.isActive}
            />
          )}
        </div>

        {/* DEMO MODE */}

        {demo && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            Demonstration mode. Changes will not be saved.
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {message && (
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {message}
          </div>
        )}

        {/* SERVICE SUMMARY */}

        {selectedService && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={sectionClass}>
              <p className="text-sm text-app-muted">
                Current Pricing
              </p>

              <p className="mt-2 text-xl font-bold text-brand-primary">
                {pricingSummary(selectedService)}
              </p>
            </div>

            <div className={sectionClass}>
              <p className="text-sm text-app-muted">
                Service Status
              </p>

              <p className="mt-2 text-xl font-bold text-app-text">
                {selectedService.isActive
                  ? 'Active'
                  : 'Inactive'}
              </p>
            </div>
          </div>
        )}

        {/* CONFIGURATION TABS */}

        <section className="overflow-hidden rounded-xl border border-app-border bg-white">
          <nav
            aria-label="Service configuration sections"
            className="flex flex-wrap gap-2 border-b border-app-border bg-app-background p-3"
          >
            {tabs.map(item => (
              <button
                key={item.name}
                type="button"
                aria-pressed={tab === item.name}
                disabled={
                  saving ||
                  (creating && item.name !== 'General')
                }
                onClick={() => {
                  setMessage('')
                  setTab(item.name)
                }}
                className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  tab === item.name
                    ? 'bg-brand-primary text-white'
                    : 'text-app-muted hover:bg-white hover:text-brand-secondary'
                }`}
              >
                <item.icon size={17} />

                {item.name}
              </button>
            ))}
          </nav>

          <div className="p-5 sm:p-6">

            {/* GENERAL */}

            {tab === 'General' && (
              <GeneralEditor
                key={`general-${selectedId ?? 'new'}-${revision}`}
                companyId={companyId}
                demo={demo}
                service={selectedService}
                saving={saving}
                setSaving={setSaving}
                onSaved={handleSaved}
                onCancel={closeEditor}
              />
            )}

            {/* PRICING */}

            {tab === 'Pricing' && selectedService && (
              <PricingEditor
                key={`pricing-${selectedService.id}-${revision}`}
                companyId={companyId}
                demo={demo}
                service={selectedService}
                saving={saving}
                setSaving={setSaving}
                onSaved={handleSaved}
              />
            )}

            {/* EQUIPMENT */}

            {tab === 'Equipment' && selectedService && (
              <ServiceEquipmentEditor
                key={`equipment-${selectedService.id}`}
                companyId={companyId}
                serviceId={selectedService.id}
                serviceName={selectedService.name}
                demo={demo}
                saving={saving}
                setSaving={setSaving}
              />
            )}

            {/* FUTURE CONFIGURATION */}

            {tab !== 'General' &&
              tab !== 'Pricing' &&
              tab !== 'Equipment' && (
                <FutureConfiguration tab={tab} />
            )}

          </div>
        </section>

        <p className="text-xs text-app-muted">
          Save changes in the current section before switching tabs.
        </p>

      </div>
    )
  }

  // ========================================
  // SERVICE CATALOG VIEW
  // ========================================

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-app-text">
            Services & Pricing
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage service packages, pricing and operational requirements.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {!demo && (
            <button
              type="button"
              onClick={() =>
                setRevision(previous => previous + 1)
              }
              className={secondaryButton}
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          )}

          <button
            type="button"
            onClick={createService}
            className={primaryButton}
          >
            <Plus size={19} />
            New Service
          </button>
        </div>
      </div>

      {/* DEMO NOTICE */}

      {demo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration catalog. Changes are not saved.
        </div>
      )}

      {/* CATALOG STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            title: 'Active Services',
            value: activeServices.length
          },
          {
            title: 'Pricing Configured',
            value: configuredServices.length
          },
          {
            title: 'Awaiting Pricing',
            value:
              activeServices.length -
              configuredServices.length
          }
        ].map(stat => (
          <div
            key={stat.title}
            className={sectionClass}
          >
            <p className="text-sm text-app-muted">
              {stat.title}
            </p>

            <p className="mt-2 text-3xl font-bold text-app-text">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* SEARCH AND FILTER */}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-app-border bg-white p-4">
        <div className="relative w-full sm:max-w-md">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
          />

          <input
            type="search"
            aria-label="Search services"
            value={search}
            onChange={event =>
              setSearch(event.target.value)
            }
            placeholder="Search services..."
            className="w-full rounded-lg border border-app-border bg-app-background py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-secondary"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-app-muted">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={event =>
              setShowInactive(event.target.checked)
            }
            className="h-4 w-4 accent-brand-secondary"
          />

          Show inactive services
        </label>
      </div>

      {/* SERVICE CARDS */}

      {filteredServices.length === 0 ? (
        <div className={`${sectionClass} py-12 text-center text-app-muted`}>
          <ClipboardList
            size={32}
            className="mx-auto mb-3"
          />

          No services found.
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {filteredServices.map(service => (
            <article
              key={service.id}
              className={sectionClass}
            >

              {/* SERVICE HEADER */}

              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-lg bg-app-background p-3 text-brand-secondary">
                    <ClipboardList size={24} />
                  </div>

                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        openService(service.id)
                      }
                      className="text-left text-lg font-semibold text-app-text hover:text-brand-secondary"
                    >
                      {service.name}
                    </button>

                    <p className="mt-1 text-xs text-app-muted">
                      {service.serviceCode}
                    </p>
                  </div>
                </div>

                <StatusLabel
                  active={service.isActive}
                />
              </div>

              {/* DESCRIPTION */}

              <p className="mt-4 text-sm text-app-muted">
                {service.description ||
                  'No description configured.'}
              </p>

              {/* PRICING SUMMARY */}

              <div className="mt-4 rounded-lg bg-app-background p-4">
                <p className="flex items-center gap-2 text-xs font-medium text-app-muted">
                  <Wallet size={16} />
                  Current Pricing
                </p>

                <p className="mt-2 text-lg font-semibold text-brand-primary">
                  {pricingSummary(service)}
                </p>

                {getCurrentPriceRules(service).map(rule => (
                  <div
                    key={rule.id}
                    className="mt-2 text-xs text-app-muted"
                  >
                    {lengthLabel(rule)}

                    {rule.minimumChargeCents !== null && (
                      <>
                        {' | Minimum: '}
                        {formatMoney(
                          rule.minimumChargeCents
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* CONFIGURATION SHORTCUTS */}

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {tabs
                  .filter(item =>
                    item.name !== 'General' &&
                    item.name !== 'Pricing'
                  )
                  .map(item => (
                    <button
                      type="button"
                      key={item.name}
                      onClick={() =>
                        openService(
                          service.id,
                          item.name
                        )
                      }
                      className="rounded-lg border border-app-border p-3 text-left transition hover:border-brand-secondary hover:bg-app-background"
                    >
                      <item.icon
                        size={18}
                        className="mb-2 text-brand-secondary"
                      />

                      <p className="text-xs font-medium text-app-text">
                        {item.name}
                      </p>

                      <p
                        className={`mt-1 text-xs ${
                          item.name === 'Equipment'
                            ? 'text-brand-secondary'
                            : 'text-app-muted'
                        }`}
                      >
                        {item.name === 'Equipment'
                          ? 'Configure'
                          : 'Pending'}
                      </p>
                    </button>
                  ))}
              </div>

              {/* SERVICE ACTIONS */}

              <div className="mt-5 flex flex-wrap gap-3 border-t border-app-border pt-4">
                <button
                  type="button"
                  onClick={() =>
                    openService(service.id)
                  }
                  className={`${primaryButton} flex-1`}
                >
                  <Pencil size={17} />
                  Edit Service
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openService(service.id, 'Pricing')
                  }
                  className={`${secondaryButton} flex-1`}
                >
                  <Wallet size={17} />
                  Pricing
                </button>
              </div>

            </article>
          ))}
        </div>
      )}
    </div>
  )
}