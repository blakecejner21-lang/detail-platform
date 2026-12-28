import { useEffect, useState } from 'react'

import {
  ArrowRight,
  RefreshCw,
  Wrench,
  Warehouse,
  Users,
  Package
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

// ==========================================
// 49.8K EQUIPMENT OVERVIEW
// ==========================================

type Props<T extends string> = {
  companyId?: string
  demo?: boolean
  tabs: readonly {
    name: T
    available: boolean
  }[]
  onNavigate: (tab: T) => void
}

// ==========================================
// DATABASE RESPONSE
// ==========================================

const fields = [
  'active',
  'available',
  'held',
  'ready',
  'blocked',
  'retired',
  'pending',
  'approved',
  'maintenance',
  'transfers',
  'purchases',
  'repairs',
  'replacement',
  'missingPrices',
  'missingEstimates'
] as const

type Summary = Record<
  typeof fields[number],
  number
> & {
  companyId: string
  asOf: string

  recent: {
    id: string
    tool: string
    asset_code: string
    movement_type: string
    origin: string
    destination: string
    performed_at: string
  }[]
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-5'

const link =
  'font-semibold text-brand-primary hover:underline'

// ==========================================
// FINANCIAL FORMATTING
// ==========================================

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
})

// ==========================================
// DATE FORMATTING
// ==========================================

const date = new Intl.DateTimeFormat('en-US', {
  timeZone: companyConfig.settings.timezone,
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short'
})

// ==========================================
// MOVEMENT LABELS
// ==========================================

