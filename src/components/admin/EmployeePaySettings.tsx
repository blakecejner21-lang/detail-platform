import { useEffect, useRef, useState } from 'react'

import { Wallet } from 'lucide-react'

import { supabase } from '../../lib/supabase'

type Props = {
  companyId: string
  employeeId: string
}

export default function EmployeePaySettings({
  companyId,
  employeeId
}: Props) {

  const [rate, setRate] = useState('')

  const [savedRate, setSavedRate] =
    useState<number | null>(null)

  const [loading, setLoading] = useState(true)

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')

  const [message, setMessage] = useState('')

  const lock = useRef(false)

  useEffect(() => {

    let active = true

    async function load() {

      try {

        const { data, error } = await supabase

          .from('employee_pay_rates')

          .select('hourly_rate_cents')

          .eq('company_id', companyId)

          .eq('employee_id', employeeId)

          .maybeSingle()

        if (error) throw error

        if (!active) return

        const cents = data?.hourly_rate_cents ?? null

        setSavedRate(cents)

        setRate(
          cents === null
            ? ''
            : (cents / 100).toFixed(2)
        )

      } catch (error) {

        if (active) {

          setError(
            (error as { message?: string })?.message ||
            'Unable to load pay rate.'
          )

        }

      } finally {

        if (active) setLoading(false)

      }

    }

    void load()

    return () => {
      active = false
    }

  }, [companyId, employeeId])

  const cents = Math.round(Number(rate) * 100)

  const valid =

    /^\d+(\.\d{1,2})?$/.test(rate.trim()) &&

    Number.isSafeInteger(cents) &&

    cents >= 0 &&

    cents <= 100000

  async function save() {

    if (
      !valid ||
      loading ||
      lock.current
    ) return

    lock.current = true

    setSaving(true)

    setError('')

    setMessage('')

    try {

      const { error } = await supabase

        .from('employee_pay_rates')

        .upsert({

          company_id: companyId,

          employee_id: employeeId,

          hourly_rate_cents: cents,

          updated_at: new Date().toISOString()

        }, {

          onConflict: 'company_id,employee_id'

        })

      if (error) throw error

      setSavedRate(cents)

      setMessage('Hourly pay rate saved.')

    } catch (error) {

      setError(
        (error as { message?: string })?.message ||
        'Unable to save pay rate.'
      )

    } finally {

      lock.current = false

      setSaving(false)

    }

  }

  return (
    <section className="space-y-4 rounded-xl border border-app-border bg-white p-5">

      <h2 className="flex items-center gap-2 text-lg font-bold text-app-text">

        <Wallet
          size={22}
          className="text-brand-secondary"
        />

        Compensation

      </h2>

      <p className="text-sm text-app-muted">

        Configure the employee's hourly base rate.
        Changes apply to newly started shifts.

      </p>

      <p className="text-sm font-semibold text-app-text">

        Current rate: {

          savedRate === null

            ? 'Not configured'

            : `$${(savedRate / 100).toFixed(2)} / hour`

        }

      </p>

      <label className="block text-sm font-medium text-app-text">

        Hourly Rate ($)

        <input
          type="number"
          min="0"
          max="1000"
          step="0.01"
          inputMode="decimal"
          value={rate}
          disabled={loading || saving}
          onChange={event =>
            setRate(event.target.value)
          }
          className="mt-2 w-full rounded-lg border border-app-border px-4 py-3 text-sm"
        />

      </label>

      <button
        type="button"
        onClick={() => void save()}
        disabled={!valid || loading || saving}
        className="rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >

        {saving ? 'Saving...' : 'Save Hourly Rate'}

      </button>

      {error && (

        <p role="alert" className="text-sm text-red-700">

          {error}

        </p>

      )}

      {message && (

        <p role="status" className="text-sm text-green-700">

          {message}

        </p>

      )}

      <p className="text-xs text-app-muted">

        This is base compensation only. Overtime,
        commissions, reimbursements, paid tips and
        payroll approval are separate records.

      </p>

    </section>
  )

}