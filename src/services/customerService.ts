
import { supabase } from '../lib/supabase'

export type CustomerVessel = {
  id: string
  name: string
  length: number | null
  location: string
  isActive: boolean
}

export type Customer = {
  id: string
  fullName: string
  email: string
  phone: string
  billingAddress: string
  serviceInstructions: string
  notes: string
  isActive: boolean
  hasAccount: boolean
  createdAt: string
  vessels: CustomerVessel[]
}

export type CustomerDraft = {
  fullName: string
  email: string
  phone: string
  billingAddress: string
  serviceInstructions: string
  notes: string
  isActive: boolean
}

export function createEmptyCustomer(): CustomerDraft {
  return {
    fullName: '',
    email: '',
    phone: '',
    billingAddress: '',
    serviceInstructions: '',
    notes: '',
    isActive: true
  }
}

export async function getCustomers(
  companyId: string
): Promise<Customer[]> {

  const customers: Customer[] = []
  const pageSize = 100
  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('customers')
      .select(`
        id,
        user_id,
        full_name,
        email,
        phone,
        billing_address,
        service_instructions,
        notes,
        is_active,
        created_at
      `)
      .eq('company_id', companyId)
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(error.message)
    }

    const rows = data ?? []

    customers.push(
      ...rows.map(customer => ({
        id: customer.id,
        fullName: customer.full_name,
        email: customer.email ?? '',
        phone: customer.phone ?? '',
        billingAddress: customer.billing_address ?? '',
        serviceInstructions: customer.service_instructions ?? '',
        notes: customer.notes ?? '',
        isActive: customer.is_active,
        hasAccount: Boolean(customer.user_id),
        createdAt: customer.created_at,
        vessels: []
      }))
    )

    if (rows.length < pageSize) break

    offset += pageSize
  }

  // Retrieve the associated vessels.

  const customersById = new Map(
    customers.map(customer => [customer.id, customer])
  )

  offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('assets')
      .select(`
        id,
        customer_id,
        name,
        length_ft,
        service_location,
        is_active
      `)
      .eq('company_id', companyId)
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(error.message)
    }

    const rows = data ?? []

    for (const vessel of rows) {

      const customer = customersById.get(
        vessel.customer_id
      )

      if (!customer) continue

      customer.vessels.push({
        id: vessel.id,
        name: vessel.name,
        length: vessel.length_ft == null
          ? null
          : Number(vessel.length_ft),
        location: vessel.service_location ?? '',
        isActive: vessel.is_active
      })

    }

    if (rows.length < pageSize) break

    offset += pageSize
  }

  for (const customer of customers) {
    customer.vessels.sort(
      (a, b) => a.name.localeCompare(b.name)
    )
  }

  return customers.sort(
    (a, b) => a.fullName.localeCompare(b.fullName)
  )
}

export async function saveCustomer(
  companyId: string,
  customerId: string | null,
  draft: CustomerDraft
): Promise<string> {

  const fullName = draft.fullName.trim()

  if (!fullName) {
    throw new Error('Customer name is required.')
  }

  const values = {
    full_name: fullName,
    email: draft.email.trim() || null,
    phone: draft.phone.trim() || null,
    billing_address: draft.billingAddress.trim() || null,
    service_instructions:
      draft.serviceInstructions.trim() || null,
    notes: draft.notes.trim() || null,
    is_active: draft.isActive
  }

  if (customerId) {

    const { data, error } = await supabase
      .from('customers')
      .update(values)
      .eq('company_id', companyId)
      .eq('id', customerId)
      .select('id')
      .single()

    if (error) {
      throw new Error(error.message)
    }

    return data.id
  }

  const { data, error } = await supabase
    .from('customers')
    .insert({
      company_id: companyId,
      ...values
    })
    .select('id')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data.id
}

// Isolated demonstration records.

export const demoCustomers: Customer[] = [
  {
    ...createEmptyCustomer(),
    id: 'demo-customer-1',
    fullName: 'Robert Williams',
    email: 'robert@example.com',
    hasAccount: true,
    createdAt: '2026-12-13T13:00:00Z',
    vessels: [
      {
        id: 'demo-vessel-1',
        name: 'Blue Horizon',
        length: 60,
        location: 'Halifax Harbor Marina',
        isActive: true
      },
      {
        id: 'demo-vessel-4',
        name: 'Coastal Runner',
        length: 28,
        location: 'Ormond Beach',
        isActive: true
      }
    ]
  },
  {
    ...createEmptyCustomer(),
    id: 'demo-customer-2',
    fullName: 'David Morgan',
    email: 'david@example.com',
    hasAccount: false,
    createdAt: '2026-12-13T13:00:00Z',
    vessels: [
      {
        id: 'demo-vessel-2',
        name: 'Salt Life',
        length: 32,
        location: 'Daytona Beach',
        isActive: true
      }
    ]
  },
  {
    ...createEmptyCustomer(),
    id: 'demo-customer-3',
    fullName: 'Sarah Thompson',
    email: 'sarah@example.com',
    hasAccount: false,
    createdAt: '2026-12-13T13:00:00Z',
    vessels: [
      {
        id: 'demo-vessel-3',
        name: 'Ocean Escape',
        length: 42,
        location: 'New Smyrna Beach',
        isActive: true
      }
    ]
  }
]
