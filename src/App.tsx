
import { useState } from 'react'

import {
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate
} from 'react-router'

import {
  LogOut,
  LoaderCircle
} from 'lucide-react'

// ==================================================
// AUTHENTICATION
// ==================================================

import LoginPage from './pages/auth/LoginPage'

import { useAccount } from './hooks/useAccount'

import type {
  AccountState
} from './hooks/useAccount'

import {
  signOut,
  roleRoutes
} from './services/authService'

import type {
  AccountRole
} from './services/authService'

// ==================================================
// ADMINISTRATION
// ==================================================

import AdminLayout from './layouts/AdminLayout'

import AdminDashboard from './pages/admin/AdminDashboard'
import JobsPage from './pages/admin/JobsPage'
import JobDetailsPage from './pages/admin/JobDetailsPage'
import JobEditorPage from './pages/admin/JobEditorPage'
import ServicesPage from './pages/admin/ServicesPage'
import CustomersPage from './pages/admin/CustomersPage'
import VesselsPage from './pages/admin/VesselsPage'
import SchedulePage from './pages/admin/SchedulePage'
import EmployeesPage from './pages/admin/EmployeesPage'
import EquipmentPage from './pages/admin/EquipmentPage'

// ==================================================
// EMPLOYEE PORTAL
// ==================================================

import EmployeeDashboard from './pages/employee/EmployeeDashboard'

// ==================================================
// CUSTOMER PORTAL
// ==================================================

import CustomerDashboard from './pages/customer/CustomerDashboard'

// ==================================================
// SHARED COMPONENTS & CONFIGURATION
// ==================================================

import PagePlaceholder from './components/ui/PagePlaceholder'

import { companyConfig } from './config/company'

// ==================================================
// UPCOMING ADMINISTRATION MODULES
// ==================================================

const adminModules = [

  {
    path: 'live-operations',
    title: 'Live Operations',
    description:
      'Monitor active jobs, employee activity and operational updates.'
  },

  {
    path: 'photos',
    title: 'Photography & Video',
    description:
      'Manage before-and-after photography, videos and vessel documentation.'
  },

  {
    path: 'timesheets',
    title: 'Timesheets',
    description:
      'Review employee working hours, job time and attendance.'
  },

  {
    path: 'payroll',
    title: 'Payroll',
    description:
      'Review payroll records and approved payroll exports.'
  },

  {
    path: 'sales',
    title: 'Sales & Commissions',
    description:
      'Manage service recommendations, sales and employee commissions.'
  },

  {
    path: 'invoices',
    title: 'Invoices',
    description:
      'Manage customer invoices, billing and payment records.'
  },

  {
    path: 'agreements',
    title: 'Agreements',
    description:
      'Manage customer agreements and electronic signatures.'
  },

  {
    path: 'procedures',
    title: 'Procedures',
    description:
      'Manage service procedures, operational checklists and safety documentation.'
  },

  {
    path: 'training',
    title: 'Training',
    description:
      'Manage employee training, assessments and certifications.'
  },

  {
    path: 'communications',
    title: 'Communications',
    description:
      'Manage internal employee communications and customer conversations.'
  },

  {
    path: 'reports',
    title: 'Reports',
    description:
      'Review company performance and operational reporting.'
  },

  {
    path: 'settings',
    title: 'Settings',
    description:
      'Manage company configuration and platform preferences.'
  }

]

// ==================================================
// LOADING SCREEN
// ==================================================

function LoadingScreen() {

  return (
    <div className="flex min-h-screen items-center justify-center bg-app-background">

      <div className="flex flex-col items-center gap-4">

        <LoaderCircle
          size={36}
          className="animate-spin text-brand-secondary"
        />

        <p className="text-sm text-app-muted">

          Loading {companyConfig.shortName}...

        </p>

      </div>

    </div>
  )

}

// ==================================================
// ACCOUNT ERROR SCREEN
// ==================================================

function AccountError({
  message
}: {
  message: string
}) {

  const navigate = useNavigate()

  const [signingOut, setSigningOut] =
    useState(false)

  const [error, setError] =
    useState('')

  async function handleSignOut() {

    if (signingOut) return

    setSigningOut(true)

    setError('')

    try {

      await signOut()

      navigate('/', {
        replace: true
      })

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to sign out.'

      )

    } finally {

      setSigningOut(false)

    }

  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-app-background p-6">

      <div className="w-full max-w-md space-y-5 rounded-xl border border-app-border bg-white p-8">

        <h1 className="text-2xl font-bold text-app-text">

          Account Unavailable

        </h1>

        <p className="text-sm text-red-700">

          {message}

        </p>

        {error && (

          <p className="text-sm text-red-700">

            {error}

          </p>

        )}

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >

          {signingOut

            ? <LoaderCircle
                size={18}
                className="animate-spin"
              />

            : <LogOut size={18} />}

          Sign Out

        </button>

      </div>

    </div>
  )

}

// ==================================================
// ROLE-BASED PORTAL PROTECTION
// ==================================================

function ProtectedPortal({
  role,
  account
}: {
  role: AccountRole
  account: AccountState
}) {

  if (account.status === 'loading') {

    return <LoadingScreen />

  }

  if (account.status === 'signed-out') {

    return (
      <Navigate
        to="/"
        replace
      />
    )

  }

  if (account.status === 'error') {

    return (
      <AccountError
        message={account.message}
      />
    )

  }

  if (account.membership.role !== role) {

    return (
      <Navigate
        to={roleRoutes[account.membership.role]}
        replace
      />
    )

  }

  return <Outlet />

}

