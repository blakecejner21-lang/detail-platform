import { useState } from 'react'

import {
  Droplets,
  Users
} from 'lucide-react'

import {
  MaterialInventory
} from './MaterialInventory'

import MaterialAssignments from './MaterialAssignments'

// ==================================================
// 49.8O.2.3 - MATERIAL MANAGEMENT
// ==================================================

export { MaterialInventory }

type Props = {
  company: string
  lock?: (value: boolean) => void
}

type Tab =
  | 'inventory'
  | 'assignments'

// ==================================================
// MATERIAL MANAGEMENT PAGE
// ==================================================

export default function EquipmentMaterials({
  company,
  lock
}: Props) {

  const [tab, setTab] =
    useState<Tab>('inventory')

  const [locked, setLocked] =
    useState(false)

  function updateLock(value: boolean) {

    setLocked(value)

    lock?.(value)

  }

  const tabs = [

    {

      id: 'inventory' as const,

      label: 'Inventory',

      icon: Droplets

    },

    {

      id: 'assignments' as const,

      label: 'Assignments & Kits',

      icon: Users

    }

  ]

  return (

    <section className="min-w-0 space-y-4">

      <div
        role="group"
        aria-label="Material management"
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
                disabled:opacity-50

                ${
                  active

                    ? 'bg-brand-primary text-white'

                    : 'text-app-muted hover:bg-slate-50'
                }
              `}

            >

              <Icon size={18} />

              {item.label}

            </button>

          )

        })}

      </div>

      {tab === 'inventory' ? (

        <MaterialInventory

          company={company}

          lock={updateLock}

        />

      ) : (

        <MaterialAssignments

          company={company}

          lock={updateLock}

        />

      )}

    </section>

  )

}