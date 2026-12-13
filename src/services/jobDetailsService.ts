
import { supabase } from '../lib/supabase'
import type { Job } from './jobsService'

export type JobEvent = {
  id: string
  eventType: string
  title: string
  description: string | null
  createdAt: string
  customerVisible: boolean
}

export type JobDetails = Job & {
  description: string | null
  priority: string
  scheduledEnd: string | null
  actualStart: string | null
  actualEnd: string | null
  accessInstructions: string | null
  customerInstructions: string | null
  internalNotes: string | null
  events: JobEvent[]
}

export async function getJobDetails(
  companyId: string,
  jobId: string
): Promise<JobDetails | null> {

  const { data, error } = await supabase
    .from('jobs')
    .select(`
      id,
      job_number,
      service_name,
      description,
      status,
      priority,
      scheduled_start,
      scheduled_end,
      estimated_duration_minutes,
      actual_start,
      actual_end,
      service_location,
      access_instructions,
      customer_instructions,
      internal_notes,
      base_price_cents,
      asset:assets!jobs_company_id_asset_id_fkey(
        name,
        length_ft,
        customer:customers!assets_company_id_customer_id_fkey(
          full_name
        )
      ),
      assignments:job_assignments!job_assignments_company_id_job_id_fkey(
        is_active,
        employee:employees!job_assignments_company_id_employee_id_fkey(
          full_name,
          employee_number
        )
      )
    `)
    .eq('company_id', companyId)
    .eq('id', jobId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    return null
  }

  const { data: events, error: eventsError } = await supabase
    .from('job_events')
    .select(`
      id,
      event_type,
      title,
      description,
      created_at,
      customer_visible
    `)
    .eq('company_id', companyId)
    .eq('job_id', jobId)
    .order('created_at', { ascending: true })

  if (eventsError) {
    throw new Error(eventsError.message)
  }

  const asset = Array.isArray(data.asset)
    ? data.asset[0]
    : data.asset

  const customer = Array.isArray(asset?.customer)
    ? asset.customer[0]
    : asset?.customer

  const employees = (data.assignments ?? [])
    .filter(assignment => assignment.is_active)
    .map(assignment => {
      const employee = Array.isArray(assignment.employee)
        ? assignment.employee[0]
        : assignment.employee

      return employee
        ? `#${employee.employee_number} ${employee.full_name}`
        : null
    })
    .filter(
      (employee): employee is string => employee !== null
    )

  return {
    id: data.id,
    jobNumber: Number(data.job_number),
    assetName: asset?.name ?? 'Unknown vessel',

    assetLength: asset?.length_ft == null
      ? null
      : Number(asset.length_ft),

    customerName: customer?.full_name ?? 'Unknown customer',
    serviceName: data.service_name,
    description: data.description,
    status: data.status,
    priority: data.priority,
    scheduledStart: data.scheduled_start,
    scheduledEnd: data.scheduled_end,
    estimatedDuration: data.estimated_duration_minutes,
    actualStart: data.actual_start,
    actualEnd: data.actual_end,
    location: data.service_location ?? '',
    priceCents: Number(data.base_price_cents),
    accessInstructions: data.access_instructions,
    customerInstructions: data.customer_instructions,
    internalNotes: data.internal_notes,
    employees,

    events: (events ?? []).map(event => ({
      id: event.id,
      eventType: event.event_type,
      title: event.title,
      description: event.description,
      createdAt: event.created_at,
      customerVisible: event.customer_visible
    }))
  }
}
