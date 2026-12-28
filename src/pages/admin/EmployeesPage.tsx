import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { Link } from 'react-router'

import {
  ArrowLeft,
  ArrowUpRight,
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
  Clock,
  Wrench,
  Droplets,
  TrendingUp,
  AlertCircle,
  Mail,
  Phone,
  PackageCheck,
  ClipboardList,
  MapPin
} from 'lucide-react'

import EmployeePaySettings from '../../components/admin/EmployeePaySettings'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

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

// ==================================================
// 49.8P.4 - CONNECTED EMPLOYEE PROFILES
// ==================================================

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

type ReadResult<T> = {
  data: T | null
  error: string
}

// ==================================================
// CONNECTED JOB RECORDS
// ==================================================

type Assignment = {
  employee_id: string
  assignment_role: string
  is_active: boolean
}

type JobRow = {
  id: string
  job_number: number
  service_name: string
  status: string
  scheduled_start: string
  scheduled_end: string | null
  actual_start: string | null
  actual_end: string | null
  service_location: string | null

  asset:
    | { name: string }
    | { name: string }[]
    | null

  assignments: Assignment[]
}

type EmployeeJob = {
  id: string
  number: number
  vessel: string
  service: string
  status: string
  start: string
  end: string | null
  actualStart: string | null
  actualEnd: string | null
  location: string
  role: string
  active: boolean
}

type ConnectedJobs = {
  current: EmployeeJob[]
  history: EmployeeJob[]
}

// ==================================================
// CONNECTED INVENTORY
// ==================================================

type PhysicalAsset = {
  id: string
  equipmentId: string
  equipmentName: string
  assetCode: string
  condition: string
  holderEmployeeId: string | null
  holderLocationName: string | null
  custodyUpdatedAt: string | null
}

type MaterialAssignment = {
  employee: string
  item: string
  name: string
  unit: string
  qty: number | string
  capacity: number | string
  assigned_at: string
}

type EquipmentRequest = {
  id: string
  employeeNumber: string | number
  employeeName: string
  equipmentName: string
  quantity: number
  pickedUp: number
  neededAt: string | null
  status: string
  jobId: string | null
  jobNumber: number | null
  serviceName: string | null
  vesselName: string | null
  employeeMessage: string | null
}

// ==================================================
// STORAGE COLLECTION RECORDS
// ==================================================

type PickupLine = {
  id: string
  employee_id: string
  action: string
  status: string
  name: string
  employeeName: string
  assetCode: string | null
}

type PickupTrip = {
  id: string
  lead_employee_id: string
  leadName: string
  locationName: string
  scheduled_start: string
  scheduled_end: string
  status: string
  job_ids: string[]
  lines: PickupLine[]
}

type ConnectedData = {
  jobs: ReadResult<ConnectedJobs>
  equipment: ReadResult<PhysicalAsset[]>
  materials: ReadResult<MaterialAssignment[]>
  requests: ReadResult<EquipmentRequest[]>
}

// ==================================================
// STYLING
// ==================================================

const panel =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-app-background'

const muted =
  'text-sm text-app-muted'

const timezone =
  companyConfig.settings.timezone

// ==================================================
// EMPLOYMENT STATUS
// ==================================================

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

function StatusBadge({
  status
}: {
  status: string
}) {

  const style =
    ['completed', 'fulfilled', 'good', 'new'].includes(status)
      ? 'bg-green-50 text-green-700'
      : ['cancelled', 'denied', 'damaged', 'lost', 'destroyed'].includes(status)
        ? 'bg-red-50 text-red-700'
        : ['pending', 'unknown', 'fair', 'paused'].includes(status)
          ? 'bg-amber-50 text-amber-800'
          : ['in_progress', 'approved', 'reserved', 'assigned'].includes(status)
            ? 'bg-blue-50 text-blue-700'
            : 'bg-slate-100 text-slate-700'

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${style}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  )
}

// ==================================================
// FORMATTING
// ==================================================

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

function dateTime(value: string | null) {

  if (!value || !Number.isFinite(Date.parse(value))) {
    return 'Not recorded'
  }

  return new Date(value).toLocaleString(
    'en-US',
    {
      timeZone: timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }
  )
}

function timeOnly(value: string | null) {

  if (!value || !Number.isFinite(Date.parse(value))) {
    return 'Not recorded'
  }

  return new Date(value).toLocaleTimeString(
    'en-US',
    {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit'
    }
  )
}

function companyDate() {

  const parts = new Intl.DateTimeFormat(
    'en-US',
    {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }
  ).formatToParts(new Date())

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return `${get('year')}-${get('month')}-${get('day')}`
}

function quantity(value: number | string) {

  const number = Number(value)

  if (!Number.isFinite(number)) {
    return 'Not recorded'
  }

  return number.toLocaleString(
    'en-US',
    {
      maximumFractionDigits: 3
    }
  )
}

function errorMessage(error: unknown) {

  if (error instanceof Error) {
    return error.message
  }

  if (
    error &&
    typeof error === 'object' &&
    'message' in error
  ) {
    return String(error.message)
  }

  return 'Unable to load connected records.'
}

// ==================================================
// SHARED READ HANDLER
// ==================================================

async function capture<T>(
  request: Promise<T>
): Promise<ReadResult<T>> {

  try {

    return {
      data: await request,
      error: ''
    }

  } catch (error) {

    return {
      data: null,
      error: errorMessage(error)
    }

  }
}

// ==================================================
// LOAD CONNECTED JOBS
// ==================================================

