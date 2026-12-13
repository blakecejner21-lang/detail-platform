
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router'

import {
  ArrowLeft,
  UserRound,
  UserPlus,
  Search,
  Ship,
  MapPin,
  Wallet,
  CalendarDays,
  Users,
  ClipboardList,
  ChevronRight,
  Save,
  LoaderCircle,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Plus,
  Eye
} from 'lucide-react'

import JobPlanningPanel from '../../components/admin/JobPlanningPanel'
import { companyConfig } from '../../config/company'

import { createEmptyCustomer } from '../../services/customerService'
import type { CustomerDraft } from '../../services/customerService'

import {
  createEmptyVessel,
  createEmptyAccess,
  getVesselAccess
} from '../../services/vesselService'

import type {
  VesselDraft,
  VesselAccess
} from '../../services/vesselService'

import {
  getBookingData,
  getDemoBookingData,
  getBookingQuote,
  getBookingLocation,
  validVesselLength,
  searchCustomers,
  saveBooking
} from '../../services/bookingService'

import type {
  BookingData,
  BookingQuote,
  LocationKind
} from '../../services/bookingService'

type Props = {
  companyId?: string
  demo?: boolean
}

type QuoteResult = {
  key: string
  quote?: BookingQuote
  error?: string
}

type BookingConfirmation = {
  jobId: string
  customerName: string
  vesselName: string
  vesselLength: string
  serviceName: string
  priceCents: number
  location: string
  temporaryLocation: boolean
  scheduledStart: string
  durationMinutes: number
  employees: string[]
  customerCreated: boolean
  vesselCreated: boolean
  customerUpdated: boolean
  vesselUpdated: boolean
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: BookingData }
  | { status: 'error'; message: string }

const panel =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-app-background'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const timezone = companyConfig.settings.timezone

const locationKinds = [
  { value: 'boat_ramp', label: 'Boat Ramp' },
  { value: 'marina', label: 'Marina' },
  { value: 'residence', label: 'Private Residence' },
  { value: 'boatyard', label: 'Boatyard' },
  { value: 'other', label: 'Other' }
]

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

function money(cents: number) {

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)

}

function appointmentTime(value: string) {

  return new Date(value).toLocaleString('en-US', {
    timeZone: timezone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  })

}

function companyLocal(date: Date) {

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function toUtc(value: string): string | null {

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return null
  }

  const naive = Date.parse(`${value}:00Z`)

  if (!Number.isFinite(naive)) return null

  const offsets = new Set<number>()

  for (const hours of [-24, 0, 24]) {

    const sample = naive + hours * 3600000

    offsets.add(
      Date.parse(
        `${companyLocal(new Date(sample))}:00Z`
      ) - sample
    )
  }

  const matches = Array.from(offsets)
    .filter(Number.isFinite)
    .map(offset => new Date(naive - offset))
    .filter(date => companyLocal(date) === value)

  return matches.length === 1
    ? matches[0].toISOString()
    : null
}

// ==================================================
// REUSABLE FORM COMPONENTS
// ==================================================

function Section({
  title,
  icon,
  children
}: {
  title: string
  icon: ReactNode
  children: ReactNode
}) {

  return (
    <section className={panel}>

      <h2 className="flex items-center gap-3 text-lg font-semibold text-app-text">

        <span className="text-brand-secondary">
          {icon}
        </span>

        {title}

      </h2>

      <div className="mt-5 space-y-5">
        {children}
      </div>

    </section>
  )
}

function Field({
  label,
  value,
  onChange,
  required = false,
  multiline = false,
  type = 'text',
  placeholder
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  multiline?: boolean
  type?: string
  placeholder?: string
}) {

  return (
    <label className="block text-sm font-medium text-app-text">

      {label}

      {multiline ? (

        <textarea
          rows={3}
          required={required}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          className={inputClass}
        />

      ) : (

        <input
          type={type}
          required={required}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          className={inputClass}
        />

      )}

    </label>
  )
}

