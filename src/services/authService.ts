import { supabase } from '../lib/supabase'
import { companyConfig } from '../config/company'

export type AccountRole = 'admin' | 'employee' | 'customer'

export type AccountMembership = {
  companyId: string
  userId: string
  role: AccountRole
}

export const roleRoutes: Record<AccountRole, string> = {
  admin: '/admin',
  employee: '/employee',
  customer: '/customer',
}

// Retrieve the user's company membership and role.

export async function getAccountMembership(
  userId: string
): Promise<AccountMembership> {

  const { data: company, error: companyError } = await supabase
    .from('companies')
    .select('id')
    .eq('slug', companyConfig.id)
    .maybeSingle()

  if (companyError) {
    throw companyError
  }

  if (!company) {
    throw new Error('Your account does not have access to this company.')
  }

  const { data: membership, error: membershipError } = await supabase
    .from('company_memberships')
    .select('company_id, user_id, role')
    .eq('company_id', company.id)
    .eq('user_id', userId)
    .maybeSingle()

  if (membershipError) {
    throw membershipError
  }

  if (!membership) {
    throw new Error('No account role has been assigned.')
  }

  const role = membership.role

  if (
    role !== 'admin' &&
    role !== 'employee' &&
    role !== 'customer'
  ) {
    throw new Error('Invalid account role.')
  }

  return {
    companyId: membership.company_id,
    userId: membership.user_id,
    role,
  }
}

// Sign in using Supabase authentication.

export async function signIn(
  email: string,
  password: string
) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    throw error
  }

  if (!data.user) {
    throw new Error('Unable to authenticate account.')
  }

  try {
    const membership = await getAccountMembership(data.user.id)

    return {
      user: data.user,
      session: data.session,
      membership,
    }
  } catch (error) {
    await supabase.auth.signOut({ scope: 'local' })
    throw error
  }
}

// Sign out of the current device.

export async function signOut() {
  const { error } = await supabase.auth.signOut({
    scope: 'local',
  })

  if (error) {
    throw error
  }
}