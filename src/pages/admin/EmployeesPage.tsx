import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import EmployeePaySettings from '../../components/admin/EmployeePaySettings'

import {
  ArrowLeft,
  Users,
  UserRound,
  UserPlus,
  UserCheck,
  Search,
  ChevronRight,
  Pencil,
  Save,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  CalendarDays,
  GraduationCap,
  Clock,

  Wrench,
  TrendingUp,
  AlertCircle,
  Mail,
  Phone
} from 'lucide-react'

import {
  createEmptyEmployee,
  getEmployees,
  saveEmployee,
  demoEmployees
} from '../../services/employeeService'

import type {
  Employee,
  EmployeeDraft,
  EmploymentStatus
} from '../../services/employeeService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type PageMode =
  | 'directory'
  | 'profile'
  | 'new'
  | 'edit'

type LoadResult = {
  key: string
  employees: Employee[]
  error?: string
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-app-background'

// ==========================================
// EMPLOYMENT STATUS
// ==========================================

const employmentStatuses = {

  active: {

    label: 'Active',

    style: 'bg-green-50 text-green-700'

  },

  inactive: {

    label: 'Inactive',

    style: 'bg-slate-100 text-slate-600'

  },

  on_leave: {

    label: 'On Leave',

    style: 'bg-amber-50 text-amber-700'

  }

}

function EmploymentBadge({
  status
}: {
  status: EmploymentStatus
}) {

  const configuration =
    employmentStatuses[status] ??
    employmentStatuses.inactive

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${configuration.style}`}
    >

      <span className="h-1.5 w-1.5 rounded-full bg-current" />

      {configuration.label}

    </span>
  )

}

// ==========================================
// EMPLOYEE AVATAR
// ==========================================

function EmployeeAvatar({
  name,
  large = false
}: {
  name: string
  large?: boolean
}) {

  const initials = name

    .trim()

    .split(/\s+/)

    .slice(0, 2)

    .map(part =>
      part.charAt(0).toUpperCase()
    )

    .join('')

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-primary font-semibold text-white ${
        large
          ? 'h-20 w-20 text-2xl'
          : 'h-12 w-12 text-sm'
      }`}
    >

      {initials || 'E'}

    </div>
  )

}

// ==========================================
// DATE FORMATTING
// ==========================================

function formatDate(value: string) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {

    return 'Not recorded'

  }

  return date.toLocaleDateString(
    'en-US',
    {

      timeZone: 'UTC',

      month: 'short',

      day: 'numeric',

      year: 'numeric'

    }
  )

}

// ==========================================
// ERROR MESSAGE
// ==========================================

function ErrorMessage({
  message
}: {
  message: string
}) {

  if (!message) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >

      <AlertCircle
        size={20}
        className="shrink-0"
      />

      {message}

    </div>
  )

}

// ==========================================
// EMPLOYEE DIRECTORY
// ==========================================

