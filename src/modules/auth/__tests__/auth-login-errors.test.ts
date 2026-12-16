import { afterEach, describe, expect, it, vi } from 'vitest';
import { loginWithEmailPassword } from '@/modules/auth/services/auth.service';

describe('loginWithEmailPassword error handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('distinguishes HTTP 500 non-JSON HTML responses as server errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html><title>An error has occurred</title></html>', {
          status: 500,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    await expect(
      loginWithEmailPassword({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toThrow('Server error. Please try again later.');
  });

  it('reports HTTP 401, 403, 429, and network failures accurately', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 401 })),
    );
    await expect(
      loginWithEmailPassword({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toThrow('Invalid email or password.');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 403 })),
    );
    await expect(
      loginWithEmailPassword({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toThrow('Access or request validation failed.');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 429 })),
    );
    await expect(
      loginWithEmailPassword({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toThrow('Too many login attempts. Please try again later.');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    );
    await expect(
      loginWithEmailPassword({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toThrow('Unable to connect to the server.');
  });
});
