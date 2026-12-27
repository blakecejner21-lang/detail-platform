import {
  useState,
  type FormEvent
} from 'react'

import { companyConfig } from '../../config/company'

// ==========================================
// EQUIPMENT COSTS
// 49.8L.6.1
// ==========================================

type Asset = {
  id: string
  code: string
  name: string
  version: string

  purchaseDate: string | null
  price: number | null
  estimate: number | null

  repairs: number
  spent: number

  retired: string | null
  reason: string | null
  replacement: string | null

  catalogId?: string
  eligible?: boolean

  overrideReason?: string | null
  linkedBy?: string | null
  linkedAt?: string | null

  entries: {
    id: string
    date: string
    amount: number
    note: string
    caseId: string
  }[]
}

type Event = FormEvent<HTMLFormElement>

type Props = {
  item: Asset

  data: {
    assets: Asset[]

    cases: {
      id: string
      assetId: string
      reportedAt: string
      description: string
    }[]
  }

  busy: boolean

  submit: (
    e: Event,
    fn: string,
    action: string,
    args: Record<string, unknown>,
    text?: string
  ) => Promise<void>
}

// ==========================================
// STYLING
// ==========================================

const field =
  'block w-full rounded-lg border border-app-border bg-white p-3 text-base'

const btn =
  'rounded-lg bg-brand-primary px-4 py-3 font-semibold text-white disabled:opacity-50'

// ==========================================
// FORMATTING
// ==========================================

const money = (n: number | null) =>

  n == null

    ? 'Unknown'

    : n.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
      })

const date = (d: string) =>

  new Date(d).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone
  })

const label = (x: Asset) =>
  x.name + ' · ' + x.code

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function EquipmentCosts(
  props: Props
) {

  return (

    <Editor
      key={props.item.id}
      {...props}
    />

  )

}

// ==========================================
// EQUIPMENT COST EDITOR
// ==========================================

