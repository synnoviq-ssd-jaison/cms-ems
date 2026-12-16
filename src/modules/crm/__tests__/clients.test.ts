import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ClientsModuleError,
  archiveClient,
  createClient,
  listClients,
  updateClient,
} from '@/modules/crm/services/clients.service'
import { clientFormSchema } from '@/modules/crm/schemas/clients.schemas'

const mockOrder = vi.fn()
const mockIs = vi.fn()
const mockEq = vi.fn()
const mockIlike = vi.fn()
const mockMaybeSingle = vi.fn()
const mockSingle = vi.fn()
const mockInsert = vi.fn()
const mockUpdate = vi.fn()
const mockSelect = vi.fn()

const mockGetCurrentAuthenticatedUser = vi.fn()

vi.mock('@/modules/auth/services/auth.service', () => ({
  getCurrentAuthenticatedUser: () => mockGetCurrentAuthenticatedUser(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (...args: unknown[]) => {
        mockSelect(...args)
        return {
          order: (...orderArgs: unknown[]) => {
            mockOrder(...orderArgs)
            return {
              is: (...isArgs: unknown[]) => mockIs(...isArgs),
              eq: (...eqArgs: unknown[]) => mockEq(...eqArgs),
              ilike: (...ilikeArgs: unknown[]) => mockIlike(...ilikeArgs),
            }
          },
          ilike: (...ilikeArgs: unknown[]) => {
            mockIlike(...ilikeArgs)
            return {
              is: () => ({
                maybeSingle: (...msArgs: unknown[]) => mockMaybeSingle(...msArgs),
              }),
              neq: () => ({
                is: () => ({
                  maybeSingle: (...msArgs: unknown[]) => mockMaybeSingle(...msArgs),
                }),
              }),
            }
          },
        }
      },
      insert: (...args: unknown[]) => {
        mockInsert(...args)
        return {
          select: () => ({
            single: (...sArgs: unknown[]) => mockSingle(...sArgs),
          }),
        }
      },
      update: (...args: unknown[]) => {
        mockUpdate(...args)
        return {
          eq: (...eqArgs: unknown[]) => {
            mockEq(...eqArgs)
            return {
              select: () => ({
                single: (...sArgs: unknown[]) => mockSingle(...sArgs),
              }),
            }
          },
        }
      },
    }),
  },
}))

const syntheticRow = {
  id: 'client-1',
  company_name: 'Synthetic Corp',
  primary_contact: 'Jane Synthetic',
  email: 'jane@synthetic.test',
  country: 'Austin',
  owner_id: 'owner-1',
  created_at: '2026-12-14T00:00:00Z',
}

describe('clients module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentAuthenticatedUser.mockResolvedValue({ user: { id: 'owner-1' } })
    mockIs.mockResolvedValue({ data: [syntheticRow], error: null })
    mockMaybeSingle.mockResolvedValue({ data: null, error: null })
    mockSingle.mockResolvedValue({ data: syntheticRow, error: null })
    mockEq.mockResolvedValue({ error: null })
  })

  it('validates client form schema', () => {
    expect(
      clientFormSchema.safeParse({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '+1 555 010 2030',
        industry: 'Technology',
        accountOwner: 'Director Synthetic',
        status: 'Active',
        city: 'Austin',
        notes: 'Test',
      }).success,
    ).toBe(true)
  })

  it('fetches authorized client records', async () => {
    const clients = await listClients()
    expect(clients).toHaveLength(1)
    expect(clients[0].companyName).toBe('Synthetic Corp')
  })

  it('creates a client and prevents duplicate company names', async () => {
    const created = await createClient({
      companyName: 'Synthetic Corp',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      contactPhone: '+1 555 010 2030',
      industry: 'Technology',
      accountOwner: 'Director Synthetic',
      status: 'Active',
      city: 'Austin',
      notes: 'Test',
    })
    expect(created.companyName).toBe('Synthetic Corp')

    mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'existing-1' }, error: null })
    await expect(
      createClient({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '+1 555 010 2030',
        industry: 'Technology',
        accountOwner: 'Director Synthetic',
        status: 'Active',
        city: 'Austin',
        notes: 'Test',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)
  })

  it('updates a client and archives without chaining select()', async () => {
    const updated = await updateClient('client-1', {
      companyName: 'Synthetic Corp',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      contactPhone: '+1 555 010 2030',
      industry: 'Technology',
      accountOwner: 'Director Synthetic',
      status: 'Active',
      city: 'Austin',
      notes: 'Updated',
    })
    expect(updated.id).toBe('client-1')

    await archiveClient('client-1')
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    )
  })

  it('unwraps array responses from proxy and rejects empty arrays on create/update', async () => {
    mockSingle.mockResolvedValueOnce({ data: [syntheticRow], error: null })
    const createdFromArray = await createClient({
      companyName: 'Synthetic Corp',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      contactPhone: '+1 555 010 2030',
      industry: 'Technology',
      accountOwner: 'Director Synthetic',
      status: 'Active',
      city: 'Austin',
      notes: 'Test',
    })
    expect(createdFromArray.id).toBe('client-1')
    expect(createdFromArray.companyName).toBe('Synthetic Corp')

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      createClient({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '+1 555 010 2030',
        industry: 'Technology',
        accountOwner: 'Director Synthetic',
        status: 'Active',
        city: 'Austin',
        notes: 'Test',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      updateClient('client-1', {
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '+1 555 010 2030',
        industry: 'Technology',
        accountOwner: 'Director Synthetic',
        status: 'Active',
        city: 'Austin',
        notes: 'Test',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)
  })
})
