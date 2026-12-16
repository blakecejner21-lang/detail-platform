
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
  Users,
  User,
  Warehouse,
  Truck,
  ArrowLeftRight,
  MapPin
} from 'lucide-react'
import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

type Condition =
  | 'unknown'
  | 'new'
  | 'good'
  | 'fair'
  | 'damaged'

type Destination =
  | 'employee'
  | 'location'
  | 'untracked'

type LocationType =
  | 'equipment_box'
  | 'warehouse'
  | 'vehicle'
  | 'workshop'
  | 'trailer'
  | 'other'

type View =
  | 'physical'
  | 'assignments'
  | 'locations'

type CatalogItem = {
  id: string
  name: string
  type: 'tool' | 'consumable'
  isActive: boolean
}

type Employee = {
  id: string
  name: string
  employeeNumber: string
  jobTitle: string | null
  employmentStatus: string
  assignedCount: number
}

type StorageLocation = {
  id: string
  name: string
  type: LocationType
  description: string | null
  isActive: boolean
  equipmentCount: number
  updatedAt: string
}

type PhysicalAsset = {
  id: string
  equipmentId: string
  equipmentName: string
  assetCode: string
  serialNumber: string | null
  condition: Condition
  notes: string | null
  holderEmployeeId: string | null
  holderEmployeeName: string | null
  holderEmployeeNumber: string | null
  holderLocationId: string | null
  holderLocationName: string | null
  custodyType: Destination
  custodyUpdatedAt: string | null
  updatedAt: string
}

type CustodyData = {
  companyId: string
  employees: Employee[]
  locations: StorageLocation[]
  assets: PhysicalAsset[]
}

type LoadResult = {
  key: string
  catalog?: CatalogItem[]
  custody?: CustodyData
  error?: string
}

type Editor =
  | { kind: 'register' }
  | { kind: 'edit'; asset: PhysicalAsset }
  | { kind: 'assign'; asset: PhysicalAsset }
  | {
      kind: 'location'
      location?: StorageLocation
    }

type Props = {
  companyId?: string
  demo?: boolean
  view?: View
  onEditorChange?: (open: boolean) => void
}

// ==========================================
// STYLING
// ==========================================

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

