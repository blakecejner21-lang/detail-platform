
import { supabase } from '../lib/supabase'
import { demoJobs } from './demoJobs'

export type PlanningConflict = {
  jobId: string
  jobNumber: number
  assetId: string
  assetName: string
  serviceName: string
  scheduledStart: string
  scheduledEnd: string | null
  employeeIds: string[]
}

export type PlanningRequest = {
  companyId?: string
  jobId?: string
  scheduledStart: string
  durationMinutes: number
  demo?: boolean
}

function calculateEnd(
  start: string,
  duration: number | null
): string | null {

  if (
    duration === null ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return null
  }

  const end = Date.parse(start) + duration * 60000

  return Number.isFinite(end)
    ? new Date(end).toISOString()
    : null
}

function overlaps(
  existingStart: string,
  existingEnd: string | null,
  proposedStart: string,
  proposedEnd: string
) {

  return (
    Date.parse(existingStart) < Date.parse(proposedEnd) &&
    (
      existingEnd === null ||
      Date.parse(existingEnd) > Date.parse(proposedStart)
    )
  )
}

export async function getPlanningConflicts({
  companyId,
  jobId,
  scheduledStart,
  durationMinutes,
  demo = false
}: PlanningRequest): Promise<PlanningConflict[]> {

  if (
    !Number.isFinite(Date.parse(scheduledStart)) ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0
  ) {
    throw new Error(
      'Select a valid appointment time and duration.'
    )
  }

  const proposedEnd = calculateEnd(
    scheduledStart,
    durationMinutes
  )

  if (!proposedEnd) {
    throw new Error(
      'Unable to calculate appointment end time.'
    )
  }

  // Public demonstration records only.

  if (demo) {

    return demoJobs
      .filter(job =>
        job.id !== jobId &&
        !['completed', 'cancelled'].includes(job.status)
      )
      .map(job => ({
        jobId: job.id,
        jobNumber: job.jobNumber,
        assetId: job.id,
        assetName: job.assetName,
        serviceName: job.serviceName,
        scheduledStart: job.scheduledStart,
        scheduledEnd: calculateEnd(
          job.scheduledStart,
          job.estimatedDuration
        ),
        employeeIds: job.employees
      }))
      .filter(job =>
        overlaps(
          job.scheduledStart,
          job.scheduledEnd,
          scheduledStart,
          proposedEnd
        )
      )
  }

  // Authenticated company records.

  if (!companyId) {
    throw new Error(
      'No company account is available.'
    )
  }

  const conflicts: PlanningConflict[] = []

  const pageSize = 200

  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('jobs')
      .select(`
        id,
        job_number,
        asset_id,
        service_name,
        scheduled_start,
        scheduled_end,
        estimated_duration_minutes,
        asset:assets!jobs_company_id_asset_id_fkey(
          name
        ),
        assignments:job_assignments!job_assignments_company_id_job_id_fkey(
          employee_id,
          is_active
        )
      `)
      .eq('company_id', companyId)
      .neq('status', 'cancelled')
      .neq('status', 'completed')
      .lt('scheduled_start', proposedEnd)
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(error.message)
    }

    const rows = data ?? []

    for (const row of rows) {

      // Do not compare an edited job against itself.

      if (row.id === jobId) continue

      const existingEnd =
        row.scheduled_end ??
        calculateEnd(
          row.scheduled_start,
          row.estimated_duration_minutes
        )

      if (
        !overlaps(
          row.scheduled_start,
          existingEnd,
          scheduledStart,
          proposedEnd
        )
      ) {
        continue
      }

      const asset = Array.isArray(row.asset)
        ? row.asset[0]
        : row.asset

      conflicts.push({
        jobId: row.id,
        jobNumber: Number(row.job_number),
        assetId: row.asset_id,
        assetName: asset?.name ?? 'Unknown vessel',
        serviceName: row.service_name,
        scheduledStart: row.scheduled_start,
        scheduledEnd: existingEnd,

        employeeIds: (row.assignments ?? [])
          .filter(assignment => assignment.is_active)
          .map(assignment => assignment.employee_id)
      })
    }

    if (rows.length < pageSize) break

    offset += pageSize
  }

  return conflicts.sort(
    (a, b) =>
      Date.parse(a.scheduledStart) -
      Date.parse(b.scheduledStart)
  )
}
