
import { Link } from 'react-router'

import {
  CalendarDays,
  Users,
  CircleCheck,
  DollarSign,
  ChevronRight,
  Camera,
  TrendingUp,
  ClipboardList,
  MapPin,
  Wrench,
  ArrowUpRight,
} from 'lucide-react'

import StatCard from '../../components/ui/StatCard'
import { companyConfig } from '../../config/company'

// ==========================================
// DEMONSTRATION STATISTICS
// ==========================================

const statistics = [
  {
    title: "Today's scheduled jobs",
    value: 18,
    description: '7 completed, 6 active, 5 upcoming',
    icon: CalendarDays,
  },
  {
    title: 'Employees clocked in',
    value: '14 / 16',
    description: '2 employees off duty',
    icon: Users,
  },
  {
    title: 'Completed jobs',
    value: '7 / 18',
    description: "39% of today's schedule",
    icon: CircleCheck,
  },
  {
    title: 'Completed service value',
    value: '$4,850',
    description: '$625 in approved upsells',
    icon: DollarSign,
  },
]

// ==========================================
// DEMONSTRATION SCHEDULE
// ==========================================

const scheduledJobs = [
  {
    id: 'FBD-1047',
    time: '8:00 AM',
    asset: "60' Motor Yacht",
    service: 'Full Detail',
    crew: 'Crew A',
    location: 'Halifax Harbor Marina',
    status: 'Completed',
  },
  {
    id: 'FBD-1048',
    time: '10:30 AM',
    asset: "32' Center Console",
    service: 'Maintenance Wash',
    crew: 'Crew B',
    location: 'Daytona Beach',
    status: 'In progress',
  },
  {
    id: 'FBD-1049',
    time: '11:00 AM',
    asset: "42' Sportfish",
    service: 'Compound & Wax',
    crew: 'Crew C',
    location: 'New Smyrna Beach',
    status: 'En route',
  },
  {
    id: 'FBD-1050',
    time: '1:00 PM',
    asset: "28' Bay Boat",
    service: 'Maintenance Wash',
    crew: 'Crew D',
    location: 'Ormond Beach',
    status: 'Scheduled',
  },
]

const statusStyles: Record<string, string> = {
  Completed: 'bg-green-50 text-green-700',
  'In progress': 'bg-blue-50 text-blue-700',
  'En route': 'bg-amber-50 text-amber-700',
  Scheduled: 'bg-slate-100 text-slate-600',
}

// ==========================================
// DEMONSTRATION WEEKLY SERVICE VALUE
// ==========================================

const weeklyRevenue = [
  { day: 'Mon', value: 3650 },
  { day: 'Tue', value: 4950 },
  { day: 'Wed', value: 3400 },
  { day: 'Thu', value: 5500 },
  { day: 'Fri', value: 4400 },
  { day: 'Sat', value: 2850 },
  { day: 'Sun', value: 3700 },
]

const weeklyTotal = weeklyRevenue.reduce(
  (total, day) => total + day.value,
  0
)

const chartMaximum = 6000

const currencyFormatter = new Intl.NumberFormat(
  'en-US',
  {
    style: 'currency',
    currency: companyConfig.settings.currency,
    maximumFractionDigits: 0,
  }
)

// ==========================================
// DEMONSTRATION ACTIVITY
// ==========================================

const recentActivity = [
  {
    id: 1,
    title: 'Full detail completed',
    description: "60' Motor Yacht | Crew A",
    time: '5 min ago',
    icon: CircleCheck,
    color: 'bg-green-50 text-green-600',
  },
  {
    id: 2,
    title: 'Before photographs uploaded',
    description: "32' Center Console | Crew B",
    time: '12 min ago',
    icon: Camera,
    color: 'bg-blue-50 text-blue-600',
  },
  {
    id: 3,
    title: 'Additional service approved',
    description: '$500 service | $125 commission',
    time: '25 min ago',
    icon: TrendingUp,
    color: 'bg-green-50 text-green-600',
  },
  {
    id: 4,
    title: 'Crew dispatched',
    description: 'Crew C | New Smyrna Beach',
    time: '32 min ago',
    icon: MapPin,
    color: 'bg-amber-50 text-amber-600',
  },
  {
    id: 5,
    title: 'Equipment assignment updated',
    description: 'Buffer L | Employee #33',
    time: '48 min ago',
    icon: Wrench,
    color: 'bg-slate-100 text-slate-600',
  },
]

// ==========================================
// QUICK ACTIONS
// ==========================================

const quickActions = [
  {
    title: 'Manage jobs',
    description: 'Create and assign services',
    path: 'jobs',
    icon: ClipboardList,
  },
  {
    title: 'View schedule',
    description: 'Appointments and crews',
    path: 'schedule',
    icon: CalendarDays,
  },
  {
    title: 'Manage employees',
    description: 'Workforce and assignments',
    path: 'employees',
    icon: Users,
  },
  {
    title: 'View equipment',
    description: 'Inventory and accountability',
    path: 'equipment',
    icon: Wrench,
  },
]

// ==========================================
// ADMINISTRATION DASHBOARD
// ==========================================

