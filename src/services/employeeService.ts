import { supabase } from '../lib/supabase'

// ==========================================
// EMPLOYEE TYPES
// ==========================================

export type EmploymentStatus =
  | 'active'
  | 'inactive'
  | 'on_leave'

export type EmployeeDraft = {
  employeeNumber: string
  fullName: string
  email: string
  phone: string
  jobTitle: string
  employmentStatus: EmploymentStatus
  hireDate: string
}

export type Employee = EmployeeDraft & {
  id: string
  hasAccount: boolean
  createdAt: string
}

type EmployeeRow = {
  id: string
  employee_number: string | number
  full_name: string
  email: string | null
  phone: string | null
  job_title: string | null
  employment_status: EmploymentStatus
  hire_date: string | null
  user_id: string | null
  created_at: string
}

const employeeColumns = `
  id,
  employee_number,
  full_name,
  email,
  phone,
  job_title,
  employment_status,
  hire_date,
  user_id,
  created_at
`

// ==========================================
// EMPTY EMPLOYEE
// ==========================================

export function createEmptyEmployee(): EmployeeDraft {

  return {

    employeeNumber: '',
    fullName: '',
    email: '',
    phone: '',
    jobTitle: 'Detailer',
    employmentStatus: 'active',
    hireDate: ''

  }

}

// ==========================================
// DATABASE MAPPING
// ==========================================

function mapEmployee(row: EmployeeRow): Employee {

  return {

    id: row.id,

    employeeNumber: String(row.employee_number),

    fullName: row.full_name,

    email: row.email ?? '',

    phone: row.phone ?? '',

    jobTitle: row.job_title ?? 'Detailer',

    employmentStatus: row.employment_status,

    hireDate: row.hire_date ?? '',

    hasAccount: Boolean(row.user_id),

    createdAt: row.created_at

  }

}

// ==========================================
// LOAD EMPLOYEES
// ==========================================

export async function getEmployees(
  companyId: string
): Promise<Employee[]> {

  const employees: Employee[] = []

  const pageSize = 200

  let offset = 0

  while (true) {

    const { data, error } = await supabase

      .from('employees')

      .select(employeeColumns)

      .eq('company_id', companyId)

      .order('full_name', {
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
      (data ?? []) as EmployeeRow[]

    employees.push(
      ...rows.map(mapEmployee)
    )

    if (rows.length < pageSize) break

    offset += pageSize

  }

  return employees

}

// ==========================================
// CREATE OR UPDATE EMPLOYEE
// ==========================================

export async function saveEmployee(
  companyId: string,
  employeeId: string | null,
  draft: EmployeeDraft
): Promise<Employee> {

  const employeeNumber =
    draft.employeeNumber.trim()

  const fullName =
    draft.fullName.trim()

  const jobTitle =
    draft.jobTitle.trim()

  if (!employeeNumber) {

    throw new Error(
      'An employee number is required.'
    )

  }

  if (!fullName) {

    throw new Error(
      'The employee name is required.'
    )

  }

  if (!jobTitle) {

    throw new Error(
      'A job title is required.'
    )

  }

  if (
    ![
      'active',
      'inactive',
      'on_leave'
    ].includes(draft.employmentStatus)
  ) {

    throw new Error(
      'Invalid employment status.'
    )

  }

  const values = {

    employee_number: employeeNumber,

    full_name: fullName,

    email: draft.email.trim() || null,

    phone: draft.phone.trim() || null,

    job_title: jobTitle,

    employment_status: draft.employmentStatus,

    hire_date: draft.hireDate || null

  }

  // Account access is managed separately.
  // This operation never changes user_id.

  const request = employeeId

    ? supabase

        .from('employees')

        .update(values)

        .eq('company_id', companyId)

        .eq('id', employeeId)

    : supabase

        .from('employees')

        .insert({

          company_id: companyId,

          ...values

        })

  const { data, error } = await request

    .select(employeeColumns)

    .single()

  if (error) {

    if (error.code === '23505') {

      throw new Error(
        'That employee number or unique employee record is already in use.'
      )

    }

    throw new Error(error.message)

  }

  return mapEmployee(
    data as EmployeeRow
  )

}

// ==========================================
// DEMONSTRATION EMPLOYEES
// ==========================================

export const demoEmployees: Employee[] = [

  {

    id: 'demo-employee-33',

    employeeNumber: '33',

    fullName: 'Demo Detailer',

    email: 'employee@example.com',

    phone: '',

    jobTitle: 'Detailer',

    employmentStatus: 'active',

    hireDate: '',

    hasAccount: true,

    createdAt: ''

  },

  {

    id: 'demo-employee-21',

    employeeNumber: '21',

    fullName: 'James Miller',

    email: '',

    phone: '',

    jobTitle: 'Detailer',

    employmentStatus: 'active',

    hireDate: '',

    hasAccount: false,

    createdAt: ''

  },

  {

    id: 'demo-employee-12',

    employeeNumber: '12',

    fullName: 'Michael Carter',

    email: '',

    phone: '',

    jobTitle: 'Detailer',

    employmentStatus: 'active',

    hireDate: '',

    hasAccount: false,

    createdAt: ''

  }

]