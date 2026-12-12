import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

export type UserRole = 'director' | 'system_manager' | 'dept_lead' | 'employee'

export interface CallerProfile {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
}

export interface AuthenticatedContext {
  userClient: SupabaseClient
  adminClient: SupabaseClient
  caller: CallerProfile
}

export async function authenticateDirector(req: Request): Promise<
  | { ok: true; context: AuthenticatedContext }
  | { ok: false; status: number; code: string; message: string }
> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    return {
      ok: false,
      status: 500,
      code: 'SERVER_CONFIG_ERROR',
      message: 'Missing required server environment configuration.',
    }
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Missing or invalid Authorization header.',
    }
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser()

  if (userError || !user) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_TOKEN',
      message: 'Invalid or expired authentication token.',
    }
  }

  const { data: profile, error: profileError } = await userClient
    .from('users')
    .select('id, email, full_name, role, is_active')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError || !profile) {
    return {
      ok: false,
      status: 403,
      code: 'PROFILE_NOT_FOUND',
      message: 'Authenticated user profile not found.',
    }
  }

  if (!profile.is_active) {
    return {
      ok: false,
      status: 403,
      code: 'ACCOUNT_INACTIVE',
      message: 'Authenticated user account is inactive.',
    }
  }

  if (profile.role !== 'director') {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Only active directors can invite users.',
    }
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  return {
    ok: true,
    context: {
      userClient,
      adminClient,
      caller: profile as CallerProfile,
    },
  }
}
