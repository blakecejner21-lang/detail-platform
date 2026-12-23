
import { useEffect, useState } from 'react'
import {
  Wrench,
  Package,
  Plus,
  Search,
  Pencil,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  X,
  Save,
  LayoutDashboard,
  ClipboardList,
  Users,
  ArrowLeftRight,
  Warehouse,
  History,
  Settings
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import PhysicalEquipmentPanel from '../../components/admin/PhysicalEquipmentPanel'
import EquipmentRequestsPanel from '../../components/admin/EquipmentRequestsPanel'

// ==========================================
// TYPES
// ==========================================

type ItemType = 'tool' | 'consumable'

type EquipmentTab =
  | 'Overview'
  | 'Catalog'
  | 'Physical Equipment'
  | 'Assignments'
  | 'Requests'
  | 'Transfers'
  | 'Equipment Box'
  | 'Maintenance'
  | 'History'

type EquipmentItem = {
  id: string
  name: string
  description: string | null
  type: ItemType
  unit: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  requirementCount: number
}

type EquipmentForm = {
  name: string
  description: string
  type: ItemType
  unit: string
  isActive: boolean
}

type LoadResult = {
  key: string
  items?: EquipmentItem[]
  counts?: Record<string, number>
  error?: string
}

type Props = {
  companyId?: string
  demo?: boolean
}

// ==========================================
// CONFIGURATION
// ==========================================

const tabs = [
  {
    name: 'Overview',
    icon: LayoutDashboard,
    available: false
  },
  {
    name: 'Catalog',
    icon: ClipboardList,
    available: true
  },
  {
    name: 'Physical Equipment',
    icon: Wrench,
    available: true
  },
  {
    name: 'Assignments',
    icon: Users,
    available: true
  },
  {
    name: 'Requests',
    icon: Package,
    available: true
  },
  {
    name: 'Transfers',
    icon: ArrowLeftRight,
    available: false
  },
  {
    name: 'Equipment Box',
    icon: Warehouse,
    available: true
  },
  {
    name: 'Maintenance',
    icon: Settings,
    available: false
  },
  {
    name: 'History',
    icon: History,
    available: false
  }
] as const

const emptyForm: EquipmentForm = {
  name: '',
  description: '',
  type: 'tool',
  unit: '',
  isActive: true
}

const cardClass =
  'rounded-xl border border-app-border bg-white p-5'

const inputClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-slate-100'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

// ==========================================
// DEMO DATA
// ==========================================

const demoItems: EquipmentItem[] = [
  {
    id: 'demo-1',
    name: 'Blue Brush',
    description: 'Reusable cleaning brush',
    type: 'tool',
    unit: 'each',
    isActive: true,
    createdAt: '',
    updatedAt: '',
    requirementCount: 2
  },
  {
    id: 'demo-2',
    name: 'Buffer',
    description: 'Electric polishing equipment',
    type: 'tool',
    unit: 'each',
    isActive: true,
    createdAt: '',
    updatedAt: '',
    requirementCount: 1
  },
  {
    id: 'demo-3',
    name: 'Cleaning Pads',
    description: 'Disposable cleaning pads',
    type: 'consumable',
    unit: 'pads',
    isActive: true,
    createdAt: '',
    updatedAt: '',
    requirementCount: 2
  }
]

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EquipmentPage({
  companyId,
  demo = false
}: Props) {

  const [activeTab, setActiveTab] =
    useState<EquipmentTab>('Catalog')

  const [childEditorOpen, setChildEditorOpen] =
    useState(false)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  const [search, setSearch] = useState('')

  const [typeFilter, setTypeFilter] =
    useState<'all' | ItemType>('all')

  const [statusFilter, setStatusFilter] =
    useState<'all' | 'active' | 'inactive'>('active')

  const [editorOpen, setEditorOpen] =
    useState(false)

  const [editingItem, setEditingItem] =
    useState<EquipmentItem | null>(null)

  const [form, setForm] =
    useState<EquipmentForm>({
      ...emptyForm
    })

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ========================================
  // LOAD CATALOG AND REGISTERED COUNTS
  // ========================================

  useEffect(() => {

    if (
      demo ||
      !companyId ||
      activeTab !== 'Catalog'
    ) return

    const activeCompanyId = companyId
    let active = true

    async function loadCatalog() {

      try {

        const [catalogResponse, assetResponse] =
          await Promise.all([

            supabase.rpc(
              'manage_equipment_catalog',
              {
                p_company_id: activeCompanyId,
                p_action: 'read'
              }
            ),

            supabase.rpc(
              'manage_equipment_assets',
              {
                p_company_id: activeCompanyId,
                p_action: 'read'
              }
            )

          ])

        if (catalogResponse.error) {
          throw new Error(
            catalogResponse.error.message
          )
        }

        if (assetResponse.error) {
          throw new Error(
            assetResponse.error.message
          )
        }

        if (
          catalogResponse.data?.companyId
            !== activeCompanyId ||
          !Array.isArray(
            catalogResponse.data?.items
          ) ||
          assetResponse.data?.companyId
            !== activeCompanyId ||
          !Array.isArray(
            assetResponse.data?.assets
          )
        ) {
          throw new Error(
            'Invalid equipment response.'
          )
        }

        const counts: Record<string, number> = {}

        for (const asset of assetResponse.data.assets) {

          counts[asset.equipmentId] =
            (counts[asset.equipmentId] ?? 0) + 1

        }

        if (active) {
          setResult({
            key: requestKey,
            items: catalogResponse.data.items,
            counts
          })
        }

      } catch (err) {

        if (active) {
          setResult({
            key: requestKey,
            error:
              err instanceof Error
                ? err.message
                : 'Unable to load equipment.'
          })
        }

      }

    }

    void loadCatalog()

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    activeTab,
    requestKey
  ])

  // ========================================
  // CURRENT DATA
  // ========================================

  const currentResult =
    result?.key === requestKey
      ? result
      : null

  const items = demo
    ? demoItems
    : currentResult?.items ?? []

  const registeredCounts =
    currentResult?.counts ?? {}

  const loading =
    !demo &&
    Boolean(companyId) &&
    !currentResult

  const error = demo
    ? ''
    : !companyId
      ? 'No company account is available.'
      : currentResult?.error ?? ''

  const activeItems = items.filter(
    item => item.isActive
  )

  const activeTools = activeItems.filter(
    item => item.type === 'tool'
  )

  const activeConsumables = activeItems.filter(
    item => item.type === 'consumable'
  )

  const registeredTotal =
    Object.values(registeredCounts)
      .reduce(
        (total, count) => total + count,
        0
      )

  const filteredItems = items.filter(item => {

    const matchesSearch = [
      item.name,
      item.description ?? '',
      item.unit ?? ''
    ].join(' ')
      .toLowerCase()
      .includes(
        search.trim().toLowerCase()
      )

    const matchesType =
      typeFilter === 'all' ||
      item.type === typeFilter

    const matchesStatus =
      statusFilter === 'all' ||
      (
        statusFilter === 'active' &&
        item.isActive
      ) ||
      (
        statusFilter === 'inactive' &&
        !item.isActive
      )

    return (
      matchesSearch &&
      matchesType &&
      matchesStatus
    )

  })

  // ========================================
  // NAVIGATION
  // ========================================

  function changeTab(tab: EquipmentTab) {

    if (
      saving ||
      editorOpen ||
      childEditorOpen ||
      tab === activeTab
    ) return

    setActiveTab(tab)
    setMessage('')

    if (tab === 'Catalog') {
      setRevision(
        previous => previous + 1
      )
    }
  }

  function refreshCatalog() {
    setMessage('')
    setRevision(previous => previous + 1)
  }

  // ========================================
  // CATALOG EDITOR
  // ========================================

  function createEquipment() {

    setEditingItem(null)
    setForm({ ...emptyForm })
    setFormError('')
    setMessage('')
    setEditorOpen(true)

  }

  function editEquipment(item: EquipmentItem) {

    setEditingItem(item)

    setForm({
      name: item.name,
      description: item.description ?? '',
      type: item.type,
      unit: item.unit ?? '',
      isActive: item.isActive
    })

    setFormError('')
    setMessage('')
    setEditorOpen(true)

  }

  function closeEditor() {
    if (saving) return

    setEditorOpen(false)
    setEditingItem(null)
    setFormError('')
  }

  const protectedItem = Boolean(
    editingItem &&
    (
      editingItem.requirementCount > 0 ||
      (registeredCounts[editingItem.id] ?? 0) > 0
    )
  )

  // ========================================
  // SAVE CATALOG ITEM
  // ========================================

  async function saveEquipment() {

    if (
      saving ||
      demo ||
      !companyId ||
      !form.name.trim()
    ) return

    setSaving(true)
    setFormError('')
    setMessage('')

    try {

      const { data, error } =
        await supabase.rpc(
          'manage_equipment_catalog',
          {
            p_company_id: companyId,
            p_action: 'save',
            p_equipment_id:
              editingItem?.id ?? null,
            p_name: form.name.trim(),
            p_description:
              form.description.trim() || null,
            p_item_type: form.type,
            p_default_unit:
              form.unit.trim() || null,
            p_is_active: form.isActive,
            p_expected_updated_at:
              editingItem?.updatedAt ?? null
          }
        )

      if (error) {
        throw new Error(error.message)
      }

      if (
        data?.companyId !== companyId ||
        !Array.isArray(data?.items)
      ) {
        throw new Error(
          'Invalid equipment save response.'
        )
      }

      setMessage(
        editingItem
          ? 'Equipment updated successfully.'
          : 'Equipment added successfully.'
      )

      setSearch('')
      setTypeFilter('all')

      setStatusFilter(
        form.isActive
          ? 'active'
          : 'inactive'
      )

      setEditorOpen(false)
      setEditingItem(null)

      setRevision(
        previous => previous + 1
      )

    } catch (err) {

      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save equipment.'
      )

    } finally {

      setSaving(false)

    }
  }

  // ========================================
  // MAIN PAGE
  // ========================================

  return (

    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">
            Equipment Management
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage company tools, supplies,
            assignments and storage.
          </p>

        </div>

        {activeTab === 'Catalog' && (

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              disabled={
                loading ||
                saving ||
                editorOpen
              }
              onClick={refreshCatalog}
              className={secondaryButton}
            >

              <RefreshCw
                size={17}
                className={
                  loading ? 'animate-spin' : ''
                }
              />

              Refresh

            </button>

            <button
              type="button"
              disabled={
                demo ||
                loading ||
                saving ||
                editorOpen ||
                Boolean(error)
              }
              onClick={createEquipment}
              className={primaryButton}
            >

              <Plus size={19} />

              Add Equipment

            </button>

          </div>

        )}

      </div>

      {/* NAVIGATION */}

      <nav
        aria-label="Equipment sections"
        className="flex flex-wrap gap-2 rounded-xl border border-app-border bg-white p-3"
      >

        {tabs.map(tab => (

          <button
            key={tab.name}
            type="button"
            disabled={
              !tab.available ||
              saving ||
              editorOpen ||
              childEditorOpen
            }
            aria-current={
              activeTab === tab.name
                ? 'page'
                : undefined
            }
            onClick={() =>
              changeTab(tab.name)
            }
            title={
              tab.available
                ? tab.name
                : 'Upcoming equipment module'
            }
            className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition ${
              activeTab === tab.name
                ? 'bg-brand-primary text-white'
                : tab.available
                  ? 'text-app-muted hover:bg-app-background hover:text-brand-secondary'
                  : 'cursor-not-allowed text-app-muted opacity-60'
            }`}
          >

            <tab.icon size={17} />

            {tab.name}

          </button>

        ))}

      </nav>

      {/* PHYSICAL EQUIPMENT */}

      {activeTab === 'Requests' && (
        <EquipmentRequestsPanel
          companyId={companyId}
          demo={demo}
          onEditorChange={setChildEditorOpen}
        />
      )}

      {activeTab === 'Physical Equipment' && (

        <PhysicalEquipmentPanel
          key={`physical-${companyId ?? 'demo'}`}
          companyId={companyId}
          demo={demo}
          view="physical"
          onEditorChange={setChildEditorOpen}
        />

      )}

      {/* ASSIGNMENTS */}

      {activeTab === 'Assignments' && (

        <PhysicalEquipmentPanel
          key={`assignments-${companyId ?? 'demo'}`}
          companyId={companyId}
          demo={demo}
          view="assignments"
          onEditorChange={setChildEditorOpen}
        />

      )}

      {/* STORAGE LOCATIONS */}

      {activeTab === 'Equipment Box' && (

        <PhysicalEquipmentPanel
          key={`locations-${companyId ?? 'demo'}`}
          companyId={companyId}
          demo={demo}
          view="locations"
          onEditorChange={setChildEditorOpen}
        />

      )}

      {/* CATALOG */}

      {activeTab === 'Catalog' && (

        <>

          {demo && (

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
              Demonstration catalog.
              Changes are not saved.
            </div>

          )}

          {message && (

            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
            >

              <CheckCircle2 size={19} />

              {message}

            </div>

          )}

          {error && (

            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >

              <AlertCircle size={19} />

              {error}

            </div>

          )}

          {loading ? (

            <div className="flex items-center justify-center gap-3 rounded-xl border border-app-border bg-white p-16 text-app-muted">

              <LoaderCircle
                size={24}
                className="animate-spin text-brand-secondary"
              />

              Loading equipment catalog...

            </div>

          ) : !error && (

            <>

              {/* STATISTICS */}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                {[
                  {
                    title: 'Active Catalog Items',
                    value: activeItems.length,
                    icon: ClipboardList
                  },
                  {
                    title: 'Reusable Tool Types',
                    value: activeTools.length,
                    icon: Wrench
                  },
                  {
                    title: 'Registered Tools',
                    value: demo ? '—' : registeredTotal,
                    icon: Warehouse
                  },
                  {
                    title: 'Consumable Types',
                    value: activeConsumables.length,
                    icon: Package
                  }
                ].map(stat => (

                  <div
                    key={stat.title}
                    className={cardClass}
                  >

                    <div className="flex items-center justify-between gap-3">

                      <p className="text-sm text-app-muted">
                        {stat.title}
                      </p>

                      <stat.icon
                        size={20}
                        className="text-brand-secondary"
                      />

                    </div>

                    <p className="mt-3 text-3xl font-bold text-app-text">
                      {stat.value}
                    </p>

                  </div>

                ))}

              </div>

              {/* QUICK ACCESS */}

              <div className="grid gap-4 md:grid-cols-3">

                {([
                  {
                    title: 'Physical Equipment',
                    description:
                      'Register and manage individual tools.',
                    icon: Wrench
                  },
                  {
                    title: 'Assignments',
                    description:
                      'View employee equipment and holders.',
                    icon: Users
                  },
                  {
                    title: 'Equipment Box',
                    description:
                      'Manage company storage and vehicles.',
                    icon: Warehouse
                  }
                ] as const).map(item => (

                  <button
                    key={item.title}
                    type="button"
                    disabled={saving || editorOpen}
                    onClick={() =>
                      changeTab(item.title)
                    }
                    className={`${cardClass} text-left transition hover:border-brand-secondary`}
                  >

                    <item.icon
                      size={23}
                      className="mb-3 text-brand-secondary"
                    />

                    <p className="font-semibold text-app-text">
                      {item.title}
                    </p>

                    <p className="mt-2 text-sm text-app-muted">
                      {item.description}
                    </p>

                  </button>

                ))}

              </div>

              {/* SEARCH AND FILTERS */}

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-app-border bg-white p-4">

                <div className="relative min-w-[180px] flex-1">

                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
                  />

                  <input
                    type="search"
                    aria-label="Search catalog"
                    placeholder="Search equipment..."
                    value={search}
                    onChange={event =>
                      setSearch(event.target.value)
                    }
                    className="w-full rounded-lg border border-app-border bg-app-background py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-secondary"
                  />

                </div>

                <select
                  aria-label="Equipment type"
                  value={typeFilter}
                  onChange={event =>
                    setTypeFilter(
                      event.target.value as
                        'all' | ItemType
                    )
                  }
                  className="rounded-lg border border-app-border bg-white px-3 py-3 text-sm"
                >

                  <option value="all">
                    All Equipment
                  </option>

                  <option value="tool">
                    Reusable Tools
                  </option>

                  <option value="consumable">
                    Consumables
                  </option>

                </select>

                <select
                  aria-label="Equipment status"
                  value={statusFilter}
                  onChange={event =>
                    setStatusFilter(
                      event.target.value as
                        'all' | 'active' | 'inactive'
                    )
                  }
                  className="rounded-lg border border-app-border bg-white px-3 py-3 text-sm"
                >

                  <option value="active">
                    Active
                  </option>

                  <option value="inactive">
                    Inactive
                  </option>

                  <option value="all">
                    All Statuses
                  </option>

                </select>

              </div>

              {/* CATALOG TABLE */}

              <section className="overflow-hidden rounded-xl border border-app-border bg-white">

                <div className="flex items-center justify-between gap-3 border-b border-app-border p-5">

                  <div>

                    <h2 className="text-lg font-semibold text-app-text">
                      Equipment Catalog
                    </h2>

                    <p className="mt-1 text-sm text-app-muted">
                      Equipment types shared across services.
                    </p>

                  </div>

                  <span className="text-sm text-app-muted">
                    {filteredItems.length} items
                  </span>

                </div>

                {filteredItems.length === 0 ? (

                  <div className="py-16 text-center">

                    <Package
                      size={36}
                      className="mx-auto mb-4 text-app-muted"
                    />

                    <p className="font-medium text-app-text">
                      No equipment found
                    </p>

                    <p className="mt-2 text-sm text-app-muted">
                      Add equipment or adjust your filters.
                    </p>

                  </div>

                ) : (

                  <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                      <thead className="border-b border-app-border bg-app-background text-xs font-semibold uppercase text-app-muted">

                        <tr>
                          <th className="px-5 py-4">
                            Equipment
                          </th>

                          <th className="px-5 py-4">
                            Type
                          </th>

                          <th className="px-5 py-4">
                            Unit
                          </th>

                          <th className="px-5 py-4">
                            Registered Tools
                          </th>

                          <th className="px-5 py-4">
                            Workflow References
                          </th>

                          <th className="px-5 py-4">
                            Status
                          </th>

                          <th className="px-5 py-4">
                            Actions
                          </th>
                        </tr>

                      </thead>

                      <tbody className="divide-y divide-app-border">

                        {filteredItems.map(item => (

                          <tr
                            key={item.id}
                            className="hover:bg-app-background"
                          >

                            <td className="min-w-[210px] px-5 py-4">

                              <div className="flex items-start gap-3">

                                <div className="rounded-lg bg-app-background p-3 text-brand-secondary">

                                  {item.type === 'tool'
                                    ? <Wrench size={20} />
                                    : <Package size={20} />}

                                </div>

                                <div>

                                  <p className="font-semibold text-app-text">
                                    {item.name}
                                  </p>

                                  <p className="mt-1 text-xs text-app-muted">
                                    {item.description || 'No description'}
                                  </p>

                                </div>

                              </div>

                            </td>

                            <td className="whitespace-nowrap px-5 py-4 text-app-text">

                              {item.type === 'tool'
                                ? 'Reusable Tool'
                                : 'Consumable'}

                            </td>

                            <td className="px-5 py-4 text-app-muted">

                              {item.unit || 'Not specified'}

                            </td>

                            <td className="px-5 py-4 font-semibold text-brand-primary">

                              {item.type === 'tool'
                                ? demo
                                  ? '—'
                                  : registeredCounts[item.id] ?? 0
                                : '—'}

                            </td>

                            <td className="px-5 py-4 text-app-text">
                              {item.requirementCount}
                            </td>

                            <td className="px-5 py-4">

                              <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                                item.isActive
                                  ? 'bg-green-50 text-green-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}>

                                {item.isActive
                                  ? 'Active'
                                  : 'Inactive'}

                              </span>

                            </td>

                            <td className="px-5 py-4">

                              <button
                                type="button"
                                disabled={
                                  demo ||
                                  saving ||
                                  editorOpen
                                }
                                onClick={() =>
                                  editEquipment(item)
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-app-border bg-white px-3 py-2 text-xs font-medium text-app-text disabled:opacity-50"
                              >

                                <Pencil size={14} />

                                Edit

                              </button>

                            </td>

                          </tr>

                        ))}

                      </tbody>

                    </table>

                  </div>

                )}

              </section>

              <div className={cardClass}>

                <p className="text-sm text-app-muted">

                  Catalog items describe equipment types.
                  Physical Equipment tracks individual tools.
                  Assignments and Equipment Box track current
                  custody. Consumable stock quantities will
                  be managed separately.

                </p>

              </div>

            </>

          )}

        </>

      )}

      {/* =====================================
          CATALOG EDITOR
          ===================================== */}

      {activeTab === 'Catalog' && editorOpen && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalog-editor-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between gap-3 border-b border-app-border p-5">

              <div>

                <h2
                  id="catalog-editor-title"
                  className="text-xl font-bold text-app-text"
                >

                  {editingItem
                    ? 'Edit Equipment'
                    : 'Add Equipment'}

                </h2>

                <p className="mt-1 text-sm text-app-muted">
                  Shared company equipment catalog
                </p>

              </div>

              <button
                type="button"
                aria-label="Close editor"
                disabled={saving}
                onClick={closeEditor}
                className="rounded-lg p-2 text-app-muted hover:bg-app-background"
              >

                <X size={22} />

              </button>

            </div>

            <form
              onSubmit={event => {
                event.preventDefault()
                void saveEquipment()
              }}
            >

              <fieldset
                disabled={saving}
                className="space-y-5 p-5"
              >

                {formError && (

                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                  >
                    {formError}
                  </div>

                )}

                <label className={labelClass}>

                  Equipment Name

                  <input
                    autoFocus
                    required
                    value={form.name}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        name: event.target.value
                      }))
                    }
                    className={inputClass}
                  />

                </label>

                <label className={labelClass}>

                  Equipment Type

                  <select
                    value={form.type}
                    disabled={protectedItem}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        type:
                          event.target.value as ItemType
                      }))
                    }
                    className={inputClass}
                  >

                    <option value="tool">
                      Reusable Tool
                    </option>

                    <option value="consumable">
                      Consumable / Material
                    </option>

                  </select>

                </label>

                <label className={labelClass}>

                  Default Unit

                  <input
                    value={form.unit}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        unit: event.target.value
                      }))
                    }
                    placeholder="Each, pads, gallons..."
                    className={inputClass}
                  />

                </label>

                <label className={labelClass}>

                  Description

                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        description: event.target.value
                      }))
                    }
                    className={inputClass}
                  />

                </label>

                <label className="flex items-center gap-3 rounded-lg border border-app-border p-4 text-sm font-medium text-app-text">

                  <input
                    type="checkbox"
                    checked={form.isActive}
                    disabled={
                      protectedItem &&
                      Boolean(editingItem?.isActive)
                    }
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        isActive: event.target.checked
                      }))
                    }
                    className="h-4 w-4 accent-brand-secondary"
                  />

                  Active Equipment

                </label>

                {protectedItem && (

                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

                    This catalog item has registered
                    physical equipment or existing
                    service workflow references.
                    Changing its type or deactivating
                    an active item is restricted to
                    protect existing records.

                  </div>

                )}

              </fieldset>

              <div className="flex justify-end gap-3 border-t border-app-border p-5">

                <button
                  type="button"
                  disabled={saving}
                  onClick={closeEditor}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    !form.name.trim()
                  }
                  className={primaryButton}
                >

                  {saving
                    ? <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />
                    : <Save size={17} />}

                  {saving
                    ? 'Saving...'
                    : 'Save Equipment'}

                </button>

              </div>

            </form>

          </section>

        </div>

      )}

    </div>

  )

}
