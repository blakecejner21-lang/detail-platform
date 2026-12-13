
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'

import {
  ArrowLeft,
  Ship,
  Plus,
  Pencil,
  Search,
  RefreshCw,
  MapPin,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  Save,
  LoaderCircle,
  AlertCircle,
  History,
  Camera,
  CalendarDays,
  Wallet,
  Sparkles,
  MessageSquare,
  ChevronRight
} from 'lucide-react'

import StatCard from '../../components/ui/StatCard'

import {
  createEmptyVessel,
  createEmptyAccess,
  getVessels,
  getVesselCustomers,
  getVesselAccess,
  saveVessel,
  saveVesselAccess,
  demoVessels,
  demoVesselCustomers
} from '../../services/vesselService'

import type {
  Vessel,
  VesselDraft,
  VesselCustomer,
  VesselAccess
} from '../../services/vesselService'

type Props = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  vessels: Vessel[]
  customers: VesselCustomer[]
  error?: string
}

const cardClass =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const fieldClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const storageOptions = [
  { value: '', label: 'Not recorded' },
  { value: 'in_water', label: 'In Water' },
  { value: 'boat_lift', label: 'Boat Lift' },
  { value: 'trailer', label: 'Trailer' },
  { value: 'dry_storage', label: 'Dry Storage' },
  { value: 'boatyard', label: 'Boatyard' },
  { value: 'other', label: 'Other' }
]

const liftOptions = [
  { value: '', label: 'Not recorded' },
  { value: 'raised', label: 'Raised' },
  { value: 'lowered', label: 'Lowered' },
  { value: 'as_found', label: 'As Found' },
  {
    value: 'specific_instructions',
    label: 'Follow Specific Instructions'
  },
  { value: 'not_applicable', label: 'Not Applicable' }
]

function optionLabel(
  options: { value: string; label: string }[],
  value: string
) {
  return options.find(
    option => option.value === value
  )?.label ?? 'Not recorded'
}

function booleanLabel(value: boolean | null) {
  return value === null
    ? 'Not recorded'
    : value
      ? 'Yes'
      : 'No'
}

function vesselAddress(vessel: Vessel) {
  return [
    vessel.addressLine1,
    vessel.addressLine2,
    [vessel.city, vessel.state, vessel.postalCode]
      .filter(Boolean)
      .join(' ')
  ].filter(Boolean).join('\n')
}

function StatusLabel({ active }: { active: boolean }) {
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

function ErrorNotice({ message }: { message: string }) {
  if (!message) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <AlertCircle size={19} className="shrink-0" />
      {message}
    </div>
  )
}

function BackButton({
  onClick,
  label,
  disabled = false
}: {
  onClick: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary disabled:opacity-50"
    >
      <ArrowLeft size={17} />
      {label}
    </button>
  )
}

function Section({
  title,
  children
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className={cardClass}>
      <h2 className="text-lg font-semibold text-app-text">
        {title}
      </h2>
      <div className="mt-5 space-y-5">
        {children}
      </div>
    </section>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  multiline = false,
  numeric = false
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  multiline?: boolean
  numeric?: boolean
}) {
  return (
    <label className={labelClass}>
      {label}

      {multiline ? (
        <textarea
          rows={3}
          value={value}
          required={required}
          onChange={event =>
            onChange(event.target.value)
          }
          placeholder={placeholder}
          className={fieldClass}
        />
      ) : (
        <input
          value={value}
          required={required}
          inputMode={numeric ? 'decimal' : 'text'}
          onChange={event =>
            onChange(event.target.value)
          }
          placeholder={placeholder}
          className={fieldClass}
        />
      )}
    </label>
  )
}

