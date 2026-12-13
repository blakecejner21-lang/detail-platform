
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  ArrowLeft,
  Users,
  UserRound,
  UserPlus,
  Ship,
  Search,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  Pencil,
  Save,
  LoaderCircle,
  AlertCircle,
  ChevronRight,
  MessageSquare,
  ClipboardList,
  Receipt,
  CalendarDays
} from 'lucide-react'

import StatCard from '../../components/ui/StatCard'

import {
  getCustomers,
  saveCustomer,
  createEmptyCustomer,
  demoCustomers
} from '../../services/customerService'

import type {
  Customer,
  CustomerDraft
} from '../../services/customerService'

type Props = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  customers: Customer[]
  error?: string
}

const cardClass =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

function CustomerStatus({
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
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <AlertCircle size={19} className="shrink-0" />
      {message}
    </div>
  )
}

// ==================================================
// CUSTOMER EDITOR
// ==================================================

function CustomerEditor({
  companyId,
  demo,
  customer,
  onBack,
  onSaved
}: Props & {
  customer?: Customer
  onBack: () => void
  onSaved: (id: string) => void
}) {

  const [draft, setDraft] = useState<CustomerDraft>(
    customer
      ? {
          fullName: customer.fullName,
          email: customer.email,
          phone: customer.phone,
          billingAddress: customer.billingAddress,
          serviceInstructions: customer.serviceInstructions,
          notes: customer.notes,
          isActive: customer.isActive
        }
      : createEmptyCustomer()
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateDraft<K extends keyof CustomerDraft>(
    key: K,
    value: CustomerDraft[K]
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

      const id = await saveCustomer(
        companyId,
        customer?.id ?? null,
        draft
      )

      onSaved(id)

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save customer.'
      )

    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      <button
        type="button"
        disabled={saving}
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary disabled:opacity-50"
      >
        <ArrowLeft size={17} />
        Back to Customers
      </button>

      <div>
        <h1 className="text-3xl font-bold text-app-text">
          {customer ? 'Edit Customer' : 'New Customer'}
        </h1>

        <p className="mt-1 text-sm text-app-muted">
          Manage customer contact and account information.
        </p>
      </div>

      {demo && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration mode. Changes are not saved.
        </p>
      )}

      <ErrorNotice message={error} />

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >

        <fieldset
          disabled={saving}
          className="min-w-0 space-y-6"
        >

          {/* Contact Information */}

          <section className={cardClass}>

            <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">
              <UserRound
                size={21}
                className="text-brand-secondary"
              />
              Contact Information
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">

              <label className={`${labelClass} sm:col-span-2`}>
                Full Name

                <input
                  required
                  value={draft.fullName}
                  onChange={event =>
                    updateDraft('fullName', event.target.value)
                  }
                  placeholder="Customer full name"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Email Address

                <input
                  type="email"
                  value={draft.email}
                  onChange={event =>
                    updateDraft('email', event.target.value)
                  }
                  placeholder="customer@example.com"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Phone Number

                <input
                  type="tel"
                  value={draft.phone}
                  onChange={event =>
                    updateDraft('phone', event.target.value)
                  }
                  placeholder="(386) 555-0100"
                  className={inputClass}
                />
              </label>

            </div>

          </section>

          {/* Billing Information */}

          <section className={cardClass}>

            <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">
              <MapPin
                size={21}
                className="text-brand-secondary"
              />
              Billing Information
            </h2>

            <label className={`mt-5 ${labelClass}`}>
              Billing Address

              <textarea
                rows={4}
                value={draft.billingAddress}
                onChange={event =>
                  updateDraft(
                    'billingAddress',
                    event.target.value
                  )
                }
                placeholder="Street address, city, state and ZIP code"
                className={inputClass}
              />

              <span className="mt-2 block text-xs text-app-muted">
                Vessel service locations are managed separately
                on each vessel's profile.
              </span>

            </label>

          </section>

          {/* Service Preferences */}

          <section className={cardClass}>

            <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">
              <ClipboardList
                size={21}
                className="text-brand-secondary"
              />
              Service Preferences
            </h2>

            <label className={`mt-5 ${labelClass}`}>
              General Service Instructions

              <textarea
                rows={4}
                value={draft.serviceInstructions}
                onChange={event =>
                  updateDraft(
                    'serviceInstructions',
                    event.target.value
                  )
                }
                placeholder="General customer preferences, communication instructions or recurring requests..."
                className={inputClass}
              />

            </label>

            <label className={`mt-5 ${labelClass}`}>
              Internal Management Notes

              <textarea
                rows={4}
                value={draft.notes}
                onChange={event =>
                  updateDraft('notes', event.target.value)
                }
                placeholder="Private office notes..."
                className={inputClass}
              />

              <span className="mt-2 block text-xs text-app-muted">
                Intended for authorized management personnel only.
                Do not enter gate codes here.
              </span>

            </label>

          </section>

          {/* Account Status */}

          <section className={cardClass}>

            <h2 className="text-lg font-semibold text-app-text">
              Account Status
            </h2>

            <label className="mt-4 flex items-start gap-3 rounded-lg border border-app-border p-4">

              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={event =>
                  updateDraft('isActive', event.target.checked)
                }
                className="mt-1 h-4 w-4 accent-brand-secondary"
              />

              <div>
                <p className="text-sm font-semibold text-app-text">
                  Active Customer
                </p>

                <p className="mt-1 text-xs text-app-muted">
                  Marks the customer as active in the directory.
                  Historical records are retained.
                </p>
              </div>

            </label>

          </section>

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
                : 'Save Customer'}
          </button>

        </div>

      </form>

    </div>
  )
}

