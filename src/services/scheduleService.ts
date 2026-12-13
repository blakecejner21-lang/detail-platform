import { supabase } from '../lib/supabase'
import { demoJobs } from './demoJobs'

export type ScheduleJob = {
  id: string
  jobNumber: number
  vesselName: string
  customerName: string
  serviceName: string
  status: string
  scheduledStart: string
  scheduledEnd: string | null
  durationMinutes: number | null
  location: string
  employees: string[]
  priceCents: number
}

type CustomerRecord = {
  full_name: string
}

type AssetRecord = {
  name: string
  customer: CustomerRecord | CustomerRecord[] | null
}

type EmployeeRecord = {
  full_name: string
  employee_number: string
}

type AssignmentRecord = {
  is_active: boolean
  employee: EmployeeRecord | EmployeeRecord[] | null
}

type ScheduleRow = {
  id: string
  job_number: number
  service_name: string
  status: string
  scheduled_start: string
  scheduled_end: string | null
  estimated_duration_minutes: number | null
  service_location: string | null
  base_price_cents: number
  asset: AssetRecord | AssetRecord[] | null
  assignments: AssignmentRecord[] | null
}

function first<T>(value: T | T[] | null): T | null {

  return Array.isArray(value)
    ? value[0] ?? null
    : value

}

function mapJob(row: ScheduleRow): ScheduleJob {

  const asset = first(row.asset)

  const customer = asset
    ? first(asset.customer)
    : null

  const employees = (row.assignments ?? [])

    .filter(assignment => assignment.is_active)

    .map(assignment => first(assignment.employee))

    .filter(
      (employee): employee is EmployeeRecord =>
        employee !== null
    )

    .map(employee =>
      `#${employee.employee_number} ${employee.full_name}`
    )

  return {

    id: row.id,
    jobNumber: Number(row.job_number),

    vesselName: asset?.name ?? 'Unknown vessel',
    customerName: customer?.full_name ?? 'Unknown customer',

    serviceName: row.service_name,
    status: row.status,

    scheduledStart: row.scheduled_start,
    scheduledEnd: row.scheduled_end,

    durationMinutes: row.estimated_duration_minutes,

    location: row.service_location ?? '',
    employees,

    priceCents: Number(row.base_price_cents ?? 0)

  }
}

export function getJobEnd(job: ScheduleJob): number {

  const start = Date.parse(job.scheduledStart)

  const recordedEnd = job.scheduledEnd
    ? Date.parse(job.scheduledEnd)
    : NaN

  if (
    Number.isFinite(recordedEnd) &&
    recordedEnd > start
  ) {
    return recordedEnd
  }

  if (
    job.durationMinutes !== null &&
    job.durationMinutes > 0
  ) {
    return start + job.durationMinutes * 60000
  }

  return start

}

function overlapsPeriod(
  job: ScheduleJob,
  periodStart: string,
  periodEnd: string
) {

  const start = Date.parse(job.scheduledStart)
  const end = getJobEnd(job)

  const lower = Date.parse(periodStart)
  const upper = Date.parse(periodEnd)

  if (!Number.isFinite(start)) return false

  // Include appointments without a recorded duration
  // when their starting time falls within the period.

  if (end === start) {
    return start >= lower && start < upper
  }

  return start < upper && end > lower

}

export async function getScheduleJobs(
  companyId: string,
  periodStart: string,
  periodEnd: string
): Promise<ScheduleJob[]> {

  const jobs: ScheduleJob[] = []

  const pageSize = 200

  let offset = 0

  while (true) {

    const { data, error } = await supabase

      .from('jobs')

      .select(`
        id,
        job_number,
        service_name,
        status,
        scheduled_start,
        scheduled_end,
        estimated_duration_minutes,
        service_location,
        base_price_cents,

        asset:assets!jobs_company_id_asset_id_fkey(
          name,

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

      .lt('scheduled_start', periodEnd)

      .or(
        `scheduled_start.gte.${periodStart},scheduled_end.gt.${periodStart},scheduled_end.is.null`
      )

      .order('scheduled_start', {
        ascending: true
      })

      .order('id')

      .range(
        offset,
        offset + pageSize - 1
      )

    if (error) {
      throw new Error(error.message)
    }

    const rows =
      (data ?? []) as unknown as ScheduleRow[]

    jobs.push(
      ...rows.map(mapJob)
    )

    if (rows.length < pageSize) break

    offset += pageSize

  }

  return jobs.filter(job =>
    overlapsPeriod(job, periodStart, periodEnd)
  )

}

export function getDemoScheduleJobs(
  periodStart: string,
  periodEnd: string
): ScheduleJob[] {

  return demoJobs

    .map(job => ({

      id: job.id,
      jobNumber: job.jobNumber,

      vesselName: job.assetName,
      customerName: job.customerName,

      serviceName: job.serviceName,
      status: job.status,

      scheduledStart: job.scheduledStart,
      scheduledEnd: null,

      durationMinutes: job.estimatedDuration,

      location: job.location,

      employees: job.employees,

      priceCents: job.priceCents

    }))

    .filter(job =>
      overlapsPeriod(job, periodStart, periodEnd)
    )

}