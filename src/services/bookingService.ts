import { supabase } from '../lib/supabase'

import { companyConfig } from '../config/company'

import {
  getCustomers,
  demoCustomers
} from './customerService'

import type {
  Customer,
  CustomerDraft
} from './customerService'

import {
  getJobEditorData,
  getDemoJobEditorData
} from './jobManagementService'

import type {
  JobEditorData
} from './jobManagementService'

import type {
  VesselDraft,
  VesselAccess
} from './vesselService'

import type {
  JobPreparation
} from '../components/admin/JobPlanningPanel'

// ==================================================
// TYPES
// ==================================================

export type LocationKind =
  | 'boat_ramp'
  | 'marina'
  | 'residence'
  | 'boatyard'
  | 'other'

export type BookingData = JobEditorData & {
  customers: Customer[]
}

export type BookingQuote = {
  serviceName: string
  priceRuleId: string
  priceCents: number
  pricingMethod: string
}

export type BookingDraft = {
  customerId: string | null
  assetId: string | null

  customer: CustomerDraft
  vessel: VesselDraft
  access: VesselAccess

  updateCustomer: boolean
  updateVessel: boolean

  temporaryLocation: boolean
  locationKind: LocationKind

  serviceId: string
  scheduledStart: string
  durationMinutes: number
  priority: string

  description: string
  customerInstructions: string
  internalNotes: string

  employeeIds: string[]
}

// ==================================================
// HELPERS
// ==================================================

function clean(value: string) {
  return value.trim() || null
}

function yesNo(value: boolean | null) {
  return value === null
    ? 'Not recorded'
    : value
      ? 'Yes'
      : 'No'
}

// ==================================================
// BOOKING LOCATION
// ==================================================

export function getBookingLocation(
  vessel: VesselDraft
): string {

  const address = [
    vessel.addressLine1.trim(),
    vessel.addressLine2.trim(),

    [
      vessel.city.trim(),
      vessel.state.trim(),
      vessel.postalCode.trim()
    ]
      .filter(Boolean)
      .join(' ')

  ]
    .filter(Boolean)
    .join(', ')

  return Array.from(
    new Set([

      vessel.location.trim(),
      vessel.marinaName.trim(),
      address,

      vessel.slipNumber
        ? `Slip ${vessel.slipNumber}`
        : ''

    ].filter(Boolean))
  ).join(' · ')
}

// ==================================================
// OPERATIONAL INSTRUCTIONS
// ==================================================

function getOperationalInstructions(
  vessel: VesselDraft
): string {

  return [

    vessel.arrivalInstructions
      ? `Arrival: ${vessel.arrivalInstructions}`
      : '',

    vessel.parkingInstructions
      ? `Parking: ${vessel.parkingInstructions}`
      : '',

    vessel.accessInstructions
      ? `Access: ${vessel.accessInstructions}`
      : '',

    vessel.storageType
      ? `Storage: ${vessel.storageType.replace(/_/g, ' ')}`
      : '',

    `Water available: ${yesNo(vessel.waterAvailable)}`,

    `Power available: ${yesNo(vessel.powerAvailable)}`,

    `Customer presence required: ${
      yesNo(vessel.customerPresenceRequired)
    }`,

    `Advance notice required: ${
      yesNo(vessel.advanceNoticeRequired)
    }`,

    vessel.liftReturnPosition
      ? `Lift return position: ${
          vessel.liftReturnPosition.replace(/_/g, ' ')
        }`
      : '',

    vessel.liftInstructions
      ? `Lift instructions: ${vessel.liftInstructions}`
      : ''

  ]
    .filter(Boolean)
    .join('\n')
}

// ==================================================
// LOAD BOOKING DATA
// ==================================================

export async function getBookingData(
  companyId: string
): Promise<BookingData> {

  const [
    editorData,
    customers
  ] = await Promise.all([

    getJobEditorData(companyId),

    getCustomers(companyId)

  ])

  return {
    ...editorData,
    customers
  }
}

// ==================================================
// DEMONSTRATION DATA
// ==================================================

export function getDemoBookingData(): BookingData {

  return {
    ...getDemoJobEditorData(),
    customers: demoCustomers
  }
}