// ==================================================
// CUSTOMER PROFILE
// ==================================================

function CustomerProfile({
  customer,
  onBack,
  onEdit
}: {
  customer: Customer
  onBack: () => void
  onEdit: () => void
}) {

  const futureModules = [
    {
      title: 'Appointments',
      description: 'Upcoming and previous service appointments.',
      icon: CalendarDays
    },
    {
      title: 'Subscriptions',
      description: 'Recurring service plans and fulfillment.',
      icon: RefreshCw
    },
    {
      title: 'Invoices & Payments',
      description: 'Billing history and outstanding balances.',
      icon: Receipt
    },
    {
      title: 'Communications',
      description: 'Customer conversations and support.',
      icon: MessageSquare
    }
  ]

  return (
    <div className="space-y-6">

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >
        <ArrowLeft size={17} />
        Back to Customers
      </button>

      {/* Customer Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-4">

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white text-brand-secondary">
            <UserRound size={32} />
          </div>

          <div>
            <h1 className="text-3xl font-bold text-app-text">
              {customer.fullName}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-2">

              <CustomerStatus active={customer.isActive} />

              <span className="text-xs text-app-muted">
                {customer.hasAccount
                  ? 'App account linked'
                  : 'Office-managed customer'}
              </span>

            </div>
          </div>

        </div>

        <button
          type="button"
          onClick={onEdit}
          className={primaryButton}
        >
          <Pencil size={17} />
          Edit Customer
        </button>

      </div>

      <div className="grid gap-5 xl:grid-cols-2">

        {/* Contact Information */}

        <section className={cardClass}>

          <h2 className="text-lg font-semibold text-app-text">
            Contact Information
          </h2>

          <div className="mt-5 space-y-5">

            {[
              {
                title: 'Email',
                value: customer.email,
                icon: Mail
              },
              {
                title: 'Phone',
                value: customer.phone,
                icon: Phone
              },
              {
                title: 'Billing Address',
                value: customer.billingAddress,
                icon: MapPin
              }
            ].map(item => (

              <div
                key={item.title}
                className="flex items-start gap-3"
              >

                <item.icon
                  size={19}
                  className="mt-0.5 shrink-0 text-brand-secondary"
                />

                <div className="min-w-0">

                  <p className="text-xs text-app-muted">
                    {item.title}
                  </p>

                  <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-app-text">
                    {item.value || 'Not provided'}
                  </p>

                </div>

              </div>

            ))}

          </div>

        </section>

        {/* Customer Preferences */}

        <section className={cardClass}>

          <h2 className="text-lg font-semibold text-app-text">
            Preferences & Notes
          </h2>

          <div className="mt-5 space-y-4">

            <div className="rounded-lg bg-app-background p-4">

              <p className="text-sm font-semibold text-app-text">
                Service Instructions
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm text-app-muted">
                {customer.serviceInstructions || 'None recorded.'}
              </p>

            </div>

            <div className="rounded-lg bg-app-background p-4">

              <p className="text-sm font-semibold text-app-text">
                Internal Notes
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm text-app-muted">
                {customer.notes || 'None recorded.'}
              </p>

            </div>

          </div>

        </section>

      </div>

      {/* Registered Vessels */}

      <section className={cardClass}>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">
            <Ship
              size={21}
              className="text-brand-secondary"
            />
            Registered Vessels
          </h2>

          <span className="rounded-lg bg-app-background px-3 py-1.5 text-xs text-app-muted">
            {customer.vessels.length} vessel(s)
          </span>

        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">

          {customer.vessels.map(vessel => (

            <article
              key={vessel.id}
              className="rounded-xl border border-app-border p-4"
            >

              <div className="flex items-start justify-between gap-3">

                <div className="flex items-center gap-3">

                  <div className="rounded-lg bg-app-background p-3 text-brand-secondary">
                    <Ship size={23} />
                  </div>

                  <div>

                    <h3 className="font-semibold text-app-text">
                      {vessel.name}
                    </h3>

                    <p className="mt-1 text-xs text-app-muted">
                      {vessel.length !== null
                        ? `${vessel.length} ft`
                        : 'Length not recorded'}
                    </p>

                  </div>

                </div>

                <CustomerStatus active={vessel.isActive} />

              </div>

              <p className="mt-4 flex items-start gap-2 text-sm text-app-muted">
                <MapPin size={16} className="mt-0.5 shrink-0" />
                {vessel.location || 'Location not recorded'}
              </p>

            </article>

          ))}

          {customer.vessels.length === 0 && (
            <p className="text-sm text-app-muted">
              No vessels are registered to this customer.
            </p>
          )}

        </div>

        <p className="mt-4 text-xs text-app-muted">
          Vessel creation and editing will be connected
          in the next development step.
        </p>

      </section>

      {/* Connected Records */}

      <section>

        <h2 className="mb-4 text-lg font-semibold text-app-text">
          Connected Customer Records
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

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
                {module.description}
              </p>

              <span className="mt-4 inline-block rounded-md bg-app-background px-2 py-1 text-xs text-app-muted">
                Not yet connected
              </span>

            </div>

          ))}

        </div>

      </section>

    </div>
  )
}