const jobColumns = `
  id,
  job_number,
  service_name,
  status,
  scheduled_start,
  scheduled_end,
  actual_start,
  actual_end,
  service_location,

  asset:assets!jobs_company_id_asset_id_fkey(
    name
  ),

  assignments:job_assignments!job_assignments_company_id_job_id_fkey!inner(
    employee_id,
    assignment_role,
    is_active
  )
`

function mapJob(
  row: JobRow,
  employeeId: string
): EmployeeJob {

  const asset = Array.isArray(row.asset)
    ? row.asset[0]
    : row.asset

  const assignments =
    (row.assignments ?? []).filter(
      assignment =>
        assignment.employee_id === employeeId
    )

  const assignment =
    assignments.find(item => item.is_active) ??
    assignments[0]

  return {

    id: row.id,

    number: Number(row.job_number),

    vessel: asset?.name ?? 'Unknown vessel',

    service: row.service_name,

    status: row.status,

    start: row.scheduled_start,

    end: row.scheduled_end,

    actualStart: row.actual_start,

    actualEnd: row.actual_end,

    location: row.service_location ?? '',

    role: assignment?.assignment_role ?? 'detailer',

    active: Boolean(assignment?.is_active)

  }
}

async function loadEmployeeJobs(
  companyId: string,
  employeeId: string
): Promise<ConnectedJobs> {

  // Current and upcoming assignments.

  const currentRequest = supabase

    .from('jobs')

    .select(jobColumns)

    .eq('company_id', companyId)

    .eq(
      'assignments.employee_id',
      employeeId
    )

    .eq(
      'assignments.is_active',
      true
    )

    .not(
      'status',
      'in',
      '(completed,cancelled)'
    )

    .order(
      'scheduled_start',
      { ascending: true }
    )

    .order('id')

    .limit(100)

  // Historical appointments.

  const historyRequest = supabase

    .from('jobs')

    .select(jobColumns)

    .eq('company_id', companyId)

    .eq(
      'assignments.employee_id',
      employeeId
    )

    .in(
      'status',
      ['completed', 'cancelled']
    )

    .order(
      'scheduled_start',
      { ascending: false }
    )

    .order('id')

    .limit(50)

  const [
    currentResponse,
    historyResponse
  ] = await Promise.all([
    currentRequest,
    historyRequest
  ])

  if (currentResponse.error) {
    throw new Error(
      currentResponse.error.message
    )
  }

  if (historyResponse.error) {
    throw new Error(
      historyResponse.error.message
    )
  }

  const currentRows =
    (currentResponse.data ?? []) as unknown as JobRow[]

  const historyRows =
    (historyResponse.data ?? []) as unknown as JobRow[]

  return {

    current: currentRows.map(
      row => mapJob(row, employeeId)
    ),

    history: historyRows.map(
      row => mapJob(row, employeeId)
    )

  }
}

// ==================================================
// LOAD CURRENT EQUIPMENT CUSTODY
// ==================================================

async function loadEmployeeEquipment(
  companyId: string,
  employeeId: string
): Promise<PhysicalAsset[]> {

  const { data, error } = await supabase.rpc(

    'manage_equipment_custody',

    {
      p_company_id: companyId,
      p_action: 'read'
    }

  )

  if (error) {
    throw new Error(error.message)
  }

  if (
    data?.companyId !== companyId ||
    !Array.isArray(data.assets)
  ) {
    throw new Error(
      'Unable to verify equipment custody records.'
    )
  }

  const assets =
    data.assets as PhysicalAsset[]

  return assets

    .filter(
      asset =>
        asset.holderEmployeeId === employeeId
    )

    .sort(
      (a, b) =>
        a.equipmentName.localeCompare(b.equipmentName) ||
        a.assetCode.localeCompare(b.assetCode)
    )

}

// ==================================================
// LOAD ASSIGNED MATERIALS
// ==================================================

async function loadEmployeeMaterials(
  companyId: string,
  employeeId: string
): Promise<MaterialAssignment[]> {

  const { data, error } = await supabase.rpc(

    'material_assignments_060',

    {
      c: companyId,
      a: 'read',
      p: {}
    }

  )

  if (error) {
    throw new Error(error.message)
  }

  if (
    data?.company !== companyId ||
    !Array.isArray(data.assignments)
  ) {
    throw new Error(
      'Unable to verify material assignments.'
    )
  }

  const assignments =
    data.assignments as MaterialAssignment[]

  return assignments

    .filter(
      item => item.employee === employeeId
    )

    .sort(
      (a, b) =>
        a.name.localeCompare(b.name)
    )

}

// ==================================================
// LOAD EXISTING EQUIPMENT REQUESTS
// ==================================================

async function loadEmployeeRequests(
  companyId: string,
  employeeNumber: string
): Promise<EquipmentRequest[]> {

  const { data, error } = await supabase.rpc(

    'equipment_requests_040',

    {
      p_company_id: companyId,
      p_action: 'admin_read'
    }

  )

  if (error) {
    throw new Error(error.message)
  }

  if (
    data?.companyId !== companyId ||
    !Array.isArray(data.requests)
  ) {
    throw new Error(
      'Unable to verify equipment request records.'
    )
  }

  const requests =
    data.requests as EquipmentRequest[]

  return requests

    .filter(
      request =>
        String(request.employeeNumber) === employeeNumber
    )

    .sort(
      (a, b) =>
        Date.parse(a.neededAt ?? '') -
        Date.parse(b.neededAt ?? '')
    )

}

// ==================================================
// LOAD CONNECTED EMPLOYEE PROFILE
// ==================================================

