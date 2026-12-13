
import { supabase } from '../lib/supabase'
import { demoCustomers } from './customerService'

export type VesselDraft = {
  customerId: string
  name: string
  manufacturer: string
  model: string
  modelYear: string
  length: string
  registrationNumber: string
  location: string
  marinaName: string
  slipNumber: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  storageType: string
  waterAvailable: boolean | null
  powerAvailable: boolean | null
  parkingInstructions: string
  liftReturnPosition: string
  liftInstructions: string
  customerPresenceRequired: boolean | null
  advanceNoticeRequired: boolean | null
  arrivalInstructions: string
  accessInstructions: string
  conditionNotes: string
  isActive: boolean
}

export type Vessel = VesselDraft & {
  id: string
  customerName: string
  customerActive: boolean
  createdAt: string
}

export type VesselCustomer = {
  id: string
  name: string
  isActive: boolean
}

export type VesselAccess = {
  gateCode: string
  dockAccessCode: string
  additionalInstructions: string
}

export function createEmptyVessel(): VesselDraft {
  return {
    customerId: '',
    name: '',
    manufacturer: '',
    model: '',
    modelYear: '',
    length: '',
    registrationNumber: '',
    location: '',
    marinaName: '',
    slipNumber: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: 'FL',
    postalCode: '',
    country: 'US',
    storageType: '',
    waterAvailable: null,
    powerAvailable: null,
    parkingInstructions: '',
    liftReturnPosition: '',
    liftInstructions: '',
    customerPresenceRequired: null,
    advanceNoticeRequired: null,
    arrivalInstructions: '',
    accessInstructions: '',
    conditionNotes: '',
    isActive: true
  }
}

export function createEmptyAccess(): VesselAccess {
  return {
    gateCode: '',
    dockAccessCode: '',
    additionalInstructions: ''
  }
}

export async function getVesselCustomers(
  companyId: string
): Promise<VesselCustomer[]> {

  const customers: VesselCustomer[] = []
  const pageSize = 100
  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('customers')
      .select('id, full_name, is_active')
      .eq('company_id', companyId)
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) throw new Error(error.message)

    const rows = data ?? []

    customers.push(
      ...rows.map(customer => ({
        id: customer.id,
        name: customer.full_name,
        isActive: customer.is_active
      }))
    )

    if (rows.length < pageSize) break

    offset += pageSize
  }

  return customers.sort(
    (a, b) => a.name.localeCompare(b.name)
  )
}

export async function getVessels(
  companyId: string
): Promise<Vessel[]> {

  const vessels: Vessel[] = []
  const pageSize = 100
  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('assets')
      .select(`
        id,
        customer_id,
        name,
        manufacturer,
        model,
        model_year,
        length_ft,
        registration_number,
        service_location,
        marina_name,
        slip_number,
        service_address_line1,
        service_address_line2,
        service_city,
        service_state,
        service_postal_code,
        service_country,
        storage_type,
        water_available,
        power_available,
        parking_instructions,
        lift_return_position,
        lift_instructions,
        customer_presence_required,
        advance_notice_required,
        arrival_instructions,
        access_instructions,
        condition_notes,
        is_active,
        created_at,
        customer:customers!assets_company_id_customer_id_fkey(
          full_name,
          is_active
        )
      `)
      .eq('company_id', companyId)
      .eq('asset_type', 'marine')
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) throw new Error(error.message)

    const rows = data ?? []

    for (const row of rows) {

      const customer = Array.isArray(row.customer)
        ? row.customer[0]
        : row.customer

      vessels.push({
        id: row.id,
        customerId: row.customer_id,
        customerName: customer?.full_name ?? 'Unknown customer',
        customerActive: customer?.is_active ?? false,
        name: row.name,
        manufacturer: row.manufacturer ?? '',
        model: row.model ?? '',

        modelYear: row.model_year == null
          ? ''
          : String(row.model_year),

        length: row.length_ft == null
          ? ''
          : String(row.length_ft),

        registrationNumber: row.registration_number ?? '',
        location: row.service_location ?? '',
        marinaName: row.marina_name ?? '',
        slipNumber: row.slip_number ?? '',
        addressLine1: row.service_address_line1 ?? '',
        addressLine2: row.service_address_line2 ?? '',
        city: row.service_city ?? '',
        state: row.service_state ?? '',
        postalCode: row.service_postal_code ?? '',
        country: row.service_country ?? 'US',
        storageType: row.storage_type ?? '',
        waterAvailable: row.water_available,
        powerAvailable: row.power_available,
        parkingInstructions: row.parking_instructions ?? '',
        liftReturnPosition: row.lift_return_position ?? '',
        liftInstructions: row.lift_instructions ?? '',
        customerPresenceRequired: row.customer_presence_required,
        advanceNoticeRequired: row.advance_notice_required,
        arrivalInstructions: row.arrival_instructions ?? '',
        accessInstructions: row.access_instructions ?? '',
        conditionNotes: row.condition_notes ?? '',
        isActive: row.is_active,
        createdAt: row.created_at
      })
    }

    if (rows.length < pageSize) break

    offset += pageSize
  }

  return vessels.sort(
    (a, b) => a.name.localeCompare(b.name)
  )
}

