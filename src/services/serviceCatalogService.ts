
import { supabase } from '../lib/supabase'

export type PricingMethod =
  | 'flat_rate'
  | 'per_foot'
  | 'custom_quote'

export type ServicePriceRule = {
  id: string
  pricingMethod: PricingMethod
  rateCents: number | null
  minimumChargeCents: number | null
  minimumLength: number | null
  maximumLength: number | null
  effectiveFrom: string
  effectiveUntil: string | null
  isActive: boolean
}

export type CatalogService = {
  id: string
  serviceCode: string
  name: string
  description: string
  isActive: boolean
  pricingRules: ServicePriceRule[]
}

export type ServiceDraft = {
  serviceCode: string
  name: string
  description: string
  isActive: boolean
}

export type PriceDraft = {
  pricingMethod: PricingMethod
  rateCents: number | null
  minimumChargeCents: number | null
}

export const demoServices: CatalogService[] = [
  {
    id: 'demo-service-1',
    serviceCode: 'basic_wash',
    name: 'Basic Wash',
    description: 'Routine vessel maintenance wash.',
    isActive: true,
    pricingRules: []
  },
  {
    id: 'demo-service-2',
    serviceCode: 'quarterly',
    name: 'Quarterly',
    description: 'Quarterly maintenance service.',
    isActive: true,
    pricingRules: []
  },
  {
    id: 'demo-service-3',
    serviceCode: 'detail_wash_wax',
    name: 'Detail Wash with Wax',
    description: 'Detailed cleaning and wax application.',
    isActive: true,
    pricingRules: []
  },
  {
    id: 'demo-service-4',
    serviceCode: 'compound_wax',
    name: 'Compound and Wax',
    description: 'Compounding and protective wax application.',
    isActive: true,
    pricingRules: []
  }
]

export function getCurrentPriceRules(
  service: CatalogService
): ServicePriceRule[] {

  const now = Date.now()

  return service.pricingRules.filter(rule =>
    rule.isActive &&
    Date.parse(rule.effectiveFrom) <= now &&
    (
      rule.effectiveUntil === null ||
      Date.parse(rule.effectiveUntil) > now
    )
  )
}

export async function getServices(
  companyId: string
): Promise<CatalogService[]> {

  const { data, error } = await supabase
    .from('service_catalog')
    .select(`
      id,
      service_code,
      name,
      description,
      is_active,
      pricing_rules:service_price_rules(
        id,
        pricing_method,
        rate_cents,
        minimum_charge_cents,
        minimum_length_ft,
        maximum_length_ft,
        effective_from,
        effective_until,
        is_active
      )
    `)
    .eq('company_id', companyId)
    .order('name')

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []).map(service => ({
    id: service.id,
    serviceCode: service.service_code,
    name: service.name,
    description: service.description ?? '',
    isActive: service.is_active,

    pricingRules: (service.pricing_rules ?? [])
      .map(rule => ({
        id: rule.id,
        pricingMethod: rule.pricing_method as PricingMethod,

        rateCents: rule.rate_cents == null
          ? null
          : Number(rule.rate_cents),

        minimumChargeCents: rule.minimum_charge_cents == null
          ? null
          : Number(rule.minimum_charge_cents),

        minimumLength: rule.minimum_length_ft == null
          ? null
          : Number(rule.minimum_length_ft),

        maximumLength: rule.maximum_length_ft == null
          ? null
          : Number(rule.maximum_length_ft),

        effectiveFrom: rule.effective_from,
        effectiveUntil: rule.effective_until,
        isActive: rule.is_active
      }))
      .sort((a, b) =>
        Date.parse(b.effectiveFrom) -
        Date.parse(a.effectiveFrom)
      )
  }))
}

export async function saveService(
  companyId: string,
  serviceId: string | null,
  draft: ServiceDraft
): Promise<string> {

  const name = draft.name.trim()
  const serviceCode = draft.serviceCode.trim().toLowerCase()

  if (!name) {
    throw new Error('Service name is required.')
  }

  if (!/^[a-z0-9_]+$/.test(serviceCode)) {
    throw new Error(
      'Service code must contain only letters, numbers and underscores.'
    )
  }

  const values = {
    name,
    description: draft.description.trim() || null,
    is_active: draft.isActive
  }

  if (serviceId) {

    const { data, error } = await supabase
      .from('service_catalog')
      .update(values)
      .eq('company_id', companyId)
      .eq('id', serviceId)
      .select('id')
      .single()

    if (error) {
      throw new Error(error.message)
    }

    return data.id
  }

  const { data, error } = await supabase
    .from('service_catalog')
    .insert({
      company_id: companyId,
      service_code: serviceCode,
      ...values
    })
    .select('id')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data.id
}

export async function saveServicePrice(
  companyId: string,
  serviceId: string,
  draft: PriceDraft
): Promise<string> {

  const { data, error } = await supabase.rpc(
    'set_service_default_price',
    {
      p_company_id: companyId,
      p_service_id: serviceId,
      p_pricing_method: draft.pricingMethod,
      p_rate_cents: draft.rateCents,
      p_minimum_charge_cents: draft.minimumChargeCents
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (typeof data !== 'string' || !data) {
    throw new Error('The database did not return a pricing rule ID.')
  }

  return data
}
