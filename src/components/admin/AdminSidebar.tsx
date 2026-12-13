
import { NavLink } from 'react-router'

import {
  LayoutDashboard,
  MapPin,
  CalendarDays,
  ClipboardList,
  Users,
  Contact,
  Ship,
  Camera,
  Wrench,
  Clock,
  Wallet,
  TrendingUp,
  Receipt,
  FileText,
  BookOpen,
  GraduationCap,
  MessageSquare,
  BarChart3,
  Settings,
  ChevronRight,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { companyConfig } from '../../config/company'
import companyLogo from '../../assets/branding/fbd-logo.png'

// ==========================================
// SIDEBAR TYPES
// ==========================================

type NavigationItem = {
  label: string
  path: string
  icon: LucideIcon
}

type NavigationGroup = {
  title: string
  items: NavigationItem[]
}

type AdminSidebarProps = {
  demo?: boolean
  onNavigate?: () => void
}

// ==========================================
// NAVIGATION CONFIGURATION
// ==========================================

const navigationGroups: NavigationGroup[] = [
  {
    title: 'Operations',
    items: [
      {
        label: 'Overview',
        path: '',
        icon: LayoutDashboard,
      },
      {
        label: 'Live Operations',
        path: '/live-operations',
        icon: MapPin,
      },
      {
        label: 'Schedule',
        path: '/schedule',
        icon: CalendarDays,
      },
      {
        label: 'Jobs',
        path: '/jobs',
        icon: ClipboardList,
      },
    ],
  },
  {
    title: 'Management',
    items: [
      {
        label: 'Employees',
        path: '/employees',
        icon: Users,
      },
      {
        label: 'Customers',
        path: '/customers',
        icon: Contact,
      },
      {
        label: companyConfig.terminology.assets,
        path: '/assets',
        icon: Ship,
      },
      {
        label: 'Photography',
        path: '/photos',
        icon: Camera,
      },
      {
        label: 'Equipment',
        path: '/equipment',
        icon: Wrench,
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        label: 'Timesheets',
        path: '/timesheets',
        icon: Clock,
      },
      {
        label: 'Payroll',
        path: '/payroll',
        icon: Wallet,
      },
      {
        label: 'Sales & Commissions',
        path: '/sales',
        icon: TrendingUp,
      },
      {
        label: 'Invoices',
        path: '/invoices',
        icon: Receipt,
      },
      {
        label: 'Agreements',
        path: '/agreements',
        icon: FileText,
      },
    ],
  },
  {
    title: 'Resources',
    items: [
      {
        label: 'Procedures',
        path: '/procedures',
        icon: BookOpen,
      },
      {
        label: 'Training',
        path: '/training',
        icon: GraduationCap,
      },
      {
        label: 'Communications',
        path: '/communications',
        icon: MessageSquare,
      },
      {
        label: 'Reports',
        path: '/reports',
        icon: BarChart3,
      },
      {
        label: 'Settings',
        path: '/settings',
        icon: Settings,
      },
    ],
  },
]

// ==========================================
// ADMINISTRATION SIDEBAR
// ==========================================

export default function AdminSidebar({
  demo = false,
  onNavigate,
}: AdminSidebarProps) {
  const basePath = demo ? '/demo/admin' : '/admin'

  return (
    <aside
      className="
        flex h-dvh w-64 shrink-0 flex-col
        bg-brand-primary text-white
      "
    >

      {/* ==========================================
          COMPANY BRANDING
          ========================================== */}

      <div className="shrink-0 border-b border-white/10 px-5 py-5">

        <div className="rounded-xl bg-white p-3">

          <img
            src={companyLogo}
            alt={companyConfig.name}
            className="mx-auto max-h-20 w-full object-contain"
          />

        </div>

        <div className="mt-4">

          <p className="text-sm font-semibold text-white">
            Administration
          </p>

          <p className="mt-1 text-xs text-slate-300">
            Business Operations Platform
          </p>

        </div>

        {demo && (
          <div className="mt-3 rounded-md border border-amber-400/20 bg-amber-400/10 px-3 py-2">

            <p className="text-xs font-medium text-amber-300">
              Demonstration mode
            </p>

          </div>
        )}

      </div>

      {/* ==========================================
          MAIN NAVIGATION
          ========================================== */}

      <nav
        aria-label="Administration navigation"
        className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >

        {navigationGroups.map((group) => (
          <div key={group.title}>

            {/* Section title */}

            <p
              className="
                mb-2 px-3 text-[10px] font-semibold
                uppercase tracking-[0.15em] text-slate-400
              "
            >
              {group.title}
            </p>

            {/* Section navigation */}

            <div className="space-y-1">

              {group.items.map((item) => {
                const Icon = item.icon

                return (
                  <NavLink
                    key={item.path}
                    to={`${basePath}${item.path}`}
                    end={item.path === ''}
                    onClick={onNavigate}
                    className={({ isActive }) => `
                      group flex min-h-10 items-center gap-3
                      rounded-lg px-3 py-2.5 text-sm
                      transition-colors
                      focus-visible:outline-2
                      focus-visible:outline-cyan-300
                      ${
                        isActive
                          ? 'bg-brand-secondary font-semibold text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }
                    `}
                  >

                    {({ isActive }) => (
                      <>
                        <Icon
                          size={18}
                          strokeWidth={1.8}
                          className="shrink-0"
                        />

                        <span className="min-w-0 flex-1">
                          {item.label}
                        </span>

                        {isActive && (
                          <ChevronRight
                            size={15}
                            className="shrink-0"
                          />
                        )}
                      </>
                    )}

                  </NavLink>
                )
              })}

            </div>

          </div>
        ))}

      </nav>

      {/* ==========================================
          PLATFORM FOOTER
          ========================================== */}

      <footer className="shrink-0 border-t border-white/10 px-5 py-4">

        <div className="flex items-center gap-2">

          <span className="h-2 w-2 rounded-full bg-cyan-400" />

          <p className="text-xs text-slate-300">
            Prototype environment
          </p>

        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          Powered by Detail Platform
        </p>

        <p className="mt-1 text-[10px] text-slate-500">
          Version 0.1.0
        </p>

      </footer>

    </aside>
  )
}