function EmployeeDirectory({
  employees,
  demo,
  onAdd,
  onOpen,
  onRefresh
}: {
  employees: Employee[]
  demo: boolean
  onAdd: () => void
  onOpen: (id: string) => void
  onRefresh: () => void
}) {

  const [search, setSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const searchTerm =
    search.trim().toLowerCase()

  const filtered = employees.filter(employee => {

    const matchesStatus =

      statusFilter === 'all' ||

      employee.employmentStatus === statusFilter

    const searchable = [

      employee.fullName,

      employee.employeeNumber,

      `#${employee.employeeNumber}`,

      employee.email,

      employee.phone,

      employee.jobTitle

    ]

      .join(' ')

      .toLowerCase()

    return (

      matchesStatus &&

      searchable.includes(searchTerm)

    )

  })

  const activeCount = employees.filter(
    employee =>
      employee.employmentStatus === 'active'
  ).length

  const linkedCount = employees.filter(
    employee => employee.hasAccount
  ).length

  const statistics = [

    {

      title: 'Total Employees',

      value: employees.length,

      icon: Users

    },

    {

      title: 'Active Employees',

      value: activeCount,

      icon: UserCheck

    },

    {

      title: 'Linked Accounts',

      value: linkedCount,

      icon: ShieldCheck

    }

  ]

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">

            Employees

          </h1>

          <p className="mt-1 text-sm text-app-muted">

            Manage employee records, employment status and company access.

          </p>

        </div>

        <button
          type="button"
          onClick={onAdd}
          disabled={demo}
          className={primary}
        >

          <UserPlus size={19} />

          Add Employee

        </button>

      </div>

      {/* SUMMARY STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-3">

        {statistics.map(stat => (

          <div
            key={stat.title}
            className={panel}
          >

            <div className="flex items-center justify-between gap-4">

              <div>

                <p className="text-sm text-app-muted">

                  {stat.title}

                </p>

                <p className="mt-2 text-3xl font-bold text-brand-primary">

                  {stat.value}

                </p>

              </div>

              <div className="rounded-xl bg-app-background p-3 text-brand-secondary">

                <stat.icon size={23} />

              </div>

            </div>

          </div>

        ))}

      </div>

      {/* DIRECTORY CONTROLS */}

      <section className={panel}>

        <div className="flex flex-wrap items-center gap-3">

          <div className="relative min-w-0 flex-1">

            <Search
              size={19}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
            />

            <input
              type="search"
              aria-label="Search employees"
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
              placeholder="Search name, employee number or contact..."
              className="w-full rounded-lg border border-app-border bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-brand-secondary"
            />

          </div>

          <select
            aria-label="Employment status"
            value={statusFilter}
            onChange={event =>
              setStatusFilter(event.target.value)
            }
            className="rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text"
          >

            <option value="all">

              All Employees

            </option>

            <option value="active">

              Active

            </option>

            <option value="on_leave">

              On Leave

            </option>

            <option value="inactive">

              Inactive

            </option>

          </select>

          {!demo && (

            <button
              type="button"
              onClick={onRefresh}
              className={secondary}
            >

              <RefreshCw size={17} />

              Refresh

            </button>

          )}

        </div>

        <p className="mt-4 text-xs text-app-muted">

          Showing {filtered.length} of {employees.length} employees

        </p>

      </section>

      {/* EMPLOYEE LIST */}

      <section className="overflow-hidden rounded-xl border border-app-border bg-white">

        <div className="border-b border-app-border px-5 py-4">

          <h2 className="font-semibold text-app-text">

            Employee Directory

          </h2>

        </div>

        {filtered.length === 0 ? (

          <div className="flex flex-col items-center gap-3 p-10 text-center">

            <Users
              size={32}
              className="text-app-muted"
            />

            <p className="font-medium text-app-text">

              No employees found

            </p>

            <p className="text-sm text-app-muted">

              Try another search or add a new employee.

            </p>

          </div>

        ) : (

          <div className="divide-y divide-app-border">

            {filtered.map(employee => (

              <button
                key={employee.id}
                type="button"
                onClick={() => onOpen(employee.id)}
                className="flex w-full flex-wrap items-center gap-4 px-5 py-5 text-left hover:bg-app-background"
              >

                <EmployeeAvatar
                  name={employee.fullName}
                />

                <div className="min-w-0 flex-1">

                  <p className="font-semibold text-app-text">

                    {employee.fullName}

                  </p>

                  <p className="mt-1 text-sm text-app-muted">

                    Employee #{employee.employeeNumber}

                    {' | '}

                    {employee.jobTitle}

                  </p>

                  {employee.email && (

                    <p className="mt-1 break-words text-xs text-app-muted">

                      {employee.email}

                    </p>

                  )}

                </div>

                <div className="hidden min-w-36 space-y-1 md:block">

                  <p className="text-xs text-app-muted">

                    Contact

                  </p>

                  <p className="text-sm text-app-text">

                    {employee.phone || 'Not recorded'}

                  </p>

                </div>

                <div className="min-w-28 space-y-2">

                  <EmploymentBadge
                    status={employee.employmentStatus}
                  />

                  <p className="text-xs text-app-muted">

                    {employee.hasAccount

                      ? 'Account linked'

                      : 'No account'}

                  </p>

                </div>

                <ChevronRight
                  size={20}
                  className="text-app-muted"
                />

              </button>

            ))}

          </div>

        )}

      </section>

    </div>
  )

}

// ==========================================
// EMPLOYEE PROFILE
// ==========================================

