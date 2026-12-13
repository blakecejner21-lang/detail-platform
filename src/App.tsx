
import { useState } from 'react'

import {
  Routes,
  Route,
  Link,
  Navigate,
  Outlet,
  useNavigate
} from 'react-router'

import {
  ArrowLeft,
  LogOut,
  LoaderCircle
} from 'lucide-react'

import LoginPage from './pages/auth/LoginPage'

import AdminDashboard from './pages/admin/AdminDashboard'
import JobsPage from './pages/admin/JobsPage'
import JobDetailsPage from './pages/admin/JobDetailsPage'
import JobEditorPage from './pages/admin/JobEditorPage'
import ServicesPage from './pages/admin/ServicesPage'
import CustomersPage from './pages/admin/CustomersPage'
import VesselsPage from './pages/admin/VesselsPage'

import Button from './components/ui/Button'
import PagePlaceholder from './components/ui/PagePlaceholder'

import AdminLayout from './layouts/AdminLayout'

import { useAccount } from './hooks/useAccount'
import type { AccountState } from './hooks/useAccount'

import {
  signOut,
  roleRoutes
} from './services/authService'

import type { AccountRole } from './services/authService'

import { companyConfig } from './config/company'

const portalTitles: Record<AccountRole, string> = {
  admin: 'Administration Portal',
  employee: 'Employee Portal',
  customer: 'Customer Portal'
}

const adminModules = [
  {
    path: 'live-operations',
    title: 'Live Operations',
    description: 'Monitor active jobs, employee activity and operational alerts.'
  },
  {
    path: 'schedule',
    title: 'Schedule',
    description: 'Manage appointments, assignments and company scheduling.'
  },
  {
    path: 'employees',
    title: 'Employees',
    description: 'Manage employees, performance and qualifications.'
  },
  {
    path: 'photos',
    title: 'Photography & Video',
    description: 'Review service photography and video documentation.'
  },
  {
    path: 'equipment',
    title: 'Equipment',
    description: 'Manage equipment inventory, checkouts and maintenance.'
  },
  {
    path: 'timesheets',
    title: 'Timesheets',
    description: 'Review employee work hours and job timekeeping.'
  },
  {
    path: 'payroll',
    title: 'Payroll',
    description: 'Manage payroll records and approved compensation.'
  },
  {
    path: 'sales',
    title: 'Sales & Commissions',
    description: 'Manage upsells, sales activity and employee commissions.'
  },
  {
    path: 'invoices',
    title: 'Invoices',
    description: 'Manage customer invoices and payment records.'
  },
  {
    path: 'agreements',
    title: 'Agreements',
    description: 'Manage customer agreements and electronic signatures.'
  },
  {
    path: 'procedures',
    title: 'Procedures',
    description: 'Manage standard operating procedures and safety documentation.'
  },
  {
    path: 'training',
    title: 'Training',
    description: 'Manage employee training and certifications.'
  },
  {
    path: 'communications',
    title: 'Communications',
    description: 'Manage customer and employee communications.'
  },
  {
    path: 'reports',
    title: 'Reports',
    description: 'Review company performance and operational analytics.'
  },
  {
    path: 'settings',
    title: 'Settings',
    description: 'Manage company preferences and platform settings.'
  }
]

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app-background">

      <div className="flex flex-col items-center gap-4">

        <LoaderCircle
          size={36}
          className="animate-spin text-brand-secondary"
        />

        <p className="text-sm font-medium text-app-muted">
          Loading {companyConfig.shortName}...
        </p>

      </div>

    </div>
  )
}

type PortalPlaceholderProps = {
  role: AccountRole
  demo?: boolean
}

function PortalPlaceholder({
  role,
  demo = false
}: PortalPlaceholderProps) {

  const navigate = useNavigate()

  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  async function handleSignOut() {

    setSigningOut(true)
    setError('')

    try {

      await signOut()
      navigate('/', { replace: true })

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
    <div className="min-h-screen bg-app-background">

      <header className="border-b border-app-border bg-white">

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">

          <div>

            <p className="text-sm font-medium text-brand-secondary">
              {companyConfig.shortName}
            </p>

            <h1 className="text-lg font-bold text-app-text">
              {portalTitles[role]}
            </h1>

          </div>

          {demo ? (

            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
            >
              <ArrowLeft size={17} />
              Return to Login
            </Link>

          ) : (

            <Button
              variant="outline"
              onClick={handleSignOut}
              disabled={signingOut}
            >

              {signingOut
                ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                )
                : <LogOut size={17} />}

              {signingOut ? 'Signing out...' : 'Sign Out'}

            </Button>

          )}

        </div>

      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">

        {demo && (

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            You are viewing a demonstration portal.
            No live company records are accessible.
          </div>

        )}

        {error && (

          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>

        )}

        <PagePlaceholder
          title={portalTitles[role]}
          description="This portal is currently under development."
        />

      </main>

    </div>
  )
}

