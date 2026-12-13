import { supabase } from '../lib/supabase'

import { demoJobs } from './demoJobs'

// ==========================================
// EMPLOYEE IDENTITY
// ==========================================

export type PortalEmployee = {
  id: string
  employeeNumber: string
  fullName: string
  jobTitle: string
  employmentStatus: string
}

// ==========================================
// APPOINTMENT LOCATION
// ==========================================

export type EmployeeLocationDetails = {
  temporaryLocation?: boolean
  locationKind?: string
  marina?: string
  slip?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  storageType?: string
  waterAvailable?: boolean | null
  powerAvailable?: boolean | null
  parkingInstructions?: string
  arrivalInstructions?: string
  liftReturnPosition?: string
  liftInstructions?: string
  customerPresenceRequired?: boolean | null
  advanceNoticeRequired?: boolean | null
}

// ==========================================
// ASSIGNED JOB
// ==========================================

export type EmployeeJob = {

  id: string

  jobNumber: number

  serviceName: string

  description: string | null

  status: string

  priority: string

  scheduledStart: string

  scheduledEnd: string | null

  estimatedDuration: number | null

  actualStart: string | null

  actualEnd: string | null

  vesselId: string

  vesselName: string

  vesselLength: number | null

  manufacturer: string | null

  model: string | null

  modelYear: number | null

  customerName: string

  assignmentRole: string

  location: string | null

  locationDetails: EmployeeLocationDetails

  accessInstructions: string | null

  customerInstructions: string | null

  gateCode: string | null

  dockAccessCode: string | null

  restrictedInstructions: string | null

}

export type EmployeePortalData = {
  employee: PortalEmployee
  jobs: EmployeeJob[]
}

// ==========================================
// LOAD EMPLOYEE PORTAL
// ==========================================

export async function getEmployeePortal(
  companyId: string
): Promise<EmployeePortalData> {

  const { data, error } = await supabase.rpc(

    'get_employee_portal',

    {
      p_company_id: companyId
    }

  )

  if (error) {

    throw new Error(error.message)

  }

  if (

    !data ||

    typeof data !== 'object' ||

    !data.employee ||

    !Array.isArray(data.jobs)

  ) {

    throw new Error(
      'Invalid employee portal response.'
    )

  }

  return data as EmployeePortalData

}

// ==========================================
// JOB STATUS HELPERS
// ==========================================

export function isClosedEmployeeJob(
  job: EmployeeJob
): boolean {

  return (

    job.status === 'completed' ||

    job.status === 'cancelled'

  )

}

// ==========================================
// PUBLIC DEMONSTRATION DATA
// ==========================================

export function getDemoEmployeePortal():
  EmployeePortalData {

  const jobs: EmployeeJob[] = demoJobs

    .filter(job =>

      job.employees.some(employee =>

        /#33\b|demo detailer/i.test(employee)

      )

    )

    .map(job => ({

      id: job.id,

      jobNumber: job.jobNumber,

      serviceName: job.serviceName,

      description: null,

      status: job.status,

      priority: 'normal',

      scheduledStart: job.scheduledStart,

      scheduledEnd: null,

      estimatedDuration: job.estimatedDuration,

      actualStart: null,

      actualEnd: null,

      vesselId: job.id,

      vesselName: job.assetName,

      vesselLength: job.assetLength,

      manufacturer: null,

      model: null,

      modelYear: null,

      customerName: job.customerName,

      assignmentRole: 'detailer',

      location: job.location,

      locationDetails: {},

      accessInstructions: null,

      customerInstructions: null,

      gateCode: null,

      dockAccessCode: null,

      restrictedInstructions: null

    }))

  return {

    employee: {

      id: 'demo-employee-33',

      employeeNumber: '33',

      fullName: 'Demo Detailer',

      jobTitle: 'Detailer',

      employmentStatus: 'active'

    },

    jobs

  }

}