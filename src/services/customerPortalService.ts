import { supabase } from '../lib/supabase'

import { demoJobs } from './demoJobs'
import { demoVessels } from './vesselService'
import { demoCustomers } from './customerService'

// ==========================================
// CUSTOMER IDENTITY
// ==========================================

export type PortalCustomer = {
  id: string
  fullName: string
  email: string | null
  phone: string | null
  isActive: boolean
}

// ==========================================
// REGISTERED VESSEL
// ==========================================

export type CustomerPortalVessel = {
  id: string
  name: string
  manufacturer: string | null
  model: string | null
  modelYear: number | null
  length: number | null
  registrationNumber: string | null
  location: string | null
  marinaName: string | null
  slipNumber: string | null
  storageType: string | null
  isActive: boolean
}

// ==========================================
// CUSTOMER-FACING APPOINTMENT ACTIVITY
// ==========================================

export type CustomerPortalEvent = {
  id: string
  eventType: string
  title: string
  createdAt: string
}

// ==========================================
// CUSTOMER APPOINTMENT
// ==========================================

export type CustomerPortalJob = {
  id: string
  jobNumber: number
  serviceName: string
  status: string
  scheduledStart: string
  scheduledEnd: string | null
  estimatedDuration: number | null
  actualStart: string | null
  actualEnd: string | null
  vesselId: string
  vesselName: string
  vesselLength: number | null
  location: string | null
  priceCents: number
  events: CustomerPortalEvent[]
}

export type CustomerPortalData = {
  customer: PortalCustomer
  vessels: CustomerPortalVessel[]
  jobs: CustomerPortalJob[]
}

// ==========================================
// LOAD CUSTOMER PORTAL
// ==========================================

export async function getCustomerPortal(
  companyId: string
): Promise<CustomerPortalData> {

  const { data, error } = await supabase.rpc(

    'get_customer_portal',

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

    !data.customer ||

    !Array.isArray(data.vessels) ||

    !Array.isArray(data.jobs)

  ) {

    throw new Error(
      'Invalid customer portal response.'
    )

  }

  return data as CustomerPortalData

}

// ==========================================
// APPOINTMENT STATUS HELPERS
// ==========================================

export function isClosedCustomerJob(
  job: CustomerPortalJob
): boolean {

  return (

    job.status === 'completed' ||

    job.status === 'cancelled'

  )

}

export function getCustomerStatus(
  status: string
): string {

  switch (status) {

    case 'scheduled':
    case 'assigned':
    case 'dispatched':

      return 'Scheduled'

    case 'en_route':

      return 'Crew on the way'

    case 'arrived':

      return 'Crew has arrived'

    case 'in_progress':
    case 'paused':

      return 'Service in progress'

    case 'quality_control':

      return 'Final quality review'

    case 'completed':

      return 'Service complete'

    case 'cancelled':

      return 'Cancelled'

    default:

      return 'Status unavailable'

  }

}

// ==========================================
// PUBLIC DEMONSTRATION DATA
// ==========================================

export function getDemoCustomerPortal():
  CustomerPortalData {

  const customer = demoCustomers.find(
    item => item.id === 'demo-customer-1'
  )

  if (!customer) {

    return {

      customer: {

        id: 'demo-customer-1',

        fullName: 'Demo Customer',

        email: null,

        phone: null,

        isActive: true

      },

      vessels: [],

      jobs: []

    }

  }

  const vessels: CustomerPortalVessel[] =
    demoVessels

      .filter(
        vessel => vessel.customerId === customer.id
      )

      .map(vessel => ({

        id: vessel.id,

        name: vessel.name,

        manufacturer: vessel.manufacturer || null,

        model: vessel.model || null,

        modelYear: vessel.modelYear
          ? Number(vessel.modelYear)
          : null,

        length: vessel.length
          ? Number(vessel.length)
          : null,

        registrationNumber:
          vessel.registrationNumber || null,

        location: vessel.location || null,

        marinaName: vessel.marinaName || null,

        slipNumber: vessel.slipNumber || null,

        storageType: vessel.storageType || null,

        isActive: vessel.isActive

      }))

  const jobs: CustomerPortalJob[] = []

  for (const job of demoJobs) {

    if (job.customerName !== customer.fullName) {

      continue

    }

    const vessel = vessels.find(
      item => item.name === job.assetName
    )

    if (!vessel) continue

    const status = [

      'scheduled',

      'assigned',

      'dispatched'

    ].includes(job.status)

      ? 'scheduled'

      : job.status === 'paused'

        ? 'in_progress'

        : job.status

    jobs.push({

      id: job.id,

      jobNumber: job.jobNumber,

      serviceName: job.serviceName,

      status,

      scheduledStart: job.scheduledStart,

      scheduledEnd: null,

      estimatedDuration: job.estimatedDuration,

      actualStart: null,

      actualEnd: null,

      vesselId: vessel.id,

      vesselName: vessel.name,

      vesselLength: job.assetLength,

      location: job.location,

      priceCents: job.priceCents,

      events: []

    })

  }

  return {

    customer: {

      id: customer.id,

      fullName: customer.fullName,

      email: customer.email || null,

      phone: customer.phone || null,

      isActive: customer.isActive

    },

    vessels,

    jobs

  }

}