const movements: Record<string, string> = {
  initial_assignment: 'Initial assignment',
  admin_relocation: 'Admin relocation',
  custody_correction: 'Custody correction',
  employee_checkout: 'Checkout',
  employee_return: 'Return',
  employee_transfer: 'Transfer'
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EquipmentOverview<
  T extends string
>({
  companyId,
  demo,
  tabs,
  onNavigate
}: Props<T>) {

  const [data, setData] =
    useState<Summary | null>(null)

  const [error, setError] =
    useState('')

  const [revision, refresh] =
    useState(0)

  // ========================================
  // LOAD DASHBOARD INFORMATION
  // ========================================

  useEffect(() => {

    if (!companyId || demo) return

    let live = true

    let loading = false

    async function load() {

      if (loading || document.hidden) return

      loading = true

      try {

        const result = await supabase.rpc(
          'equipment_overview_048',
          {
            p_company_id: companyId
          }
        )

        if (result.error) {
          throw new Error(result.error.message)
        }

        const d = result.data as Summary

        // Validate company and database response.

        if (
          !d ||
          d.companyId !== companyId ||
          !Number.isFinite(Date.parse(d.asOf)) ||
          fields.some(
            k => !Number.isFinite(d[k])
          ) ||
          !Array.isArray(d.recent) ||
          d.recent.some(
            m =>
              !m?.id ||
              !Number.isFinite(
                Date.parse(m.performed_at)
              )
          )
        ) {
          throw new Error(
            'Unable to verify equipment totals.'
          )
        }

        if (live) {
          setData(d)
          setError('')
        }

      } catch (e) {

        if (live) {

          setData(null)

          setError(
            e instanceof Error
              ? e.message
              : 'Unable to load equipment.'
          )
        }

      } finally {

        loading = false

      }
    }

    void load()

    // Refresh every 30 seconds.

    const timer = window.setInterval(
      load,
      30000
    )

    // Refresh when returning to the page.

    window.addEventListener(
      'focus',
      load
    )

    document.addEventListener(
      'visibilitychange',
      load
    )

    return () => {

      live = false

      window.clearInterval(timer)

      window.removeEventListener(
        'focus',
        load
      )

      document.removeEventListener(
        'visibilitychange',
        load
      )
    }

  }, [
    companyId,
    demo,
    revision
  ])

  // ========================================
  // EQUIPMENT TAB NAVIGATION
  // ========================================

  function target(name: string) {

    const tab = tabs.find(
      t =>
        t.name === name &&
        t.available
    )

    return tab
      ? () => onNavigate(tab.name)
      : undefined
  }

  // ========================================
  // DEMONSTRATION MODE
  // ========================================

  if (demo || !companyId) {

    return (
      <p className={panel}>
        Sign in as an administrator
        to view inventory.
      </p>
    )
  }

  // ========================================
  // ERROR HANDLING
  // ========================================

  if (error) {

    return (
      <div
        className={panel}
        role="alert"
      >

        <p className="mb-3 text-red-700">
          {error}
        </p>

        <button
          type="button"
          className={link}
          onClick={() =>
            refresh(n => n + 1)
          }
        >
          Retry
        </button>

      </div>
    )
  }

  // ========================================
  // LOADING
  // ========================================

  if (data?.companyId !== companyId) {

    return (
      <p
        className={panel}
        role="status"
      >
        Loading equipment overview...
      </p>
    )
  }

  // ========================================
  // PRIMARY INVENTORY STATISTICS
  // ========================================

  const stock = [

    [
      'Active tools',
      data.active,
      'Physical Equipment',
      Wrench
    ],

    [
      'Available now',
      data.available,
      'Physical Equipment',
      Warehouse
    ],

    [
      'With employees',
      data.held,
      'Assignments',
      Users
    ],

    [
      'Ready for pickup',
      data.ready,
      'Requests',
      Package
    ]

  ] as const

  // ========================================
  // MANAGEMENT ACTION ITEMS
  // ========================================

  const queue = [

    [
      'Reservations needing review',
      data.blocked,
      'Requests'
    ],

    [
      'Requests awaiting approval',
      data.pending,
      'Requests'
    ],

    [
      'Approved requests awaiting reservation',
      data.approved,
      'Requests'
    ],

    [
      'Active maintenance cases',
      data.maintenance,
      'Maintenance'
    ],

    [
      'Transfers awaiting acceptance',
      data.transfers,
      'Transfers'
    ]

  ] as const

  // ========================================
  // FINANCIAL SUMMARY
  // ========================================

  const costs = [

    [
      'Recorded purchases',
      data.purchases
    ],

    [
      'Repair expenses',
      data.repairs
    ],

    [
      'Total recorded spending',
      data.purchases + data.repairs
    ],

    [
      'Estimated replacement cost of active tools',
      data.replacement
    ]

  ] as const

  // ========================================
  // RENDER DASHBOARD
  // ========================================

  return (

    <section className="space-y-5 text-sm">

      {/* DASHBOARD HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h2 className="text-xl font-bold">
            Equipment Overview
          </h2>

          <p className="text-app-muted">

            Updated{' '}

            {date.format(
              new Date(data.asOf)
            )}

          </p>

        </div>

        <button
          type="button"
          onClick={() =>
            refresh(n => n + 1)
          }
          className="flex items-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 font-semibold"
        >

          <RefreshCw size={16} />

          Refresh

        </button>

      </div>

      {/* INVENTORY STATISTIC CARDS */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        {stock.map(
          ([label, value, name, Icon], i) => {

            const go = target(name)

            return (

              <button
                key={label}
                type="button"
                disabled={!go}
                onClick={go}
                className={
                  'rounded-xl border border-app-border p-4 text-left ' +
                  (
                    i === 0
                      ? 'bg-brand-primary text-white'
                      : 'bg-white enabled:hover:border-brand-secondary'
                  )
                }
              >

                <span className="flex flex-wrap items-center justify-between gap-2">

                  {label}

                  <Icon size={18} />

                </span>

                <strong className="mt-3 block text-3xl tabular-nums">

                  {value}

                </strong>

              </button>

            )
          }
        )}

      </div>

      {/* INVENTORY INFORMATION */}

      <p className="text-app-muted">

        Active includes all nonretired tools.
        Available tools are usable, in active
        storage and unreserved.

      </p>

      {/* MANAGEMENT AND FINANCIAL PANELS */}

      <div className="grid gap-4 lg:grid-cols-2">

        {/* MANAGEMENT QUEUE */}

        <div className={panel}>

          <h3 className="mb-2 text-lg font-bold">
            Management queue
          </h3>

          {queue.map(
            ([label, count, name]) => {

              const go = target(name)

              return (

                <button
                  key={label}
                  type="button"
                  disabled={!go}
                  onClick={go}
                  className="flex w-full items-center gap-3 border-b border-app-border py-3 text-left last:border-0 enabled:hover:text-brand-primary"
                >

                  <span className="flex-1">
                    {label}
                  </span>

                  <strong
                    className={
                      'rounded-full px-3 py-1 ' +
                      (
                        count
                          ? 'bg-amber-50 text-amber-900'
                          : 'bg-app-background text-app-muted'
                      )
                    }
                  >

                    {count}

                  </strong>

                  {go && (
                    <ArrowRight size={15} />
                  )}

                </button>

              )
            }
          )}

        </div>

        {/* FINANCIAL OVERVIEW */}

        <div className={panel + ' space-y-4'}>

          <div className="flex items-center justify-between">

            <h3 className="text-lg font-bold">
              Equipment costs
            </h3>

            {target('Costs') && (

              <button
                type="button"
                className={link}
                onClick={target('Costs')}
              >
                View costs
              </button>

            )}

          </div>

          {costs.map(
            ([label, amount], i) => (

              <div
                key={label}
                className={
                  'flex flex-wrap justify-between gap-2 ' +
                  (
                    i === 2
                      ? 'border-t border-app-border pt-3 font-bold'
                      : ''
                  )
                }
              >

                <span>
                  {label}
                </span>

                <span className="tabular-nums">
                  {money.format(amount)}
                </span>

              </div>

            )
          )}

          <p className="text-app-muted">

            Spending includes retired tools.
            Estimates are excluded from spending.

          </p>

          {/* MISSING FINANCIAL INFORMATION */}

          <p>

            {data.missingPrices}

            {' '}missing purchase prices

            {' · '}

            {data.missingEstimates}

            {' '}missing estimates

          </p>

          {/* RETIRED EQUIPMENT */}

          <p className="font-semibold">

            Retired tools · {data.retired}

          </p>

        </div>

      </div>

      {/* RECENT MOVEMENT HISTORY */}

      <div className={panel}>

        <div className="flex flex-wrap items-center justify-between gap-2">

          <h3 className="text-lg font-bold">
            Recent equipment activity
          </h3>

          {target('History') && (

            <button
              type="button"
              className={link}
              onClick={target('History')}
            >
              Full history
            </button>

          )}

        </div>

        {!data.recent.length && (

          <p className="mt-3">
            No movements recorded.
          </p>

        )}

        {data.recent.map(m => (

          <div
            key={m.id}
            className="mt-3 grid items-center gap-2 border-t border-app-border pt-3 md:grid-cols-3"
          >

            {/* EQUIPMENT IDENTIFICATION */}

            <div>

              <strong>

                {m.tool} · {m.asset_code}

              </strong>

              <p className="text-app-muted">

                {movements[m.movement_type]
                  ?? m.movement_type}

              </p>

            </div>

            {/* CUSTODY MOVEMENT */}

            <span>

              {m.origin} → {m.destination}

            </span>

            {/* MOVEMENT DATE */}

            <time
              className="text-app-muted md:text-right"
              dateTime={m.performed_at}
            >

              {date.format(
                new Date(m.performed_at)
              )}

            </time>

          </div>

        ))}

      </div>

    </section>

  )
}