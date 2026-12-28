import { useState } from 'react'

import {
  CalendarDays,
  PackageCheck
} from 'lucide-react'

import ScheduleCalendar from './ScheduleCalendar'

import DailyPreparation from '../../components/admin/DailyPreparation'

// ============================================================
// TYPES
// ============================================================

type Props = {
  companyId?: string
  demo?: boolean
}

type ScheduleTab =
  'Calendar' |
  'Daily Preparation'

// ============================================================
// STYLING
// ============================================================

const tabClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition'

const selectedClass =
  `${tabClass} bg-brand-primary text-white`

const unselectedClass =
  `${tabClass} border border-app-border bg-white text-app-text hover:bg-app-background`

// ============================================================
// MAIN SCHEDULE PAGE
// ============================================================

export default function SchedulePage({
  companyId,
  demo = false
}: Props) {

  const [tab, setTab] =
    useState<ScheduleTab>('Calendar')

  return (

    <div className="space-y-5">

      {/* SCHEDULE NAVIGATION */}

      <nav
        aria-label="Schedule views"
        className="flex flex-wrap gap-2"
      >

        <button
          type="button"
          aria-pressed={tab === 'Calendar'}
          onClick={() => setTab('Calendar')}
          className={
            tab === 'Calendar'
              ? selectedClass
              : unselectedClass
          }
        >

          <CalendarDays size={19} />

          Calendar

        </button>

        <button
          type="button"
          aria-pressed={
            tab === 'Daily Preparation'
          }
          onClick={() =>
            setTab('Daily Preparation')
          }
          className={
            tab === 'Daily Preparation'
              ? selectedClass
              : unselectedClass
          }
        >

          <PackageCheck size={19} />

          Daily Preparation

        </button>

      </nav>

      {/* PRESERVE CALENDAR STATE */}

      <div
        hidden={tab !== 'Calendar'}
      >

        <ScheduleCalendar
          companyId={companyId}
          demo={demo}
        />

      </div>

      {/* DAILY CREW PREPARATION */}

      {tab === 'Daily Preparation' && (

        <DailyPreparation
          companyId={companyId}
          demo={demo}
        />

      )}

    </div>

  )

}