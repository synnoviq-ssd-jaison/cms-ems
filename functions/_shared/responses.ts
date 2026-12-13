export function jsonNoStore(body: unknown, status: number = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders)
  headers.set('Content-Type', 'application/json')
  headers.set('Cache-Control', 'no-store')
  return new Response(JSON.stringify(body), { status, headers })
}

export function errorResponse(
  code: string,
  message: string,
  status: number,
  extraHeaders?: HeadersInit,
): Response {
  return jsonNoStore({ error: { code, message } }, status, extraHeaders)
}