// ==================================================
// CUSTOMER SEARCH
// ==================================================

export function searchCustomers(
  customers: Customer[],
  search: string
): Customer[] {

  const query =
    search.trim().toLowerCase()

  const words =
    query.split(/\s+/).filter(Boolean)

  const phoneQuery =
    query.replace(/\D/g, '')

  const isPhoneSearch =
    phoneQuery.length > 0 &&
    /^[+\d\s().-]+$/.test(query)

  return customers.filter(customer => {

    if (!customer.isActive) return false

    if (!query) return true

    const searchable = [

      customer.fullName,
      customer.email,
      customer.phone,

      ...customer.vessels.map(
        vessel => vessel.name
      )

    ]
      .join(' ')
      .toLowerCase()

    return (

      words.every(
        word => searchable.includes(word)
      ) ||

      (
        isPhoneSearch &&
        customer.phone
          .replace(/\D/g, '')
          .includes(phoneQuery)
      )

    )
  })
}

// ==================================================
// VESSEL LENGTH VALIDATION
// ==================================================

export function validVesselLength(
  value: string
) {

  const length = Number(value)

  return (

    /^\d+(\.\d{1,2})?$/.test(value.trim()) &&

    Number.isFinite(length) &&

    length > 0 &&

    length <= 999999.99

  )
}

// ==================================================
// AUTOMATIC BOOKING PRICE
// ==================================================

export async function getBookingQuote(
  companyId: string,
  serviceId: string,
  length: string
): Promise<BookingQuote> {

  if (!validVesselLength(length)) {

    throw new Error(
      'Enter a valid vessel length.'
    )
  }

  const { data, error } = await supabase.rpc(

    'preview_booking_price',

    {
      p_company_id: companyId,
      p_service_id: serviceId,
      p_length: Number(length)
    }

  )

  if (error) {
    throw new Error(error.message)
  }

  const row =
    Array.isArray(data)
      ? data[0]
      : data

  const priceCents =
    Number(row?.price_cents)

  if (

    !row?.price_rule_id ||

    row.price_cents == null ||

    !Number.isSafeInteger(priceCents) ||

    priceCents < 0

  ) {

    throw new Error(
      'No valid service quote was returned.'
    )
  }

  return {

    serviceName: row.service_name,

    priceRuleId: row.price_rule_id,

    priceCents,

    pricingMethod: row.pricing_method

  }
}

// ==================================================
// 49.8P.3
// SAVE BOOKING AND CREW PREPARATION
// ==================================================

