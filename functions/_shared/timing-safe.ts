/**
 * Cloudflare Workers-compatible constant-time secret comparison.
 *
 * Hashes both trimmed inputs with SHA-256 via Web Crypto and compares every
 * byte using bitwise XOR accumulation, avoiding both Node-only imports and
 * secret-length timing leaks. Empty or whitespace-only values never match.
 */
export async function timingSafeSecretEqual(
  candidate: string | null | undefined,
  expected: string | null | undefined,
): Promise<boolean> {
  if (typeof candidate !== 'string' || typeof expected !== 'string') {
    return false
  }

  const normalizedCandidate = candidate.trim()
  const normalizedExpected = expected.trim()
  if (!normalizedCandidate || !normalizedExpected) {
    return false
  }

  const encoder = new TextEncoder()
  const [candidateDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(normalizedCandidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(normalizedExpected)),
  ])

  const candidateBytes = new Uint8Array(candidateDigest)
  const expectedBytes = new Uint8Array(expectedDigest)
  if (candidateBytes.length !== expectedBytes.length) {
    return false
  }

  let diff = 0
  for (let i = 0; i < candidateBytes.length; i += 1) {
    diff |= candidateBytes[i]! ^ expectedBytes[i]!
  }
  return diff === 0
}