function Choice({
  label,
  value,
  options,
  onChange,
  required = false
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  required?: boolean
}) {

  return (
    <label className="block text-sm font-medium text-app-text">

      {label}

      <select
        required={required}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={inputClass}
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

function YesNo({
  label,
  value,
  onChange
}: {
  label: string
  value: boolean | null
  onChange: (value: boolean | null) => void
}) {

  return (
    <Choice
      label={label}
      value={
        value === null
          ? ''
          : value
            ? 'yes'
            : 'no'
      }
      options={[
        { value: '', label: 'Not recorded' },
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' }
      ]}
      onChange={value =>
        onChange(value === '' ? null : value === 'yes')
      }
    />
  )
}

function Toggle({
  label,
  checked,
  onChange
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {

  return (
    <label className="flex items-center gap-3 text-sm font-medium text-app-text">

      <input
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        className="h-4 w-4 accent-brand-secondary"
      />

      {label}

    </label>
  )
}

function Notice({
  message,
  warning = false
}: {
  message: string
  warning?: boolean
}) {

  if (!message) return null

  return (
    <div
      role={warning ? 'status' : 'alert'}
      className={`flex items-start gap-3 rounded-lg p-4 text-sm ${
        warning
          ? 'bg-amber-50 text-amber-800'
          : 'bg-red-50 text-red-700'
      }`}
    >

      <AlertCircle size={19} className="shrink-0" />

      {message}

    </div>
  )
}

// ==================================================
// SUCCESSFUL BOOKING CONFIRMATION
// ==================================================

function BookingSuccess({
  confirmation,
  base,
  onCreateAnother
}: {
  confirmation: BookingConfirmation
  base: string
  onCreateAnother: () => void
}) {

  return (
    <div className="mx-auto max-w-3xl space-y-6">

      <Link
        to={`${base}/jobs`}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >
        <ArrowLeft size={17} />
        Back to Jobs
      </Link>

      <section className={panel}>

        <div
          role="status"
          className="flex flex-col items-center py-8 text-center"
        >

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">

            <CheckCircle2
              size={44}
              className="text-green-600"
            />

          </div>

          <h1 className="mt-5 text-3xl font-bold text-app-text">
            Booking Successful
          </h1>

          <p className="mt-3 max-w-md text-sm leading-relaxed text-app-muted">
            Your appointment has been created successfully.
            All included customer and vessel changes have been saved.
          </p>

        </div>

        <div className="rounded-xl border border-app-border bg-app-background p-5">

          <div className="flex items-start gap-4">

            <div className="rounded-xl bg-white p-4 text-brand-secondary">

              <Ship size={30} />

            </div>

            <div className="min-w-0 flex-1">

              <h2 className="text-xl font-bold text-app-text">
                {confirmation.vesselName}
              </h2>

              <p className="mt-1 text-sm text-app-muted">
                {confirmation.vesselLength} ft
                {' · '}
                {confirmation.customerName}
              </p>

              <p className="mt-3 font-semibold text-brand-primary">
                {confirmation.serviceName}
              </p>

            </div>

          </div>

          <div className="mt-6 space-y-5 border-t border-app-border pt-5">

            <div className="flex items-start gap-3">

              <CalendarDays
                size={20}
                className="mt-1 shrink-0 text-brand-secondary"
              />

              <div>

                <p className="text-xs text-app-muted">
                  Scheduled Appointment
                </p>

                <p className="mt-1 text-sm font-semibold text-app-text">
                  {appointmentTime(
                    confirmation.scheduledStart
                  )}
                </p>

                <p className="mt-1 text-xs text-app-muted">
                  Estimated duration: {confirmation.durationMinutes} minutes
                </p>

              </div>

            </div>

            <div className="flex items-start gap-3">

              <MapPin
                size={20}
                className="mt-1 shrink-0 text-brand-secondary"
              />

              <div className="min-w-0">

                <p className="text-xs text-app-muted">
                  Service Location
                </p>

                <p className="mt-1 break-words text-sm font-semibold text-app-text">
                  {confirmation.location}
                </p>

                {confirmation.temporaryLocation && (

                  <span className="mt-2 inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
                    Temporary Location
                  </span>

                )}

              </div>

            </div>

            <div className="flex items-start gap-3">

              <Users
                size={20}
                className="mt-1 shrink-0 text-brand-secondary"
              />

              <div>

                <p className="text-xs text-app-muted">
                  Assigned Crew
                </p>

                <p className="mt-1 text-sm font-semibold text-app-text">

                  {confirmation.employees.length
                    ? confirmation.employees.join(', ')
                    : 'Not assigned yet'}

                </p>

              </div>

            </div>

            <div className="flex items-center justify-between gap-4 border-t border-app-border pt-5">

              <div className="flex items-center gap-3">

                <Wallet
                  size={22}
                  className="text-brand-secondary"
                />

                <p className="text-sm font-semibold text-app-text">
                  Service Total
                </p>

              </div>

              <p className="text-3xl font-bold text-brand-primary">
                {money(confirmation.priceCents)}
              </p>

            </div>

          </div>

        </div>

        <div className="mt-6 space-y-3">

          <p className="flex items-center gap-2 text-sm text-green-700">

            <CheckCircle2 size={18} className="shrink-0" />

            Appointment saved

          </p>

          <p className="flex items-center gap-2 text-sm text-green-700">

            <CheckCircle2 size={18} className="shrink-0" />

            {confirmation.customerCreated
              ? 'New customer registered'
              : confirmation.customerUpdated
                ? 'Customer profile updated'
                : 'Existing customer linked'}

          </p>

          <p className="flex items-center gap-2 text-sm text-green-700">

            <CheckCircle2 size={18} className="shrink-0" />

            {confirmation.vesselCreated
              ? 'New vessel registered'
              : confirmation.vesselUpdated
                ? 'Vessel location and access updated'
                : 'Existing vessel linked'}

          </p>

          <p className="flex items-center gap-2 text-sm text-green-700">

            <CheckCircle2 size={18} className="shrink-0" />

            Service pricing confirmed

          </p>

          <p className="flex items-center gap-2 text-sm text-green-700">

            <CheckCircle2 size={18} className="shrink-0" />

            Appointment location and instructions saved

          </p>

        </div>

        <div className="mt-8 grid gap-3 border-t border-app-border pt-6">

          <Link
            to={`${base}/jobs/${confirmation.jobId}`}
            className={primary}
          >

            <Eye size={19} />

            View Job

          </Link>

          <button
            type="button"
            onClick={onCreateAnother}
            className={secondary}
          >

            <Plus size={19} />

            Create Another Job

          </button>

          <Link
            to={`${base}/jobs`}
            className={secondary}
          >

            <ArrowLeft size={18} />

            Return to Jobs

          </Link>

        </div>

        <p className="mt-5 text-center text-xs text-app-muted">
          The appointment is saved. You do not need to submit it again.
        </p>

      </section>

    </div>
  )
}

// ==================================================
// BOOKING FORM
// ==================================================

function BookingForm({
  companyId,
  demo = false,
  data,
  onCreateAnother
}: Props & {
  data: BookingData
  onCreateAnother: () => void
}) {

  const base = demo
    ? '/demo/admin'
    : '/admin'

  const [customerChoice, setCustomerChoice] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(true)

  const [vesselChoice, setVesselChoice] = useState('')

  const [customer, setCustomer] =
    useState<CustomerDraft>(createEmptyCustomer)

  const [vessel, setVessel] =
    useState<VesselDraft>(createEmptyVessel)

  const [usualAccess, setUsualAccess] =
    useState<VesselAccess>(createEmptyAccess)

  const [temporaryVessel, setTemporaryVessel] =
    useState<VesselDraft>(createEmptyVessel)

  const [temporaryAccess, setTemporaryAccess] =
    useState<VesselAccess>(createEmptyAccess)

  const [temporaryLocation, setTemporaryLocation] =
    useState(false)

  const [locationKind, setLocationKind] =
    useState<LocationKind>('boat_ramp')

  const [updateCustomer, setUpdateCustomer] = useState(false)
  const [updateVessel, setUpdateVessel] = useState(false)

  const [accessStatus, setAccessStatus] =
    useState<'loading' | 'ready' | 'error'>('ready')

  const [accessRevision, setAccessRevision] = useState(0)

  const [serviceId, setServiceId] = useState('')
  const [startTime, setStartTime] = useState('')
  const [duration, setDuration] = useState('')
  const [priority, setPriority] = useState('normal')

  const [description, setDescription] = useState('')

  const [customerInstructions, setCustomerInstructions] =
    useState('')

  const [internalNotes, setInternalNotes] =
    useState('')

  const [employeeIds, setEmployeeIds] =
    useState<string[]>([])

  const [quoteRevision, setQuoteRevision] = useState(0)

  const [quoteResult, setQuoteResult] =
    useState<QuoteResult | null>(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Prevent repeated submissions before React has
  // finished updating the disabled button.

  const submissionLock = useRef(false)

  const [confirmation, setConfirmation] =
    useState<BookingConfirmation | null>(null)

  const newCustomer = customerChoice === 'new'
  const newVessel = vesselChoice === 'new'

  const selectedCustomer = data.customers.find(
    item => item.id === customerChoice
  )

  const selectedVessel = data.vessels.find(
    item => item.id === vesselChoice
  )

  const selectedService = data.services.find(
    item => item.id === serviceId
  )

  const matchingCustomers = searchCustomers(
    data.customers,
    customerSearch
  )

  const availableVessels = data.vessels.filter(item =>
    item.profile.customerId === customerChoice &&
    item.isActive &&
    item.customerActive
  )

  // Maintain separate usual and temporary locations.

  const visitVessel: VesselDraft = temporaryLocation
    ? {

        ...temporaryVessel,

        // Preserve vessel identity and pricing dimensions.

        customerId: vessel.customerId,
        name: vessel.name,
        manufacturer: vessel.manufacturer,
        model: vessel.model,
        modelYear: vessel.modelYear,
        length: vessel.length,
        registrationNumber: vessel.registrationNumber,
        conditionNotes: vessel.conditionNotes,
        isActive: vessel.isActive

      }
    : vessel

  const visitAccess = temporaryLocation
    ? temporaryAccess
    : usualAccess

  const accessReady =
    temporaryLocation || accessStatus === 'ready'

  const location = getBookingLocation(visitVessel)

  const utcStart = toUtc(startTime)

  const durationNumber = Number(duration)

  const validDuration =
    /^\d+$/.test(duration) &&
    Number.isInteger(durationNumber) &&
    durationNumber > 0 &&
    durationNumber <= 2147483647

  const quoteKey = JSON.stringify([
    companyId,
    serviceId,
    vessel.length,
    quoteRevision
  ])

  const shouldQuote =
    !demo &&
    Boolean(
      companyId &&
      serviceId &&
      vesselChoice &&
      validVesselLength(vessel.length)
    )

  const quote =
    shouldQuote &&
    quoteResult?.key === quoteKey
      ? quoteResult.quote
      : undefined

  const quoteLoading =
    shouldQuote &&
    quoteResult?.key !== quoteKey

  const quoteError =
    shouldQuote &&
    quoteResult?.key === quoteKey
      ? quoteResult.error ?? ''
      : ''

  // ==================================================
  // LOAD SAVED ACCESS INFORMATION
  // ==================================================

  useEffect(() => {

    if (
      demo ||
      !companyId ||
      !vesselChoice ||
      vesselChoice === 'new'
    ) return

    let active = true

    getVesselAccess(companyId, vesselChoice)

      .then(result => {

        if (active) {
          setUsualAccess(result)
          setAccessStatus('ready')
        }

      })

      .catch(() => {

        if (active) {
          setAccessStatus('error')
        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    vesselChoice,
    accessRevision
  ])

  // ==================================================
  // AUTOMATIC SERVICE PRICING
  // ==================================================

  useEffect(() => {

    if (!shouldQuote || !companyId) return

    let active = true

    getBookingQuote(
      companyId,
      serviceId,
      vessel.length
    )

      .then(result => {

        if (active) {

          setQuoteResult({
            key: quoteKey,
            quote: result
          })

        }

      })

      .catch(err => {

        if (active) {

          setQuoteResult({
            key: quoteKey,

            error: err instanceof Error
              ? err.message
              : 'Unable to calculate price.'
          })

        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    shouldQuote,
    serviceId,
    vessel.length,
    quoteKey
  ])

  // ==================================================
  // CUSTOMER AND VESSEL SELECTION
  // ==================================================

  function resetLocations() {

    setTemporaryLocation(false)
    setLocationKind('boat_ramp')

    setTemporaryVessel(createEmptyVessel())
    setTemporaryAccess(createEmptyAccess())
    setUsualAccess(createEmptyAccess())

    setUpdateVessel(false)

  }

  function chooseCustomer(value: string) {

    const record = data.customers.find(
      item => item.id === value
    )

    setCustomerSearch(record?.fullName ?? '')
    setSearchOpen(false)

    // Selecting the same customer again should not
    // wipe the existing booking information.

    if (value === customerChoice) return

    setCustomerChoice(value)

    setVesselChoice(value === 'new' ? 'new' : '')
    setCustomer(record ?? createEmptyCustomer())
    setVessel(createEmptyVessel())

    setUpdateCustomer(false)
    setAccessStatus('ready')

    resetLocations()

    setCustomerInstructions(
      record?.serviceInstructions ?? ''
    )

    setInternalNotes(record?.notes ?? '')
    setDescription('')
    setError('')

  }

  function chooseVessel(value: string) {

    if (value === vesselChoice) return

    const record = data.vessels.find(
      item => item.id === value
    )

    setVesselChoice(value)

    setVessel(record?.profile ?? {

      ...createEmptyVessel(),

      customerId: newCustomer
        ? ''
        : customerChoice

    })

    resetLocations()

    setAccessStatus(
      record && !demo
        ? 'loading'
        : 'ready'
    )

    setDescription(
      record?.profile.conditionNotes
        ? `Standing vessel notes: ${record.profile.conditionNotes}`
        : ''
    )

    setError('')

  }

  function changeCustomer<K extends keyof CustomerDraft>(
    key: K,
    value: CustomerDraft[K]
  ) {

    if (
      key === 'serviceInstructions' &&
      customerInstructions === customer.serviceInstructions
    ) {

      setCustomerInstructions(String(value))

    }

    if (
      key === 'notes' &&
      internalNotes === customer.notes
    ) {

      setInternalNotes(String(value))

    }

    setCustomer(previous => ({
      ...previous,
      [key]: value
    }))

  }

  function changeVessel<K extends keyof VesselDraft>(
    key: K,
    value: VesselDraft[K]
  ) {

    if (
      key === 'conditionNotes' &&
      (
        !description ||
        description ===
          `Standing vessel notes: ${vessel.conditionNotes}`
      )
    ) {

      setDescription(
        value
          ? `Standing vessel notes: ${value}`
          : ''
      )

    }

    setVessel(previous => ({
      ...previous,
      [key]: value
    }))

  }

  function changeLocation<K extends keyof VesselDraft>(
    key: K,
    value: VesselDraft[K]
  ) {

    if (temporaryLocation) {

      setTemporaryVessel(previous => ({
        ...previous,
        [key]: value
      }))

    } else {

      changeVessel(key, value)

    }

  }

  function changeAccess<K extends keyof VesselAccess>(
    key: K,
    value: VesselAccess[K]
  ) {

    const setter = temporaryLocation
      ? setTemporaryAccess
      : setUsualAccess

    setter(previous => ({
      ...previous,
      [key]: value
    }))

  }

  function addEmployee(id: string) {

    if (saving || submissionLock.current) return

    setEmployeeIds(previous =>
      Array.from(new Set([...previous, id]))
    )

  }

  function toggleEmployee(id: string) {

    setEmployeeIds(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    )

  }

  function refreshQuote() {

    setError('')

    setQuoteRevision(value => value + 1)

  }

  const possibleDuplicate =
    newCustomer &&
    data.customers.some(item =>

      (
        customer.fullName.trim() !== '' &&
        item.fullName.toLowerCase() ===
          customer.fullName.trim().toLowerCase()
      ) ||

      (
        customer.email.trim() !== '' &&
        item.email.toLowerCase() ===
          customer.email.trim().toLowerCase()
      ) ||

      (
        customer.phone.replace(/\D/g, '') !== '' &&
        item.phone.replace(/\D/g, '') ===
          customer.phone.replace(/\D/g, '')
      )

    )

  // ==================================================
  // BOOKING VALIDATION
  // ==================================================

  const bookingIssues: string[] = []

  if (!customerChoice) {
    bookingIssues.push('Select or register a customer.')
  }

  if (
    customerChoice &&
    !customer.fullName.trim()
  ) {
    bookingIssues.push('Enter the customer name.')
  }

  if (!vesselChoice) {
    bookingIssues.push('Select or register a vessel.')
  }

  if (
    vesselChoice &&
    !vessel.name.trim()
  ) {
    bookingIssues.push('Enter the vessel name.')
  }

  if (
    vesselChoice &&
    !validVesselLength(vessel.length)
  ) {
    bookingIssues.push('Enter a valid vessel length.')
  }

  if (
    vesselChoice &&
    !visitVessel.location.trim() &&
    !visitVessel.marinaName.trim() &&
    !visitVessel.addressLine1.trim()
  ) {
    bookingIssues.push('Enter the appointment service location.')
  }

  if (!serviceId) {

    bookingIssues.push('Select a service package.')

  } else if (quoteLoading) {

    bookingIssues.push('Service pricing is being calculated.')

  } else if (!quote && !demo) {

    bookingIssues.push(
      quoteError || 'A valid service quote is required.'
    )

  }

  if (!utcStart) {
    bookingIssues.push('Enter a valid appointment date and time.')
  }

  if (!validDuration) {
    bookingIssues.push('Enter the estimated duration in whole minutes.')
  }

  if (!accessReady) {
    bookingIssues.push('Resolve the vessel access information.')
  }

  if (searchOpen && customerChoice) {
    bookingIssues.push('Close the customer search before saving.')
  }

  // ==================================================
  // SAVE BOOKING
  // ==================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (
      demo ||
      saving ||
      submissionLock.current ||
      confirmation
    ) return

    setError('')

    if (!companyId) {

      setError('No company account is available.')

      return
    }

    if (!newCustomer && !selectedCustomer) {

      setError('Select or register a customer.')

      return
    }

    if (!newVessel && !selectedVessel) {

      setError('Select or register a vessel.')

      return
    }

    if (
      selectedVessel &&
      selectedVessel.profile.customerId !== customerChoice
    ) {

      setError(
        'The selected vessel does not belong to this customer.'
      )

      return
    }

    if (bookingIssues.length > 0) {

      setError(bookingIssues[0])

      return
    }

    if (!quote || !selectedService) {

      setError('A valid service quote is required.')

      return
    }

    if (!utcStart || !validDuration) {

      setError('Enter a valid appointment date and duration.')

      return
    }

    // Lock synchronously to prevent double clicks.

    submissionLock.current = true

    setSaving(true)

    // Capture the confirmed appointment information
    // before submitting the database request.

    const confirmationDetails = {

      customerName: customer.fullName,
      vesselName: vessel.name,
      vesselLength: vessel.length,
      serviceName: quote.serviceName,
      priceCents: quote.priceCents,

      location,
      temporaryLocation,

      scheduledStart: utcStart,
      durationMinutes: durationNumber,

      employees: data.employees
        .filter(employee =>
          employeeIds.includes(employee.id)
        )
        .map(employee => employee.name),

      customerCreated: newCustomer,
      vesselCreated: newVessel,

      customerUpdated:
        !newCustomer && updateCustomer,

      vesselUpdated:
        !newVessel &&
        !temporaryLocation &&
        updateVessel

    }

    try {

      const id = await saveBooking(
        companyId,
        {

          customerId: newCustomer
            ? null
            : customerChoice,

          assetId: newVessel
            ? null
            : vesselChoice,

          customer,
          vessel: visitVessel,
          access: visitAccess,

          updateCustomer,
          updateVessel,

          temporaryLocation,
          locationKind,

          serviceId,
          scheduledStart: utcStart,
          durationMinutes: durationNumber,
          priority,

          description,
          customerInstructions,
          internalNotes,

          employeeIds

        },
        quote
      )

      // Do not navigate automatically.
      // Display the successful booking on this page.

      setConfirmation({

        jobId: id,

        ...confirmationDetails

      })

      setSaving(false)

      // Keep the submission locked after success.
      // Create Another Job will mount a fresh form.

    } catch (err) {

      setError(

        (err instanceof Error
          ? err.message
          : 'Unable to confirm the booking.') +

        ' Check the Jobs list before retrying if the request may have completed.'

      )

      setSaving(false)

      submissionLock.current = false

    }

  }

  // Reusable text fields for the selected location.

  function locationField(
    label: string,
    key: keyof VesselDraft,
    multiline = false
  ) {

    return (
      <Field
        key={key}
        label={label}
        value={String(visitVessel[key] ?? '')}
        multiline={multiline}
        onChange={value => changeLocation(key, value)}
      />
    )

  }

  // ==================================================
  // SHOW SUCCESS INSTEAD OF THE BOOKING FORM
  // ==================================================

  if (confirmation) {

    return (
      <BookingSuccess
        confirmation={confirmation}
        base={base}
        onCreateAnother={onCreateAnother}
      />
    )

  }

  // ==================================================
  // BOOKING PAGE
  // ==================================================

  return (
    <div className="space-y-6">

      {saving ? (

        <span className="inline-flex items-center gap-2 text-sm font-medium text-app-muted">

          <LoaderCircle size={17} className="animate-spin" />

          Saving appointment...

        </span>

      ) : (

        <Link
          to={`${base}/jobs`}
          className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
        >

          <ArrowLeft size={17} />

          Back to Jobs

        </Link>

      )}

      <div>

        <h1 className="text-3xl font-bold text-app-text">
          Create Job
        </h1>

        <p className="mt-1 text-sm text-app-muted">
          Register customers, configure vessels and book appointments.
        </p>

      </div>

      {demo && (

        <Notice
          warning
          message="Demonstration mode. No records will be saved."
        />

      )}

      <Notice message={error} />

      {saving && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
        >

          <LoaderCircle
            size={22}
            className="shrink-0 animate-spin"
          />

          <div>

            <p className="font-semibold">
              Saving your booking
            </p>

            <p className="mt-1 text-xs">
              Customer, vessel and appointment information
              is being saved together.
            </p>

          </div>

        </div>

      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">

        <form
          id="unified-booking-form"
          onSubmit={handleSubmit}
          className="min-w-0 space-y-6"
        >

          <fieldset
            disabled={saving}
            className="min-w-0 space-y-6"
          >

            {/* 1. CUSTOMER SEARCH */}

            <Section
              title="1. Customer"
              icon={<UserRound size={22} />}
            >

              <div className="relative">

                <Search
                  size={19}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
                />

                <input
                  type="search"
                  aria-label="Search customers"
                  value={customerSearch}
                  onFocus={() => setSearchOpen(true)}
                  onChange={event => {

                    setCustomerSearch(event.target.value)
                    setSearchOpen(true)

                  }}
                  placeholder="Search name, phone, email or vessel..."
                  className="w-full rounded-lg border border-app-border bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-brand-secondary"
                />

              </div>

              {searchOpen && (

                <div className="overflow-hidden rounded-xl border border-app-border">

                  <div className="flex items-center justify-between bg-app-background px-4 py-3 text-xs text-app-muted">

                    <span>
                      {matchingCustomers.length} matching customer(s)
                    </span>

                    {customerChoice && (

                      <button
                        type="button"
                        onClick={() => setSearchOpen(false)}
                        className="font-semibold text-brand-secondary"
                      >

                        Close Search

                      </button>

                    )}

                  </div>

                  <div className="max-h-80 divide-y divide-app-border overflow-y-auto">

                    {matchingCustomers.map(item => (

                      <button
                        key={item.id}
                        type="button"
                        onClick={() => chooseCustomer(item.id)}
                        className="flex w-full items-center gap-3 p-4 text-left hover:bg-app-background"
                      >

                        <div className="rounded-lg bg-app-background p-3 text-brand-secondary">

                          <UserRound size={21} />

                        </div>

                        <div className="min-w-0 flex-1">

                          <p className="font-semibold text-app-text">
                            {item.fullName}
                          </p>

                          <p className="mt-1 break-words text-xs text-app-muted">

                            {[item.phone, item.email]
                              .filter(Boolean)
                              .join(' · ') ||
                              'No contact information'}

                          </p>

                          <p className="mt-1 text-xs text-app-muted">

                            {item.vessels
                              .map(boat => boat.name)
                              .join(', ') ||
                              'No registered vessels'}

                          </p>

                        </div>

                        <ChevronRight
                          size={18}
                          className="text-app-muted"
                        />

                      </button>

                    ))}

                    {!matchingCustomers.length && (

                      <p className="p-5 text-sm text-app-muted">

                        No matching customers. Try another search
                        or register a new customer.

                      </p>

                    )}

                  </div>

                </div>

              )}

              <button
                type="button"
                onClick={() => chooseCustomer('new')}
                className={secondary}
              >

                <UserPlus size={18} />

                Register New Customer

              </button>

              {customerChoice && (

                <>

                  <div className="rounded-lg bg-app-background p-4">

                    <p className="font-semibold text-brand-primary">

                      {newCustomer
                        ? 'New Customer'
                        : selectedCustomer?.fullName}

                    </p>

                    {selectedCustomer && (

                      <div className="mt-3">

                        <Toggle
                          label="Update permanent customer profile"
                          checked={updateCustomer}
                          onChange={checked => {

                            setUpdateCustomer(checked)

                            if (!checked) {

                              if (
                                customerInstructions ===
                                customer.serviceInstructions
                              ) {

                                setCustomerInstructions(
                                  selectedCustomer.serviceInstructions
                                )

                              }

                              if (
                                internalNotes === customer.notes
                              ) {

                                setInternalNotes(
                                  selectedCustomer.notes
                                )

                              }

                              setCustomer(selectedCustomer)

                            }

                          }}
                        />

                      </div>

                    )}

                  </div>

                  <fieldset
                    disabled={!newCustomer && !updateCustomer}
                    className="space-y-5"
                  >

                    <Field
                      label="Full Name"
                      required
                      value={customer.fullName}
                      onChange={value =>
                        changeCustomer('fullName', value)
                      }
                    />

                    <div className="grid gap-5 sm:grid-cols-2">

                      <Field
                        label="Phone"
                        type="tel"
                        value={customer.phone}
                        onChange={value =>
                          changeCustomer('phone', value)
                        }
                      />

                      <Field
                        label="Email"
                        type="email"
                        value={customer.email}
                        onChange={value =>
                          changeCustomer('email', value)
                        }
                      />

                    </div>

                    <Field
                      label="Billing Address"
                      multiline
                      value={customer.billingAddress}
                      onChange={value =>
                        changeCustomer('billingAddress', value)
                      }
                    />

                    <Field
                      label="Standing Customer Preferences"
                      multiline
                      value={customer.serviceInstructions}
                      onChange={value =>
                        changeCustomer('serviceInstructions', value)
                      }
                    />

                    <Field
                      label="Standing Internal Notes"
                      multiline
                      value={customer.notes}
                      onChange={value =>
                        changeCustomer('notes', value)
                      }
                    />

                  </fieldset>

                  {possibleDuplicate && (

                    <Notice
                      warning
                      message="A similar customer already exists. Review the search results before registering a duplicate."
                    />

                  )}

                </>

              )}

            </Section>

            {/* 2. VESSEL */}

            {customerChoice && (

              <Section
                title="2. Vessel"
                icon={<Ship size={22} />}
              >

                <Choice
                  label="Vessel"
                  required
                  value={vesselChoice}
                  onChange={chooseVessel}
                  options={[

                    {
                      value: '',
                      label: 'Select a vessel'
                    },

                    {
                      value: 'new',
                      label: '+ Register New Vessel'
                    },

                    ...availableVessels.map(item => ({

                      value: item.id,

                      label: `${item.name}${
                        item.length !== null
                          ? ` · ${item.length} ft`
                          : ''
                      }`

                    }))

                  ]}
                />

                {vesselChoice && (

                  <>

                    {selectedVessel && (

                      <p className="rounded-lg bg-app-background p-4 text-sm font-medium text-brand-primary">

                        Saved vessel information loaded automatically.

                      </p>

                    )}

                    <fieldset
                      disabled={!newVessel}
                      className="space-y-5"
                    >

                      <div className="grid gap-5 sm:grid-cols-2">

                        {([

                          ['Vessel Name', 'name'],
                          ['Length (ft)', 'length'],
                          ['Manufacturer', 'manufacturer'],
                          ['Model', 'model'],
                          ['Model Year', 'modelYear'],
                          ['Registration Number', 'registrationNumber']

                        ] as const).map(([label, key]) => (

                          <Field
                            key={key}
                            label={label}
                            required={
                              key === 'name' ||
                              key === 'length'
                            }
                            value={vessel[key]}
                            onChange={value =>
                              changeVessel(key, value)
                            }
                          />

                        ))}

                      </div>

                      <Field
                        label="Standing Vessel Notes"
                        multiline
                        value={vessel.conditionNotes}
                        onChange={value =>
                          changeVessel('conditionNotes', value)
                        }
                      />

                    </fieldset>

                    {selectedVessel && (

                      saving ? (

                        <p className="text-sm text-app-muted">
                          Vessel specifications cannot be changed while saving.
                        </p>

                      ) : (

                        <Link
                          to={`${base}/assets?view=edit&id=${selectedVessel.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-brand-secondary hover:underline"
                        >

                          Edit registered vessel specifications

                        </Link>

                      )

                    )}

                  </>

                )}

              </Section>

            )}

            {/* 3. USUAL OR TEMPORARY LOCATION */}

            {vesselChoice && (

              <Section
                title="3. Location & Access"
                icon={<MapPin size={22} />}
              >

                <div className="grid gap-3 sm:grid-cols-2">

                  <button
                    type="button"
                    onClick={() => setTemporaryLocation(false)}
                    className={`rounded-xl border p-4 text-left ${
                      !temporaryLocation
                        ? 'border-brand-secondary bg-blue-50'
                        : 'border-app-border'
                    }`}
                  >

                    <p className="font-semibold text-app-text">

                      Usual Location

                    </p>

                    <p className="mt-1 text-xs text-app-muted">

                      Use the vessel's normal service location.

                    </p>

                  </button>

                  <button
                    type="button"
                    onClick={() => {

                      setTemporaryLocation(true)
                      setUpdateVessel(false)

                    }}
                    className={`rounded-xl border p-4 text-left ${
                      temporaryLocation
                        ? 'border-brand-secondary bg-blue-50'
                        : 'border-app-border'
                    }`}
                  >

                    <p className="font-semibold text-app-text">

                      Temporary Location

                    </p>

                    <p className="mt-1 text-xs text-app-muted">

                      Service the vessel somewhere else for this visit.

                    </p>

                  </button>

                </div>

                {temporaryLocation ? (

                  <>

                    <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

                      <p className="font-semibold">

                        Appointment-only location

                      </p>

                      <p>

                        The address, access codes and instructions below
                        will not overwrite the vessel's permanent information.

                      </p>

                      {selectedVessel && (

                        <p className="text-xs">

                          Usual location: {
                            selectedVessel.location ||
                            'Not recorded'
                          }

                        </p>

                      )}

                      {newVessel && (

                        <p className="text-xs">

                          The new vessel's permanent location will remain
                          unknown until it is recorded separately.

                        </p>

                      )}

                    </div>

                    <Choice
                      label="Temporary Location Type"
                      value={locationKind}
                      options={locationKinds}
                      onChange={value =>
                        setLocationKind(value as LocationKind)
                      }
                    />

                  </>

                ) : selectedVessel ? (

                  <div className="space-y-3 rounded-xl bg-app-background p-4">

                    <p className="text-sm text-app-muted">

                      Saved location loaded. Edits apply to this visit
                      unless you choose to update the permanent profile.

                    </p>

                    <Toggle
                      label="Also update permanent vessel location and access"
                      checked={updateVessel}
                      onChange={setUpdateVessel}
                    />

                  </div>

                ) : (

                  <p className="text-xs text-app-muted">

                    This will become the new vessel's usual service location.

                  </p>

                )}

                <div className="grid gap-5 sm:grid-cols-2">

                  <Field
                    label={
                      temporaryLocation &&
                      locationKind === 'boat_ramp'
                        ? 'Boat Ramp / Meeting Location'
                        : 'Location Name'
                    }
                    value={visitVessel.location}
                    onChange={value =>
                      changeLocation('location', value)
                    }
                  />

                  {locationField(
                    'Marina Name',
                    'marinaName'
                  )}

                  {locationField(
                    'Slip Number',
                    'slipNumber'
                  )}

                  <Choice
                    label="Storage Type"
                    value={visitVessel.storageType}
                    options={storageOptions}
                    onChange={value =>
                      changeLocation('storageType', value)
                    }
                  />

                </div>

                {locationField(
                  'Street Address',
                  'addressLine1'
                )}

                {locationField(
                  'Address Line 2',
                  'addressLine2'
                )}

                <div className="grid gap-5 sm:grid-cols-2">

                  {locationField('City', 'city')}

                  {locationField('State', 'state')}

                  {locationField(
                    'ZIP / Postal Code',
                    'postalCode'
                  )}

                  {locationField(
                    'Country Code',
                    'country'
                  )}

                </div>

                {/* ACCESS CODES */}

                <div className="space-y-4 rounded-xl bg-app-background p-4">

                  <h3 className="font-semibold text-app-text">

                    {temporaryLocation
                      ? 'Temporary Location Access'
                      : 'Gate & Dock Access'}

                  </h3>

                  {!temporaryLocation &&
                  accessStatus === 'loading' ? (

                    <p className="flex items-center gap-2 text-sm text-app-muted">

                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />

                      Loading saved access information...

                    </p>

                  ) : !temporaryLocation &&
                  accessStatus === 'error' ? (

                    <>

                      <Notice message="Unable to retrieve saved access information." />

                      <button
                        type="button"
                        className={secondary}
                        onClick={() => {

                          setAccessStatus('loading')

                          setAccessRevision(
                            value => value + 1
                          )

                        }}
                      >

                        Retry

                      </button>

                    </>

                  ) : (

                    <>

                      <div className="grid gap-5 sm:grid-cols-2">

                        <Field
                          label="Gate Code"
                          value={visitAccess.gateCode}
                          onChange={value =>
                            changeAccess('gateCode', value)
                          }
                        />

                        <Field
                          label="Dock Access Code"
                          value={visitAccess.dockAccessCode}
                          onChange={value =>
                            changeAccess('dockAccessCode', value)
                          }
                        />

                      </div>

                      <Field
                        label="Private Access Instructions"
                        multiline
                        value={visitAccess.additionalInstructions}
                        onChange={value =>
                          changeAccess(
                            'additionalInstructions',
                            value
                          )
                        }
                      />

                    </>

                  )}

                </div>

                {locationField(

                  temporaryLocation
                    ? 'Meeting & Arrival Instructions'
                    : 'Arrival Instructions',

                  'arrivalInstructions',
                  true

                )}

                {locationField(
                  'Parking Instructions',
                  'parkingInstructions',
                  true
                )}

                {locationField(
                  'General Access Instructions',
                  'accessInstructions',
                  true
                )}

                <div className="grid gap-5 sm:grid-cols-2">

                  <YesNo
                    label="Water Available"
                    value={visitVessel.waterAvailable}
                    onChange={value =>
                      changeLocation('waterAvailable', value)
                    }
                  />

                  <YesNo
                    label="Electrical Power Available"
                    value={visitVessel.powerAvailable}
                    onChange={value =>
                      changeLocation('powerAvailable', value)
                    }
                  />

                  <YesNo
                    label="Customer Presence Required"
                    value={visitVessel.customerPresenceRequired}
                    onChange={value =>
                      changeLocation(
                        'customerPresenceRequired',
                        value
                      )
                    }
                  />

                  <YesNo
                    label="Advance Notice Required"
                    value={visitVessel.advanceNoticeRequired}
                    onChange={value =>
                      changeLocation(
                        'advanceNoticeRequired',
                        value
                      )
                    }
                  />

                </div>

                <Choice
                  label="Lift Position After Service"
                  value={visitVessel.liftReturnPosition}
                  options={liftOptions}
                  onChange={value =>
                    changeLocation('liftReturnPosition', value)
                  }
                />

                {locationField(
                  'Lift & Departure Instructions',
                  'liftInstructions',
                  true
                )}

              </Section>

            )}

            {/* 4. SERVICE AND PRICING */}

            <Section
              title="4. Service & Pricing"
              icon={<Wallet size={22} />}
            >

              <Choice
                label="Service Package"
                required
                value={serviceId}
                onChange={setServiceId}
                options={[

                  {
                    value: '',
                    label: 'Select a service'
                  },

                  ...data.services

                    .filter(item => item.isActive)

                    .map(item => ({

                      value: item.id,
                      label: item.name

                    }))

                ]}
              />

              {selectedService?.description && (

                <p className="text-sm text-app-muted">

                  {selectedService.description}

                </p>

              )}

              <div className="rounded-xl bg-app-background p-5">

                <p className="text-xs font-semibold uppercase text-app-muted">

                  Automatic Service Price

                </p>

                {quoteLoading ? (

                  <p className="mt-3 flex items-center gap-2 text-sm text-app-muted">

                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />

                    Calculating price...

                  </p>

                ) : quote ? (

                  <>

                    <p className="mt-2 text-3xl font-bold text-brand-primary">

                      {money(quote.priceCents)}

                    </p>

                    <p className="mt-2 text-xs text-app-muted">

                      {quote.pricingMethod === 'flat_rate'

                        ? 'Configured flat-rate service price.'

                        : `Database-calculated price for ${vessel.length} ft vessel.`}

                    </p>

                  </>

                ) : (

                  <p className="mt-3 text-sm text-app-muted">

                    {demo
                      ? 'Demo pricing unavailable.'
                      : quoteError ||
                        'Select a service and record the vessel length.'}

                  </p>

                )}

                {!demo && shouldQuote && (

                  <button
                    type="button"
                    disabled={quoteLoading}
                    onClick={refreshQuote}
                    className="mt-4 flex items-center gap-2 text-xs font-semibold text-brand-secondary"
                  >

                    <RefreshCw size={15} />

                    Refresh Quote

                  </button>

                )}

                {quoteError && !saving && (

                  <Link
                    to={`${base}/services`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block text-sm text-brand-secondary underline"
                  >

                    Review service pricing

                  </Link>

                )}

              </div>

            </Section>

            {/* 5. APPOINTMENT SCHEDULING */}

            <Section
              title="5. Appointment Scheduling"
              icon={<CalendarDays size={22} />}
            >

              <Field
                label="Scheduled Start"
                type="datetime-local"
                required
                value={startTime}
                onChange={setStartTime}
              />

              <p className="text-xs text-app-muted">

                Company timezone: {timezone}

              </p>

              {startTime && !utcStart && (

                <Notice
                  warning
                  message="Select a valid, unambiguous appointment time."
                />

              )}

              <div className="grid gap-5 sm:grid-cols-2">

                <Field
                  label="Estimated Duration (minutes)"
                  required
                  value={duration}
                  onChange={setDuration}
                  placeholder="120"
                />

                <Choice
                  label="Priority"
                  value={priority}
                  onChange={setPriority}
                  options={[

                    { value: 'low', label: 'Low' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'high', label: 'High' },
                    { value: 'urgent', label: 'Urgent' }

                  ]}
                />

              </div>

            </Section>

            {/* 6. CREW */}

            <Section
              title="6. Crew Assignments"
              icon={<Users size={22} />}
            >

              <div className="grid gap-3 sm:grid-cols-2">

                {data.employees.map(employee => (

                  <label
                    key={employee.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 ${
                      employeeIds.includes(employee.id)
                        ? 'border-brand-secondary bg-blue-50'
                        : 'border-app-border'
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={employeeIds.includes(employee.id)}
                      onChange={() =>
                        toggleEmployee(employee.id)
                      }
                      className="h-4 w-4 accent-brand-secondary"
                    />

                    <div>

                      <p className="text-sm font-semibold text-app-text">

                        {employee.name}

                      </p>

                      {employee.employeeNumber && (

                        <p className="mt-1 text-xs text-app-muted">

                          Employee #{employee.employeeNumber}

                        </p>

                      )}

                    </div>

                  </label>

                ))}

              </div>

              {!data.employees.length && (

                <p className="text-sm text-app-muted">

                  No active employees are available.

                </p>

              )}

              <p className="text-xs text-app-muted">

                Crew assignments are optional when first booking.

              </p>

            </Section>

            {/* 7. APPOINTMENT NOTES */}

            <Section
              title="7. Appointment Instructions"
              icon={<ClipboardList size={22} />}
            >

              <p className="text-sm text-app-muted">

                Saved preferences and vessel notes are loaded here.
                Changes to these fields affect this appointment only.

              </p>

              <Field
                label="Job Description & Vessel Notes"
                multiline
                value={description}
                onChange={setDescription}
              />

              <Field
                label="Customer Instructions"
                multiline
                value={customerInstructions}
                onChange={setCustomerInstructions}
              />

              <Field
                label="Internal Management Notes"
                multiline
                value={internalNotes}
                onChange={setInternalNotes}
              />

            </Section>

          </fieldset>

        </form>

        {/* SUMMARY AND PLANNING */}

        <aside className="min-w-0 space-y-5">

          <div className={panel}>

            <h2 className="font-semibold text-app-text">

              Booking Summary

            </h2>

            <div className="mt-5 space-y-4">

              {([

                [
                  'Customer',
                  customer.fullName || 'Not selected'
                ],

                [
                  'Customer Record',
                  newCustomer
                    ? 'Will be created'
                    : customerChoice
                      ? 'Existing'
                      : 'Not selected'
                ],

                [
                  'Vessel',
                  vessel.name || 'Not selected'
                ],

                [
                  'Vessel Record',
                  newVessel
                    ? 'Will be created'
                    : vesselChoice
                      ? 'Existing'
                      : 'Not selected'
                ],

                [
                  'Service',
                  selectedService?.name || 'Not selected'
                ],

                [
                  'Location Mode',
                  temporaryLocation
                    ? 'Temporary'
                    : 'Usual'
                ],

                [
                  'Service Location',
                  vesselChoice
                    ? location || 'Not recorded'
                    : 'Not recorded'
                ],

                [
                  'Scheduled Start',
                  utcStart
                    ? appointmentTime(utcStart)
                    : 'Not scheduled'
                ],

                [
                  'Crew',
                  `${employeeIds.length} employee(s)`
                ]

              ] as const).map(([label, value]) => (

                <div key={label}>

                  <p className="text-xs text-app-muted">

                    {label}

                  </p>

                  <p className="mt-1 break-words text-sm font-medium text-app-text">

                    {value}

                  </p>

                </div>

              ))}

              <div className="border-t border-app-border pt-4">

                <p className="text-xs text-app-muted">

                  Service Total

                </p>

                <p className="mt-1 text-2xl font-bold text-brand-primary">

                  {quote
                    ? money(quote.priceCents)
                    : 'Awaiting quote'}

                </p>

              </div>

            </div>

          </div>

          <JobPlanningPanel
            companyId={companyId}
            assetId={
              selectedVessel
                ? vesselChoice
                : ''
            }
            scheduledStart={utcStart ?? ''}
            durationMinutes={
              validDuration
                ? durationNumber
                : 0
            }
            employees={data.employees}
            selectedEmployeeIds={employeeIds}
            onAddEmployee={addEmployee}
            demo={demo}
            disabled={saving}
          />

          {newVessel && (

            <p className="text-xs text-app-muted">

              A new vessel has no previous appointment history.
              Review crew availability before booking.

            </p>

          )}

        </aside>

      </div>

      {/* FINAL BOOKING CONFIRMATION */}

      <div className={`${panel} space-y-4`}>

        {error && (

          <Notice message={error} />

        )}

        {demo ? (

          <Notice
            warning
            message="Sign in as an administrator to create a real appointment."
          />

        ) : !saving &&
          bookingIssues.length > 0 && (

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">

            <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">

              <AlertCircle size={18} />

              Complete these items before booking

            </p>

            <ul className="mt-3 space-y-2">

              {bookingIssues.map((issue, index) => (

                <li
                  key={`${index}-${issue}`}
                  className="flex items-start gap-2 text-sm text-amber-800"
                >

                  <span aria-hidden="true">
                    •
                  </span>

                  <span>
                    {issue}
                  </span>

                </li>

              ))}

            </ul>

          </div>

        )}

        {!demo &&
          !saving &&
          bookingIssues.length === 0 && (

          <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">

            <CheckCircle2
              size={20}
              className="shrink-0"
            />

            All required booking information is complete.

          </div>

        )}

        {saving && (

          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
          >

            <LoaderCircle
              size={22}
              className="shrink-0 animate-spin"
            />

            Saving appointment. Please do not submit again.

          </div>

        )}

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="font-semibold text-app-text">

              Confirm Booking

            </p>

            <p className="mt-1 text-xs text-app-muted">

              Customer, vessel and appointment records are saved together.

            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            {saving ? (

              <button
                type="button"
                disabled
                className={secondary}
              >

                Cancel

              </button>

            ) : (

              <Link
                to={`${base}/jobs`}
                className={secondary}
              >

                Cancel

              </Link>

            )}

            <button
              type="submit"
              form="unified-booking-form"
              disabled={

                demo ||
                saving ||
                !quote ||
                !customerChoice ||
                !vesselChoice ||
                !accessReady ||
                searchOpen ||
                bookingIssues.length > 0

              }
              className={primary}
            >

              {saving ? (

                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />

              ) : (

                <Save size={18} />

              )}

              {demo

                ? 'Preview Only'

                : saving

                  ? 'Saving Booking...'

                  : 'Confirm & Create Job'}

            </button>

          </div>

        </div>

      </div>

    </div>
  )
}

// ==================================================
// PAGE LOADER
// ==================================================

export default function NewJobPage({
  companyId,
  demo = false
}: Props) {

  const [revision, setRevision] = useState(0)

  const [state, setState] =
    useState<LoadState>(() =>

      demo

        ? {
            status: 'ready',
            data: getDemoBookingData()
          }

        : companyId

          ? {
              status: 'loading'
            }

          : {
              status: 'error',
              message: 'No company account is available.'
            }

    )

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getBookingData(companyId)

      .then(data => {

        if (active) {

          setState({
            status: 'ready',
            data
          })

        }

      })

      .catch(err => {

        if (active) {

          setState({

            status: 'error',

            message: err instanceof Error
              ? err.message
              : 'Unable to load booking information.'

          })

        }

      })

    return () => {

      active = false

    }

  }, [
    companyId,
    demo,
    revision
  ])

  // Reload the booking data so newly registered
  // customers and vessels are available for the next job.

  function createAnotherBooking() {

    if (demo) {

      setState({

        status: 'ready',
        data: getDemoBookingData()

      })

      setRevision(value => value + 1)

      return

    }

    if (!companyId) {

      setState({

        status: 'error',
        message: 'No company account is available.'

      })

      return

    }

    setState({
      status: 'loading'
    })

    setRevision(value => value + 1)

  }

  if (state.status === 'loading') {

    return (
      <div className={`${panel} flex items-center justify-center gap-3 py-16 text-app-muted`}>

        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />

        Loading booking information...

      </div>
    )

  }

  if (state.status === 'error') {

    return (
      <div className={`${panel} space-y-4`}>

        <Notice message={state.message} />

        <button
          type="button"
          className={secondary}
          onClick={createAnotherBooking}
        >

          <RefreshCw size={17} />

          Try Again

        </button>

      </div>
    )

  }

  return (
    <BookingForm
      key={revision}
      companyId={companyId}
      demo={demo}
      data={state.data}
      onCreateAnother={createAnotherBooking}
    />
  )
}
