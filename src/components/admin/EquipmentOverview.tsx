import PhysicalEquipmentOverview from './PhysicalEquipmentOverview'

import MaterialSummary from './MaterialSummary'

// ==================================================
// 49.8O.2.4 - CONNECTED EQUIPMENT OVERVIEW
// ==================================================

type Props<T extends string> = {

  companyId?: string

  demo?: boolean

  tabs: readonly {

    name: T

    available: boolean

  }[]

  onNavigate: (tab: T) => void

}

// ==================================================
// EQUIPMENT AND MATERIAL OVERVIEW
// ==================================================

export default function EquipmentOverview<

  T extends string

>({

  companyId,

  demo = false,

  tabs,

  onNavigate

}: Props<T>) {

  const materialTab = tabs.find(

    tab =>

      tab.name === 'Materials' &&

      tab.available

  )

  return (

    <div className="min-w-0 space-y-6">

      {/* EXISTING PHYSICAL EQUIPMENT OVERVIEW */}

      <PhysicalEquipmentOverview

        companyId={companyId}

        demo={demo}

        tabs={tabs}

        onNavigate={onNavigate}

      />

      {/* CONNECTED MATERIAL OVERVIEW */}

      {!demo && (

        <MaterialSummary

          companyId={companyId}

          mode="overview"

          onManage={

            materialTab

              ? () => onNavigate(materialTab.name)

              : undefined

          }

        />

      )}

    </div>

  )

}