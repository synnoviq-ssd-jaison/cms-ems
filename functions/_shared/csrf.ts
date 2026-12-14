export function validateOrigin(request: Request, allowedOrigin?: string): boolean {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return true
  }
  const origin = request.headers.get('Origin')
  if (!origin) {
    return false
  }
  const requestOrigin = new URL(request.url).origin
  if (origin === requestOrigin) {
    return true
  }
  if (allowedOrigin && origin === allowedOrigin) {
    return true
  }
  return false
}
