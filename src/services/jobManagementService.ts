
import { supabase } from '../lib/supabase'

import {
  getServices,
  demoServices
} from './serviceCatalogService'

import type {
  CatalogService,
  PricingMethod
} from './serviceCatalogService'

import {
  getVessels,
  demoVessels
} from './vesselService'

import type { Vessel } from './vesselService'

import { demoJobs } from './demoJobs'

export type VesselOption = {
  id: string
  name: string
  customerName: string
  length: number | null
  location: string
  accessInstructions: string
  isActive: boolean
  customerActive: boolean
  profile: Vessel
}

export type EmployeeOption = {
  id: string
  name: string
  employeeNumber: string
}

export type JobDraft = {
  assetId: string
  serviceId: string
  serviceName: string
  scheduledStart: string
  durationMinutes: number | null
  serviceLocation: string
  priceCents: number
  priority: string
  description: string
  accessInstructions: string
  customerInstructions: string
  internalNotes: string
  employeeIds: string[]
}

export type ServiceQuote = {
  serviceName: string
  priceRuleId: string
  priceCents: number
  pricingMethod: PricingMethod
  vesselLength: number | null
  preservedPrice: boolean
}

export type JobEditorData = {
  vessels: VesselOption[]
  employees: EmployeeOption[]
  services: CatalogService[]
  draft: JobDraft
  status: string
  jobNumber: number | null
}

export function createEmptyJobDraft(): JobDraft {
  return {
    assetId: '',
    serviceId: '',
    serviceName: '',
    scheduledStart: '',
    durationMinutes: null,
    serviceLocation: '',
    priceCents: 0,
    priority: 'normal',
    description: '',
    accessInstructions: '',
    customerInstructions: '',
    internalNotes: '',
    employeeIds: []
  }
}

function yesNoText(value: boolean | null): string {
  return value === null
    ? 'Not recorded'
    : value
      ? 'Yes'
      : 'No'
}

function toVesselOption(vessel: Vessel): VesselOption {

  const address = [
    vessel.addressLine1,
    vessel.addressLine2,
    [
      vessel.city,
      vessel.state,
      vessel.postalCode
    ].filter(Boolean).join(' ')
  ].filter(Boolean).join(', ')

  const location = Array.from(
    new Set([
      vessel.location,
      vessel.marinaName,
      address,
      vessel.slipNumber
        ? `Slip ${vessel.slipNumber}`
        : ''
    ].filter(Boolean))
  ).join(' · ')

  const accessInstructions = [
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

    `Water available: ${yesNoText(vessel.waterAvailable)}`,

    `Power available: ${yesNoText(vessel.powerAvailable)}`,

    `Customer presence required: ${
      yesNoText(vessel.customerPresenceRequired)
    }`,

    `Advance notice required: ${
      yesNoText(vessel.advanceNoticeRequired)
    }`,

    vessel.liftReturnPosition
      ? `Lift return position: ${
          vessel.liftReturnPosition.replace(/_/g, ' ')
        }`
      : '',

    vessel.liftInstructions
      ? `Lift instructions: ${vessel.liftInstructions}`
      : ''
  ].filter(Boolean).join('\n')

  return {
    id: vessel.id,
    name: vessel.name,
    customerName: vessel.customerName,
    length: vessel.length
      ? Number(vessel.length)
      : null,
    location,
    accessInstructions,
    isActive: vessel.isActive,
    customerActive: vessel.customerActive,
    profile: vessel
  }
}

async function getEmployeeOptions(
  companyId: string
): Promise<EmployeeOption[]> {

  const employees: EmployeeOption[] = []

  const pageSize = 100
  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('employees')
      .select('id, full_name, employee_number')
      .eq('company_id', companyId)
      .eq('employment_status', 'active')
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(error.message)
    }

    const rows = data ?? []

    employees.push(
      ...rows.map(employee => ({
        id: employee.id,
        name: employee.full_name,
        employeeNumber: employee.employee_number
      }))
    )

    if (rows.length < pageSize) break

    offset += pageSize
  }

  return employees.sort(
    (a, b) => a.name.localeCompare(b.name)
  )
}