function Editor({
  item: x,
  data,
  busy,
  submit
}: Props) {

  const [override, setOverride] =
    useState(false)

  const [selected, select] =
    useState('')

  const [reason, setReason] =
    useState('')

  // ========================================
  // MAINTENANCE HISTORY
  // ========================================

  const cases = data.cases.filter(
    c => c.assetId === x.id
  )

  // ========================================
  // EXISTING REPLACEMENT
  // ========================================

  const linked = data.assets.find(
    y => y.id === x.replacement
  )

  const used = new Set(

    data.assets.map(
      y => y.replacement
    )

  )

  // ========================================
  // ELIGIBLE REPLACEMENT TOOLS
  // ========================================

  const options = data.assets.filter(

    y =>

      y.eligible &&

      !y.retired &&

      y.id !== x.id &&

      !used.has(y.id) &&

      y.catalogId &&

      (y.catalogId !== x.catalogId)
        === override

  )

  const target = options.find(
    y => y.id === selected
  )

  // ========================================
  // SAVE FINANCIAL ACTION
  // ========================================

  function send(
    e: Event,
    action: string,
    confirmation = ''
  ) {

    e.preventDefault()

    const f = new FormData(e.currentTarget)

    const get = (key: string) =>

      String(
        f.get(key) ?? ''
      ).trim() || null

    const linking =

      action === 'replace' ||

      action === 'replace_override'

    if (

      linking && (

        !target ||

        (override && !reason.trim())

      )

    ) return

    void submit(

      e,

      'equipment_finance_047',

      action,

      {
        p_asset_id: x.id,

        p_version: x.version,

        p_date: get('date'),

        p_amount: get('amount'),

        p_estimate: get('estimate'),

        p_case_id: get('case'),

        p_note: get('note'),

        p_replacement_id:

          linking
            ? target?.id
            : null
      },

      confirmation

    )

  }

  return (

    <fieldset
      disabled={busy}
      className="min-w-0 space-y-3 rounded-xl border border-app-border bg-white p-4 text-sm"
    >

      {/* ==================================
          EQUIPMENT SUMMARY
      ================================== */}

      <strong>

        {label(x)}

        {' · Total '}

        {money(x.spent)}

      </strong>

      <p>

        Purchased {
          x.purchaseDate ?? 'date unknown'
        }

        {' · '}

        {money(x.price)}

        {' · Repairs '}

        {money(x.repairs)}

        {' · Estimate '}

        {money(x.estimate)}

      </p>

      {/* ==================================
          REPAIR EXPENSE HISTORY
      ================================== */}

      {x.entries.map(k => (

        <p key={k.id}>

          {k.date}

          {' · '}

          {money(k.amount)}

          {' · '}

          {k.note}

          {' · Case '}

          {k.caseId.slice(0, 8)}

        </p>

      ))}

      {/* ==================================
          RETIRED EQUIPMENT
      ================================== */}

      {x.retired ? (

        <>

          <p>

            Retired {date(x.retired)}

            {' · '}

            {x.reason}

          </p>

          {/* EXISTING REPLACEMENT */}

          {x.replacement ? (

            <div className="space-y-2 break-words">

              <strong>

                Replaced by {

                  linked

                    ? label(linked) +
                      ' · ' +
                      money(linked.price)

                    : x.replacement

                }

              </strong>

              {x.overrideReason && (

                <p>

                  Management override

                  {' · '}

                  {x.overrideReason}

                </p>

              )}

              {x.linkedAt && (

                <p>

                  Linked {date(x.linkedAt)}

                  {' · Admin ID '}

                  {x.linkedBy}

                </p>

              )}

            </div>

          ) : !x.catalogId ? (

            <p>

              Run migration 049 and refresh
              Equipment Manager.

            </p>

          ) : (

            /* ==============================
               REPLACEMENT MANAGEMENT
            ============================== */

            <form
              className="space-y-3"
              onSubmit={e =>

                send(

                  e,

                  override
                    ? 'replace_override'
                    : 'replace',

                  (

                    override

                      ? 'Approve management override?\n' +
                        reason.trim() +
                        '\n'

                      : ''

                  ) +

                  'Permanently replace ' +

                  label(x) +

                  ' with ' +

                  (
                    target
                      ? label(target)
                      : ''
                  ) +

                  '?'

                )

              }
            >

              {/* MANAGEMENT OVERRIDE */}

              <label className="flex items-center gap-2">

                <input
                  type="checkbox"
                  checked={override}

                  onChange={e => {

                    setOverride(e.target.checked)

                    select('')

                    setReason('')

                  }}
                />

                Management override · Use a
                different catalog item

              </label>

              {/* REPLACEMENT SELECTION */}

              <label className="block">

                Replacement tool

                <select
                  className={field}
                  required
                  value={selected}

                  onChange={e => {

                    select(e.target.value)

                    setReason('')

                  }}
                >

                  <option value="">

                    {

                      options.length

                        ? 'Choose a replacement'

                        : 'No eligible tools in this group'

                    }

                  </option>

                  {options.map(y => (

                    <option
                      key={y.id}
                      value={y.id}
                    >

                      {label(y)}

                    </option>

                  ))}

                </select>

              </label>

              {/* OVERRIDE EXPLANATION */}

              {override && target && (

                <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-950">

                  <p>

                    {label(target)} belongs
                    to a different catalog entry.
                    This link is permanent.

                  </p>

                  <label>

                    Why is this tool a suitable
                    replacement?

                    <textarea
                      name="note"
                      className={field}
                      required
                      maxLength={500}
                      value={reason}
                      onChange={e =>
                        setReason(e.target.value)
                      }
                    />

                  </label>

                </div>

              )}

              {/* SAVE REPLACEMENT */}

              <button
                className={btn}
                disabled={

                  !target ||

                  (override && !reason.trim())

                }
              >

                {

                  override

                    ? 'Review override'

                    : 'Link replacement'

                }

              </button>

            </form>

          )}

        </>

      ) : (

        <>

          {/* ==============================
              PURCHASE DETAILS
          ============================== */}

          <form
            className="space-y-3"
            onSubmit={e => send(e, 'save')}
          >

            <label className="block">

              Purchase date

              <input
                className={field}
                type="date"
                name="date"
                defaultValue={
                  x.purchaseDate ?? ''
                }
              />

            </label>

            <label className="block">

              Purchase price ($)

              <input
                className={field}
                type="number"
                name="amount"
                min="0"
                step=".01"
                defaultValue={x.price ?? ''}
              />

            </label>

            <label className="block">

              Replacement estimate ($)

              <input
                className={field}
                type="number"
                name="estimate"
                min="0"
                step=".01"
                defaultValue={
                  x.estimate ?? ''
                }
              />

            </label>

            <button className={btn}>

              Save purchase details

            </button>

          </form>

          {/* ==============================
              REPAIR EXPENSES
          ============================== */}

          <h3 className="font-bold">

            Repair expenses

          </h3>

          {cases.length ? (

            <form
              className="space-y-2"

              onSubmit={e =>

                send(

                  e,

                  'expense',

                  'Record this expense permanently?'

                )

              }
            >

              <select
                className={field}
                name="case"
                aria-label="Maintenance case"
                required
              >

                <option value="">

                  Select case

                </option>

                {cases.map(c => (

                  <option
                    key={c.id}
                    value={c.id}
                  >

                    {date(c.reportedAt)}

                    {' · '}

                    {c.description.slice(0, 70)}

                  </option>

                ))}

              </select>

              <label className="block">

                Expense date

                <input
                  className={field}
                  name="date"
                  type="date"
                  required
                />

              </label>

              <input
                className={field}
                name="amount"
                type="number"
                min=".01"
                step=".01"
                placeholder="Repair cost ($)"
                required
              />

              <input
                className={field}
                name="note"
                maxLength={500}
                placeholder="Expense description"
                required
              />

              <button className={btn}>

                Record expense

              </button>

            </form>

          ) : (

            <p>No maintenance cases.</p>

          )}

          {/* ==============================
              EQUIPMENT RETIREMENT
          ============================== */}

          <details>

            <summary className="text-red-700">

              Retire equipment

            </summary>

            <form
              className="space-y-2"

              onSubmit={e =>

                send(

                  e,

                  'retire',

                  'Permanently retire ' +

                  label(x) +

                  ' and close all unresolved cases?'

                )

              }
            >

              <p>

                Return to storage and save all
                expenses first. This is permanent.

              </p>

              <input
                className={field}
                name="note"
                maxLength={500}
                placeholder="Retirement reason"
                required
              />

              <button className={btn}>

                Retire tool

              </button>

            </form>

          </details>

        </>

      )}

    </fieldset>

  )

}