function EmployeeProfile({
  employee,
  demo,
  onBack,
  onEdit
}: {
  employee: Employee
  demo: boolean
  onBack: () => void
  onEdit: () => void
}) {

  const futureModules = [

    {

      title: 'Availability',

      description:
        'Working hours, days off, vacations and scheduling restrictions.',

      icon: CalendarDays

    },

    {

      title: 'Qualifications & Training',

      description:
        'Service qualifications, practical assessments and certifications.',

      icon: GraduationCap

    },


    {

      title: 'Timesheets',

      description:
        'Daily working hours, vessel time and attendance records.',

      icon: Clock

    },

    {

      title: 'Equipment',

      description:
        'Assigned tools, equipment kits and custody history.',

      icon: Wrench

    },

    {

      title: 'Performance',

      description:
        'Completed jobs, quality reviews and service performance.',

      icon: TrendingUp

    }

  ]

  return (
    <div className="space-y-6">

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >

        <ArrowLeft size={17} />

        Back to Employees

      </button>

      {/* PROFILE HEADER */}

      <section className={panel}>

        <div className="flex flex-wrap items-center gap-5">

          <EmployeeAvatar
            name={employee.fullName}
            large
          />

          <div className="min-w-0 flex-1">

            <p className="text-sm font-semibold text-brand-secondary">

              Employee #{employee.employeeNumber}

            </p>

            <h1 className="mt-1 text-3xl font-bold text-app-text">

              {employee.fullName}

            </h1>

            <p className="mt-1 text-sm text-app-muted">

              {employee.jobTitle}

            </p>

            <div className="mt-3">

              <EmploymentBadge
                status={employee.employmentStatus}
              />

            </div>

          </div>

          <button
            type="button"
            onClick={onEdit}
            disabled={demo}
            className={secondary}
          >

            <Pencil size={17} />

            Edit Profile

          </button>

        </div>

      </section>

      <div className="grid gap-6 lg:grid-cols-2">

        {/* CONTACT INFORMATION */}

        <section className={panel}>

          <h2 className="flex items-center gap-2 font-semibold text-app-text">

            <UserRound
              size={20}
              className="text-brand-secondary"
            />

            Contact Information

          </h2>

          <div className="mt-5 space-y-5">

            <div className="flex items-start gap-3">

              <Mail
                size={19}
                className="mt-1 text-app-muted"
              />

              <div className="min-w-0">

                <p className="text-xs text-app-muted">

                  Email Address

                </p>

                <p className="mt-1 break-words text-sm font-medium text-app-text">

                  {employee.email || 'Not recorded'}

                </p>

              </div>

            </div>

            <div className="flex items-start gap-3">

              <Phone
                size={19}
                className="mt-1 text-app-muted"
              />

              <div>

                <p className="text-xs text-app-muted">

                  Phone Number

                </p>

                <p className="mt-1 text-sm font-medium text-app-text">

                  {employee.phone || 'Not recorded'}

                </p>

              </div>

            </div>

          </div>

        </section>

        {/* EMPLOYMENT INFORMATION */}

        <section className={panel}>

          <h2 className="flex items-center gap-2 font-semibold text-app-text">

            <CalendarDays
              size={20}
              className="text-brand-secondary"
            />

            Employment Information

          </h2>

          <div className="mt-5 space-y-4">

            {([

              [
                'Employee Number',
                employee.employeeNumber
              ],

              [
                'Job Title',
                employee.jobTitle
              ],

              [
                'Hire Date',
                formatDate(employee.hireDate)
              ],

              [
                'Record Created',
                formatDate(employee.createdAt)
              ]

            ] as const).map(([label, value]) => (

              <div
                key={label}
                className="flex flex-wrap justify-between gap-3 border-b border-app-border pb-3 last:border-b-0"
              >

                <p className="text-sm text-app-muted">

                  {label}

                </p>

                <p className="text-sm font-medium text-app-text">

                  {value}

                </p>

              </div>

            ))}

          </div>

        </section>

      </div>

      {/* PLATFORM ACCOUNT */}

      <section className={panel}>

        <h2 className="flex items-center gap-2 font-semibold text-app-text">

          <ShieldCheck
            size={21}
            className="text-brand-secondary"
          />

          Employee Platform Account

        </h2>

        <div className="mt-4 rounded-lg bg-app-background p-4">

          <p className="font-semibold text-app-text">

            {employee.hasAccount

              ? 'Authentication account linked'

              : 'No authentication account linked'}

          </p>

          <p className="mt-2 text-sm leading-relaxed text-app-muted">

            {employee.hasAccount

              ? 'This employee record is linked to an existing user account. Access to employee features depends on account permissions and employment status.'

              : 'This employee can be registered and assigned to jobs without having a login account. Account invitations and access provisioning will be connected separately.'}

          </p>

        </div>

      </section>

      {/* EMPLOYEE MANAGEMENT MODULES */}

      <section>

        <h2 className="mb-4 text-lg font-semibold text-app-text">

          Connected Employee Records

        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {futureModules.map(module => (

            <div
              key={module.title}
              className={panel}
            >

              <module.icon
                size={24}
                className="mb-3 text-brand-secondary"
              />

              <h3 className="font-semibold text-app-text">

                {module.title}

              </h3>

              <p className="mt-2 text-sm text-app-muted">

                {module.description}

              </p>

              <span className="mt-4 inline-block rounded-md bg-app-background px-2 py-1 text-xs text-app-muted">

                Not yet connected

              </span>

            </div>

          ))}

        </div>

      </section>

    </div>
  )

}