// ==================================================
// CUSTOMERS DIRECTORY
// ==================================================

export default function CustomersPage({
  companyId,
  demo = false
}: Props) {

  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<LoadResult | null>(null)

  const [selectedId, setSelectedId] =
    useState<string | null>(null)

  const [mode, setMode] = useState<
    'list' | 'profile' | 'new' | 'edit'
  >('list')

  const [message, setMessage] = useState('')

  const requestKey = `${companyId ?? ''}:${revision}`

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getCustomers(companyId)
      .then(customers => {

        if (active) {
          setResult({
            key: requestKey,
            customers
          })
        }

      })
      .catch(error => {

        if (active) {
          setResult({
            key: requestKey,
            customers: [],
            error: error instanceof Error
              ? error.message
              : 'Unable to load customers.'
          })
        }

      })

    return () => {
      active = false
    }

  }, [companyId, demo, requestKey])

  const customers = demo
    ? demoCustomers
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

  const selectedCustomer = customers.find(
    customer => customer.id === selectedId
  )

  const filteredCustomers = customers.filter(customer => {

    const searchable = [
      customer.fullName,
      customer.email,
      customer.phone,
      ...customer.vessels.map(vessel => vessel.name)
    ].join(' ').toLowerCase()

    return (
      (showInactive || customer.isActive) &&
      searchable.includes(search.trim().toLowerCase())
    )

  })

  const activeCount = customers.filter(
    customer => customer.isActive
  ).length

  const vesselCount = customers.reduce(
    (total, customer) => total + customer.vessels.length,
    0
  )

  function returnToList() {
    setMode('list')
    setSelectedId(null)
    setMessage('')
  }

  function openCustomer(id: string) {
    setSelectedId(id)
    setMode('profile')
    setMessage('')
  }

  function handleSaved(id: string) {
    setSelectedId(id)
    setMode('profile')
    setMessage('Customer information saved successfully.')
    setRevision(previous => previous + 1)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 rounded-xl border border-app-border bg-white p-16 text-app-muted">

        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />

        Loading customers...

      </div>
    )
  }

  if (error) {
    return (
      <div className={`${cardClass} space-y-4`}>

        <h1 className="text-xl font-semibold text-app-text">
          Unable to Load Customers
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
    (mode === 'profile' || mode === 'edit') &&
    !selectedCustomer
  ) {
    return (
      <div className={`${cardClass} space-y-4`}>

        <h2 className="font-semibold text-app-text">
          Customer not found
        </h2>

        <button
          type="button"
          onClick={returnToList}
          className={secondaryButton}
        >
          <ArrowLeft size={17} />
          Back to Customers
        </button>

      </div>
    )
  }

  if (mode === 'new' || mode === 'edit') {
    return (
      <CustomerEditor
        key={selectedId ?? 'new'}
        companyId={companyId}
        demo={demo}
        customer={mode === 'edit' ? selectedCustomer : undefined}
        onBack={() => {
          if (mode === 'edit') {
            setMode('profile')
          } else {
            returnToList()
          }
        }}
        onSaved={handleSaved}
      />
    )
  }

  if (mode === 'profile' && selectedCustomer) {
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

        <CustomerProfile
          customer={selectedCustomer}
          onBack={returnToList}
          onEdit={() => {
            setMessage('')
            setMode('edit')
          }}
        />

      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* Page Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">
            Customers
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage customer accounts and registered vessels.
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
            onClick={() => {
              setSelectedId(null)
              setMode('new')
            }}
            className={primaryButton}
          >
            <UserPlus size={19} />
            New Customer
          </button>

        </div>

      </div>

      {demo && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration customers. Changes cannot be saved.
        </p>
      )}

      {/* Statistics */}

      <div className="grid gap-4 sm:grid-cols-3">

        <StatCard
          title="Total Customers"
          value={String(customers.length)}
          description="Registered customer records"
          icon={Users}
        />

        <StatCard
          title="Active Customers"
          value={String(activeCount)}
          description="Active customer profiles"
          icon={UserRound}
        />

        <StatCard
          title="Registered Vessels"
          value={String(vesselCount)}
          description="Vessels linked to customers"
          icon={Ship}
        />

      </div>

      {/* Customer Directory */}

      <section className="overflow-hidden rounded-xl border border-app-border bg-white">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-app-border p-5">

          <div className="relative w-full sm:max-w-md">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
            />

            <input
              type="search"
              aria-label="Search customers"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search customers or vessels..."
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

            Show inactive customers

          </label>

        </div>

        {filteredCustomers.length === 0 ? (

          <div className="p-12 text-center text-app-muted">

            <Users size={34} className="mx-auto mb-3" />

            No customers found.

          </div>

        ) : (

          <>

            {/* Desktop Table */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full text-left text-sm">

                <thead className="bg-app-background text-xs text-app-muted">

                  <tr>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Contact</th>
                    <th className="px-5 py-4">Vessels</th>
                    <th className="px-5 py-4">App Account</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>

                </thead>

                <tbody className="divide-y divide-app-border">

                  {filteredCustomers.map(customer => (

                    <tr
                      key={customer.id}
                      className="hover:bg-app-background"
                    >

                      <td className="px-5 py-5">

                        <div className="flex items-center gap-3">

                          <div className="rounded-full bg-app-background p-3 text-brand-secondary">
                            <UserRound size={20} />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              openCustomer(customer.id)
                            }
                            className="text-left font-semibold text-brand-primary hover:underline"
                          >
                            {customer.fullName}
                          </button>

                        </div>

                      </td>

                      <td className="px-5 py-5">

                        <p className="text-app-text">
                          {customer.email || 'No email'}
                        </p>

                        <p className="mt-1 text-xs text-app-muted">
                          {customer.phone || 'No phone'}
                        </p>

                      </td>

                      <td className="px-5 py-5">

                        <p className="font-medium text-app-text">
                          {customer.vessels.length} vessel(s)
                        </p>

                        <p className="mt-1 max-w-xs text-xs text-app-muted">
                          {customer.vessels.map(
                            vessel => vessel.name
                          ).join(', ') || 'None registered'}
                        </p>

                      </td>

                      <td className="px-5 py-5 text-xs text-app-muted">
                        {customer.hasAccount
                          ? 'Linked'
                          : 'Not linked'}
                      </td>

                      <td className="px-5 py-5">
                        <CustomerStatus active={customer.isActive} />
                      </td>

                      <td className="px-5 py-5">

                        <div className="flex justify-end gap-2">

                          <button
                            type="button"
                            aria-label={`Edit ${customer.fullName}`}
                            onClick={() => {
                              setSelectedId(customer.id)
                              setMode('edit')
                            }}
                            className="rounded-lg p-2 text-app-muted hover:bg-white hover:text-brand-secondary"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            type="button"
                            aria-label={`View ${customer.fullName}`}
                            onClick={() =>
                              openCustomer(customer.id)
                            }
                            className="rounded-lg p-2 text-app-muted hover:bg-white hover:text-brand-secondary"
                          >
                            <ChevronRight size={20} />
                          </button>

                        </div>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {/* Mobile Directory */}

            <div className="divide-y divide-app-border lg:hidden">

              {filteredCustomers.map(customer => (

                <button
                  type="button"
                  key={customer.id}
                  onClick={() =>
                    openCustomer(customer.id)
                  }
                  className="block w-full p-5 text-left hover:bg-app-background"
                >

                  <div className="flex items-center gap-3">

                    <div className="rounded-full bg-app-background p-3 text-brand-secondary">
                      <UserRound size={22} />
                    </div>

                    <div className="min-w-0 flex-1">

                      <p className="font-semibold text-app-text">
                        {customer.fullName}
                      </p>

                      <p className="mt-1 text-xs text-app-muted">
                        {customer.vessels.length} vessel(s)
                      </p>

                      <p className="mt-1 break-words text-xs text-app-muted">
                        {customer.email ||
                          customer.phone ||
                          'No contact details'}
                      </p>

                    </div>

                    <CustomerStatus active={customer.isActive} />

                    <ChevronRight
                      size={18}
                      className="shrink-0 text-app-muted"
                    />

                  </div>

                </button>

              ))}

            </div>

          </>

        )}

        <div className="border-t border-app-border px-5 py-4 text-xs text-app-muted">
          Showing {filteredCustomers.length} of {customers.length} customers
        </div>

      </section>

    </div>
  )
}
