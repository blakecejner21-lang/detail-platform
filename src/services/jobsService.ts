
import { supabase } from '../lib/supabase'

export type Job = {
  id: string
  jobNumber: number
  assetName: string
  assetLength: number | null
  customerName: string
  serviceName: string
  status: string
  scheduledStart: string
  estimatedDuration: number | null
  location: string
  priceCents: number
  employees: string[]
}

type JobDatabaseRow = {
  id: string
  job_number: number
  service_name: string
  status: string
  scheduled_start: string
  estimated_duration_minutes: number | null
  service_location: string | null
  base_price_cents: number

  asset: {
    name: string
    length_ft: number | null
    customer: {
      full_name: string
    } | null
  } | null

  assignments: {
    is_active: boolean
    employee: {
      full_name: string
      employee_number: string
    } | null
  }[]
}

// ==========================================
// RETRIEVE COMPANY JOBS
// ==========================================

export async function getJobs(
  companyId: string
): Promise<Job[]> {
  const { data, error } = await supabase
    .from('jobs')
    .select(`
      id,
      job_number,
      service_name,
      status,
      scheduled_start,
      estimated_duration_minutes,
      service_location,
      base_price_cents,

      asset:assets!jobs_company_id_asset_id_fkey (
        name,
        length_ft,

        customer:customers!assets_company_id_customer_id_fkey (
          full_name
        )
      ),

      assignments:job_assignments!job_assignments_company_id_job_id_fkey (
        is_active,

        employee:employees!job_assignments_company_id_employee_id_fkey (
          full_name,
          employee_number
        )
      )
    `)
    .eq('company_id', companyId)
    .order('scheduled_start', { ascending: true })
    .limit(100)

  if (error) {
    throw new Error(error.message)
  }

  const rows = data as unknown as JobDatabaseRow[]

  return rows.map((row) => ({
    id: row.id,
    jobNumber: row.job_number,
    assetName: row.asset?.name ?? 'Unknown asset',
    assetLength: row.asset?.length_ft ?? null,
    customerName: row.asset?.customer?.full_name ?? 'Unknown customer',
    serviceName: row.service_name,
    status: row.status,
    scheduledStart: row.scheduled_start,
    estimatedDuration: row.estimated_duration_minutes,
    location: row.service_location ?? 'Not specified',
    priceCents: row.base_price_cents,

    employees: row.assignments
      .filter((assignment) => assignment.is_active)
      .map((assignment) =>
        assignment.employee
          ? `#${assignment.employee.employee_number} ${assignment.employee.full_name}`
          : 'Unknown employee'
      ),
  }))
}
