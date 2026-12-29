import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { authenticateDirector } from '../_shared/auth.ts'
import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts'
import { validateInviteRequest } from '../_shared/validation.ts'

function mapProfileRoleRpcError(
  error: { code?: string; message: string },
  fallbackCode: 'PROFILE_SYNC_FAILED' | 'PROFILE_CREATE_FAILED',
): Response {
  if (error.code === '42501') {
    return errorResponse('FORBIDDEN', error.message, 403)
  }
  if (error.code === '22023' || error.code === '22P02') {
    return errorResponse('VALIDATION_ERROR', error.message, 400)
  }
  if (error.code === 'P0002') {
    return errorResponse('PROFILE_NOT_FOUND', error.message, 404)
  }
  return errorResponse(fallbackCode, error.message, 500)
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return errorResponse('METHOD_NOT_ALLOWED', 'Only POST requests are supported.', 405)
  }

  const authResult = await authenticateDirector(req)
  if (!authResult.ok) {
    return errorResponse(authResult.code, authResult.message, authResult.status)
  }

  const { userClient, adminClient } = authResult.context

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  const validation = validateInviteRequest(rawBody)
  if (!validation.ok) {
    return errorResponse('VALIDATION_ERROR', validation.message, 400)
  }

  const input = validation.data

  const { data: existingUser, error: existingError } = await adminClient
    .from('users')
    .select('id')
    .eq('email', input.email)
    .maybeSingle()

  if (existingError) {
    return errorResponse('DATABASE_ERROR', 'Failed to verify email uniqueness.', 500)
  }

  if (existingUser) {
    return errorResponse('DUPLICATE_EMAIL', 'A user with this email already exists.', 409)
  }

  const defaultRedirect = Deno.env.get('SITE_URL')
    ? `${Deno.env.get('SITE_URL')}/accept-invite`
    : undefined

  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
    input.email,
    {
      redirectTo: input.redirect_to ?? defaultRedirect,
      data: {
        full_name: input.full_name,
        role: input.role,
      },
    },
  )

  if (inviteError || !inviteData.user) {
    const status = inviteError?.message?.toLowerCase().includes('already') ? 409 : 400
    return errorResponse(
      status === 409 ? 'DUPLICATE_EMAIL' : 'INVITE_FAILED',
      inviteError?.message ?? 'Failed to send invitation.',
      status,
    )
  }

  const invitedUserId = inviteData.user.id

  const { data: triggeredProfile } = await adminClient
    .from('users')
    .select('id')
    .eq('id', invitedUserId)
    .maybeSingle()

  if (triggeredProfile) {
    const { error: syncError } = await userClient.rpc('update_user_profile_and_role', {
      p_target_user_id: invitedUserId,
      p_full_name: input.full_name,
      p_department: input.department,
      p_daily_capacity_hrs: input.daily_capacity_hrs,
      p_is_active: input.is_active ?? true,
      p_update_role: true,
      p_role: input.role,
      p_update_gender_category: false,
      p_gender_category: null,
    })

    if (syncError) {
      return mapProfileRoleRpcError(syncError, 'PROFILE_SYNC_FAILED')
    }
  } else {
    const { error: createError } = await userClient.rpc('create_user_profile_and_role', {
      p_target_user_id: invitedUserId,
      p_full_name: input.full_name,
      p_department: input.department,
      p_daily_capacity_hrs: input.daily_capacity_hrs,
      p_is_active: input.is_active ?? true,
      p_role: input.role,
    })

    if (createError) {
      return mapProfileRoleRpcError(createError, 'PROFILE_CREATE_FAILED')
    }
  }

  return jsonResponse(
    {
      user: {
        id: invitedUserId,
        email: input.email,
        full_name: input.full_name,
        role: input.role,
        department: input.department,
        daily_capacity_hrs: input.daily_capacity_hrs,
        is_active: input.is_active ?? true,
      },
    },
    201,
  )
})
