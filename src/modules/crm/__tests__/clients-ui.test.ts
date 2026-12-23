import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientsPage } from '@/modules/crm/pages/ClientsPage'
import type { Client } from '@/modules/crm/types/crm.types'

let stateSlots: unknown[] = []
let stateCursor = 0
let searchQueryValue = ''

const mockSetSearchParams = vi.fn()
const mockOpenDrawer = vi.fn()
const mockRefetch = vi.fn()
const mockUseClients = vi.fn()

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: (initial: unknown) => {
      const idx = stateCursor++
      if (!(idx in stateSlots)) {
        stateSlots[idx] = typeof initial === 'function' ? (initial as () => unknown)() : initial
      }
      const setter = (next: unknown) => {
        stateSlots[idx] =
          typeof next === 'function' ? (next as (prev: unknown) => unknown)(stateSlots[idx]) : next
      }
      return [stateSlots[idx], setter]
    },
    useCallback: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
    useMemo: <T>(factory: () => T) => factory(),
    useEffect: () => {},
  }
})

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useSearchParams: () => [
      new URLSearchParams(searchQueryValue ? { q: searchQueryValue } : {}),
      mockSetSearchParams,
    ],
  }
})

vi.mock('@/components/layout/layout-context', () => ({
  useLayoutContext: () => ({ openDrawer: mockOpenDrawer }),
}))

vi.mock('@/modules/crm/components/ClientFormDialog', () => ({
  ClientFormDialog: () => null,
}))

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: () => null,
}))

const mockArchiveMutateAsync = vi.fn()

vi.mock('@/modules/auth', () => ({
  useAuth: () => ({ user: { role: 'director' } }),
}))

vi.mock('@/modules/crm/hooks/useClients', () => ({
  useClients: (filters: unknown) => mockUseClients(filters),
  useArchivedClients: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useCreateClientMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateClientMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveClientMutation: () => ({ mutateAsync: mockArchiveMutateAsync, isPending: false }),
  useRestoreClientMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

function collectNodes(
  node: unknown,
  out: ReactElement<Record<string, unknown>>[] = [],
): ReactElement<Record<string, unknown>>[] {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) collectNodes(item, out)
    return out
  }
  const el = node as ReactElement<Record<string, unknown>>
  out.push(el)
  if (typeof el.type === 'function') {
    const rendered = (el.type as (props: Record<string, unknown>) => unknown)(el.props)
    collectNodes(rendered, out)
    return out
  }
  if (el.props?.children) {
    collectNodes(el.props.children, out)
  }
  return out
}

function textOf(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (!node || typeof node !== 'object') return ''
  if (Array.isArray(node)) return node.map(textOf).join('')
  const el = node as ReactElement<Record<string, unknown>>
  if (typeof el.type === 'function') {
    return textOf((el.type as (props: Record<string, unknown>) => unknown)(el.props))
  }
  return textOf(el.props?.children)
}

function renderClientsPage(): ReactElement<Record<string, unknown>>[] {
  stateCursor = 0
  return collectNodes(ClientsPage())
}

const activeClient: Client = {
  id: 'client-1',
  companyName: 'Northstar Logistics',
  contactName: 'Priya Nair',
  contactEmail: 'priya@northstar.test',
  accountOwner: 'owner-1',
  status: 'Active',
  isArchived: false,
  city: 'Bengaluru',
  createdAt: '2026-12-10T00:00:00Z',
}

const archivedClient: Client = {
  id: 'client-2',
  companyName: 'Legacy Retail Ltd',
  contactName: 'Arjun Rao',
  contactEmail: 'arjun@legacy.test',
  accountOwner: 'owner-1',
  status: 'Archived',
  isArchived: true,
  archivedAt: '2026-12-12T00:00:00Z',
  city: 'Chennai',
  createdAt: '2026-12-01T00:00:00Z',
}

describe('ClientsPage UI behavior', () => {
  beforeEach(() => {
    stateSlots = []
    stateCursor = 0
    searchQueryValue = ''
    vi.clearAllMocks()
    mockRefetch.mockResolvedValue(undefined)
  })

  it('filters by contact, email, and location without server search dropping records', () => {
    searchQueryValue = 'priya@northstar.test'
    mockUseClients.mockReturnValue({
      data: [activeClient, { ...activeClient, id: 'client-3', companyName: 'Beta Works', contactName: 'Sam Lee', contactEmail: 'sam@beta.test', city: 'Pune' }],
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mockRefetch,
    })

    const nodes = renderClientsPage()
    expect(mockUseClients).toHaveBeenCalledWith({ includeArchived: false })
    expect(textOf(nodes[0])).toContain('1 of 2 shown')
    expect(textOf(nodes[0])).toContain('Northstar Logistics')
    expect(textOf(nodes[0])).not.toContain('Beta Works')
  })

  it('filters truthful Active vs Archived statuses without unpersisted status options', () => {
    mockUseClients.mockReturnValue({
      data: [activeClient, archivedClient],
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mockRefetch,
    })

    const initialNodes = renderClientsPage()
    const statusSelect = initialNodes.find(
      (el) => el.type === 'select' && el.props?.id === 'clients-status-filter',
    )
    expect(statusSelect).toBeDefined()
    if (!statusSelect) throw new Error('Expected status select element')
    const optionTexts = collectNodes(statusSelect.props.children)
      .filter((el) => el.type === 'option')
      .map((el) => el.props.value)
    expect(optionTexts).toEqual(['Active', 'Archived', 'All'])

    ;(statusSelect.props.onChange as (event: { target: { value: string } }) => void)({
      target: { value: 'Archived' },
    })

    const archivedNodes = renderClientsPage()
    expect(mockUseClients).toHaveBeenLastCalledWith({ includeArchived: true })
    expect(textOf(archivedNodes[0])).toContain('Legacy Retail Ltd')
    expect(textOf(archivedNodes[0])).not.toContain('Northstar Logistics')
  })

  it('renders an explicit load error state with Retry instead of "No clients available" on failed fetch', () => {
    mockUseClients.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      error: new Error('Permission denied on clients table.'),
      refetch: mockRefetch,
    })

    const nodes = renderClientsPage()
    const alerts = nodes.filter((el) => el.props?.role === 'alert')
    expect(alerts).toHaveLength(1)
    expect(textOf(alerts[0])).toContain('Permission denied on clients table.')
    expect(textOf(nodes[0])).toContain('Unable to load clients')
    expect(textOf(nodes[0])).not.toContain('No clients available')
  })

  it('renders no-match empty state with Reset filters when filters hide all records', () => {
    searchQueryValue = 'nonexistent-company'
    mockUseClients.mockReturnValue({
      data: [activeClient],
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mockRefetch,
    })

    const nodes = renderClientsPage()
    const pageText = textOf(nodes[0])
    expect(pageText).toContain('0 of 1 shown')
    expect(pageText).toContain('No matching clients')
    expect(pageText).toContain('Reset filters')
  })
})