const conditions: {
  value: Condition
  label: string
}[] = [
  { value: 'unknown', label: 'Not Inspected' },
  { value: 'new', label: 'New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'damaged', label: 'Damaged' }
]

const locationTypes: {
  value: LocationType
  label: string
}[] = [
  { value: 'equipment_box', label: 'Equipment Box' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'vehicle', label: 'Company Vehicle' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'trailer', label: 'Trailer' },
  { value: 'other', label: 'Other Storage' }
]

// ==========================================
// HELPERS
// ==========================================

function conditionLabel(condition: Condition) {
  return conditions.find(
    item => item.value === condition
  )?.label ?? 'Unknown'
}

function conditionStyle(condition: Condition) {
  switch (condition) {
    case 'new':
    case 'good':
      return 'bg-green-50 text-green-700'

    case 'fair':
      return 'bg-amber-50 text-amber-700'

    case 'damaged':
      return 'bg-red-50 text-red-700'

    default:
      return 'bg-slate-100 text-slate-600'
  }
}

function locationLabel(type: LocationType) {
  return locationTypes.find(
    item => item.value === type
  )?.label ?? 'Storage'
}

function holderLabel(asset: PhysicalAsset) {
  if (asset.custodyType === 'employee') {
    return [
      asset.holderEmployeeName,
      asset.holderEmployeeNumber
        ? `#${asset.holderEmployeeNumber}`
        : ''
    ].filter(Boolean).join(' ')
  }

  if (asset.custodyType === 'location') {
    return asset.holderLocationName
      ?? 'Storage Location'
  }

  return 'Custody Not Recorded'
}

function normalizeCode(code: string) {
  return code.trim().toLowerCase()
}

function formatDate(value: string | null) {
  if (!value) return 'Not recorded'

  return new Date(value).toLocaleString()
}

function validateCustody(
  data: unknown,
  companyId: string
): CustodyData {
  const response = data as CustodyData

  if (
    !response ||
    response.companyId !== companyId ||
    !Array.isArray(response.assets) ||
    !Array.isArray(response.employees) ||
    !Array.isArray(response.locations)
  ) {
    throw new Error(
      'Invalid equipment custody response.'
    )
  }

  return response
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function PhysicalEquipmentPanel({
  companyId,
  demo = false,
  view = 'physical',
  onEditorChange
}: Props) {

  const [revision, setRevision] = useState(0)
  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  const [search, setSearch] = useState('')
  const [toolFilter, setToolFilter] = useState('all')
  const [conditionFilter, setConditionFilter] =
    useState('all')
  const [holderFilter, setHolderFilter] =
    useState('all')

  const [editor, setEditor] =
    useState<Editor | null>(null)

  // Registration form

  const [equipmentId, setEquipmentId] = useState('')
  const [registrationMode, setRegistrationMode] =
    useState<'single' | 'bulk' | 'custom'>('single')

  const [assetCode, setAssetCode] = useState('')
  const [prefix, setPrefix] = useState('')
  const [startNumber, setStartNumber] = useState('1')
  const [quantity, setQuantity] = useState('1')
  const [padding, setPadding] = useState('3')
  const [customCodes, setCustomCodes] = useState('')
  const [condition, setCondition] =
    useState<Condition>('unknown')

  const [serialNumber, setSerialNumber] = useState('')
  const [notes, setNotes] = useState('')

  // Custody form

  const [destination, setDestination] =
    useState<Destination>('employee')

  const [employeeId, setEmployeeId] = useState('')
  const [locationId, setLocationId] = useState('')
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)

  // Storage location form

  const [locationName, setLocationName] = useState('')
  const [locationType, setLocationType] =
    useState<LocationType>('equipment_box')

  const [locationDescription, setLocationDescription] =
    useState('')

  const requestKey =
    `${companyId ?? ''}:${revision}`

  // ========================================
  // LOAD DATA
  // ========================================

  useEffect(() => {
    if (demo || !companyId) return

    const activeCompanyId = companyId
    let active = true

    async function loadEquipment() {
      try {
        const [catalogResponse, custodyResponse] =
          await Promise.all([

            supabase.rpc(
              'manage_equipment_catalog',
              {
                p_company_id: activeCompanyId,
                p_action: 'read'
              }
            ),

            supabase.rpc(
              'manage_equipment_custody',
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

        if (custodyResponse.error) {
          throw new Error(
            custodyResponse.error.message
          )
        }

        if (
          catalogResponse.data?.companyId
            !== activeCompanyId ||
          !Array.isArray(
            catalogResponse.data?.items
          )
        ) {
          throw new Error(
            'Invalid equipment catalog response.'
          )
        }

        const custody = validateCustody(
          custodyResponse.data,
          activeCompanyId
        )

        if (active) {
          setResult({
            key: requestKey,
            catalog: catalogResponse.data.items,
            custody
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

    void loadEquipment()

    return () => {
      active = false
    }

  }, [companyId, demo, requestKey])

  const currentResult =
    result?.key === requestKey
      ? result
      : null

  const loading =
    !demo &&
    Boolean(companyId) &&
    !currentResult

  const error = demo
    ? ''
    : !companyId
      ? 'No company account is available.'
      : currentResult?.error ?? ''

  const assets =
    currentResult?.custody?.assets ?? []

  const employees =
    currentResult?.custody?.employees ?? []

  const locations =
    currentResult?.custody?.locations ?? []

  const catalog = (
    currentResult?.catalog ?? []
  ).filter(
    item =>
      item.type === 'tool' &&
      item.isActive
  )

  const activeEmployees = employees.filter(
    employee =>
      employee.employmentStatus === 'active'
  )

  const activeLocations = locations.filter(
    location => location.isActive
  )

  // ========================================
  // STATISTICS
  // ========================================

  const assignedCount = assets.filter(
    asset => asset.custodyType === 'employee'
  ).length

  const storageCount = assets.filter(
    asset => asset.custodyType === 'location'
  ).length

  const untrackedCount = assets.filter(
    asset => asset.custodyType === 'untracked'
  ).length

  const damagedCount = assets.filter(
    asset => asset.condition === 'damaged'
  ).length

  // ========================================
  // FILTERED EQUIPMENT
  // ========================================

  const filteredAssets = assets.filter(asset => {

    const matchesSearch = [
      asset.assetCode,
      asset.equipmentName,
      asset.serialNumber ?? '',
      asset.notes ?? '',
      holderLabel(asset)
    ].join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())

    const matchesTool =
      toolFilter === 'all' ||
      asset.equipmentId === toolFilter

    const matchesCondition =
      conditionFilter === 'all' ||
      asset.condition === conditionFilter

    const matchesHolder =
      holderFilter === 'all' ||
      holderFilter === asset.custodyType ||
      holderFilter ===
        `employee:${asset.holderEmployeeId}` ||
      holderFilter ===
        `location:${asset.holderLocationId}`

    return (
      matchesSearch &&
      matchesTool &&
      matchesCondition &&
      matchesHolder
    )
  })

  // ========================================
  // REGISTRATION PREVIEW
  // ========================================

  function buildCodes(): string[] {
    if (registrationMode === 'single') {
      return assetCode.trim()
        ? [assetCode.trim()]
        : []
    }

    if (registrationMode === 'custom') {
      return customCodes
        .split(/\r?\n/)
        .map(code => code.trim())
        .filter(Boolean)
    }

    const start = Number(startNumber)
    const count = Number(quantity)
    const digits = Number(padding)

    if (
      !startNumber.trim() ||
      !Number.isSafeInteger(start) ||
      start < 0 ||
      start > 999999999 ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 100 ||
      !Number.isInteger(digits) ||
      digits < 1 ||
      digits > 5
    ) {
      return []
    }

    return Array.from(
      { length: count },
      (_, index) =>
        `${prefix}${String(
          start + index
        ).padStart(digits, '0')}`.trim()
    )
  }

  const previewCodes = buildCodes()

  const existingCodes = new Set(
    assets.map(
      asset => normalizeCode(asset.assetCode)
    )
  )

  const normalizedCodes =
    previewCodes.map(normalizeCode)

  const duplicates =
    new Set(normalizedCodes).size
      !== normalizedCodes.length ||
    normalizedCodes.some(
      code => existingCodes.has(code)
    )

  const registrationValid =
    catalog.some(item => item.id === equipmentId) &&
    previewCodes.length > 0 &&
    previewCodes.length <= 100 &&
    !duplicates &&
    previewCodes.every(
      code =>
        code.length > 0 &&
        code.length <= 80
    )

  // ========================================
  // EDITOR MANAGEMENT
  // ========================================

  function openEditor(next: Editor) {
    setMessage('')
    setFormError('')
    setEditor(next)
    onEditorChange?.(true)
  }

  function closeEditor() {
    if (saving) return

    setEditor(null)
    setFormError('')
    onEditorChange?.(false)
  }

  function openRegistration(id?: string) {
    setEquipmentId(id ?? catalog[0]?.id ?? '')
    setRegistrationMode('single')
    setAssetCode('')
    setPrefix('')
    setStartNumber('1')
    setQuantity('1')
    setPadding('3')
    setCustomCodes('')
    setCondition('unknown')
    setSerialNumber('')
    setNotes('')

    openEditor({ kind: 'register' })
  }

  function openAssetEditor(asset: PhysicalAsset) {
    setCondition(asset.condition)
    setSerialNumber(asset.serialNumber ?? '')
    setNotes(asset.notes ?? '')

    openEditor({
      kind: 'edit',
      asset
    })
  }

  function openAssignment(asset: PhysicalAsset) {
    setDestination('employee')
    setEmployeeId('')
    setLocationId('')
    setReason('')
    setConfirmed(false)

    openEditor({
      kind: 'assign',
      asset
    })
  }

  function openLocation(
    location?: StorageLocation
  ) {
    setLocationName(location?.name ?? '')
    setLocationType(
      location?.type ?? 'equipment_box'
    )
    setLocationDescription(
      location?.description ?? ''
    )

    openEditor({
      kind: 'location',
      location
    })
  }

  function refresh() {
    setMessage('')
    setRevision(previous => previous + 1)
  }

  function resetFilters() {
    setSearch('')
    setToolFilter('all')
    setConditionFilter('all')
    setHolderFilter('all')
  }

  // ========================================
  // FORM VALIDATION
  // ========================================

  const assignmentValid =
    editor?.kind === 'assign' &&
    confirmed &&
    reason.trim().length > 0 &&
    reason.trim().length <= 2000 &&
    (
      (
        destination === 'employee' &&
        activeEmployees.some(
          employee => employee.id === employeeId
        ) &&
        employeeId !== editor.asset.holderEmployeeId
      ) ||
      (
        destination === 'location' &&
        activeLocations.some(
          location => location.id === locationId
        ) &&
        locationId !== editor.asset.holderLocationId
      ) ||
      (
        destination === 'untracked' &&
        editor.asset.custodyType !== 'untracked'
      )
    )

  const canSave =
    Boolean(companyId) &&
    !demo &&
    !saving &&
    !loading &&
    !error &&
    (
      (
        editor?.kind === 'register' &&
        registrationValid
      ) ||
      editor?.kind === 'edit' ||
      (
        editor?.kind === 'assign' &&
        assignmentValid
      ) ||
      (
        editor?.kind === 'location' &&
        locationName.trim().length > 0 &&
        locationName.trim().length <= 120
      )
    )

  // ========================================
  // SAVE
  // ========================================

  async function save() {
    if (!canSave || !companyId || !editor) return

    setSaving(true)
    setFormError('')

    try {

      let successMessage = ''

      // REGISTER PHYSICAL EQUIPMENT

      if (editor.kind === 'register') {

        const { data, error } =
          await supabase.rpc(
            'manage_equipment_assets',
            {
              p_company_id: companyId,
              p_action: 'register',
              p_equipment_id: equipmentId,
              p_asset_codes: previewCodes,
              p_condition_state: condition,
              p_serial_number:
                registrationMode === 'single'
                  ? serialNumber.trim() || null
                  : null,
              p_notes: notes.trim() || null
            }
          )

        if (error) throw new Error(error.message)

        successMessage =
          `${data.registeredCount} equipment item(s) registered.`

      }

      // EDIT PHYSICAL EQUIPMENT

      else if (editor.kind === 'edit') {

        const { error } =
          await supabase.rpc(
            'manage_equipment_assets',
            {
              p_company_id: companyId,
              p_action: 'edit',
              p_asset_id: editor.asset.id,
              p_condition_state: condition,
              p_serial_number:
                serialNumber.trim() || null,
              p_notes: notes.trim() || null,
              p_expected_updated_at:
                editor.asset.updatedAt
            }
          )

        if (error) throw new Error(error.message)

        successMessage =
          'Physical equipment updated.'

      }

      // ASSIGN EQUIPMENT

      else if (editor.kind === 'assign') {

        const { error } =
          await supabase.rpc(
            'manage_equipment_custody',
            {
              p_company_id: companyId,
              p_action: 'assign',
              p_asset_id: editor.asset.id,
              p_destination: destination,
              p_employee_id:
                destination === 'employee'
                  ? employeeId
                  : null,
              p_location_id:
                destination === 'location'
                  ? locationId
                  : null,
              p_reason: reason.trim(),
              p_confirmed: confirmed,
              p_expected_updated_at:
                editor.asset.updatedAt
            }
          )

        if (error) throw new Error(error.message)

        successMessage =
          destination === 'untracked'
            ? 'Custody corrected to unknown.'
            : `${editor.asset.assetCode} custody updated.`

      }

      // CREATE OR EDIT STORAGE LOCATION

      else if (editor.kind === 'location') {

        const { error } =
          await supabase.rpc(
            'manage_equipment_custody',
            {
              p_company_id: companyId,
              p_action: 'save_location',
              p_location_id:
                editor.location?.id ?? null,
              p_location_name:
                locationName.trim(),
              p_location_type: locationType,
              p_location_description:
                locationDescription.trim() || null,
              p_expected_updated_at:
                editor.location?.updatedAt ?? null
            }
          )

        if (error) throw new Error(error.message)

        successMessage =
          editor.location
            ? 'Storage location updated.'
            : 'Storage location created.'

      }

      setEditor(null)
      onEditorChange?.(false)
      resetFilters()
      setMessage(successMessage)
      setRevision(previous => previous + 1)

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
  // DEMONSTRATION
  // ========================================

  if (demo) {
    return (
      <div className={cardClass}>
        <Wrench
          size={28}
          className="mb-3 text-brand-secondary"
        />

        <h2 className="text-lg font-semibold text-app-text">
          Equipment Management
        </h2>

        <p className="mt-2 text-sm text-app-muted">
          Sign in to an administration account
          to manage physical equipment,
          assignments and storage locations.
        </p>
      </div>
    )
  }

  // ========================================
  // EQUIPMENT TABLE
  // ========================================

  function renderEquipmentTable() {
    return (
      <section className="overflow-hidden rounded-xl border border-app-border bg-white">

        <div className="flex items-center justify-between gap-3 border-b border-app-border p-5">

          <h3 className="text-lg font-semibold text-app-text">
            {view === 'locations'
              ? 'Equipment in Storage'
              : 'Registered Equipment'}
          </h3>

          <span className="text-sm text-app-muted">
            {
              filteredAssets.filter(
                asset =>
                  view !== 'locations' ||
                  asset.custodyType === 'location'
              ).length
            } tools
          </span>

        </div>

        {filteredAssets.filter(
          asset =>
            view !== 'locations' ||
            asset.custodyType === 'location'
        ).length === 0 ? (

          <div className="p-12 text-center">

            <Package
              size={32}
              className="mx-auto mb-3 text-app-muted"
            />

            <p className="font-medium text-app-text">
              No matching equipment
            </p>

            <p className="mt-2 text-sm text-app-muted">
              Register tools or adjust your filters.
            </p>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="border-b border-app-border bg-app-background text-xs font-semibold uppercase text-app-muted">
                <tr>
                  <th className="px-5 py-4">ID</th>
                  <th className="px-5 py-4">Equipment</th>
                  <th className="px-5 py-4">Condition</th>
                  <th className="px-5 py-4">Current Holder</th>
                  <th className="px-5 py-4">Last Movement</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-app-border">

                {filteredAssets.filter(
                  asset =>
                    view !== 'locations' ||
                    asset.custodyType === 'location'
                ).map(asset => (

                  <tr
                    key={asset.id}
                    className="hover:bg-app-background"
                  >

                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-brand-secondary">
                      {asset.assetCode}
                    </td>

                    <td className="min-w-[170px] px-5 py-4">
                      <p className="font-medium text-app-text">
                        {asset.equipmentName}
                      </p>

                      {asset.serialNumber && (
                        <p className="mt-1 text-xs text-app-muted">
                          Serial: {asset.serialNumber}
                        </p>
                      )}

                      {asset.notes && (
                        <p className="mt-1 max-w-xs truncate text-xs text-app-muted">
                          {asset.notes}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${conditionStyle(asset.condition)}`}>
                        {conditionLabel(asset.condition)}
                      </span>
                    </td>

                    <td className="min-w-[180px] px-5 py-4">
                      <div className="flex items-center gap-2">

                        {asset.custodyType === 'employee' ? (
                          <User
                            size={17}
                            className="text-brand-secondary"
                          />
                        ) : asset.custodyType === 'location' ? (
                          <Warehouse
                            size={17}
                            className="text-brand-secondary"
                          />
                        ) : (
                          <AlertCircle
                            size={17}
                            className="text-amber-600"
                          />
                        )}

                        <span className="font-medium text-app-text">
                          {holderLabel(asset)}
                        </span>

                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-xs text-app-muted">
                      {formatDate(asset.custodyUpdatedAt)}
                    </td>

                    <td className="px-5 py-4">

                      <div className="flex gap-2">

                        <button
                          type="button"
                          disabled={saving || Boolean(editor)}
                          onClick={() => openAssignment(asset)}
                          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-brand-primary px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                        >
                          <ArrowLeftRight size={14} />

                          {asset.custodyType === 'untracked'
                            ? 'Assign'
                            : 'Change Holder'}
                        </button>

                        <button
                          type="button"
                          disabled={saving || Boolean(editor)}
                          onClick={() => openAssetEditor(asset)}
                          className="inline-flex items-center gap-2 rounded-lg border border-app-border bg-white px-3 py-2 text-xs font-medium text-app-text disabled:opacity-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>
    )
  }

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h2 className="text-2xl font-bold text-app-text">
            {view === 'physical'
              ? 'Physical Equipment'
              : view === 'assignments'
                ? 'Equipment Assignments'
                : 'Equipment Storage'}
          </h2>

          <p className="mt-1 text-sm text-app-muted">
            {view === 'physical'
              ? 'Register tools and track individual equipment.'
              : view === 'assignments'
                ? 'See who has each tool and record custody changes.'
                : 'Manage equipment boxes, warehouses and vehicles.'}
          </p>

        </div>

        <div className="flex flex-wrap gap-3">

          <button
            type="button"
            disabled={loading || saving || Boolean(editor)}
            onClick={refresh}
            className={secondaryButton}
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          {view === 'physical' ? (

            <button
              type="button"
              disabled={
                loading ||
                saving ||
                Boolean(error) ||
                Boolean(editor) ||
                catalog.length === 0
              }
              onClick={() => openRegistration()}
              className={primaryButton}
            >
              <Plus size={18} />
              Register Equipment
            </button>

          ) : (

            <button
              type="button"
              disabled={
                loading ||
                saving ||
                Boolean(error) ||
                Boolean(editor)
              }
              onClick={() => openLocation()}
              className={primaryButton}
            >
              <Plus size={18} />
              Add Storage Location
            </button>

          )}

        </div>

      </div>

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
          Loading equipment...
        </div>

      ) : !error && (

        <>

          {/* STATISTICS */}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">

            {[
              {
                label: 'Registered Tools',
                value: assets.length,
                icon: Wrench
              },
              {
                label: 'With Employees',
                value: assignedCount,
                icon: Users
              },
              {
                label: 'In Storage',
                value: storageCount,
                icon: Warehouse
              },
              {
                label: 'Unknown Custody',
                value: untrackedCount,
                icon: MapPin
              },
              {
                label: 'Damaged Tools',
                value: damagedCount,
                icon: AlertCircle
              }
            ].map(stat => (

              <div
                key={stat.label}
                className={cardClass}
              >

                <div className="flex items-center justify-between gap-2">

                  <p className="text-sm text-app-muted">
                    {stat.label}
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

          {/* EQUIPMENT TYPES */}

          {view === 'physical' && (

            <section className={cardClass}>

              <h3 className="text-lg font-semibold text-app-text">
                Equipment by Type
              </h3>

              <p className="mt-1 text-sm text-app-muted">
                Select a tool type to view its registered items.
              </p>

              {catalog.length === 0 && (
                <p className="mt-4 text-sm text-app-muted">
                  Create a reusable tool in the Catalog tab first.
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

                {catalog.map(tool => {

                  const count = assets.filter(
                    asset =>
                      asset.equipmentId === tool.id
                  ).length

                  return (

                    <div
                      key={tool.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border p-4 ${
                        toolFilter === tool.id
                          ? 'border-brand-secondary bg-app-background'
                          : 'border-app-border'
                      }`}
                    >

                      <button
                        type="button"
                        onClick={() => setToolFilter(
                          previous =>
                            previous === tool.id
                              ? 'all'
                              : tool.id
                        )}
                        className="flex items-center gap-3 text-left"
                      >

                        <Wrench
                          size={20}
                          className="text-brand-secondary"
                        />

                        <span>
                          <span className="block font-semibold text-app-text">
                            {tool.name}
                          </span>

                          <span className="mt-1 block text-xs text-app-muted">
                            {count} registered
                          </span>
                        </span>

                      </button>

                      <button
                        type="button"
                        aria-label={`Register ${tool.name}`}
                        disabled={saving || Boolean(editor)}
                        onClick={() => openRegistration(tool.id)}
                        className="rounded-lg border border-app-border p-2 text-brand-secondary hover:border-brand-secondary"
                      >
                        <Plus size={18} />
                      </button>

                    </div>

                  )
                })}

              </div>

            </section>

          )}

          {/* EMPLOYEE ASSIGNMENTS */}

          {view === 'assignments' && (

            <section className={cardClass}>

              <div className="flex items-center justify-between gap-3">

                <div>

                  <h3 className="text-lg font-semibold text-app-text">
                    Employees
                  </h3>

                  <p className="mt-1 text-sm text-app-muted">
                    Select an employee to view their equipment.
                  </p>

                </div>

                <button
                  type="button"
                  onClick={resetFilters}
                  className={secondaryButton}
                >
                  Show All
                </button>

              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

                {employees.map(employee => {

                  const tools = assets.filter(
                    asset =>
                      asset.holderEmployeeId === employee.id
                  )

                  return (

                    <button
                      key={employee.id}
                      type="button"
                      onClick={() => {
                        resetFilters()
                        setHolderFilter(
                          `employee:${employee.id}`
                        )
                      }}
                      className={`rounded-xl border p-4 text-left transition hover:border-brand-secondary ${
                        holderFilter ===
                          `employee:${employee.id}`
                          ? 'border-brand-secondary bg-app-background'
                          : 'border-app-border'
                      }`}
                    >

                      <div className="flex items-center gap-3">

                        <div className="rounded-lg bg-app-background p-3 text-brand-secondary">
                          <User size={24} />
                        </div>

                        <div className="min-w-0 flex-1">

                          <p className="font-semibold text-app-text">
                            {employee.name}
                          </p>

                          <p className="mt-1 text-xs text-app-muted">
                            #{employee.employeeNumber}
                            {' · '}
                            {employee.jobTitle || 'Employee'}
                          </p>

                          {employee.employmentStatus !== 'active' && (
                            <p className="mt-1 text-xs text-amber-700">
                              {employee.employmentStatus}
                            </p>
                          )}

                        </div>

                        <span className="text-xl font-bold text-brand-primary">
                          {tools.length}
                        </span>

                      </div>

                      <div className="mt-4 space-y-2 border-t border-app-border pt-3">

                        {tools.length === 0 ? (

                          <p className="text-xs text-app-muted">
                            No assigned equipment
                          </p>

                        ) : (

                          tools.slice(0, 4).map(tool => (

                            <div
                              key={tool.id}
                              className="flex items-center gap-2 text-xs text-app-text"
                            >
                              <Wrench
                                size={14}
                                className="text-brand-secondary"
                              />

                              {tool.assetCode}
                              {' · '}
                              {tool.equipmentName}
                            </div>

                          ))

                        )}

                        {tools.length > 4 && (
                          <p className="text-xs font-medium text-brand-secondary">
                            +{tools.length - 4} more tools
                          </p>
                        )}

                      </div>

                    </button>

                  )
                })}

              </div>

              <button
                type="button"
                onClick={() => {
                  resetFilters()
                  setHolderFilter('untracked')
                }}
                className="mt-4 flex w-full items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-800"
              >

                <AlertCircle size={20} />

                <span className="flex-1">
                  {untrackedCount} equipment item(s)
                  have no recorded holder.
                </span>

                <span className="font-semibold">
                  View
                </span>

              </button>

            </section>

          )}

          {/* STORAGE LOCATIONS */}

          {view !== 'physical' && (

            <section className={cardClass}>

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <h3 className="text-lg font-semibold text-app-text">
                    Storage Locations
                  </h3>

                  <p className="mt-1 text-sm text-app-muted">
                    Equipment boxes, vehicles and other company storage.
                  </p>

                </div>

                <button
                  type="button"
                  disabled={saving || Boolean(editor)}
                  onClick={() => openLocation()}
                  className={secondaryButton}
                >
                  <Plus size={17} />
                  New Location
                </button>

              </div>

              {locations.length === 0 ? (

                <div className="mt-4 rounded-lg border border-dashed border-app-border p-8 text-center text-sm text-app-muted">
                  No storage locations created.
                  Add your first equipment box or company vehicle.
                </div>

              ) : (

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

                  {locations.map(location => {

                    const tools = assets.filter(
                      asset =>
                        asset.holderLocationId === location.id
                    )

                    return (

                      <div
                        key={location.id}
                        className={`rounded-xl border p-4 ${
                          holderFilter ===
                            `location:${location.id}`
                            ? 'border-brand-secondary bg-app-background'
                            : 'border-app-border'
                        }`}
                      >

                        <div className="flex items-start gap-3">

                          <div className="rounded-lg bg-app-background p-3 text-brand-secondary">

                            {location.type === 'vehicle'
                              ? <Truck size={24} />
                              : <Warehouse size={24} />}

                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              resetFilters()
                              setHolderFilter(
                                `location:${location.id}`
                              )
                            }}
                            className="min-w-0 flex-1 text-left"
                          >

                            <p className="font-semibold text-app-text">
                              {location.name}
                            </p>

                            <p className="mt-1 text-xs text-app-muted">
                              {locationLabel(location.type)}
                              {' · '}
                              {tools.length} tools
                            </p>

                          </button>

                          <button
                            type="button"
                            aria-label={`Edit ${location.name}`}
                            disabled={saving || Boolean(editor)}
                            onClick={() => openLocation(location)}
                            className="rounded-lg border border-app-border p-2 text-app-muted hover:text-brand-secondary"
                          >
                            <Pencil size={15} />
                          </button>

                        </div>

                        {location.description && (
                          <p className="mt-3 text-xs text-app-muted">
                            {location.description}
                          </p>
                        )}

                        <div className="mt-4 space-y-2 border-t border-app-border pt-3">

                          {tools.length === 0 ? (

                            <p className="text-xs text-app-muted">
                              No equipment recorded here
                            </p>

                          ) : (

                            tools.slice(0, 4).map(tool => (

                              <div
                                key={tool.id}
                                className="flex items-center gap-2 text-xs text-app-text"
                              >
                                <Wrench
                                  size={14}
                                  className="text-brand-secondary"
                                />

                                {tool.assetCode}
                                {' · '}
                                {tool.equipmentName}
                              </div>

                            ))

                          )}

                          {tools.length > 4 && (
                            <p className="text-xs font-medium text-brand-secondary">
                              +{tools.length - 4} more tools
                            </p>
                          )}

                        </div>

                      </div>

                    )
                  })}

                </div>

              )}

            </section>

          )}

          {/* SEARCH AND FILTERS */}

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-app-border bg-white p-4">

            <div className="relative min-w-[180px] flex-1">

              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
              />

              <input
                type="search"
                aria-label="Search equipment"
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                placeholder="Search tools, IDs or holders..."
                className="w-full rounded-lg border border-app-border bg-app-background py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-secondary"
              />

            </div>

            <select
              aria-label="Equipment type"
              value={toolFilter}
              onChange={event =>
                setToolFilter(event.target.value)
              }
              className="rounded-lg border border-app-border bg-white px-3 py-3 text-sm"
            >
              <option value="all">All Tool Types</option>

              {catalog.map(tool => (
                <option key={tool.id} value={tool.id}>
                  {tool.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Equipment condition"
              value={conditionFilter}
              onChange={event =>
                setConditionFilter(event.target.value)
              }
              className="rounded-lg border border-app-border bg-white px-3 py-3 text-sm"
            >
              <option value="all">All Conditions</option>

              {conditions.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Equipment holder"
              value={holderFilter}
              onChange={event =>
                setHolderFilter(event.target.value)
              }
              className="max-w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm"
            >
              <option value="all">All Holders</option>

              {view !== 'locations' && (
                <>
                  <option value="employee">
                    With Employees
                  </option>

                  <option value="untracked">
                    Unknown Custody
                  </option>

                  <optgroup label="Employees">
                    {employees.map(employee => (
                      <option
                        key={employee.id}
                        value={`employee:${employee.id}`}
                      >
                        {employee.name}
                      </option>
                    ))}
                  </optgroup>
                </>
              )}

              <option value="location">
                In Storage
              </option>

              <optgroup label="Storage Locations">
                {locations.map(location => (
                  <option
                    key={location.id}
                    value={`location:${location.id}`}
                  >
                    {location.name}
                  </option>
                ))}
              </optgroup>

            </select>

            <button
              type="button"
              onClick={resetFilters}
              className={secondaryButton}
            >
              Clear Filters
            </button>

          </div>

          {renderEquipmentTable()}

          <div className={cardClass}>
            <p className="text-sm text-app-muted">
              Recorded custody identifies where equipment
              is currently held. It does not guarantee
              that the tool is available for an upcoming job.
              Administrative custody changes are saved
              in movement history.
            </p>
          </div>

        </>

      )}

      {/* =====================================
          EDITOR MODAL
          ===================================== */}

      {editor && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="equipment-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between gap-3 border-b border-app-border p-5">

              <div>

                <h2
                  id="equipment-modal-title"
                  className="text-xl font-bold text-app-text"
                >
                  {editor.kind === 'register'
                    ? 'Register Physical Equipment'
                    : editor.kind === 'edit'
                      ? 'Edit Physical Equipment'
                      : editor.kind === 'assign'
                        ? 'Change Equipment Holder'
                        : editor.location
                          ? 'Edit Storage Location'
                          : 'Create Storage Location'}
                </h2>

                {(editor.kind === 'assign' ||
                  editor.kind === 'edit') && (

                  <p className="mt-1 text-sm text-app-muted">
                    {editor.asset.assetCode}
                    {' · '}
                    {editor.asset.equipmentName}
                  </p>

                )}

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
                void save()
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

                {/* REGISTRATION */}

                {editor.kind === 'register' && (

                  <>

                    <label className={labelClass}>

                      Equipment Type

                      <select
                        value={equipmentId}
                        onChange={event =>
                          setEquipmentId(event.target.value)
                        }
                        required
                        className={inputClass}
                      >

                        <option value="">
                          Select a tool
                        </option>

                        {catalog.map(tool => (
                          <option
                            key={tool.id}
                            value={tool.id}
                          >
                            {tool.name}
                          </option>
                        ))}

                      </select>

                    </label>

                    <div className="grid grid-cols-3 gap-2">

                      {([
                        ['single', 'Single Tool'],
                        ['bulk', 'Numbered Batch'],
                        ['custom', 'Custom List']
                      ] as const).map(([value, label]) => (

                        <button
                          key={value}
                          type="button"
                          aria-pressed={registrationMode === value}
                          onClick={() => {
                            setRegistrationMode(value)
                            setSerialNumber('')
                          }}
                          className={`rounded-lg border px-2 py-3 text-xs font-semibold sm:text-sm ${
                            registrationMode === value
                              ? 'border-brand-primary bg-brand-primary text-white'
                              : 'border-app-border text-app-muted'
                          }`}
                        >
                          {label}
                        </button>

                      ))}

                    </div>

                    {registrationMode === 'single' && (

                      <label className={labelClass}>

                        Equipment Identifier

                        <input
                          required
                          maxLength={80}
                          value={assetCode}
                          onChange={event =>
                            setAssetCode(event.target.value)
                          }
                          placeholder="Buffer L or BB-001"
                          className={inputClass}
                        />

                      </label>

                    )}

                    {registrationMode === 'bulk' && (

                      <>

                        <label className={labelClass}>

                          Identifier Prefix

                          <input
                            value={prefix}
                            onChange={event =>
                              setPrefix(event.target.value)
                            }
                            placeholder="BB-"
                            className={inputClass}
                          />

                        </label>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">

                          <label className={labelClass}>

                            Starting Number

                            <input
                              type="number"
                              required
                              min={0}
                              max={999999999}
                              step={1}
                              value={startNumber}
                              onChange={event =>
                                setStartNumber(event.target.value)
                              }
                              className={inputClass}
                            />

                          </label>

                          <label className={labelClass}>

                            Quantity

                            <input
                              type="number"
                              required
                              min={1}
                              max={100}
                              step={1}
                              value={quantity}
                              onChange={event =>
                                setQuantity(event.target.value)
                              }
                              className={inputClass}
                            />

                          </label>

                          <label className={labelClass}>

                            Number Digits

                            <select
                              value={padding}
                              onChange={event =>
                                setPadding(event.target.value)
                              }
                              className={inputClass}
                            >
                              <option value="1">1</option>
                              <option value="2">01</option>
                              <option value="3">001</option>
                              <option value="4">0001</option>
                              <option value="5">00001</option>
                            </select>

                          </label>

                        </div>

                      </>

                    )}

                    {registrationMode === 'custom' && (

                      <label className={labelClass}>

                        One Identifier per Line

                        <textarea
                          required
                          rows={5}
                          value={customCodes}
                          onChange={event =>
                            setCustomCodes(event.target.value)
                          }
                          placeholder={'Buffer L\nBuffer M\nBuffer N'}
                          className={inputClass}
                        />

                      </label>

                    )}

                  </>

                )}

                {/* CONDITION AND TOOL INFORMATION */}

                {(editor.kind === 'register' ||
                  editor.kind === 'edit') && (

                  <>

                    <label className={labelClass}>

                      Equipment Condition

                      <select
                        value={condition}
                        onChange={event =>
                          setCondition(
                            event.target.value as Condition
                          )
                        }
                        className={inputClass}
                      >
                        {conditions.map(item => (
                          <option
                            key={item.value}
                            value={item.value}
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>

                    </label>

                    {(editor.kind === 'edit' ||
                      registrationMode === 'single') && (

                      <label className={labelClass}>

                        Serial Number (Optional)

                        <input
                          value={serialNumber}
                          onChange={event =>
                            setSerialNumber(event.target.value)
                          }
                          placeholder="Manufacturer serial number"
                          className={inputClass}
                        />

                      </label>

                    )}

                    <label className={labelClass}>

                      Equipment Notes

                      <textarea
                        rows={3}
                        value={notes}
                        onChange={event =>
                          setNotes(event.target.value)
                        }
                        className={inputClass}
                      />

                    </label>

                  </>

                )}

                {editor.kind === 'register' && (

                  <div className="rounded-xl border border-app-border bg-app-background p-4">

                    <div className="flex justify-between gap-3">

                      <p className="font-semibold text-app-text">
                        Registration Preview
                      </p>

                      <span className="text-sm text-app-muted">
                        {previewCodes.length} tools
                      </span>

                    </div>

                    <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">

                      {previewCodes.slice(0, 100).map((code, index) => (

                        <div
                          key={`${code}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 text-sm"
                        >

                          <span className="font-medium text-app-text">
                            {code}
                          </span>

                          <span className={
                            existingCodes.has(normalizeCode(code))
                              ? 'text-xs text-red-700'
                              : 'text-xs text-app-muted'
                          }>
                            {existingCodes.has(normalizeCode(code))
                              ? 'Already Registered'
                              : 'New Tool'}
                          </span>

                        </div>

                      ))}

                    </div>

                    {duplicates && (
                      <p className="mt-3 text-sm text-red-700">
                        Duplicate equipment identifiers detected.
                      </p>
                    )}

                    <p className="mt-3 text-xs text-app-muted">
                      Maximum 100 tools per registration.
                      Identifiers must contain 1–80 characters.
                      Condition and notes apply to the entire batch.
                    </p>

                  </div>

                )}

                {/* CUSTODY ASSIGNMENT */}

                {editor.kind === 'assign' && (

                  <>

                    <div className="rounded-xl bg-app-background p-4">

                      <p className="text-xs font-semibold uppercase text-app-muted">
                        Current Holder
                      </p>

                      <p className="mt-2 text-lg font-semibold text-app-text">
                        {holderLabel(editor.asset)}
                      </p>

                    </div>

                    <label className={labelClass}>

                      New Destination

                      <select
                        value={destination}
                        onChange={event => {
                          setDestination(
                            event.target.value as Destination
                          )
                          setConfirmed(false)
                        }}
                        className={inputClass}
                      >

                        <option value="employee">
                          Employee
                        </option>

                        <option value="location">
                          Storage Location
                        </option>

                        <option value="untracked">
                          Unknown Custody
                        </option>

                      </select>

                    </label>

                    {destination === 'employee' && (

                      <label className={labelClass}>

                        Select Employee

                        <select
                          required
                          value={employeeId}
                          onChange={event => {
                            setEmployeeId(event.target.value)
                            setConfirmed(false)
                          }}
                          className={inputClass}
                        >

                          <option value="">
                            Select employee
                          </option>

                          {activeEmployees.map(employee => (

                            <option
                              key={employee.id}
                              value={employee.id}
                            >
                              {employee.name}
                              {' · #'}
                              {employee.employeeNumber}
                            </option>

                          ))}

                        </select>

                      </label>

                    )}

                    {destination === 'location' && (

                      <label className={labelClass}>

                        Select Storage Location

                        <select
                          required
                          value={locationId}
                          onChange={event => {
                            setLocationId(event.target.value)
                            setConfirmed(false)
                          }}
                          className={inputClass}
                        >

                          <option value="">
                            Select location
                          </option>

                          {activeLocations.map(location => (

                            <option
                              key={location.id}
                              value={location.id}
                            >
                              {location.name}
                            </option>

                          ))}

                        </select>

                        {activeLocations.length === 0 && (
                          <span className="mt-2 block text-xs text-amber-700">
                            Create a storage location first.
                          </span>
                        )}

                      </label>

                    )}

                    {destination === 'untracked' && (

                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                        This removes the current holder
                        because the actual location of the
                        tool cannot be confirmed. The
                        previous custody record remains
                        in movement history.

                      </div>

                    )}

                    <label className={labelClass}>

                      Reason for Custody Change

                      <textarea
                        required
                        maxLength={2000}
                        rows={3}
                        value={reason}
                        onChange={event =>
                          setReason(event.target.value)
                        }
                        placeholder="Initial inventory assignment, returned to storage, confirmed handover..."
                        className={inputClass}
                      />

                    </label>

                    <label className="flex items-start gap-3 rounded-lg border border-app-border p-4 text-sm font-medium text-app-text">

                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={event =>
                          setConfirmed(event.target.checked)
                        }
                        className="mt-1 h-4 w-4 accent-brand-secondary"
                      />

                      <span>

                        {destination === 'untracked'
                          ? 'I confirm that the current physical holder cannot be verified.'
                          : 'I confirm that the tool is physically with the selected employee or at the selected location.'}

                      </span>

                    </label>

                    <p className="text-xs text-app-muted">
                      This records actual custody.
                      It does not reserve equipment
                      for a future handover.
                    </p>

                  </>

                )}

                {/* STORAGE LOCATION */}

                {editor.kind === 'location' && (

                  <>

                    <label className={labelClass}>

                      Location Name

                      <input
                        required
                        maxLength={120}
                        value={locationName}
                        onChange={event =>
                          setLocationName(event.target.value)
                        }
                        placeholder="Main Equipment Box"
                        className={inputClass}
                      />

                    </label>

                    <label className={labelClass}>

                      Location Type

                      <select
                        value={locationType}
                        onChange={event =>
                          setLocationType(
                            event.target.value as LocationType
                          )
                        }
                        className={inputClass}
                      >

                        {locationTypes.map(type => (

                          <option
                            key={type.value}
                            value={type.value}
                          >
                            {type.label}
                          </option>

                        ))}

                      </select>

                    </label>

                    <label className={labelClass}>

                      Description

                      <textarea
                        rows={4}
                        value={locationDescription}
                        onChange={event =>
                          setLocationDescription(
                            event.target.value
                          )
                        }
                        placeholder="Storage details, vehicle information or location instructions..."
                        className={inputClass}
                      />

                    </label>

                  </>

                )}

              </fieldset>

              <div className="flex flex-wrap justify-end gap-3 border-t border-app-border p-5">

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
                  disabled={!canSave}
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
                    : editor.kind === 'register'
                      ? `Register ${previewCodes.length} Tool(s)`
                      : editor.kind === 'assign'
                        ? 'Confirm Custody Change'
                        : editor.kind === 'location'
                          ? 'Save Location'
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