// ==========================================
// EMPLOYEE CREATE / EDIT FORM
// ==========================================

function EmployeeEditor({
  companyId,
  employee,
  onCancel,
  onSaved
}: {
  companyId: string
  employee: Employee | null
  onCancel: () => void
  onSaved: (employee: Employee) => void
}) {

  const [draft, setDraft] =
    useState<EmployeeDraft>(() =>

      employee

        ? {

            employeeNumber: employee.employeeNumber,

            fullName: employee.fullName,

            email: employee.email,

            phone: employee.phone,

            jobTitle: employee.jobTitle,

            employmentStatus: employee.employmentStatus,

            hireDate: employee.hireDate

          }

        : createEmptyEmployee()

    )

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState('')

  const submissionLock = useRef(false)

  function change<K extends keyof EmployeeDraft>(
    key: K,
    value: EmployeeDraft[K]
  ) {

    setDraft(previous => ({

      ...previous,

      [key]: value

    }))

  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (submissionLock.current) return

    submissionLock.current = true

    setSaving(true)

    setError('')

    try {

      const saved = await saveEmployee(

        companyId,

        employee?.id ?? null,

        draft

      )

      onSaved(saved)

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to save the employee.'

      )

      submissionLock.current = false

      setSaving(false)

    }

  }

  return (
    <div className="space-y-6">

      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary disabled:opacity-50"
      >

        <ArrowLeft size={17} />

        {employee

          ? 'Back to Profile'

          : 'Back to Employees'}

      </button>

      <div>

        <h1 className="text-3xl font-bold text-app-text">

          {employee

            ? 'Edit Employee'

            : 'Register Employee'}

        </h1>

        <p className="mt-1 text-sm text-app-muted">

          Manage employee identity and employment information.

        </p>

      </div>

      <ErrorMessage message={error} />

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >

        <fieldset
          disabled={saving}
          className="min-w-0 space-y-6"
        >

          {/* EMPLOYEE IDENTITY */}

          <section className={panel}>

            <h2 className="flex items-center gap-2 font-semibold text-app-text">

              <UserRound
                size={21}
                className="text-brand-secondary"
              />

              Employee Identity

            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">

              <label className="text-sm font-medium text-app-text">

                Employee Number

                <input
                  required
                  value={draft.employeeNumber}
                  onChange={event =>

                    change(
                      'employeeNumber',
                      event.target.value
                    )

                  }
                  placeholder="34"
                  className={inputClass}
                />

                <span className="mt-2 block text-xs text-app-muted">

                  Unique company employee identifier.

                </span>

              </label>

              <label className="text-sm font-medium text-app-text">

                Full Name

                <input
                  required
                  value={draft.fullName}
                  onChange={event =>

                    change(
                      'fullName',
                      event.target.value
                    )

                  }
                  placeholder="First and last name"
                  className={inputClass}
                />

              </label>

              <label className="text-sm font-medium text-app-text">

                Job Title

                <input
                  required
                  value={draft.jobTitle}
                  onChange={event =>

                    change(
                      'jobTitle',
                      event.target.value
                    )

                  }
                  placeholder="Detailer"
                  className={inputClass}
                />

              </label>

              <label className="text-sm font-medium text-app-text">

                Hire Date

                <input
                  type="date"
                  value={draft.hireDate}
                  onChange={event =>

                    change(
                      'hireDate',
                      event.target.value
                    )

                  }
                  className={inputClass}
                />

              </label>

            </div>

          </section>

          {/* CONTACT INFORMATION */}

          <section className={panel}>

            <h2 className="font-semibold text-app-text">

              Contact Information

            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">

              <label className="text-sm font-medium text-app-text">

                Email Address

                <input
                  type="email"
                  value={draft.email}
                  onChange={event =>

                    change(
                      'email',
                      event.target.value
                    )

                  }
                  placeholder="employee@example.com"
                  className={inputClass}
                />

              </label>

              <label className="text-sm font-medium text-app-text">

                Phone Number

                <input
                  type="tel"
                  value={draft.phone}
                  onChange={event =>

                    change(
                      'phone',
                      event.target.value
                    )

                  }
                  placeholder="Phone number"
                  className={inputClass}
                />

              </label>

            </div>

            <p className="mt-4 text-xs text-app-muted">

              Editing a contact email does not change the email address of a linked login account.

            </p>

          </section>

          {/* EMPLOYMENT STATUS */}

          <section className={panel}>

            <h2 className="font-semibold text-app-text">

              Employment Status

            </h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">

              {([

                'active',

                'on_leave',

                'inactive'

              ] as const).map(status => (

                <label
                  key={status}
                  className={`cursor-pointer rounded-xl border p-4 ${
                    draft.employmentStatus === status

                      ? 'border-brand-secondary bg-blue-50'

                      : 'border-app-border bg-white'
                  }`}
                >

                  <div className="flex items-center gap-2">

                    <input
                      type="radio"
                      name="employment-status"
                      checked={
                        draft.employmentStatus === status
                      }
                      onChange={() =>

                        change(
                          'employmentStatus',
                          status
                        )

                      }
                      className="accent-brand-secondary"
                    />

                    <span className="font-semibold text-app-text">

                      {employmentStatuses[status].label}

                    </span>

                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-app-muted">

                    {status === 'active'

                      ? 'Available for new job assignments.'

                      : status === 'on_leave'

                        ? 'Temporarily unavailable for new assignments.'

                        : 'No longer available for new assignments.'}

                  </p>

                </label>

              ))}

            </div>

            {draft.employmentStatus !== 'active' && (

              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                Changing employment status does not delete existing appointments, job history or employee records. Existing job assignments should be reviewed separately.

              </div>

            )}

          </section>

          {/* ACCOUNT ACCESS NOTICE */}

          <section className={panel}>

            <h2 className="flex items-center gap-2 font-semibold text-app-text">

              <ShieldCheck
                size={20}
                className="text-brand-secondary"
              />

              Platform Access

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-app-muted">

              Saving this employee record does not create, modify or revoke a login account. Account access will be managed through the employee permission system.

            </p>

          </section>

        </fieldset>

        {/* SAVE EMPLOYEE */}

        <section className={panel}>

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div>

              <p className="font-semibold text-app-text">

                Save Employee Record

              </p>

              <p className="mt-1 text-xs text-app-muted">

                Updates will be available throughout the administration portal when its records are refreshed.

              </p>

            </div>

            <div className="flex flex-wrap gap-3">

              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className={secondary}
              >

                Cancel

              </button>

              <button
                type="submit"
                disabled={

                  saving ||

                  !draft.fullName.trim() ||

                  !draft.employeeNumber.trim() ||

                  !draft.jobTitle.trim()

                }
                className={primary}
              >

                {saving

                  ? <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />

                  : <Save size={18} />}

                {saving

                  ? 'Saving...'

                  : employee

                    ? 'Save Changes'

                    : 'Create Employee'}

              </button>

            </div>

          </div>

        </section>

      </form>

    </div>
  )

}