// ==================================================
// ADMINISTRATION ROUTES
// ==================================================

type AdminRouteOptions = {

  companyId?: string

  demo?: boolean

}

function renderAdminRoutes({
  companyId,
  demo = false
}: AdminRouteOptions) {

  const pageKey = demo

    ? 'demo'

    : companyId

  return (
    <>

      {/* ADMINISTRATION OVERVIEW */}

      <Route
        index
        element={<AdminDashboard />}
      />

      {/* SCHEDULING */}

      <Route
        path="schedule"
        element={
          <SchedulePage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* JOB MANAGEMENT */}

      <Route
        path="jobs"
        element={
          <JobsPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      <Route
        path="jobs/new"
        element={
          <JobEditorPage

            companyId={companyId}

            demo={demo}

          />
        }
      />

      <Route
        path="jobs/:jobId"
        element={
          <JobDetailsPage

            companyId={companyId}

            demo={demo}

          />
        }
      />

      <Route
        path="jobs/:jobId/edit"
        element={
          <JobEditorPage

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* SERVICE CATALOG */}

      <Route
        path="services"
        element={
          <ServicesPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* EQUIPMENT MANAGEMENT */}

      <Route
        path="equipment"
        element={
          <EquipmentPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* EMPLOYEE MANAGEMENT */}

      <Route
        path="employees"
        element={
          <EmployeesPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* CUSTOMER MANAGEMENT */}

      <Route
        path="customers"
        element={
          <CustomersPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* VESSEL MANAGEMENT */}

      <Route
        path="assets"
        element={
          <VesselsPage

            key={pageKey}

            companyId={companyId}

            demo={demo}

          />
        }
      />

      {/* UPCOMING ADMINISTRATION MODULES */}

      {adminModules.map(module => (

        <Route
          key={module.path}
          path={module.path}
          element={
            <PagePlaceholder

              title={module.title}

              description={module.description}

            />
          }
        />

      ))}

      {/* ADMINISTRATION FALLBACK */}

      <Route
        path="*"
        element={
          <PagePlaceholder

            title="Page Not Found"

            description="The requested administration page could not be found."

          />
        }
      />

    </>
  )

}

// ==================================================
// APPLICATION ROOT
// ==================================================

export default function App() {

  const account = useAccount()

  const adminCompanyId =

    account.status === 'authenticated' &&

    account.membership.role === 'admin'

      ? account.membership.companyId

      : undefined

  const employeeCompanyId =

    account.status === 'authenticated' &&

    account.membership.role === 'employee'

      ? account.membership.companyId

      : undefined

  const customerCompanyId =

    account.status === 'authenticated' &&

    account.membership.role === 'customer'

      ? account.membership.companyId

      : undefined

  const accountKey =

    account.status === 'authenticated'

      ? `${account.membership.companyId}:${account.membership.userId}`

      : 'signed-out'

  return (
    <Routes>

      {/* ======================================
          LOGIN
          ====================================== */}

      <Route
        path="/"
        element={

          account.status === 'loading'

            ? <LoadingScreen />

            : account.status === 'authenticated'

              ? (
                  <Navigate

                    to={
                      roleRoutes[
                        account.membership.role
                      ]
                    }

                    replace

                  />
                )

              : account.status === 'error'

                ? (
                    <AccountError
                      message={account.message}
                    />
                  )

                : <LoginPage />

        }
      />

      {/* ======================================
          AUTHENTICATED ADMINISTRATION
          ====================================== */}

      <Route
        path="/admin"
        element={
          <ProtectedPortal

            role="admin"

            account={account}

          />
        }
      >

        <Route
          element={
            <AdminLayout
              key={accountKey}
            />
          }
        >

          {renderAdminRoutes({

            companyId: adminCompanyId

          })}

        </Route>

      </Route>

      {/* ======================================
          AUTHENTICATED EMPLOYEE PORTAL
          ====================================== */}

      <Route
        path="/employee"
        element={
          <ProtectedPortal

            role="employee"

            account={account}

          />
        }
      >

        <Route
          index
          element={
            <EmployeeDashboard

              key={accountKey}

              companyId={employeeCompanyId}

            />
          }
        />

      </Route>

      {/* ======================================
          AUTHENTICATED CUSTOMER PORTAL
          ====================================== */}

      <Route
        path="/customer"
        element={
          <ProtectedPortal

            role="customer"

            account={account}

          />
        }
      >

        <Route
          index
          element={
            <CustomerDashboard

              key={accountKey}

              companyId={customerCompanyId}

            />
          }
        />

      </Route>

      {/* ======================================
          PUBLIC ADMINISTRATION DEMO
          ====================================== */}

      <Route
        path="/demo/admin"
        element={
          <AdminLayout demo />
        }
      >

        {renderAdminRoutes({

          demo: true

        })}

      </Route>

      {/* ======================================
          PUBLIC EMPLOYEE DEMO
          ====================================== */}

      <Route
        path="/demo/employee"
        element={
          <EmployeeDashboard

            key="employee-demo"

            demo

          />
        }
      />

      {/* ======================================
          PUBLIC CUSTOMER DEMO
          ====================================== */}

      <Route
        path="/demo/customer"
        element={
          <CustomerDashboard

            key="customer-demo"

            demo

          />
        }
      />

      {/* ======================================
          APPLICATION FALLBACK
          ====================================== */}

      <Route
        path="*"
        element={
          <Navigate

            to="/"

            replace

          />
        }
      />

    </Routes>
  )

}
