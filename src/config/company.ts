export const companyConfig = {
  id: 'florida-boat-detailing',
  name: 'Florida Boat Detailing LLC',
  shortName: 'Florida Boat Detailing',
  abbreviation: 'FBD',

  industry: 'marine',

  branding: {
    logo: '',
    primaryColor: '#0F2942',
    secondaryColor: '#087EA4',
    accentColor: '#06B6D4',
  },

  terminology: {
    asset: 'Vessel',
    assets: 'Vessels',
    employee: 'Detailer',
    employees: 'Detailers',
    job: 'Job',
    jobs: 'Jobs',
  },

  settings: {
    currency: 'USD',
    timezone: 'America/New_York',
    upsellCommissionRate: 0.25,
  },
} as const