export async function saveVessel(
  companyId: string,
  vesselId: string | null,
  draft: VesselDraft
): Promise<string> {

  if (!draft.name.trim()) {
    throw new Error('Vessel name is required.')
  }

  if (!draft.customerId) {
    throw new Error('Select a customer.')
  }

  if (
    !/^\d+(\.\d{1,2})?$/.test(draft.length.trim())
  ) {
    throw new Error(
      'Enter a valid vessel length with up to two decimal places.'
    )
  }

  const length = Number(draft.length)

  if (
    !Number.isFinite(length) ||
    length <= 0 ||
    length > 999999.99
  ) {
    throw new Error('Invalid vessel length.')
  }

  const year = draft.modelYear.trim()
    ? Number(draft.modelYear)
    : null

  if (
    year !== null &&
    (
      !Number.isInteger(year) ||
      year < 1800 ||
      year > new Date().getFullYear() + 2
    )
  ) {
    throw new Error('Enter a valid model year.')
  }

  if (!draft.country.trim()) {
    throw new Error('Service country is required.')
  }

  const values = {
    name: draft.name.trim(),
    manufacturer: draft.manufacturer.trim() || null,
    model: draft.model.trim() || null,
    model_year: year,
    length_ft: length,
    registration_number:
      draft.registrationNumber.trim() || null,

    service_location: draft.location.trim() || null,
    marina_name: draft.marinaName.trim() || null,
    slip_number: draft.slipNumber.trim() || null,

    service_address_line1: draft.addressLine1.trim() || null,
    service_address_line2: draft.addressLine2.trim() || null,
    service_city: draft.city.trim() || null,
    service_state: draft.state.trim() || null,
    service_postal_code: draft.postalCode.trim() || null,
    service_country: draft.country.trim().toUpperCase(),

    storage_type: draft.storageType || null,
    water_available: draft.waterAvailable,
    power_available: draft.powerAvailable,

    parking_instructions:
      draft.parkingInstructions.trim() || null,

    lift_return_position:
      draft.liftReturnPosition || null,

    lift_instructions:
      draft.liftInstructions.trim() || null,

    customer_presence_required:
      draft.customerPresenceRequired,

    advance_notice_required:
      draft.advanceNoticeRequired,

    arrival_instructions:
      draft.arrivalInstructions.trim() || null,

    access_instructions:
      draft.accessInstructions.trim() || null,

    condition_notes:
      draft.conditionNotes.trim() || null,

    is_active: draft.isActive
  }

  if (vesselId) {

    // Ownership transfers are not handled by ordinary edits.

    const { data, error } = await supabase
      .from('assets')
      .update(values)
      .eq('company_id', companyId)
      .eq('asset_type', 'marine')
      .eq('id', vesselId)
      .eq('customer_id', draft.customerId)
      .select('id')
      .single()

    if (error) throw new Error(error.message)

    return data.id
  }

  const { data: customer, error: customerError } =
    await supabase
      .from('customers')
      .select('id')
      .eq('company_id', companyId)
      .eq('id', draft.customerId)
      .eq('is_active', true)
      .maybeSingle()

  if (customerError) {
    throw new Error(customerError.message)
  }

  if (!customer) {
    throw new Error('Select an active customer.')
  }

  const { data, error } = await supabase
    .from('assets')
    .insert({
      company_id: companyId,
      customer_id: draft.customerId,
      asset_type: 'marine',
      ...values
    })
    .select('id')
    .single()

  if (error) throw new Error(error.message)

  return data.id
}

// Restricted access information.
// Never included in the general vessel directory.

export async function getVesselAccess(
  companyId: string,
  vesselId: string
): Promise<VesselAccess> {

  const { data, error } = await supabase
    .from('asset_access_credentials')
    .select(`
      gate_code,
      dock_access_code,
      additional_access_instructions
    `)
    .eq('company_id', companyId)
    .eq('asset_id', vesselId)
    .maybeSingle()

  if (error) throw new Error(error.message)

  return {
    gateCode: data?.gate_code ?? '',
    dockAccessCode: data?.dock_access_code ?? '',
    additionalInstructions:
      data?.additional_access_instructions ?? ''
  }
}

export async function saveVesselAccess(
  companyId: string,
  vesselId: string,
  access: VesselAccess
): Promise<void> {

  const { error } = await supabase
    .from('asset_access_credentials')
    .upsert(
      {
        company_id: companyId,
        asset_id: vesselId,
        gate_code: access.gateCode.trim() || null,
        dock_access_code:
          access.dockAccessCode.trim() || null,
        additional_access_instructions:
          access.additionalInstructions.trim() || null,
        updated_at: new Date().toISOString()
      },
      {
        onConflict: 'company_id,asset_id'
      }
    )

  if (error) throw new Error(error.message)
}

// Public demonstration data only.

export const demoVesselCustomers: VesselCustomer[] =
  demoCustomers.map(customer => ({
    id: customer.id,
    name: customer.fullName,
    isActive: customer.isActive
  }))

export const demoVessels: Vessel[] =
  demoCustomers.flatMap(customer =>
    customer.vessels.map(vessel => ({
      ...createEmptyVessel(),
      id: vessel.id,
      customerId: customer.id,
      customerName: customer.fullName,
      customerActive: customer.isActive,
      name: vessel.name,
      length: vessel.length == null
        ? ''
        : String(vessel.length),
      location: vessel.location,
      isActive: vessel.isActive,
      createdAt: customer.createdAt
    }))
  )
