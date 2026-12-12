import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { authenticateDirector } from '../_shared/auth.ts'
import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts'
import { validateInviteRequest } from '../_shared/validation.ts'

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

  if (input.department_id) {
    const { data: department, error: deptError } = await adminClient
      .from('departments')
      .select('id')
      .eq('id', input.department_id)
      .maybeSingle()

    if (deptError) {
      return errorResponse('DATABASE_ERROR', 'Failed to verify department.', 500)
    }

    if (!department) {
      return errorResponse('INVALID_DEPARTMENT', 'The specified department does not exist.', 400)
    }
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
    const { error: updateError } = await userClient.rpc('update_user_profile', {
      target: invitedUserId,
      profile_name: input.full_name,
      profile_department: input.department_id ?? '',
      capacity: input.daily_capacity_hours,
      active: input.is_active ?? true,
    })

    if (updateError) {
      return errorResponse('PROFILE_SYNC_FAILED', updateError.message, 500)
    }

    const { error: roleError } = await userClient.rpc('set_user_role', {
      target: invitedUserId,
      new_role: input.role,
    })

    if (roleError) {
      return errorResponse('ROLE_ASSIGNMENT_FAILED', roleError.message, 500)
    }
  } else {
    const { error: createError } = await userClient.rpc('create_user_profile', {
      target: invitedUserId,
      profile_name: input.full_name,
      profile_department: input.department_id ?? '',
      capacity: input.daily_capacity_hours,
      active: input.is_active ?? true,
    })

    if (createError) {
      return errorResponse('PROFILE_CREATE_FAILED', createError.message, 500)
    }

    const { error: roleError } = await userClient.rpc('set_user_role', {
      target: invitedUserId,
      new_role: input.role,
    })

    if (roleError) {
      return errorResponse('ROLE_ASSIGNMENT_FAILED', roleError.message, 500)
    }
  }

  return jsonResponse(
    {
      user: {
        id: invitedUserId,
        email: input.email,
        full_name: input.full_name,
        role: input.role,
        department_id: input.department_id,
        daily_capacity_hours: input.daily_capacity_hours,
        is_active: input.is_active ?? true,
      },
    },
    201,
  )
})