function SelectField({
  label,
  value,
  options,
  onChange
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <label className={labelClass}>
      {label}

      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        className={fieldClass}
      >
        {options.map(option => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function YesNoField({
  label,
  value,
  onChange
}: {
  label: string
  value: boolean | null
  onChange: (value: boolean | null) => void
}) {
  return (
    <SelectField
      label={label}
      value={
        value === null
          ? 'unknown'
          : value
            ? 'yes'
            : 'no'
      }
      options={[
        { value: 'unknown', label: 'Not recorded' },
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' }
      ]}
      onChange={value =>
        onChange(
          value === 'unknown'
            ? null
            : value === 'yes'
        )
      }
    />
  )
}

// ==================================================
// VESSEL EDITOR
// ==================================================

function VesselEditor({
  companyId,
  demo,
  vessel,
  customers,
  initialCustomerId,
  onBack,
  onSaved
}: Props & {
  vessel?: Vessel
  customers: VesselCustomer[]
  initialCustomerId?: string
  onBack: () => void
  onSaved: (id: string) => void
}) {

  const [draft, setDraft] = useState<VesselDraft>(
    vessel ?? {
      ...createEmptyVessel(),
      customerId:
        customers.find(customer =>
          customer.id === initialCustomerId &&
          customer.isActive
        )?.id ?? ''
    }
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function update<K extends keyof VesselDraft>(
    key: K,
    value: VesselDraft[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value
    }))
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (demo || saving) return

    setSaving(true)
    setError('')

    try {

      if (!companyId) {
        throw new Error('No company account is available.')
      }

      const id = await saveVessel(
        companyId,
        vessel?.id ?? null,
        draft
      )

      onSaved(id)

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save vessel.'
      )

    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      <BackButton
        onClick={onBack}
        disabled={saving}
        label={vessel ? 'Back to Vessel' : 'Back to Vessels'}
      />

      <div>
        <h1 className="text-3xl font-bold text-app-text">
          {vessel ? 'Edit Vessel' : 'New Vessel'}
        </h1>

        <p className="mt-1 text-sm text-app-muted">
          Record vessel details, service location and operational requirements.
        </p>
      </div>

      {demo && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration mode. Changes are not saved.
        </p>
      )}

      <ErrorNotice message={error} />

      <form onSubmit={handleSubmit} className="space-y-6">

        <fieldset
          disabled={saving}
          className="min-w-0 space-y-6"
        >

          <Section title="Owner & Vessel Information">

            <label className={labelClass}>
              Customer

              <select
                required
                disabled={Boolean(vessel)}
                value={draft.customerId}
                onChange={event =>
                  update('customerId', event.target.value)
                }
                className={fieldClass}
              >

                <option value="">Select a customer</option>

                {customers
                  .filter(customer =>
                    customer.isActive ||
                    customer.id === draft.customerId
                  )
                  .map(customer => (
                    <option
                      key={customer.id}
                      value={customer.id}
                    >
                      {customer.name}
                      {!customer.isActive ? ' (Inactive)' : ''}
                    </option>
                  ))}

              </select>

            </label>

            {vessel && (
              <p className="text-xs text-app-muted">
                Ownership transfers will be managed separately
                to protect service history.
              </p>
            )}

            <div className="grid gap-5 sm:grid-cols-2">

              <TextField
                label="Vessel Name"
                required
                value={draft.name}
                onChange={value => update('name', value)}
              />

              <TextField
                label="Length (ft)"
                required
                numeric
                value={draft.length}
                onChange={value => update('length', value)}
                placeholder="32"
              />

              <TextField
                label="Manufacturer"
                value={draft.manufacturer}
                onChange={value =>
                  update('manufacturer', value)
                }
              />

              <TextField
                label="Model"
                value={draft.model}
                onChange={value => update('model', value)}
              />

              <TextField
                label="Model Year"
                numeric
                value={draft.modelYear}
                onChange={value =>
                  update('modelYear', value)
                }
              />

              <TextField
                label="Registration Number"
                value={draft.registrationNumber}
                onChange={value =>
                  update('registrationNumber', value)
                }
              />

            </div>

            <p className="rounded-lg bg-app-background p-3 text-xs text-app-muted">
              Vessel length will be used to automatically calculate
              service prices from the pricing catalog.
            </p>

          </Section>

          <Section title="Service Location">

            <div className="grid gap-5 sm:grid-cols-2">

              <TextField
                label="Location Name"
                value={draft.location}
                onChange={value => update('location', value)}
                placeholder="Marina, residence or boatyard"
              />

              <SelectField
                label="Storage Type"
                value={draft.storageType}
                options={storageOptions}
                onChange={value =>
                  update('storageType', value)
                }
              />

              <TextField
                label="Marina Name"
                value={draft.marinaName}
                onChange={value =>
                  update('marinaName', value)
                }
              />

              <TextField
                label="Slip Number"
                value={draft.slipNumber}
                onChange={value =>
                  update('slipNumber', value)
                }
              />

            </div>

            <TextField
              label="Street Address"
              value={draft.addressLine1}
              onChange={value =>
                update('addressLine1', value)
              }
            />

            <TextField
              label="Address Line 2"
              value={draft.addressLine2}
              onChange={value =>
                update('addressLine2', value)
              }
              placeholder="Unit, building or additional address details"
            />

            <div className="grid gap-5 sm:grid-cols-2">

              <TextField
                label="City"
                value={draft.city}
                onChange={value => update('city', value)}
              />

              <TextField
                label="State"
                value={draft.state}
                onChange={value => update('state', value)}
              />

              <TextField
                label="ZIP / Postal Code"
                value={draft.postalCode}
                onChange={value =>
                  update('postalCode', value)
                }
              />

              <TextField
                label="Country Code"
                required
                value={draft.country}
                onChange={value => update('country', value)}
                placeholder="US"
              />

            </div>

            <TextField
              label="Arrival Instructions"
              multiline
              value={draft.arrivalInstructions}
              onChange={value =>
                update('arrivalInstructions', value)
              }
              placeholder="Where to enter, dock directions and arrival requirements..."
            />

            <TextField
              label="Parking Instructions"
              multiline
              value={draft.parkingInstructions}
              onChange={value =>
                update('parkingInstructions', value)
              }
            />

          </Section>

          <Section title="Facilities & Access">

            <div className="grid gap-5 sm:grid-cols-2">

              <YesNoField
                label="Water Available"
                value={draft.waterAvailable}
                onChange={value =>
                  update('waterAvailable', value)
                }
              />

              <YesNoField
                label="Electrical Power Available"
                value={draft.powerAvailable}
                onChange={value =>
                  update('powerAvailable', value)
                }
              />

              <YesNoField
                label="Customer Presence Required"
                value={draft.customerPresenceRequired}
                onChange={value =>
                  update('customerPresenceRequired', value)
                }
              />

              <YesNoField
                label="Advance Notice Required"
                value={draft.advanceNoticeRequired}
                onChange={value =>
                  update('advanceNoticeRequired', value)
                }
              />

            </div>

            <TextField
              label="General Access Instructions"
              multiline
              value={draft.accessInstructions}
              onChange={value =>
                update('accessInstructions', value)
              }
              placeholder="Non-sensitive access requirements..."
            />

            <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

              <LockKeyhole size={20} className="shrink-0" />

              <p>
                Gate codes, dock codes and other sensitive access
                details are managed separately in Restricted Access
                after the vessel profile is saved.
              </p>

            </div>

          </Section>

          <Section title="Lift & Departure Requirements">

            <SelectField
              label="Required Lift Position After Service"
              value={draft.liftReturnPosition}
              options={liftOptions}
              onChange={value =>
                update('liftReturnPosition', value)
              }
            />

            <TextField
              label="Lift Instructions"
              multiline
              value={draft.liftInstructions}
              onChange={value =>
                update('liftInstructions', value)
              }
              placeholder="Approved lift operation and vessel security requirements..."
            />

          </Section>

          <Section title="Vessel Condition & Status">

            <TextField
              label="Standing Vessel Notes"
              multiline
              value={draft.conditionNotes}
              onChange={value =>
                update('conditionNotes', value)
              }
              placeholder="Known issues, special surfaces or recurring considerations..."
            />

            <p className="text-xs text-app-muted">
              Individual before-and-after surveys will be recorded
              separately for each service appointment.
            </p>

            <label className="flex items-center gap-3 rounded-lg border border-app-border p-4">

              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={event =>
                  update('isActive', event.target.checked)
                }
                className="h-4 w-4 accent-brand-secondary"
              />

              <span className="text-sm font-medium text-app-text">
                Active Vessel
              </span>

            </label>

          </Section>

        </fieldset>

        <div className={`${cardClass} flex flex-wrap justify-end gap-3`}>

          <button
            type="button"
            disabled={saving}
            onClick={onBack}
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
                : 'Save Vessel'}
          </button>

        </div>

      </form>

    </div>
  )
}

// ==================================================
// RESTRICTED ACCESS EDITOR
// ==================================================

function RestrictedAccessEditor({
  companyId,
  demo,
  vessel,
  onBack,
  onSaved
}: Props & {
  vessel: Vessel
  onBack: () => void
  onSaved: () => void
}) {

  const [access, setAccess] = useState<VesselAccess | null>(
    demo ? createEmptyAccess() : null
  )

  const [showCodes, setShowCodes] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getVesselAccess(companyId, vessel.id)
      .then(data => {
        if (active) setAccess(data)
      })
      .catch(() => {
        if (active) {
          setError('Unable to retrieve restricted access information.')
        }
      })

    return () => {
      active = false
    }

  }, [companyId, demo, vessel.id])

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (demo || saving || !access || !companyId) return

    setSaving(true)
    setError('')

    try {

      await saveVesselAccess(
        companyId,
        vessel.id,
        access
      )

      onSaved()

    } catch {

      setError(
        'Unable to save restricted access information. Please try again.'
      )

    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      <BackButton
        onClick={onBack}
        disabled={saving}
        label="Back to Vessel"
      />

      <div>

        <h1 className="flex items-center gap-3 text-3xl font-bold text-app-text">
          <LockKeyhole
            size={27}
            className="text-brand-secondary"
          />
          Restricted Access
        </h1>

        <p className="mt-2 text-sm text-app-muted">
          {vessel.name}
        </p>

      </div>

      <ErrorNotice message={error} />

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Authorized administrators only. Use fictional access
        codes during prototype testing.
      </div>

      {!access ? (

        !error && (
          <p className="flex items-center gap-3 text-sm text-app-muted">
            <LoaderCircle size={20} className="animate-spin" />
            Loading access information...
          </p>
        )

      ) : (

        <form
          onSubmit={handleSubmit}
          className={`${cardClass} space-y-5`}
          autoComplete="off"
        >

          <fieldset disabled={saving} className="space-y-5">

            <label className={labelClass}>
              Gate Code

              <input
                type={showCodes ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={access.gateCode}
                onChange={event =>
                  setAccess(previous =>
                    previous
                      ? {
                          ...previous,
                          gateCode: event.target.value
                        }
                      : previous
                  )
                }
                className={fieldClass}
              />
            </label>

            <label className={labelClass}>
              Dock Access Code

              <input
                type={showCodes ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={access.dockAccessCode}
                onChange={event =>
                  setAccess(previous =>
                    previous
                      ? {
                          ...previous,
                          dockAccessCode: event.target.value
                        }
                      : previous
                  )
                }
                className={fieldClass}
              />
            </label>

            <button
              type="button"
              onClick={() =>
                setShowCodes(previous => !previous)
              }
              className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
            >
              {showCodes
                ? <EyeOff size={17} />
                : <Eye size={17} />}

              {showCodes ? 'Hide Codes' : 'Reveal Codes'}
            </button>

            <TextField
              label="Additional Restricted Instructions"
              multiline
              value={access.additionalInstructions}
              onChange={value =>
                setAccess(previous =>
                  previous
                    ? {
                        ...previous,
                        additionalInstructions: value
                      }
                    : previous
                )
              }
            />

          </fieldset>

          <p className="text-xs text-app-muted">
            Clearing a field and saving removes the previously
            stored value.
          </p>

          <div className="flex justify-end gap-3">

            <button
              type="button"
              disabled={saving}
              onClick={onBack}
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
                ? <LoaderCircle size={17} className="animate-spin" />
                : <Save size={17} />}

              {demo
                ? 'Preview Only'
                : saving
                  ? 'Saving...'
                  : 'Save Access Information'}
            </button>

          </div>

        </form>

      )}

    </div>
  )
}

