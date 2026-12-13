
import { NavLink } from 'react-router'

import {
  LayoutDashboard,
  Activity,
  CalendarDays,
  ClipboardList,
  Tags,
  Users,
  UserRound,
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
  Settings
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import logo from '../../assets/branding/fbd-logo.png'
import { companyConfig } from '../../config/company'

type AdminSidebarProps = {
  demo?: boolean
  onNavigate?: () => void
}

type NavigationItem = {
  label: string
  path: string
  icon: LucideIcon
}

type NavigationGroup = {
  title: string
  items: NavigationItem[]
}

const navigation: NavigationGroup[] = [
  {
    title: 'Operations',
    items: [
      {
        label: 'Overview',
        path: '',
        icon: LayoutDashboard
      },
      {
        label: 'Live Operations',
        path: '/live-operations',
        icon: Activity
      },
      {
        label: 'Schedule',
        path: '/schedule',
        icon: CalendarDays
      },
      {
        label: 'Jobs',
        path: '/jobs',
        icon: ClipboardList
      },
      {
        label: 'Services & Pricing',
        path: '/services',
        icon: Tags
      }
    ]
  },
  {
    title: 'People & Customers',
    items: [
      {
        label: 'Employees',
        path: '/employees',
        icon: Users
      },
      {
        label: 'Customers',
        path: '/customers',
        icon: UserRound
      },
      {
        label: companyConfig.terminology.assets,
        path: '/assets',
        icon: Ship
      }
    ]
  },
  {
    title: 'Field Management',
    items: [
      {
        label: 'Photography',
        path: '/photos',
        icon: Camera
      },
      {
        label: 'Equipment',
        path: '/equipment',
        icon: Wrench
      }
    ]
  },
  {
    title: 'Finances',
    items: [
      {
        label: 'Timesheets',
        path: '/timesheets',
        icon: Clock
      },
      {
        label: 'Payroll',
        path: '/payroll',
        icon: Wallet
      },
      {
        label: 'Sales & Commissions',
        path: '/sales',
        icon: TrendingUp
      },
      {
        label: 'Invoices',
        path: '/invoices',
        icon: Receipt
      }
    ]
  },
  {
    title: 'Documentation',
    items: [
      {
        label: 'Agreements',
        path: '/agreements',
        icon: FileText
      },
      {
        label: 'Procedures',
        path: '/procedures',
        icon: BookOpen
      },
      {
        label: 'Training',
        path: '/training',
        icon: GraduationCap
      }
    ]
  },
  {
    title: 'Management',
    items: [
      {
        label: 'Communications',
        path: '/communications',
        icon: MessageSquare
      },
      {
        label: 'Reports',
        path: '/reports',
        icon: BarChart3
      },
      {
        label: 'Settings',
        path: '/settings',
        icon: Settings
      }
    ]
  }
]

export default function AdminSidebar({
  demo = false,
  onNavigate
}: AdminSidebarProps) {

  const basePath = demo
    ? '/demo/admin'
    : '/admin'

  return (
    <aside className="flex h-full min-h-0 w-64 shrink-0 flex-col bg-brand-primary text-white">

      {/* Company Branding */}

      <div className="shrink-0 border-b border-white/10 px-5 py-5">

        <NavLink
          to={basePath}
          end
          onClick={onNavigate}
          className="block"
        >

          <div className="rounded-lg bg-white p-3">

            <img
              src={logo}
              alt={companyConfig.shortName}
              className="mx-auto max-h-16 w-full object-contain"
            />

          </div>

          <p className="mt-4 text-sm font-semibold text-white">
            {companyConfig.shortName}
          </p>

          <p className="mt-1 text-xs text-white/60">
            Administration Portal
          </p>

        </NavLink>

        {demo && (
          <div className="mt-3 rounded-md bg-white/10 px-3 py-2 text-xs font-medium text-cyan-200">
            Demonstration Mode
          </div>
        )}

      </div>

      {/* Main Navigation */}

      <nav
        aria-label="Administration navigation"
        className="min-h-0 flex-1 overflow-y-auto px-3 py-5"
      >

        <div className="space-y-6">

          {navigation.map(group => (

            <section key={group.title}>

              <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-white/45">
                {group.title}
              </h2>

              <div className="space-y-1">

                {group.items.map(item => (

                  <NavLink
                    key={item.path}
                    to={`${basePath}${item.path}`}
                    end={item.path === ''}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-brand-secondary text-white'
                          : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >

                    <item.icon
                      size={19}
                      className="shrink-0"
                    />

                    <span>{item.label}</span>

                  </NavLink>

                ))}

              </div>

            </section>

          ))}

        </div>

      </nav>

      {/* Sidebar Footer */}

      <div className="shrink-0 border-t border-white/10 px-5 py-4">

        <p className="text-xs font-medium text-white/70">
          Detail Platform
        </p>

        <p className="mt-1 text-[11px] text-white/40">
          Company Operations System
        </p>

      </div>

    </aside>
  )
}