type ProtectedPortalProps = {
  role: AccountRole
  account: AccountState
}

function ProtectedPortal({
  role,
  account
}: ProtectedPortalProps) {

  if (account.status === 'loading') {
    return <LoadingScreen />
  }

  if (account.status === 'signed-out') {
    return <Navigate to="/" replace />
  }

  if (account.status === 'error') {

    return (
      <div className="flex min-h-screen items-center justify-center bg-app-background p-6">

        <div className="w-full max-w-md rounded-xl border border-app-border bg-white p-8">

          <h1 className="text-xl font-bold text-app-text">
            Unable to Access Portal
          </h1>

          <p className="mt-3 text-sm text-app-muted">
            {account.message}
          </p>

          <Button
            className="mt-6"
            fullWidth
            onClick={async () => {
              await signOut()
            }}
          >
            Return to Login
          </Button>

        </div>

      </div>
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

type AdminRouteOptions = {
  demo?: boolean
  companyId?: string
}

function renderAdminRoutes({
  demo = false,
  companyId
}: AdminRouteOptions) {

  return (
    <>

      {/* Administration Dashboard */}

      <Route
        index
        element={<AdminDashboard />}
      />

      {/* Jobs */}

      <Route
        path="jobs"
        element={
          <JobsPage
            key={demo ? 'demo' : companyId}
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

      {/* Services & Pricing */}

      <Route
        path="services"
        element={
          <ServicesPage
            key={demo ? 'demo' : companyId}
            companyId={companyId}
            demo={demo}
          />
        }
      />

      {/* Customer Management */}

      <Route
        path="customers"
        element={
          <CustomersPage
            key={demo ? 'demo' : companyId}
            companyId={companyId}
            demo={demo}
          />
        }
      />

      {/* Vessel Management */}

      <Route
        path="assets"
        element={
          <VesselsPage
            key={demo ? 'demo' : companyId}
            companyId={companyId}
            demo={demo}
          />
        }
      />

      {/* Remaining Administration Modules */}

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

      <Route
        path="*"
        element={
          <PagePlaceholder
            title="Page Not Found"
            description="The requested page could not be located."
          />
        }
      />

    </>
  )
}

export default function App() {

  const account = useAccount()

  const adminCompanyId =
    account.status === 'authenticated' &&
    account.membership.role === 'admin'
      ? account.membership.companyId
      : undefined

  return (
    <Routes>

      {/* Login */}

      <Route
        path="/"
        element={
          account.status === 'loading'
            ? <LoadingScreen />
            : account.status === 'authenticated'
              ? (
                <Navigate
                  to={roleRoutes[account.membership.role]}
                  replace
                />
              )
              : account.status === 'error'
                ? (
                  <ProtectedPortal
                    role="admin"
                    account={account}
                  />
                )
                : <LoginPage />
        }
      />

      {/* Authenticated Administration Portal */}

      <Route
        path="/admin"
        element={
          <ProtectedPortal
            role="admin"
            account={account}
          />
        }
      >

        <Route element={<AdminLayout />}>

          {renderAdminRoutes({
            companyId: adminCompanyId
          })}

        </Route>

      </Route>

      {/* Authenticated Employee Portal */}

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
            <PortalPlaceholder role="employee" />
          }
        />

      </Route>

      {/* Authenticated Customer Portal */}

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
            <PortalPlaceholder role="customer" />
          }
        />

      </Route>

      {/* Administration Demonstration */}

      <Route
        path="/demo/admin"
        element={<AdminLayout demo />}
      >

        {renderAdminRoutes({
          demo: true
        })}

      </Route>

      {/* Employee Demonstration */}

      <Route
        path="/demo/employee"
        element={
          <PortalPlaceholder
            role="employee"
            demo
          />
        }
      />

      {/* Customer Demonstration */}

      <Route
        path="/demo/customer"
        element={
          <PortalPlaceholder
            role="customer"
            demo
          />
        }
      />

      {/* Fallback */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  )
}