export default function AdminDashboard() {
  return (
    <section className="space-y-6">

      {/* Dashboard introduction */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h2 className="text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl">
            Operations overview
          </h2>

          <p className="mt-2 text-sm text-app-muted">
            Here's what's happening across your business.
          </p>

        </div>

        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
          Sample data
        </span>

      </div>

      {/* Key performance indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">

        {statistics.map((statistic) => (
          <StatCard
            key={statistic.title}
            {...statistic}
          />
        ))}

      </div>

      {/* Weekly service value and activity */}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">

        {/* Weekly chart */}

        <div className="rounded-xl border border-app-border bg-white p-5 shadow-sm xl:col-span-3">

          <div className="flex items-center justify-between gap-3">

            <h3 className="font-semibold text-brand-primary">
              Weekly service value
            </h3>

            <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs text-app-muted">
              Sample week
            </span>

          </div>

          <p className="mt-4 text-3xl font-bold text-brand-primary">
            {currencyFormatter.format(weeklyTotal)}
          </p>

          <p className="mt-1 text-xs text-app-muted">
            Completed services for the week
          </p>

          <div className="mt-8 flex gap-3">

            {/* Chart axis */}

            <div className="flex h-48 shrink-0 flex-col justify-between pb-1 text-[10px] text-app-muted">

              <span>$6k</span>
              <span>$4k</span>
              <span>$2k</span>
              <span>$0</span>

            </div>

            {/* Chart columns */}

            <div className="grid min-w-0 flex-1 grid-cols-7 gap-2 sm:gap-4">

              {weeklyRevenue.map((day) => (
                <div
                  key={day.day}
                  className="flex min-w-0 flex-col items-center"
                >

                  <div className="flex h-48 w-full items-end">

                    <div
                      title={`${day.day}: ${currencyFormatter.format(day.value)}`}
                      aria-label={`${day.day}: ${currencyFormatter.format(day.value)}`}
                      className="mx-auto w-full max-w-12 rounded-t-md bg-brand-secondary/70 transition-colors hover:bg-brand-secondary"
                      style={{
                        height: `${day.value / chartMaximum * 100}%`,
                      }}
                    />

                  </div>

                  <span className="mt-3 text-[10px] text-app-muted sm:text-xs">
                    {day.day}
                  </span>

                </div>
              ))}

            </div>

          </div>

        </div>

        {/* Recent activity */}

        <div className="rounded-xl border border-app-border bg-white p-5 shadow-sm xl:col-span-2">

          <h3 className="font-semibold text-brand-primary">
            Recent activity
          </h3>

          <div className="mt-5 divide-y divide-app-border">

            {recentActivity.map((activity) => {
              const Icon = activity.icon

              return (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 py-3 first:pt-0"
                >

                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${activity.color}`}>
                    <Icon size={18} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="text-sm font-medium text-app-text">
                      {activity.title}
                    </p>

                    <p className="mt-1 text-xs text-app-muted">
                      {activity.description}
                    </p>

                  </div>

                  <span className="shrink-0 text-[10px] text-app-muted">
                    {activity.time}
                  </span>

                </div>
              )
            })}

          </div>

        </div>

      </div>

      {/* Today's schedule */}

      <div className="overflow-hidden rounded-xl border border-app-border bg-white shadow-sm">

        <div className="flex items-center justify-between gap-3 p-5">

          <div>

            <h3 className="font-semibold text-brand-primary">
              Today's schedule
            </h3>

            <p className="mt-1 text-xs text-app-muted">
              Showing 4 of 18 sample appointments
            </p>

          </div>

          <Link
            to="schedule"
            className="flex items-center gap-1 text-xs font-semibold text-brand-secondary hover:underline sm:text-sm"
          >
            View schedule
            <ChevronRight size={16} />
          </Link>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-180 text-left">

            <thead className="border-y border-app-border bg-slate-50">

              <tr>

                {[
                  'Time',
                  companyConfig.terminology.asset,
                  'Service',
                  'Assigned crew',
                  'Location',
                  'Status',
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-3 text-xs font-semibold text-app-muted"
                  >
                    {heading}
                  </th>
                ))}

              </tr>

            </thead>

            <tbody className="divide-y divide-app-border">

              {scheduledJobs.map((job) => (
                <tr
                  key={job.id}
                  className="transition-colors hover:bg-slate-50"
                >

                  <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-app-text">
                    {job.time}
                  </td>

                  <td className="px-5 py-4">

                    <p className="whitespace-nowrap text-sm font-semibold text-brand-primary">
                      {job.asset}
                    </p>

                    <p className="mt-1 text-xs text-app-muted">
                      {job.id}
                    </p>

                  </td>

                  <td className="px-5 py-4 text-sm text-app-text">
                    {job.service}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm text-app-text">
                    {job.crew}
                  </td>

                  <td className="px-5 py-4 text-sm text-app-muted">
                    {job.location}
                  </td>

                  <td className="px-5 py-4">

                    <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusStyles[job.status]}`}>
                      {job.status}
                    </span>

                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

      </div>

      {/* Quick actions */}

      <div>

        <h3 className="mb-4 font-semibold text-brand-primary">
          Quick actions
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">

          {quickActions.map((action) => {
            const Icon = action.icon

            return (
              <Link
                key={action.path}
                to={action.path}
                className="group rounded-xl border border-app-border bg-white p-4 shadow-sm transition-colors hover:border-brand-secondary"
              >

                <div className="flex items-center justify-between gap-3">

                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-secondary/10 text-brand-secondary">

                    <Icon size={21} />

                  </div>

                  <ArrowUpRight
                    size={17}
                    className="text-app-muted group-hover:text-brand-secondary"
                  />

                </div>

                <p className="mt-4 text-sm font-semibold text-brand-primary">
                  {action.title}
                </p>

                <p className="mt-1 text-xs text-app-muted">
                  {action.description}
                </p>

              </Link>
            )
          })}

        </div>

      </div>

    </section>
  )
}
