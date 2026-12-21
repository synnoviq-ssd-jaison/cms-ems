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
const mockNot = vi.fn()
const mockEq = vi.fn()
const mockIlike = vi.fn()
const mockMaybeSingle = vi.fn()
const mockSingle = vi.fn()
const mockInsert = vi.fn()
const mockUpdate = vi.fn()
const mockSelect = vi.fn()
const mockRpc = vi.fn().mockResolvedValue({ error: null })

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
              not: (...notArgs: unknown[]) => mockNot(...notArgs),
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
    rpc: (...args: unknown[]) => mockRpc(...args),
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
    mockNot.mockResolvedValue({ data: [{ ...syntheticRow, deleted_at: '2026-12-15T00:00:00Z' }], error: null })
    mockMaybeSingle.mockResolvedValue({ data: null, error: null })
    mockSingle.mockResolvedValue({ data: syntheticRow, error: null })
    mockEq.mockResolvedValue({ error: null })
  })

  it('validates client form schema for persisted fields and rejects invalid input', () => {
    expect(
      clientFormSchema.safeParse({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        city: 'Austin',
      }).success,
    ).toBe(true)

    expect(
      clientFormSchema.safeParse({
        companyName: 'A',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        city: 'Austin',
      }).success,
    ).toBe(false)

    expect(
      clientFormSchema.safeParse({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'invalid-email',
        city: 'Austin',
      }).success,
    ).toBe(false)

    expect(
      clientFormSchema.safeParse({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '9876543210',
        city: 'India',
      }),
    ).toMatchObject({
      success: true,
      data: { contactPhone: '+919876543210' },
    })

    expect(
      clientFormSchema.safeParse({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        contactPhone: '12345',
        city: 'India',
      }).success,
    ).toBe(false)
  })

  it('fetches active and archived client records with accurate status mapping', async () => {
    const activeClients = await listClients()
    expect(activeClients).toHaveLength(1)
    expect(activeClients[0].companyName).toBe('Synthetic Corp')
    expect(activeClients[0].status).toBe('Active')
    expect(activeClients[0].isArchived).toBe(false)

    const archivedClients = await listClients({ status: 'Archived' })
    expect(mockNot).toHaveBeenCalledWith('deleted_at', 'is', null)
    expect(archivedClients).toHaveLength(1)
    expect(archivedClients[0].status).toBe('Archived')
    expect(archivedClients[0].isArchived).toBe(true)
  })

  it('creates a client, escapes SQL wildcards, and prevents duplicate company names', async () => {
    const created = await createClient({
      companyName: 'Synthetic_Corp%1',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      city: 'Austin',
    })
    expect(created.companyName).toBe('Synthetic Corp')
    expect(mockIlike).toHaveBeenCalledWith('company_name', 'Synthetic\\_Corp\\%1')
    expect(mockInsert).toHaveBeenCalledWith({
      company_name: 'Synthetic_Corp%1',
      primary_contact: 'Jane Synthetic',
      email: 'jane@synthetic.test',
      country: 'Austin',
      owner_id: 'owner-1',
    })

    mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'existing-1' }, error: null })
    await expect(
      createClient({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        city: 'Austin',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)
  })

  it('updates a client and archives without chaining select()', async () => {
    const updated = await updateClient('client-1', {
      companyName: 'Synthetic Corp',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      city: 'Austin',
    })
    expect(updated.id).toBe('client-1')
    expect(mockUpdate).toHaveBeenCalledWith({
      company_name: 'Synthetic Corp',
      primary_contact: 'Jane Synthetic',
      email: 'jane@synthetic.test',
      country: 'Austin',
    })

    await archiveClient('client-1')
    expect(mockRpc).toHaveBeenCalledWith('archive_client', {
      p_client_id: 'client-1',
    })
  })

  it('unwraps array responses from proxy and rejects empty arrays on create/update', async () => {
    mockSingle.mockResolvedValueOnce({ data: [syntheticRow], error: null })
    const createdFromArray = await createClient({
      companyName: 'Synthetic Corp',
      contactName: 'Jane Synthetic',
      contactEmail: 'jane@synthetic.test',
      city: 'Austin',
    })
    expect(createdFromArray.id).toBe('client-1')
    expect(createdFromArray.companyName).toBe('Synthetic Corp')

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      createClient({
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        city: 'Austin',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      updateClient('client-1', {
        companyName: 'Synthetic Corp',
        contactName: 'Jane Synthetic',
        contactEmail: 'jane@synthetic.test',
        city: 'Austin',
      }),
    ).rejects.toBeInstanceOf(ClientsModuleError)
  })
})