export async function saveBooking(

  companyId: string,

  draft: BookingDraft,

  quote: BookingQuote,

  preparation: JobPreparation = {}

): Promise<string> {

  const customer = draft.customer
  const vessel = draft.vessel

  // ==================================================
  // CUSTOMER AND VESSEL VALIDATION
  // ==================================================

  if (!customer.fullName.trim()) {

    throw new Error(
      'Customer name is required.'
    )
  }

  if (!vessel.name.trim()) {

    throw new Error(
      'Vessel name is required.'
    )
  }

  if (!validVesselLength(vessel.length)) {

    throw new Error(
      'Enter a valid vessel length.'
    )
  }

  const year =
    vessel.modelYear.trim()
      ? Number(vessel.modelYear)
      : null

  if (

    year !== null &&

    (
      !Number.isInteger(year) ||

      year < 1800 ||

      year > new Date().getFullYear() + 2
    )

  ) {

    throw new Error(
      'Enter a valid model year.'
    )
  }

  // ==================================================
  // LOCATION VALIDATION
  // ==================================================

  if (

    !vessel.location.trim() &&

    !vessel.marinaName.trim() &&

    !vessel.addressLine1.trim()

  ) {

    throw new Error(
      'Enter a location name, marina or service address.'
    )
  }

  // ==================================================
  // APPOINTMENT VALIDATION
  // ==================================================

  if (!draft.serviceId) {

    throw new Error(
      'Select a service.'
    )
  }

  if (

    !Number.isInteger(draft.durationMinutes) ||

    draft.durationMinutes <= 0 ||

    draft.durationMinutes > 2147483647

  ) {

    throw new Error(
      'Enter a valid appointment duration.'
    )
  }

  if (
    !Number.isFinite(
      Date.parse(draft.scheduledStart)
    )
  ) {

    throw new Error(
      'Enter a valid appointment time.'
    )
  }

  // ==================================================
  // EXISTING BOOKING DATABASE ARGUMENTS
  // ==================================================

  const args = {

    p_company_id: companyId,

    p_customer_id: draft.customerId,

    p_asset_id: draft.assetId,

    // CUSTOMER

    p_customer: {

      full_name: customer.fullName.trim(),

      email: clean(customer.email),

      phone: clean(customer.phone),

      billing_address:
        clean(customer.billingAddress),

      service_instructions:
        clean(customer.serviceInstructions),

      notes: clean(customer.notes)

    },

    // VESSEL

    p_vessel: {

      name: vessel.name.trim(),

      manufacturer:
        clean(vessel.manufacturer),

      model:
        clean(vessel.model),

      model_year: year,

      length_ft:
        Number(vessel.length),

      registration_number:
        clean(vessel.registrationNumber),

      condition_notes:
        clean(vessel.conditionNotes),

      service_location:
        clean(vessel.location),

      marina_name:
        clean(vessel.marinaName),

      slip_number:
        clean(vessel.slipNumber),

      service_address_line1:
        clean(vessel.addressLine1),

      service_address_line2:
        clean(vessel.addressLine2),

      service_city:
        clean(vessel.city),

      service_state:
        clean(vessel.state),

      service_postal_code:
        clean(vessel.postalCode),

      service_country:
        vessel.country.trim().toUpperCase() || 'US',

      storage_type:
        clean(vessel.storageType),

      water_available:
        vessel.waterAvailable,

      power_available:
        vessel.powerAvailable,

      parking_instructions:
        clean(vessel.parkingInstructions),

      lift_return_position:
        clean(vessel.liftReturnPosition),

      lift_instructions:
        clean(vessel.liftInstructions),

      customer_presence_required:
        vessel.customerPresenceRequired,

      advance_notice_required:
        vessel.advanceNoticeRequired,

      arrival_instructions:
        clean(vessel.arrivalInstructions),

      access_instructions:
        clean(vessel.accessInstructions)

    },

    // RESTRICTED ACCESS

    p_access: {

      gate_code:
        clean(draft.access.gateCode),

      dock_access_code:
        clean(draft.access.dockAccessCode),

      additional_access_instructions:
        clean(draft.access.additionalInstructions)

    },

    // PERMANENT PROFILE UPDATES

    p_update_customer:
      draft.updateCustomer,

    p_update_vessel:
      !draft.temporaryLocation &&
      draft.updateVessel,

    p_temporary_location:
      draft.temporaryLocation,

    p_location_kind:
      draft.locationKind,

    // APPOINTMENT

    p_job: {

      service_id:
        draft.serviceId,

      scheduled_start:
        draft.scheduledStart,

      estimated_duration_minutes:
        draft.durationMinutes,

      service_location:
        getBookingLocation(vessel),

      priority:
        draft.priority,

      description:
        clean(draft.description),

      access_instructions:
        getOperationalInstructions(vessel),

      customer_instructions:
        clean(draft.customerInstructions),

      internal_notes:
        clean(draft.internalNotes)

    },

    // CREW

    p_employee_ids:
      draft.employeeIds,

    // CONFIRMED SERVICE PRICE

    p_expected_price_rule_id:
      quote.priceRuleId,

    p_expected_price_cents:
      quote.priceCents

  }

  // ==================================================
  // SAVE THROUGH INTEGRATED JOB PREPARATION
  // ==================================================

  const { data, error } = await supabase.rpc(

    'job_preparation_061',

    {
      c: companyId,

      a: 'booking',

      p: {

        timezone:
          companyConfig.settings.timezone,

        preparation,

        args

      }
    }

  )

  // ==================================================
  // RESPONSE VALIDATION
  // ==================================================

  if (error) {

    throw new Error(error.message)

  }

  if (

    !data ||

    data.saved !== true ||

    typeof data.jobId !== 'string' ||

    !data.jobId

  ) {

    throw new Error(
      'The database did not confirm the booking and crew preparation.'
    )

  }

  return data.jobId

}