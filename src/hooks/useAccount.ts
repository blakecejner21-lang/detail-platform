import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getAccountMembership } from '../services/authService'
import type { AccountMembership } from '../services/authService'

type Identity = {
  userId: string
}

export type AccountState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'authenticated'; membership: AccountMembership }
  | { status: 'error'; message: string }

export function useAccount(): AccountState {
  const [identity, setIdentity] = useState<
    Identity | null | undefined
  >(undefined)

  const [result, setResult] = useState<{
    identity: Identity
    account: AccountState
  } | null>(null)

  // Monitor Supabase authentication changes.

  useEffect(() => {
    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        const userId = session?.user.id

        setIdentity((previous) => {
          if (!userId) return null

          if (previous?.userId === userId) {
            return previous
          }

          return { userId }
        })
      })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // Retrieve the authenticated user's membership.

  useEffect(() => {
    if (!identity) return

    let active = true

    getAccountMembership(identity.userId)
      .then((membership) => {
        if (!active) return

        setResult({
          identity,
          account: {
            status: 'authenticated',
            membership,
          },
        })
      })
      .catch((error: unknown) => {
        if (!active) return

        setResult({
          identity,
          account: {
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Unable to retrieve account permissions.',
          },
        })
      })

    return () => {
      active = false
    }
  }, [identity])

  if (identity === undefined) {
    return { status: 'loading' }
  }

  if (identity === null) {
    return { status: 'signed-out' }
  }

  if (!result || result.identity !== identity) {
    return { status: 'loading' }
  }

  return result.account
}