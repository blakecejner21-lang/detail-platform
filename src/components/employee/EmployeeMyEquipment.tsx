import { useState } from 'react'

import {
  Wrench,
  Droplets
} from 'lucide-react'

import EmployeeTools from './EmployeeTools'

import {
  MaterialInventory
} from '../admin/EquipmentMaterials'

// ==================================================
// 49.8O.2.2 - EMPLOYEE EQUIPMENT AND MATERIALS
// ==================================================

type Props = {
  companyId?: string
  demo?: boolean
}

type Tab =
  | 'tools'
  | 'materials'

// ==================================================
// EMPLOYEE EQUIPMENT MANAGEMENT
// ==================================================

export default function EmployeeMyEquipment({
  companyId,
  demo = false
}: Props) {

  const [tab, setTab] =
    useState<Tab>('tools')

  const [locked, setLocked] =
    useState(false)

  // ================================================
  // VALIDATE COMPANY
  // ================================================

  if (!demo && !companyId) {

    return (

      <p
        role="alert"
        className="rounded-xl bg-red-50 p-4 text-red-700"
      >

        Company information is unavailable.

      </p>

    )

  }

  // ================================================
  // NAVIGATION ITEMS
  // ================================================

  const tabs = [

    {
      id: 'tools' as const,
      name: 'Equipment',
      icon: Wrench
    },

    {
      id: 'materials' as const,
      name: 'Materials',
      icon: Droplets
    }

  ]

  // ================================================
  // EMPLOYEE INVENTORY
  // ================================================

  return (

    <section className="min-w-0 space-y-4">

      {/* ============================================
          EQUIPMENT AND MATERIALS NAVIGATION
      ============================================ */}

      <div
        role="group"
        aria-label="Employee inventory"
        className="grid grid-cols-2 gap-2 rounded-xl border border-app-border bg-white p-2"
      >

        {tabs.map(item => {

          const Icon = item.icon

          const active = tab === item.id

          return (

            <button

              key={item.id}

              type="button"

              aria-pressed={active}

              disabled={locked && !active}

              onClick={() => setTab(item.id)}

              className={`
                flex min-h-12 items-center
                justify-center gap-2 rounded-lg
                px-3 py-3 text-sm font-semibold
                transition-colors
                disabled:cursor-not-allowed
                disabled:opacity-50

                ${
                  active

                    ? 'bg-brand-primary text-white'

                    : 'text-app-muted hover:bg-slate-50'
                }
              `}

            >

              <Icon size={19} />

              {item.name}

            </button>

          )

        })}

      </div>

      {/* ============================================
          EXISTING PHYSICAL EQUIPMENT
      ============================================ */}

      {tab === 'tools' && (

        <EmployeeTools

          companyId={companyId}

          demo={demo}

        />

      )}

      {/* ============================================
          SHARED MATERIAL INVENTORY
      ============================================ */}

      {tab === 'materials' && (

        demo ? (

          <div className="space-y-3 rounded-xl border border-app-border bg-white p-5">

            <div className="inline-flex rounded-xl bg-slate-50 p-3 text-[#087C8C]">

              <Droplets size={24} />

            </div>

            <h2 className="text-lg font-bold">

              My Materials

            </h2>

            <p className="text-sm text-app-muted">

              Live material balances, bottle refills
              and job consumption are available when
              signed in to an employee account.

            </p>

          </div>

        ) : companyId ? (

          <MaterialInventory

            company={companyId}

            lock={setLocked}

          />

        ) : null

      )}

    </section>

  )

}