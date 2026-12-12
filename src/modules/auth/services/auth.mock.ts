import type {
  LoginFormValues,
  MockAuthSubmitResult,
} from '@/modules/auth/types/auth.types'

/**
 * INTEGRATION BOUNDARY — AUTHENTICATION UI PLACEHOLDER
 * ---------------------------------------------------------------------------
 * Replace `mockLoginSubmit` with a call to the sanctioned authentication
 * service (e.g., Supabase Auth) when backend integration is enabled.
 * This placeholder never verifies credentials, never creates tokens/sessions,
 * and never reports that login succeeded.
 */
export async function mockLoginSubmit(
  values: LoginFormValues,
): Promise<MockAuthSubmitResult> {
  await new Promise((resolve) => setTimeout(resolve, 650))

  return {
    status: 'integration_pending',
    validatedEmail: values.email.trim(),
    message:
      'Client-side validation passed. Authentication backend is not connected yet—no credentials were verified and no session was created.',
  }
}