// ==================================================
// VESSEL PROFILE
// ==================================================

function InformationGrid({
  items
}: {
  items: { label: string; value: string }[]
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {items.map(item => (
        <div key={item.label}>
          <p className="text-xs text-app-muted">
            {item.label}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-app-text">
            {item.value || 'Not recorded'}
          </p>
        </div>
      ))}
    </div>
  )
}

function VesselProfile({
  vessel,
  onBack,
  onEdit,
  onAccess
}: {
  vessel: Vessel
  onBack: () => void
  onEdit: () => void
  onAccess: () => void
}) {

  const futureModules = [
    { title: 'Service History', icon: History },
    { title: 'Photos & Videos', icon: Camera },
    { title: 'Subscriptions', icon: CalendarDays },
    { title: 'Pricing Agreements', icon: Wallet },
    { title: 'Recommendations', icon: Sparkles },
    { title: 'Communications', icon: MessageSquare }
  ]

  return (
    <div className="space-y-6">

      <BackButton
        onClick={onBack}
        label="Back to Vessels"
      />

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-4">

          <div className="rounded-xl bg-white p-5 text-brand-secondary">
            <Ship size={34} />
          </div>

          <div>

            <h1 className="text-3xl font-bold text-app-text">
              {vessel.name}
            </h1>

            <p className="mt-1 text-sm text-app-muted">
              {[
                vessel.length ? `${vessel.length} ft` : '',
                vessel.manufacturer,
                vessel.model
              ].filter(Boolean).join(' · ') ||
                'Vessel information incomplete'}
            </p>

            <p className="mt-1 text-sm text-app-muted">
              Owner: {vessel.customerName}
            </p>

            <div className="mt-2">
              <StatusLabel active={vessel.isActive} />
            </div>

          </div>

        </div>

        <button
          type="button"
          onClick={onEdit}
          className={primaryButton}
        >
          <Pencil size={17} />
          Edit Vessel
        </button>

      </div>

      {!vessel.customerActive && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          The associated customer is inactive.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">

        <Section title="Vessel Information">

          <InformationGrid
            items={[
              { label: 'Manufacturer', value: vessel.manufacturer },
              { label: 'Model', value: vessel.model },
              { label: 'Model Year', value: vessel.modelYear },
              {
                label: 'Length',
                value: vessel.length ? `${vessel.length} ft` : ''
              },
              {
                label: 'Registration',
                value: vessel.registrationNumber
              },
              { label: 'Owner', value: vessel.customerName }
            ]}
          />

        </Section>

        <Section title="Service Location">

          <InformationGrid
            items={[
              { label: 'Location', value: vessel.location },
              { label: 'Marina', value: vessel.marinaName },
              { label: 'Slip Number', value: vessel.slipNumber },
              {
                label: 'Storage Type',
                value: optionLabel(storageOptions, vessel.storageType)
              },
              {
                label: 'Service Address',
                value: vesselAddress(vessel)
              },
              { label: 'Country', value: vessel.country }
            ]}
          />

        </Section>

        <Section title="Facilities & Arrival">

          <InformationGrid
            items={[
              {
                label: 'Water Available',
                value: booleanLabel(vessel.waterAvailable)
              },
              {
                label: 'Power Available',
                value: booleanLabel(vessel.powerAvailable)
              },
              {
                label: 'Customer Presence Required',
                value: booleanLabel(vessel.customerPresenceRequired)
              },
              {
                label: 'Advance Notice Required',
                value: booleanLabel(vessel.advanceNoticeRequired)
              },
              {
                label: 'Arrival Instructions',
                value: vessel.arrivalInstructions
              },
              {
                label: 'Parking Instructions',
                value: vessel.parkingInstructions
              },
              {
                label: 'General Access Instructions',
                value: vessel.accessInstructions
              }
            ]}
          />

        </Section>

        <Section title="Lift & Vessel Condition">

          <InformationGrid
            items={[
              {
                label: 'Required Departure Position',
                value: optionLabel(
                  liftOptions,
                  vessel.liftReturnPosition
                )
              },
              {
                label: 'Lift Instructions',
                value: vessel.liftInstructions
              },
              {
                label: 'Standing Vessel Notes',
                value: vessel.conditionNotes
              }
            ]}
          />

        </Section>

      </div>

      <section className={cardClass}>

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div className="flex items-start gap-3">

            <LockKeyhole
              size={24}
              className="mt-1 shrink-0 text-brand-secondary"
            />

            <div>

              <h2 className="font-semibold text-app-text">
                Restricted Access
              </h2>

              <p className="mt-1 text-sm text-app-muted">
                Gate codes, dock codes and private access instructions.
                These are not loaded in general vessel profiles.
              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={onAccess}
            className={secondaryButton}
          >
            <LockKeyhole size={17} />
            Manage Access
          </button>

        </div>

      </section>

      <section>

        <h2 className="mb-4 text-lg font-semibold text-app-text">
          Connected Vessel Records
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {futureModules.map(module => (
            <div key={module.title} className={cardClass}>

              <module.icon
                size={23}
                className="mb-3 text-brand-secondary"
              />

              <h3 className="font-semibold text-app-text">
                {module.title}
              </h3>

              <p className="mt-2 text-xs text-app-muted">
                Not yet connected
              </p>

            </div>
          ))}

        </div>

      </section>

    </div>
  )
}

// ==================================================
// VESSEL DIRECTORY
// ==================================================

export default function VesselsPage({
  companyId,
  demo = false
}: Props) {

  const [params, setParams] = useSearchParams()

  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<LoadResult | null>(null)
  const [message, setMessage] = useState('')

  const view = params.get('view') ?? 'list'
  const selectedId = params.get('id')
  const initialCustomerId = params.get('customerId') ?? undefined

  const requestKey = `${companyId ?? ''}:${revision}`

  const basePath = demo ? '/demo/admin' : '/admin'

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    Promise.all([
      getVessels(companyId),
      getVesselCustomers(companyId)
    ])
      .then(([vessels, customers]) => {

        if (active) {
          setResult({
            key: requestKey,
            vessels,
            customers
          })
        }

      })
      .catch(err => {

        if (active) {
          setResult({
            key: requestKey,
            vessels: [],
            customers: [],
            error: err instanceof Error
              ? err.message
              : 'Unable to load vessels.'
          })
        }

      })

    return () => {
      active = false
    }

  }, [companyId, demo, requestKey])

  const vessels = demo
    ? demoVessels
    : result?.key === requestKey
      ? result.vessels
      : []

  const customers = demo
    ? demoVesselCustomers
    : result?.key === requestKey
      ? result.customers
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

  const selectedVessel = vessels.find(
    vessel => vessel.id === selectedId
  )

  const activeVessels = vessels.filter(
    vessel => vessel.isActive
  )

  const filteredVessels = vessels.filter(vessel =>
    (showInactive || vessel.isActive) &&
    [
      vessel.name,
      vessel.customerName,
      vessel.manufacturer,
      vessel.model,
      vessel.registrationNumber,
      vessel.location,
      vessel.marinaName,
      vessel.city
    ].join(' ').toLowerCase().includes(
      search.trim().toLowerCase()
    )
  )

  function openVessel(id: string, mode = 'profile') {
    setMessage('')
    setParams({ view: mode, id })
  }

  function returnToList() {
    setMessage('')
    setParams({})
  }

  function handleSaved(id: string) {
    setMessage('Vessel information saved successfully.')
    setParams({ view: 'profile', id }, { replace: true })
    setRevision(previous => previous + 1)
  }

  if (loading) {
    return (
      <div className={`${cardClass} flex items-center justify-center gap-3 py-16 text-app-muted`}>
        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />
        Loading vessels...
      </div>
    )
  }

  if (error) {
    return (
      <div className={`${cardClass} space-y-4`}>

        <h1 className="text-xl font-semibold text-app-text">
          Unable to Load Vessels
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

  if (
    ['profile', 'edit', 'access'].includes(view) &&
    !selectedVessel
  ) {
    return (
      <div className={`${cardClass} space-y-4`}>

        <h2 className="font-semibold text-app-text">
          Vessel not found
        </h2>

        <BackButton
          onClick={returnToList}
          label="Back to Vessels"
        />

      </div>
    )
  }

  if (view === 'new' || view === 'edit') {
    return (
      <VesselEditor
        key={view === 'new' ? 'new' : selectedId}
        companyId={companyId}
        demo={demo}
        vessel={view === 'edit' ? selectedVessel : undefined}
        customers={customers}
        initialCustomerId={initialCustomerId}
        onBack={() =>
          view === 'edit' && selectedId
            ? openVessel(selectedId)
            : returnToList()
        }
        onSaved={handleSaved}
      />
    )
  }

  if (view === 'access' && selectedVessel) {
    return (
      <RestrictedAccessEditor
        key={selectedVessel.id}
        companyId={companyId}
        demo={demo}
        vessel={selectedVessel}
        onBack={() => openVessel(selectedVessel.id)}
        onSaved={() => {
          setParams(
            {
              view: 'profile',
              id: selectedVessel.id
            },
            { replace: true }
          )
          setMessage('Access information saved successfully.')
        }}
      />
    )
  }

  if (view === 'profile' && selectedVessel) {
    return (
      <div className="space-y-6">

        {message && (
          <p
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {message}
          </p>
        )}

        <VesselProfile
          vessel={selectedVessel}
          onBack={returnToList}
          onEdit={() =>
            openVessel(selectedVessel.id, 'edit')
          }
          onAccess={() =>
            openVessel(selectedVessel.id, 'access')
          }
        />

      </div>
    )
  }

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold text-app-text">
            Vessels
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage vessel profiles, locations and service requirements.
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
            onClick={() =>
              setParams({ view: 'new' })
            }
            className={primaryButton}
          >
            <Plus size={19} />
            New Vessel
          </button>

        </div>

      </div>

      {demo && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration vessels. Changes are not saved.
        </p>
      )}

      {customers.filter(customer => customer.isActive).length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

          Create an active customer before registering a new vessel.

          <Link
            to={`${basePath}/customers`}
            className="ml-2 font-semibold underline"
          >
            Manage Customers
          </Link>

        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">

        <StatCard
          title="Total Vessels"
          value={String(vessels.length)}
          description="Registered marine assets"
          icon={Ship}
        />

        <StatCard
          title="Active Vessels"
          value={String(activeVessels.length)}
          description="Active vessel profiles"
          icon={Ship}
        />

        <StatCard
          title="Vessel Owners"
          value={String(new Set(
            vessels.map(vessel => vessel.customerId)
          ).size)}
          description="Customers with registered vessels"
          icon={UserRound}
        />

      </div>

      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>

        <div className="relative w-full sm:max-w-md">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
          />

          <input
            type="search"
            aria-label="Search vessels"
            value={search}
            onChange={event =>
              setSearch(event.target.value)
            }
            placeholder="Search vessels, owners or marinas..."
            className="w-full rounded-lg border border-app-border bg-app-background py-3 pl-10 pr-4 text-sm text-app-text outline-none focus:border-brand-secondary"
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

          Show inactive vessels

        </label>

      </div>

      {filteredVessels.length === 0 ? (

        <div className={`${cardClass} py-12 text-center text-app-muted`}>
          <Ship size={34} className="mx-auto mb-3" />
          No vessels found.
        </div>

      ) : (

        <div className="grid gap-5 xl:grid-cols-2">

          {filteredVessels.map(vessel => (

            <article
              key={vessel.id}
              className={cardClass}
            >

              <div className="flex items-start gap-4">

                <div className="rounded-xl bg-app-background p-4 text-brand-secondary">
                  <Ship size={28} />
                </div>

                <div className="min-w-0 flex-1">

                  <button
                    type="button"
                    onClick={() => openVessel(vessel.id)}
                    className="text-left text-lg font-semibold text-brand-primary hover:underline"
                  >
                    {vessel.name}
                  </button>

                  <p className="mt-1 text-sm text-app-muted">
                    {[
                      vessel.length ? `${vessel.length} ft` : '',
                      vessel.manufacturer,
                      vessel.model
                    ].filter(Boolean).join(' · ') ||
                      'Vessel details incomplete'}
                  </p>

                  <p className="mt-1 text-sm text-app-muted">
                    {vessel.customerName}
                  </p>

                </div>

                <StatusLabel active={vessel.isActive} />

              </div>

              <div className="mt-4 space-y-3 rounded-lg bg-app-background p-4">

                <p className="flex items-start gap-2 text-sm text-app-text">

                  <MapPin
                    size={17}
                    className="mt-0.5 shrink-0 text-brand-secondary"
                  />

                  {vessel.location ||
                    vessel.marinaName ||
                    vessel.addressLine1 ||
                    'Location not recorded'}

                </p>

                <InformationGrid
                  items={[
                    {
                      label: 'Storage',
                      value: optionLabel(
                        storageOptions,
                        vessel.storageType
                      )
                    },
                    {
                      label: 'Slip Number',
                      value: vessel.slipNumber
                    }
                  ]}
                />

              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">

                <button
                  type="button"
                  onClick={() =>
                    openVessel(vessel.id, 'edit')
                  }
                  className={secondaryButton}
                >
                  <Pencil size={16} />
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openVessel(vessel.id)
                  }
                  className={primaryButton}
                >
                  View Vessel
                  <ChevronRight size={17} />
                </button>

              </div>

            </article>

          ))}

        </div>

      )}

      <p className="text-xs text-app-muted">
        Showing {filteredVessels.length} of {vessels.length} vessels
      </p>

    </div>
  )
}
