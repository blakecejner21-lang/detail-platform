
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { X } from 'lucide-react'

import AdminSidebar from '../components/admin/AdminSidebar'
import AdminHeader from '../components/admin/AdminHeader'
import { companyConfig } from '../config/company'

// ==========================================
// LAYOUT TYPES
// ==========================================

type AdminLayoutProps = {
  demo?: boolean
}

// ==========================================
// PAGE TITLES
// ==========================================

const pageTitles: Record<string, string> = {
  '': 'Overview',
  'live-operations': 'Live Operations',
  schedule: 'Schedule',
  jobs: 'Jobs',
  employees: 'Employees',
  customers: 'Customers',
  assets: companyConfig.terminology.assets,
  photos: 'Photography',
  equipment: 'Equipment',
  timesheets: 'Timesheets',
  payroll: 'Payroll',
  sales: 'Sales & Commissions',
  invoices: 'Invoices',
  agreements: 'Agreements',
  procedures: 'Procedures',
  training: 'Training',
  communications: 'Communications',
  reports: 'Reports',
  settings: 'Settings',
}

// ==========================================
// ADMINISTRATION LAYOUT
// ==========================================

export default function AdminLayout({
  demo = false,
}: AdminLayoutProps) {
  const location = useLocation()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const basePath = demo ? '/demo/admin' : '/admin'

  const currentPage = location.pathname
    .slice(basePath.length)
    .split('/')
    .filter(Boolean)[0] ?? ''

  const pageTitle = pageTitles[currentPage] ?? 'Administration'

  // Close mobile navigation when Escape is pressed.

  useEffect(() => {
    if (!mobileMenuOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileMenuOpen])

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-app-background">

      {/* ==========================================
          DESKTOP SIDEBAR
          ========================================== */}

      <div className="hidden shrink-0 lg:block">

        <AdminSidebar demo={demo} />

      </div>

      {/* ==========================================
          MOBILE NAVIGATION DRAWER
          ========================================== */}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">

          {/* Dark background overlay */}

          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          {/* Mobile sidebar */}

          <div className="relative z-10 h-full w-64 shadow-2xl">

            <AdminSidebar
              demo={demo}
              onNavigate={() => setMobileMenuOpen(false)}
            />

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute left-full top-3 ml-2 flex h-10 w-10 items-center justify-center rounded-lg bg-white text-brand-primary shadow-lg"
            >

              <X size={22} />

            </button>

          </div>

        </div>
      )}

      {/* ==========================================
          MAIN APPLICATION AREA
          ========================================== */}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">

        {/* Persistent administration header */}

        <AdminHeader
          title={pageTitle}
          demo={demo}
          onMenuClick={() => setMobileMenuOpen(true)}
        />

        {/* ==========================================
            PAGE CONTENT
            ========================================== */}

        <main
          id="admin-content"
          className="min-h-0 flex-1 overflow-y-auto"
        >

          <div className="mx-auto w-full max-w-400 p-4 sm:p-6 xl:p-8">

            <Outlet />

          </div>

        </main>

      </div>

    </div>
  )
}