// ==========================================
// MAIN EMPLOYEES PAGE
// ==========================================

export default function EmployeesPage({
  companyId,
  demo = false
}: Props) {

  const [mode, setMode] =
    useState<PageMode>('directory')

  const [selectedId, setSelectedId] =
    useState<string | null>(null)

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [success, setSuccess] =
    useState('')

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ==========================================
  // LOAD EMPLOYEE RECORDS
  // ==========================================

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getEmployees(companyId)

      .then(employees => {

        if (active) {

          setResult({

            key: requestKey,

            employees

          })

        }

      })

      .catch(error => {

        if (active) {

          setResult({

            key: requestKey,

            employees: [],

            error: error instanceof Error

              ? error.message

              : 'Unable to load employees.'

          })

        }

      })

    return () => {

      active = false

    }

  }, [

    companyId,

    demo,

    revision,

    requestKey

  ])

  const current =
    result?.key === requestKey

      ? result

      : null

  const employees = demo

    ? demoEmployees

    : current?.employees ?? []

  const loading =

    !demo &&

    Boolean(companyId) &&

    !current

  const error = demo

    ? ''

    : !companyId

      ? 'No company account is available.'

      : current?.error ?? ''

  const selectedEmployee = employees.find(

    employee => employee.id === selectedId

  )

  function backToDirectory() {

    setMode('directory')

    setSelectedId(null)

    setSuccess('')

  }

  function openEmployee(id: string) {

    setSelectedId(id)

    setSuccess('')

    setMode('profile')

  }

  function addEmployee() {

    if (demo) return

    setSelectedId(null)

    setSuccess('')

    setMode('new')

  }

  function refresh() {

    setSuccess('')

    setRevision(previous => previous + 1)

  }

  function handleSaved(employee: Employee) {

    const wasNew = mode === 'new'

    setResult(previous => {

      const existing =

        previous?.key === requestKey

          ? previous.employees

          : []

      const updated = [

        ...existing.filter(
          item => item.id !== employee.id
        ),

        employee

      ].sort((a, b) =>

        a.fullName.localeCompare(b.fullName)

      )

      return {

        key: requestKey,

        employees: updated

      }

    })

    setSelectedId(employee.id)

    setMode('profile')

    setSuccess(

      wasNew

        ? 'Employee created successfully.'

        : 'Employee profile updated successfully.'

    )

  }

  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  if (loading) {

    return (
      <div className={`${panel} flex items-center justify-center gap-3 py-16 text-app-muted`}>

        <LoaderCircle
          size={25}
          className="animate-spin text-brand-secondary"
        />

        Loading employees...

      </div>
    )

  }

  if (error) {

    return (
      <div className={`${panel} space-y-4`}>

        <ErrorMessage message={error} />

        <button
          type="button"
          onClick={refresh}
          className={secondary}
        >

          <RefreshCw size={17} />

          Try Again

        </button>

      </div>
    )

  }

  // ==========================================
  // EMPLOYEE PAGE MODES
  // ==========================================

  return (
    <div className="space-y-6">

      {demo && (

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

          Demonstration mode. Employee records are fictional and cannot be modified.

        </div>

      )}

      {success && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >

          <UserCheck
            size={21}
            className="shrink-0"
          />

          {success}

        </div>

      )}

      {mode === 'directory' && (

        <EmployeeDirectory
          employees={employees}
          demo={demo}
          onAdd={addEmployee}
          onOpen={openEmployee}
          onRefresh={refresh}
        />

      )}

      {mode === 'profile' && selectedEmployee && (

        <EmployeeProfile
          employee={selectedEmployee}
          demo={demo}
          onBack={backToDirectory}
          onEdit={() => {

            if (!demo) {

              setSuccess('')

              setMode('edit')

            }

          }}
        />

      )}

      {!demo &&
        companyId &&
        mode === 'profile' &&
        selectedEmployee && (

          <EmployeePaySettings
            key={`${companyId}:${selectedEmployee.id}`}
            companyId={companyId}
            employeeId={selectedEmployee.id}
          />

        )}

      {!demo &&
        companyId &&
        mode === 'new' && (

          <EmployeeEditor
            key="new-employee"
            companyId={companyId}
            employee={null}
            onCancel={backToDirectory}
            onSaved={handleSaved}
          />

        )}

      {!demo &&
        companyId &&
        mode === 'edit' &&
        selectedEmployee && (

          <EmployeeEditor
            key={selectedEmployee.id}
            companyId={companyId}
            employee={selectedEmployee}
            onCancel={() => setMode('profile')}
            onSaved={handleSaved}
          />

        )}

      {(mode === 'profile' || mode === 'edit') &&
        !selectedEmployee && (

          <div className={`${panel} space-y-4`}>

            <p className="text-sm text-app-muted">

              The selected employee is unavailable.

            </p>

            <button
              type="button"
              onClick={backToDirectory}
              className={secondary}
            >

              Back to Employees

            </button>

          </div>

        )}

    </div>
  )

}
