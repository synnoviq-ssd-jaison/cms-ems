export const SESSION_COOKIE_NAME = 'cms_ems_sid'
export const EIGHT_HOURS_SECONDS = 8 * 60 * 60

export function parseSessionCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) {
    return null
  }
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split('=')
    if (rawName === SESSION_COOKIE_NAME) {
      return rest.join('=') || null
    }
  }
  return null
}

export function buildSessionCookie(sessionId: string, isHttps: boolean): string {
  const attributes = [
    `${SESSION_COOKIE_NAME}=${sessionId}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${EIGHT_HOURS_SECONDS}`,
  ]
  if (isHttps) {
    attributes.push('Secure')
  }
  return attributes.join('; ')
}

export function clearSessionCookie(isHttps: boolean): string {
  const attributes = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ]
  if (isHttps) {
    attributes.push('Secure')
  }
  return attributes.join('; ')
}
