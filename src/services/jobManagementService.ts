
import { supabase } from '../lib/supabase'

export type VesselOption = {
  id: string
  name: string
  customerName: string
  length: number | null
  location: string
  accessInstructions: string
}

export type EmployeeOption = {
  id: string
  name: string
  employeeNumber: string
}

export type JobDraft = {
  assetId: string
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

export type JobEditorData = {
  vessels: VesselOption[]
  employees: EmployeeOption[]
  draft: JobDraft
  status: string
  jobNumber: number | null
}

export function createEmptyJobDraft(): JobDraft {
  return {
    assetId: '',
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

export async function getJobEditorData(
  companyId: string,
  jobId?: string
): Promise<JobEditorData> {

  const [assetsResult, employeesResult] = await Promise.all([
    supabase
      .from('assets')
      .select(`
        id,
        name,
        length_ft,
        service_location,
        access_instructions,
        customer:customers!assets_company_id_customer_id_fkey(
          full_name
        )
      `)
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('name'),

    supabase
      .from('employees')
      .select('id, full_name, employee_number')
      .eq('company_id', companyId)
      .eq('employment_status', 'active')
      .order('full_name')
  ])

  if (assetsResult.error) {
    throw new Error(assetsResult.error.message)
  }

  if (employeesResult.error) {
    throw new Error(employeesResult.error.message)
  }

  const vessels: VesselOption[] = (
    assetsResult.data ?? []
  ).map(asset => {

    const customer = Array.isArray(asset.customer)
      ? asset.customer[0]
      : asset.customer

    return {
      id: asset.id,
      name: asset.name,
      customerName: customer?.full_name ?? 'Unknown customer',
      length: asset.length_ft == null
        ? null
        : Number(asset.length_ft),
      location: asset.service_location ?? '',
      accessInstructions: asset.access_instructions ?? ''
    }
  })

  const employees: EmployeeOption[] = (
    employeesResult.data ?? []
  ).map(employee => ({
    id: employee.id,
    name: employee.full_name,
    employeeNumber: employee.employee_number
  }))

  if (!jobId) {
    return {
      vessels,
      employees,
      draft: createEmptyJobDraft(),
      status: 'scheduled',
      jobNumber: null
    }
  }

  const { data, error } = await supabase
    .from('jobs')
    .select(`
      id,
      job_number,
      asset_id,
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
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error('Job not found.')
  }

  return {
    vessels,
    employees,
    status: data.status,
    jobNumber: Number(data.job_number),

    draft: {
      assetId: data.asset_id,
      serviceName: data.service_name,
      scheduledStart: data.scheduled_start,
      durationMinutes: data.estimated_duration_minutes,
      serviceLocation: data.service_location ?? '',
      priceCents: Number(data.base_price_cents),
      priority: data.priority,
      description: data.description ?? '',
      accessInstructions: data.access_instructions ?? '',
      customerInstructions: data.customer_instructions ?? '',
      internalNotes: data.internal_notes ?? '',

      employeeIds: (data.assignments ?? [])
        .filter(assignment => assignment.is_active)
        .map(assignment => assignment.employee_id)
    }
  }
}

export async function saveJob(
  companyId: string,
  jobId: string | null,
  draft: JobDraft
): Promise<string> {

  const { data, error } = await supabase.rpc('save_job', {
    p_company_id: companyId,
    p_job_id: jobId,
    p_asset_id: draft.assetId,
    p_service_name: draft.serviceName.trim(),
    p_scheduled_start: draft.scheduledStart,
    p_duration_minutes: draft.durationMinutes,
    p_service_location: draft.serviceLocation.trim(),
    p_price_cents: draft.priceCents,
    p_priority: draft.priority,
    p_description: draft.description.trim() || null,
    p_access_instructions: draft.accessInstructions.trim() || null,
    p_customer_instructions: draft.customerInstructions.trim() || null,
    p_internal_notes: draft.internalNotes.trim() || null,
    p_employee_ids: draft.employeeIds
  })

  if (error) {
    throw new Error(error.message)
  }

  if (typeof data !== 'string' || !data) {
    throw new Error('The database did not return a job ID.')
  }

  return data
}