async function loadConnectedData(
  companyId: string,
  employeeId: string,
  employeeNumber: string
): Promise<ConnectedData> {

  const [
    jobs,
    equipment,
    materials,
    requests
  ] = await Promise.all([

    capture(
      loadEmployeeJobs(
        companyId,
        employeeId
      )
    ),

    capture(
      loadEmployeeEquipment(
        companyId,
        employeeId
      )
    ),

    capture(
      loadEmployeeMaterials(
        companyId,
        employeeId
      )
    ),

    capture(
      loadEmployeeRequests(
        companyId,
        employeeNumber
      )
    )

  ])

  return {
    jobs,
    equipment,
    materials,
    requests
  }
}

// ==================================================
// EMPLOYEE AVATAR
// ==================================================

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

    .map(
      part =>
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

// ==================================================
// REUSABLE PROFILE COMPONENTS
// ==================================================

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

function EmptyMessage({
  children
}: {
  children: ReactNode
}) {

  return (
    <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">
      {children}
    </p>
  )
}

function LoadingMessage({
  children = 'Loading records...'
}: {
  children?: ReactNode
}) {

  return (
    <div className="flex items-center gap-3 py-5 text-sm text-app-muted">

      <LoaderCircle
        size={20}
        className="animate-spin text-brand-secondary"
      />

      {children}

    </div>
  )
}

function Information({
  label,
  value
}: {
  label: string
  value: ReactNode
}) {

  return (
    <div>

      <p className="text-xs text-app-muted">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-medium text-app-text">
        {value}
      </p>

    </div>
  )
}

function Section({
  title,
  icon,
  action,
  children
}: {
  title: string
  icon: ReactNode
  action?: ReactNode
  children: ReactNode
}) {

  return (
    <section className={panel}>

      <div className="flex flex-wrap items-center justify-between gap-3">

        <h2 className="flex items-center gap-3 text-lg font-semibold text-app-text">

          <span className="text-brand-secondary">
            {icon}
          </span>

          {title}

        </h2>

        {action}

      </div>

      <div className="mt-5 space-y-4">

        {children}

      </div>

    </section>
  )
}

function DataSection<T>({
  result,
  children
}: {
  result?: ReadResult<T>
  children: (data: T) => ReactNode
}) {

  if (!result) {
    return <LoadingMessage />
  }

  if (result.error) {

    return (
      <ErrorMessage
        message={result.error}
      />
    )

  }

  if (result.data === null) {

    return (
      <ErrorMessage
        message="The database did not return records."
      />
    )

  }

  return (
    <>
      {children(result.data)}
    </>
  )
}

// ==================================================
// EMPLOYEE DIRECTORY
// ==================================================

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

  const statistics = [

    {
      title: 'Total Employees',
      value: employees.length,
      icon: Users
    },

    {
      title: 'Active Employees',
      value: employees.filter(
        employee =>
          employee.employmentStatus === 'active'
      ).length,
      icon: UserCheck
    },

    {
      title: 'Linked Accounts',
      value: employees.filter(
        employee => employee.hasAccount
      ).length,
      icon: ShieldCheck
    }

  ]

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">
            Employees
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage your workforce and employee records.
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

      {/* SUMMARY */}

      <div className="grid gap-4 sm:grid-cols-3">

        {statistics.map(stat => (

          <div
            key={stat.title}
            className={panel}
          >

            <div className="flex items-center justify-between gap-4">

              <div>

                <p className={muted}>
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

      {/* SEARCH */}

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
              placeholder="Search name or employee number..."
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

      {/* DIRECTORY */}

      <section className="overflow-hidden rounded-xl border border-app-border bg-white">

        <div className="border-b border-app-border px-5 py-4">

          <h2 className="font-semibold text-app-text">
            Employee Directory
          </h2>

        </div>

        {filtered.length === 0 ? (

          <div className="p-10 text-center">

            <Users
              size={32}
              className="mx-auto text-app-muted"
            />

            <p className="mt-3 font-medium">
              No employees found
            </p>

          </div>

        ) : (

          <div className="divide-y divide-app-border">

            {filtered.map(employee => (

              <button
                key={employee.id}
                type="button"
                onClick={() =>
                  onOpen(employee.id)
                }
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

                    {' · '}

                    {employee.jobTitle}

                  </p>

                  {employee.email && (
                    <p className="mt-1 break-words text-xs text-app-muted">
                      {employee.email}
                    </p>
                  )}

                </div>

                <div className="hidden min-w-36 md:block">

                  <Information
                    label="Contact"
                    value={employee.phone || 'Not recorded'}
                  />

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

// ==================================================
// CONNECTED JOB CARD
// ==================================================

function JobCard({
  job,
  base
}: {
  job: EmployeeJob
  base: string
}) {

  return (

    <Link
      to={`${base}/jobs/${job.id}`}
      className="block rounded-xl border border-app-border p-4 transition hover:bg-app-background"
    >

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="min-w-0">

          <p className="text-xs font-semibold text-brand-secondary">

            Job #{job.number}

          </p>

          <p className="mt-1 text-lg font-semibold text-app-text">

            {job.vessel}

          </p>

          <p className="mt-1 text-sm text-app-muted">

            {job.service}

          </p>

        </div>

        <StatusBadge
          status={job.status}
        />

      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">

        <Information
          label="Scheduled Start"
          value={dateTime(job.start)}
        />

        <Information
          label="Assignment"
          value={
            !job.active
              ? 'Previous assignment'
              : job.role === 'lead'
                ? 'Crew Lead'
                : job.role.replace(/_/g, ' ')
          }
        />

        <Information
          label="Scheduled End"
          value={dateTime(job.end)}
        />

        {job.location && (

          <Information
            label="Location"
            value={job.location}
          />

        )}

      </div>

      {job.actualStart && (

        <div className="mt-4 grid gap-4 border-t border-app-border pt-4 sm:grid-cols-2">

          <Information
            label="Actual Job Start"
            value={dateTime(job.actualStart)}
          />

          <Information
            label="Actual Job End"
            value={dateTime(job.actualEnd)}
          />

        </div>

      )}

      {!job.active && (

        <p className="mt-3 text-xs text-app-muted">

          The employee was previously assigned to this job.
          Participation is not confirmed by this record.

        </p>

      )}

      <div className="mt-4 flex items-center justify-end gap-2 text-sm font-semibold text-brand-secondary">

        View Job

        <ArrowUpRight size={16} />

      </div>

    </Link>

  )
}

// ==================================================
// MATERIAL LEVEL CARD
// ==================================================

function MaterialLevel({
  item
}: {
  item: MaterialAssignment
}) {

  const amount =
    Number(item.qty)

  const capacity =
    Number(item.capacity)

  const valid =
    Number.isFinite(amount) &&
    Number.isFinite(capacity) &&
    amount >= 0 &&
    capacity > 0

  const percentage =
    valid
      ? Math.min(
          100,
          Math.max(
            0,
            amount / capacity * 100
          )
        )
      : 0

  const empty =
    valid &&
    amount === 0

  const low =
    valid &&
    amount > 0 &&
    percentage <= 25

  const overfilled =
    valid &&
    amount > capacity

  const color =
    empty || low
      ? 'bg-amber-500'
      : 'bg-[#087C8C]'

  return (

    <div className="space-y-4 rounded-xl border border-app-border p-4">

      <div className="flex items-start justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="rounded-lg bg-app-background p-3 text-brand-secondary">

            <Droplets size={23} />

          </div>

          <div>

            <p className="font-semibold text-app-text">

              {item.name}

            </p>

            <p className="mt-1 text-xs text-app-muted">

              Assigned container

            </p>

          </div>

        </div>

        {valid && (

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              overfilled || low || empty
                ? 'bg-amber-50 text-amber-800'
                : 'bg-green-50 text-green-700'
            }`}
          >

            {overfilled

              ? 'Review quantity'

              : empty

                ? 'Empty'

                : low

                  ? 'Low level'

                  : percentage === 100

                    ? 'Full'

                    : `${Math.round(percentage)}%`}

          </span>

        )}

      </div>

      {valid ? (

        <>

          <div className="flex items-end justify-between gap-3">

            <div>

              <p className="text-2xl font-bold text-brand-primary">

                {quantity(amount)}

                <span className="ml-1 text-base font-medium">

                  {item.unit}

                </span>

              </p>

              <p className="mt-1 text-xs text-app-muted">

                Remaining out of {quantity(capacity)} {item.unit}

              </p>

            </div>

            <span className="text-sm font-semibold text-app-muted">

              {Math.round(percentage)}%

            </span>

          </div>

          <div
            role="progressbar"
            aria-label={`${item.name} container level`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percentage)}
            className="h-3 overflow-hidden rounded-full bg-slate-100"
          >

            <div
              className={`h-full rounded-full transition-all ${color}`}
              style={{
                width: `${percentage}%`
              }}
            />

          </div>

          <div className="flex justify-between text-xs text-app-muted">

            <span>Empty</span>

            <span>Half</span>

            <span>Full</span>

          </div>

          {overfilled && (

            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

              Recorded quantity exceeds the assigned container capacity.
              Review the inventory record.

            </p>

          )}

        </>

      ) : (

        <ErrorMessage
          message="The recorded container quantity or capacity needs review."
        />

      )}

    </div>

  )
}

// ==================================================
// EMPLOYEE STORAGE VISITS
// ==================================================

function EmployeePickups({
  companyId,
  employeeId,
  base,
  revision
}: {
  companyId: string
  employeeId: string
  base: string
  revision: number
}) {

  const [date, setDate] =
    useState(companyDate)

  const [result, setResult] =
    useState<{
      key: string
      data: ReadResult<PickupTrip[]>
    } | null>(null)

  const requestKey =
    `${companyId}:${employeeId}:${date}:${revision}`

  useEffect(() => {

    if (!date) return

    let active = true

    async function load() {

      const response = await capture(

        (async () => {

          const { data, error } = await supabase.rpc(

            'supply_pickup_058',

            {
              c: companyId,

              a: 'read',

              p: {
                date,
                timezone
              }
            }

          )

          if (error) {
            throw new Error(error.message)
          }

          if (!Array.isArray(data?.trips)) {
            throw new Error(
              'Unable to verify collection records.'
            )
          }

          const trips =
            data.trips as PickupTrip[]

          return trips.filter(trip =>

            trip.lead_employee_id === employeeId ||

            (trip.lines ?? []).some(
              line =>
                line.employee_id === employeeId
            )

          )

        })()

      )

      if (active) {

        setResult({
          key: requestKey,
          data: response
        })

      }

    }

    void load()

    return () => {
      active = false
    }

  }, [
    companyId,
    employeeId,
    date,
    requestKey
  ])

  const current =
    result?.key === requestKey
      ? result.data
      : undefined

  return (

    <Section
      title="Equipment & Supply Collection"
      icon={<PackageCheck size={22} />}
      action={

        <input
          type="date"
          aria-label="Collection date"
          value={date}
          onChange={event => {

            if (event.target.value) {

              setDate(event.target.value)

            }

          }}
          className="rounded-lg border border-app-border bg-white px-3 py-2 text-sm"
        />

      }
    >

      <DataSection result={current}>

        {trips =>

          trips.length === 0 ? (

            <EmptyMessage>

              No storage visits or supply collections involve this
              employee on the selected date.

            </EmptyMessage>

          ) : (

            <div className="space-y-4">

              {trips.map(trip => {

                const isCollector =
                  trip.lead_employee_id === employeeId

                const visibleLines =
                  isCollector

                    ? trip.lines ?? []

                    : (trip.lines ?? []).filter(
                        line =>
                          line.employee_id === employeeId
                      )

                return (

                  <div
                    key={trip.id}
                    className="space-y-4 rounded-xl border border-app-border p-4"
                  >

                    <div className="flex flex-wrap items-start justify-between gap-3">

                      <div>

                        <p className="font-semibold text-app-text">

                          {trip.locationName}

                        </p>

                        <p className="mt-1 text-sm text-app-muted">

                          {isCollector

                            ? 'Responsible for collection'

                            : `Supplies being collected by ${trip.leadName}`}

                        </p>

                      </div>

                      <StatusBadge
                        status={trip.status}
                      />

                    </div>

                    <div className="flex items-center gap-2 text-sm text-app-muted">

                      <Clock size={17} />

                      {timeOnly(trip.scheduled_start)}

                      {' – '}

                      {timeOnly(trip.scheduled_end)}

                    </div>

                    {visibleLines.length > 0 && (

                      <div className="divide-y divide-app-border border-t border-app-border">

                        {visibleLines.map(line => (

                          <div
                            key={line.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >

                            <div>

                              <p className="font-medium text-app-text">

                                {line.name}

                                {line.assetCode && (
                                  ` · ${line.assetCode}`
                                )}

                              </p>

                              <p className="mt-1 text-xs capitalize text-app-muted">

                                {line.action.replace(/_/g, ' ')}

                                {' · '}

                                {line.employeeName}

                              </p>

                            </div>

                            <StatusBadge
                              status={line.status}
                            />

                          </div>

                        ))}

                      </div>

                    )}

                    {trip.job_ids.length > 0 && (

                      <div className="flex flex-wrap gap-2">

                        {trip.job_ids.map(
                          (jobId, index) => (

                            <Link
                              key={jobId}
                              to={`${base}/jobs/${jobId}`}
                              className="inline-flex items-center gap-2 rounded-lg border border-app-border px-3 py-2 text-xs font-semibold text-brand-secondary hover:bg-app-background"
                            >

                              Open linked job {index + 1}

                              <ArrowUpRight size={14} />

                            </Link>

                          )
                        )}

                      </div>

                    )}

                  </div>

                )

              })}

            </div>

          )

        }

      </DataSection>

      <Link
        to={`${base}/schedule`}
        className={secondary}
      >

        <CalendarDays size={17} />

        Open Schedule

      </Link>

    </Section>

  )
}

// ==================================================
// LIVE CONNECTED EMPLOYEE RECORDS
// ==================================================

function ConnectedEmployeeRecords({
  companyId,
  employee,
  base
}: {
  companyId: string
  employee: Employee
  base: string
}) {

  const employeeId = employee.id

  const employeeNumber = employee.employeeNumber

  const [revision, setRevision] =
    useState(0)

  const [showAllJobs, setShowAllJobs] =
    useState(false)

  const [showAllHistory, setShowAllHistory] =
    useState(false)

  const [showClosedRequests, setShowClosedRequests] =
    useState(false)

  const [result, setResult] =
    useState<{
      key: string
      data: ConnectedData
    } | null>(null)

  const requestKey =
    `${companyId}:${employeeId}:${employeeNumber}:${revision}`

  useEffect(() => {

    let active = true

    loadConnectedData(

      companyId,

      employeeId,

      employeeNumber

    ).then(data => {

      if (active) {

        setResult({
          key: requestKey,
          data
        })

      }

    })

    return () => {
      active = false
    }

  }, [
    companyId,
    employeeId,
    employeeNumber,
    requestKey
  ])

  const current =
    result?.key === requestKey
      ? result.data
      : null

  const metrics = [

    {
      label: 'Open Jobs',
      value: current?.jobs.data?.current.length,
      icon: CalendarDays
    },

    {
      label: 'Equipment Held',
      value: current?.equipment.data?.length,
      icon: Wrench
    },

    {
      label: 'Assigned Materials',
      value: current?.materials.data?.length,
      icon: Droplets
    },

    {
      label: 'Open Requests',
      value: current?.requests.data?.filter(
        request =>
          ['pending', 'approved', 'reserved'].includes(
            request.status
          )
      ).length,
      icon: ClipboardList
    }

  ]

  return (

    <div className="space-y-6">

      {/* LIVE PROFILE SUMMARY */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <h2 className="text-xl font-semibold text-app-text">

          Employee Operations

        </h2>

        <button
          type="button"
          disabled={!current}
          onClick={() =>
            setRevision(previous => previous + 1)
          }
          className={secondary}
        >

          <RefreshCw
            size={17}
            className={!current ? 'animate-spin' : ''}
          />

          Refresh Records

        </button>

      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {metrics.map(metric => (

          <div
            key={metric.label}
            className={panel}
          >

            <metric.icon
              size={22}
              className="text-brand-secondary"
            />

            <p className="mt-3 text-sm text-app-muted">

              {metric.label}

            </p>

            <p className="mt-1 text-3xl font-bold text-brand-primary">

              {metric.label === 'Open Jobs' && metric.value === 100
                ? '100+'
                : metric.value ?? '—'}

            </p>

          </div>

        ))}

      </div>

      {/* ========================================== */}
      {/* ASSIGNED JOBS */}
      {/* ========================================== */}

      <Section
        title="Assigned Jobs & Schedule"
        icon={<CalendarDays size={22} />}
        action={

          <Link
            to={`${base}/schedule`}
            className={secondary}
          >

            View Schedule

            <ArrowUpRight size={16} />

          </Link>

        }
      >

        <DataSection result={current?.jobs}>

          {jobs => (

            <>

              {jobs.current.length === 0 ? (

                <EmptyMessage>

                  This employee has no active job assignments.

                </EmptyMessage>

              ) : (

                <div className="grid gap-4 xl:grid-cols-2">

                  {(showAllJobs

                    ? jobs.current

                    : jobs.current.slice(0, 6)

                  ).map(job => (

                    <JobCard
                      key={job.id}
                      job={job}
                      base={base}
                    />

                  ))}

                </div>

              )}

              {jobs.current.length > 6 && (

                <button
                  type="button"
                  onClick={() => setShowAllJobs(value => !value)}
                  className={secondary}
                >

                  {showAllJobs

                    ? 'Show Fewer Jobs'

                    : `View ${jobs.current.length} Loaded Jobs`}

                </button>

              )}

              {jobs.current.length === 100 && (

                <p className="text-xs text-app-muted">

                  Showing the first 100 open appointments.
                  Use the main schedule to review additional assignments.

                </p>

              )}

            </>

          )}

        </DataSection>

      </Section>

      {/* ========================================== */}
      {/* STORAGE COLLECTION */}
      {/* ========================================== */}

      <EmployeePickups
        companyId={companyId}
        employeeId={employeeId}
        base={base}
        revision={revision}
      />

      {/* ========================================== */}
      {/* PHYSICAL TOOLS */}
      {/* ========================================== */}

      <Section
        title="Assigned Equipment"
        icon={<Wrench size={22} />}
        action={

          <Link
            to={`${base}/equipment`}
            className={secondary}
          >

            Equipment Manager

            <ArrowUpRight size={16} />

          </Link>

        }
      >

        <DataSection result={current?.equipment}>

          {equipment => (

            equipment.length === 0 ? (

              <EmptyMessage>

                No physical equipment is recorded in this employee's custody.

              </EmptyMessage>

            ) : (

              <div className="overflow-x-auto rounded-xl border border-app-border">

                <table className="w-full text-left text-sm">

                  <thead className="bg-app-background text-app-muted">

                    <tr>

                      <th className="px-4 py-3 font-medium">
                        Equipment
                      </th>

                      <th className="px-4 py-3 font-medium">
                        Asset ID
                      </th>

                      <th className="px-4 py-3 font-medium">
                        Condition
                      </th>

                      <th className="px-4 py-3 font-medium">
                        Custody Updated
                      </th>

                    </tr>

                  </thead>

                  <tbody className="divide-y divide-app-border">

                    {equipment.map(asset => (

                      <tr key={asset.id}>

                        <td className="px-4 py-4 font-medium text-app-text">

                          {asset.equipmentName}

                        </td>

                        <td className="px-4 py-4 font-semibold text-brand-primary">

                          {asset.assetCode}

                        </td>

                        <td className="px-4 py-4">

                          <StatusBadge
                            status={asset.condition}
                          />

                        </td>

                        <td className="px-4 py-4 text-app-muted">

                          {dateTime(asset.custodyUpdatedAt)}

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            )

          )}

        </DataSection>

      </Section>

      {/* ========================================== */}
      {/* MATERIAL LEVELS */}
      {/* ========================================== */}

      <Section
        title="Assigned Materials"
        icon={<Droplets size={22} />}
        action={

          <Link
            to={`${base}/equipment`}
            className={secondary}
          >

            Manage Materials

            <ArrowUpRight size={16} />

          </Link>

        }
      >

        <DataSection result={current?.materials}>

          {materials => (

            materials.length === 0 ? (

              <EmptyMessage>

                No material containers are assigned to this employee.

              </EmptyMessage>

            ) : (

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                {materials.map(item => (

                  <MaterialLevel
                    key={item.item}
                    item={item}
                  />

                ))}

              </div>

            )

          )}

        </DataSection>

      </Section>

      {/* ========================================== */}
      {/* EQUIPMENT REQUESTS */}
      {/* ========================================== */}

      <Section
        title="Equipment Requests"
        icon={<ClipboardList size={22} />}
        action={

          <button
            type="button"
            onClick={() =>
              setShowClosedRequests(value => !value)
            }
            className={secondary}
          >

            {showClosedRequests
              ? 'Show Open Requests'
              : 'Include Closed Requests'}

          </button>

        }
      >

        <DataSection result={current?.requests}>

          {requests => {

            const visible = requests.filter(
              request =>

                showClosedRequests ||

                ['pending', 'approved', 'reserved'].includes(
                  request.status
                )

            )

            if (!visible.length) {

              return (

                <EmptyMessage>

                  {showClosedRequests

                    ? 'No equipment requests have been recorded.'

                    : 'No open equipment requests.'}

                </EmptyMessage>

              )

            }

            return (

              <div className="space-y-3">

                {visible.map(request => (

                  <div
                    key={request.id}
                    className="rounded-xl border border-app-border p-4"
                  >

                    <div className="flex flex-wrap items-start justify-between gap-3">

                      <div>

                        <p className="font-semibold text-app-text">

                          {request.equipmentName}

                        </p>

                        <p className="mt-1 text-sm text-app-muted">

                          Requested: {quantity(request.quantity)}

                          {' · '}

                          Collected: {quantity(request.pickedUp)}

                        </p>

                      </div>

                      <StatusBadge
                        status={request.status}
                      />

                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">

                      <Information
                        label="Needed By"
                        value={dateTime(request.neededAt)}
                      />

                      <Information
                        label="Job"
                        value={

                          request.jobId

                            ? `Job #${request.jobNumber ?? ''} · ${request.vesselName ?? request.serviceName ?? ''}`

                            : 'Not linked to a job'

                        }
                      />

                    </div>

                    {request.employeeMessage && (

                      <p className="mt-3 rounded-lg bg-app-background p-3 text-sm text-app-muted">

                        {request.employeeMessage}

                      </p>

                    )}

                    {request.jobId && (

                      <Link
                        to={`${base}/jobs/${request.jobId}`}
                        className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-secondary"
                      >

                        Open Job

                        <ArrowUpRight size={15} />

                      </Link>

                    )}

                  </div>

                ))}

              </div>

            )

          }}

        </DataSection>

        <Link
          to={`${base}/equipment`}
          className={secondary}
        >

          Manage Equipment Requests

          <ArrowUpRight size={16} />

        </Link>

      </Section>

      {/* ========================================== */}
      {/* EMPLOYEE JOB HISTORY */}
      {/* ========================================== */}

      <Section
        title="Job History"
        icon={<TrendingUp size={22} />}
        action={

          <Link
            to={`${base}/jobs`}
            className={secondary}
          >

            View Jobs

            <ArrowUpRight size={16} />

          </Link>

        }
      >

        <DataSection result={current?.jobs}>

          {jobs => {

            const completed =
              jobs.history.filter(
                job =>
                  job.status === 'completed' &&
                  job.active
              )

            return (

              <>

                <div className="rounded-xl bg-app-background p-4">

                  <p className="text-sm text-app-muted">

                    Completed Jobs in Recent Assignment History

                  </p>

                  <p className="mt-2 text-3xl font-bold text-brand-primary">

                    {completed.length}

                  </p>

                  <p className="mt-1 text-xs text-app-muted">

                    Based on up to 50 recent completed or cancelled
                    appointments. This is not a lifetime total or an
                    individual performance grade.

                  </p>

                </div>

                {jobs.history.length === 0 ? (

                  <EmptyMessage>

                    No completed or cancelled appointments are associated
                    with this employee.

                  </EmptyMessage>

                ) : (

                  <div className="grid gap-4 xl:grid-cols-2">

                    {(showAllHistory

                      ? jobs.history

                      : jobs.history.slice(0, 6)

                    ).map(job => (

                      <JobCard
                        key={job.id}
                        job={job}
                        base={base}
                      />

                    ))}

                  </div>

                )}

                {jobs.history.length > 6 && (

                  <button
                    type="button"
                    onClick={() =>
                      setShowAllHistory(value => !value)
                    }
                    className={secondary}
                  >

                    {showAllHistory

                      ? 'Show Fewer Jobs'

                      : `View ${jobs.history.length} Recent Jobs`}

                  </button>

                )}

              </>

            )

          }}

        </DataSection>

      </Section>

    </div>

  )
}

// ==================================================
// EMPLOYEE PROFILE
// ==================================================

function EmployeeProfile({
  companyId,
  employee,
  demo,
  onBack,
  onEdit
}: {
  companyId?: string
  employee: Employee
  demo: boolean
  onBack: () => void
  onEdit: () => void
}) {

  const base =
    demo ? '/demo/admin' : '/admin'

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

      {/* CONTACT AND EMPLOYMENT */}

      <div className="grid gap-6 lg:grid-cols-2">

        <Section
          title="Contact Information"
          icon={<UserRound size={20} />}
        >

          <div className="flex items-start gap-3">

            <Mail
              size={19}
              className="mt-1 text-app-muted"
            />

            <Information
              label="Email Address"
              value={employee.email || 'Not recorded'}
            />

          </div>

          <div className="flex items-start gap-3">

            <Phone
              size={19}
              className="mt-1 text-app-muted"
            />

            <Information
              label="Phone Number"
              value={employee.phone || 'Not recorded'}
            />

          </div>

        </Section>

        <Section
          title="Employment Information"
          icon={<CalendarDays size={20} />}
        >

          <div className="grid gap-4 sm:grid-cols-2">

            <Information
              label="Employee Number"
              value={employee.employeeNumber}
            />

            <Information
              label="Job Title"
              value={employee.jobTitle}
            />

            <Information
              label="Hire Date"
              value={formatDate(employee.hireDate)}
            />

            <Information
              label="Record Created"
              value={formatDate(employee.createdAt)}
            />

          </div>

        </Section>

      </div>

      {/* ACCOUNT STATUS */}

      <Section
        title="Employee Platform Account"
        icon={<ShieldCheck size={21} />}
      >

        <div className="rounded-lg bg-app-background p-4">

          <p className="font-semibold text-app-text">

            {employee.hasAccount

              ? 'Authentication account linked'

              : 'No authentication account linked'}

          </p>

          <p className="mt-2 text-sm text-app-muted">

            {employee.hasAccount

              ? 'Access depends on account permissions and employment status.'

              : 'This employee can be assigned to jobs without having a login account.'}

          </p>

        </div>

      </Section>

      {/* QUICK NAVIGATION */}

      <div className="flex flex-wrap gap-3">

        <Link
          to={`${base}/schedule`}
          className={secondary}
        >

          <CalendarDays size={18} />

          Schedule

        </Link>

        <Link
          to={`${base}/jobs`}
          className={secondary}
        >

          <ClipboardList size={18} />

          Jobs

        </Link>

        <Link
          to={`${base}/equipment`}
          className={secondary}
        >

          <Wrench size={18} />

          Equipment Manager

        </Link>

      </div>

      {/* CONNECTED LIVE OPERATIONAL DATA */}

      {!demo && companyId ? (

        <ConnectedEmployeeRecords
          key={`${companyId}:${employee.id}`}
          companyId={companyId}
          employee={employee}
          base={base}
        />

      ) : (

        <EmptyMessage>

          Live employee operations are unavailable in demonstration mode.

        </EmptyMessage>

      )}

      {/* COMPENSATION */}

      {!demo && companyId && (

        <EmployeePaySettings
          key={`${companyId}:${employee.id}`}
          companyId={companyId}
          employeeId={employee.id}
        />

      )}

    </div>

  )
}

// ==================================================
// EMPLOYEE CREATE AND EDIT
// ==================================================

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

  const [draft, setDraft] = useState<EmployeeDraft>(

    () => employee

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

  const submissionLock =
    useRef(false)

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

    } catch (error) {

      setError(
        errorMessage(error)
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

          <Section
            title="Employee Identity"
            icon={<UserRound size={21} />}
          >

            <div className="grid gap-5 sm:grid-cols-2">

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

          </Section>

          {/* CONTACT INFORMATION */}

          <Section
            title="Contact Information"
            icon={<Phone size={20} />}
          >

            <div className="grid gap-5 sm:grid-cols-2">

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
                  className={inputClass}
                />

              </label>

            </div>

            <p className="text-xs text-app-muted">

              Editing a contact email does not change a linked login account's email.

            </p>

          </Section>

          {/* EMPLOYMENT STATUS */}

          <Section
            title="Employment Status"
            icon={<UserCheck size={21} />}
          >

            <div className="grid gap-3 sm:grid-cols-3">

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

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                Changing employment status does not delete existing
                appointments, job history or employee records.
                Existing assignments should be reviewed separately.

              </div>

            )}

          </Section>

          {/* ACCOUNT ACCESS */}

          <Section
            title="Platform Access"
            icon={<ShieldCheck size={20} />}
          >

            <p className="text-sm leading-relaxed text-app-muted">

              Saving this employee record does not create, modify or
              revoke a login account.

            </p>

          </Section>

        </fieldset>

        {/* SAVE */}

        <section className={panel}>

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div>

              <p className="font-semibold text-app-text">

                Save Employee Record

              </p>

              <p className="mt-1 text-xs text-app-muted">

                Updates will be available throughout the platform.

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

                  ? <LoaderCircle size={18} className="animate-spin" />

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

// ==================================================
// MAIN EMPLOYEES PAGE
// ==================================================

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

  // ==================================================
  // LOAD EMPLOYEE DIRECTORY
  // ==================================================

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

            error: errorMessage(error)

          })

        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    requestKey
  ])

  const current =
    result?.key === requestKey
      ? result
      : null

  const employees =
    demo
      ? demoEmployees
      : current?.employees ?? []

  const loading =

    !demo &&

    Boolean(companyId) &&

    !current

  const error =

    demo

      ? ''

      : !companyId

        ? 'No company account is available.'

        : current?.error ?? ''

  const selectedEmployee = employees.find(

    employee => employee.id === selectedId

  )

  // ==================================================
  // PAGE NAVIGATION
  // ==================================================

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

  // ==================================================
  // EMPLOYEE SAVE COMPLETE
  // ==================================================

  function handleSaved(employee: Employee) {

    const wasNew =
      mode === 'new'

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

      ].sort(

        (a, b) =>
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

  // ==================================================
  // LOADING
  // ==================================================

  if (loading) {

    return (

      <div className={panel}>

        <LoadingMessage>

          Loading employees...

        </LoadingMessage>

      </div>

    )

  }

  // ==================================================
  // ERROR
  // ==================================================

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

  // ==================================================
  // EMPLOYEE PAGE
  // ==================================================

  return (

    <div className="space-y-6">

      {demo && (

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

          Demonstration mode. Employee records are fictional
          and cannot be modified.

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

      {/* DIRECTORY */}

      {mode === 'directory' && (

        <EmployeeDirectory
          employees={employees}
          demo={demo}
          onAdd={addEmployee}
          onOpen={openEmployee}
          onRefresh={refresh}
        />

      )}

      {/* CONNECTED PROFILE */}

      {mode === 'profile' && selectedEmployee && (

        <EmployeeProfile
          key={selectedEmployee.id}
          companyId={companyId}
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

      {/* NEW EMPLOYEE */}

      {!demo && companyId && mode === 'new' && (

        <EmployeeEditor
          key="new-employee"
          companyId={companyId}
          employee={null}
          onCancel={backToDirectory}
          onSaved={handleSaved}
        />

      )}

      {/* EDIT EMPLOYEE */}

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

      {/* MISSING EMPLOYEE */}

      {(mode === 'profile' || mode === 'edit') &&
      !selectedEmployee && (

        <div className={`${panel} space-y-4`}>

          <ErrorMessage
            message="The selected employee record is unavailable."
          />

          <button
            type="button"
            onClick={backToDirectory}
            className={secondary}
          >

            <ArrowLeft size={17} />

            Back to Employees

          </button>

        </div>

      )}

    </div>

  )
}