export async function getJobEditorData(
  companyId: string,
  jobId?: string
): Promise<JobEditorData> {

  const [
    vesselRecords,
    employees,
    services
  ] = await Promise.all([
    getVessels(companyId),
    getEmployeeOptions(companyId),
    getServices(companyId)
  ])

  const vessels = vesselRecords.map(toVesselOption)

  if (!jobId) {
    return {
      vessels,
      employees,
      services,
      draft: createEmptyJobDraft(),
      status: 'scheduled',
      jobNumber: null
    }
  }

  const { data: job, error } = await supabase
    .from('jobs')
    .select(`
      id,
      job_number,
      asset_id,
      service_id,
      service_name,
      status,
      priority,
      scheduled_start,
      estimated_duration_minutes,
      service_location,
      base_price_cents,
      description,
      access_instructions,
      customer_instructions,
      internal_notes,
      assignments:job_assignments!job_assignments_company_id_job_id_fkey(
        employee_id,
        is_active
      )
    `)
    .eq('company_id', companyId)
    .eq('id', jobId)
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return {
    vessels,
    employees,
    services,

    draft: {
      assetId: job.asset_id,
      serviceId: job.service_id ?? '',
      serviceName: job.service_name,
      scheduledStart: job.scheduled_start,
      durationMinutes:
        job.estimated_duration_minutes ?? null,
      serviceLocation: job.service_location ?? '',
      priceCents: Number(job.base_price_cents ?? 0),
      priority: job.priority ?? 'normal',
      description: job.description ?? '',
      accessInstructions: job.access_instructions ?? '',
      customerInstructions:
        job.customer_instructions ?? '',
      internalNotes: job.internal_notes ?? '',

      employeeIds: (job.assignments ?? [])
        .filter(assignment => assignment.is_active)
        .map(assignment => assignment.employee_id)
    },

    status: job.status,
    jobNumber: Number(job.job_number)
  }
}

// Authoritative quote calculated by Supabase.

export async function getServiceQuote(
  companyId: string,
  assetId: string,
  serviceId: string,
  jobId: string | null
): Promise<ServiceQuote> {

  const { data, error } = await supabase.rpc(
    'calculate_service_quote',
    {
      p_company_id: companyId,
      p_asset_id: assetId,
      p_service_id: serviceId,
      p_job_id: jobId
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  const quote = Array.isArray(data)
    ? data[0]
    : data

  if (!quote || !quote.price_rule_id) {
    throw new Error('No valid pricing rule was returned.')
  }

  const priceCents = Number(quote.price_cents)

  if (
    !Number.isSafeInteger(priceCents) ||
    priceCents < 0
  ) {
    throw new Error('Invalid service price.')
  }

  return {
    serviceName: quote.service_name,
    priceRuleId: quote.price_rule_id,
    priceCents,
    pricingMethod:
      quote.pricing_method as PricingMethod,

    vesselLength: quote.vessel_length == null
      ? null
      : Number(quote.vessel_length),

    preservedPrice: Boolean(quote.preserved_price)
  }
}

// Save using the validated catalog quote.
// The database recalculates and checks the price.

export async function saveJob(
  companyId: string,
  jobId: string | null,
  draft: JobDraft,
  quote: ServiceQuote
): Promise<string> {

  if (!draft.assetId || !draft.serviceId) {
    throw new Error(
      'Select a vessel and catalog service.'
    )
  }

  const { data, error } = await supabase.rpc(
    'save_catalog_job',
    {
      p_company_id: companyId,
      p_job_id: jobId,
      p_asset_id: draft.assetId,
      p_service_id: draft.serviceId,
      p_expected_price_rule_id: quote.priceRuleId,
      p_expected_price_cents: quote.priceCents,
      p_scheduled_start: draft.scheduledStart,
      p_duration_minutes: draft.durationMinutes,
      p_service_location: draft.serviceLocation.trim(),
      p_priority: draft.priority,

      p_description:
        draft.description.trim() || null,

      p_access_instructions:
        draft.accessInstructions.trim() || null,

      p_customer_instructions:
        draft.customerInstructions.trim() || null,

      p_internal_notes:
        draft.internalNotes.trim() || null,

      p_employee_ids: draft.employeeIds
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (typeof data !== 'string' || !data) {
    throw new Error('The database did not return a job ID.')
  }

  return data
}

// Public demonstration records.
// No authenticated database requests are made here.

export function getDemoJobEditorData(
  jobId?: string
): JobEditorData {

  const vessels = demoVessels.map(vessel => {

    const matchingJob = demoJobs.find(
      job => job.assetName === vessel.name
    )

    return {
      ...toVesselOption(vessel),
      id: matchingJob?.id ?? vessel.id
    }

  })

  const employeeNames = Array.from(
    new Set(
      demoJobs.flatMap(job => job.employees)
    )
  )

  const employees = employeeNames.map(name => ({
    id: name,
    name,
    employeeNumber: ''
  }))

  const job = jobId
    ? demoJobs.find(item => item.id === jobId)
    : undefined

  if (jobId && !job) {
    throw new Error('Demonstration job not found.')
  }

  const draft = createEmptyJobDraft()

  if (job) {

    const matchingService = demoServices.find(
      service => service.name === job.serviceName
    )

    draft.assetId =
      vessels.find(
        vessel => vessel.name === job.assetName
      )?.id ?? ''

    draft.serviceId = matchingService?.id ?? ''
    draft.serviceName = job.serviceName
    draft.scheduledStart = job.scheduledStart
    draft.durationMinutes = job.estimatedDuration
    draft.serviceLocation = job.location
    draft.priceCents = job.priceCents
    draft.employeeIds = [...job.employees]

  }

  return {
    vessels,
    employees,
    services: demoServices,
    draft,
    status: job?.status ?? 'scheduled',
    jobNumber: job?.jobNumber ?? null
  }
}
