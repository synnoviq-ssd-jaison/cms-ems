import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LeadsPage } from '@/modules/crm/pages/LeadsPage'
import { LeadDetailsDrawerContent } from '@/modules/crm/components/LeadDetailsDrawerContent'
import { FollowUpManagementSection } from '@/modules/crm/components/FollowUpManagementSection'
import { ConvertLeadDialog } from '@/modules/crm/components/ConvertLeadDialog'
import { ProposalSection } from '@/modules/crm/components/ProposalSection'
import { CommunicationHistorySection } from '@/modules/crm/components/CommunicationHistorySection'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import type { Client } from '@/modules/crm/types/crm.types'

let stateSlots: unknown[] = []
let stateCursor = 0
let searchQueryValue = ''

const mockSetSearchParams = vi.fn()
const mockOpenDrawer = vi.fn()
const mockRefetchLeads = vi.fn()
const mockUseLeads = vi.fn()
const mockUseLead = vi.fn()
const mockUseClients = vi.fn()
const mockUseFollowUpSummary = vi.fn()
const mockUpdateStageMutateAsync = vi.fn()
const mockConvertMutateAsync = vi.fn()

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
    useId: () => 'test-id',
    useRef: <T>(value: T) => ({ current: value }),
  }
})

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    Link: ({ children, to, ...props }: Record<string, unknown>) => ({
      type: 'a',
      props: { href: to, ...props, children },
    }),
    useSearchParams: () => [
      new URLSearchParams(searchQueryValue ? { q: searchQueryValue } : {}),
      mockSetSearchParams,
    ],
  }
})

vi.mock('@/components/layout/layout-context', () => ({
  useLayoutContext: () => ({ openDrawer: mockOpenDrawer }),
}))

vi.mock('@/modules/crm/components/LeadFormDialog', () => ({
  LeadFormDialog: () => null,
}))

vi.mock('@/modules/crm/components/CrmDashboardSection', () => ({
  CrmDashboardSection: () => null,
}))

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: unknown }) => (open ? children : null),
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: ({ children }: { children: unknown }) => children,
  DialogFooter: ({ children }: { children: unknown }) => children,
  DialogHeader: ({ children }: { children: unknown }) => children,
  DialogTitle: ({ children }: { children: unknown }) => children,
}))

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: () => null,
}))

vi.mock('@/modules/auth', () => ({
  useAuth: () => ({ user: { role: 'director' } }),
}))

vi.mock('@/modules/users', () => ({
  useDirectoryEmployees: () => ({ data: [] }),
}))

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-query')>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: () => ({ data: [] }),
  }
})

vi.mock('@/modules/crm/hooks/useClients', () => ({
  useClients: (filters: unknown) => mockUseClients(filters),
}))

vi.mock('@/modules/crm/hooks/useLeads', () => ({
  useLeads: (...args: unknown[]) => mockUseLeads(...args),
  useArchivedLeads: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useLead: (id: unknown) => mockUseLead(id),
  useCreateLeadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLeadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLeadStageMutation: () => ({
    mutateAsync: mockUpdateStageMutateAsync,
    isPending: false,
  }),
  useArchiveLeadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRestoreLeadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/modules/crm/hooks/useFollowups', () => ({
  useFollowUpSummary: () => mockUseFollowUpSummary(),
  useUpdateLeadFollowUpMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/modules/crm/hooks/useLeadActivities', () => ({
  useLeadActivities: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useCreateLeadActivityMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/modules/crm/hooks/useConvertLead', () => ({
  useConvertLeadMutation: () => ({ mutateAsync: mockConvertMutateAsync, isPending: false }),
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
    if (
      el.type === ProposalSection ||
      el.type === CommunicationHistorySection
    ) {
      return out
    }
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
    if (el.type === ProposalSection || el.type === CommunicationHistorySection) {
      return ''
    }
    return textOf((el.type as (props: Record<string, unknown>) => unknown)(el.props))
  }
  return textOf(el.props?.children)
}

const archivedClient: Client = {
  id: 'client-arch',
  companyName: 'Summit Holdings',
  contactName: 'Kiran Patel',
  contactEmail: 'kiran@summit.test',
  accountOwner: 'owner-1',
  status: 'Archived',
  isArchived: true,
  archivedAt: '2026-12-10T00:00:00Z',
  city: 'Germany',
  createdAt: '2026-12-01T00:00:00Z',
}

const sampleLead: LeadRecord = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  client_id: 'client-arch',
  prospect_name: 'Samira Ali',
  country: 'Germany',
  title: 'Alpha ERP Expansion',
  source: 'Partner Referral',
  stage: 'proposal',
  owner_id: 'owner-1',
  next_followup_at: '2026-12-20T09:00:00+05:30',
  next_action: 'Send revised quote',
  outcome: null,
  proposal_url: null,
  proposal_version: 1,
  deleted_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
}

describe('Leads UI, archived client resolution, and state isolation', () => {
  beforeEach(() => {
    stateSlots = []
    stateCursor = 0
    searchQueryValue = ''
    vi.clearAllMocks()
    mockRefetchLeads.mockResolvedValue(undefined)
    mockUseClients.mockReturnValue({
      data: [archivedClient],
      isLoading: false,
      isError: false,
    })
  })

  it('searches across linked archived client, source, and country without server truncation', () => {
    searchQueryValue = 'Summit Holdings'
    mockUseLeads.mockReturnValue({
      data: [sampleLead],
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mockRefetchLeads,
    })

    stateCursor = 0
    const nodes = collectNodes(LeadsPage())
    expect(mockUseLeads).toHaveBeenCalledWith()
    expect(mockUseClients).toHaveBeenCalledWith({ includeArchived: true })
    expect(textOf(nodes[0])).toContain('Alpha ERP Expansion')
    expect(textOf(nodes[0])).toContain('Summit Holdings')
    expect(textOf(nodes[0])).toContain('1 of 1 shown')
  })

  it('shows load error state instead of empty state when leads query fails', () => {
    mockUseLeads.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      error: new Error('Leads endpoint failed.'),
      refetch: mockRefetchLeads,
    })

    stateCursor = 0
    const nodes = collectNodes(LeadsPage())
    const alerts = nodes.filter((el) => el.props?.role === 'alert')
    expect(alerts).toHaveLength(1)
    expect(textOf(alerts[0])).toContain('Leads endpoint failed.')
    expect(textOf(nodes[0])).toContain('Unable to load leads')
    expect(textOf(nodes[0])).not.toContain('No leads available')
  })

  it('resolves archived client and keys child sections by lead.id in LeadDetailsDrawerContent', () => {
    mockUseLead.mockReturnValue({
      data: sampleLead,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })

    stateCursor = 0
    const nodes = collectNodes(
      LeadDetailsDrawerContent({
        leadId: sampleLead.id,
        onEditLead: vi.fn(),
        onConvertLead: vi.fn(),
      }),
    )

    expect(mockUseClients).toHaveBeenCalledWith({ includeArchived: true })
    expect(textOf(nodes[0])).toContain('Summit Holdings')

    const proposalEl = nodes.find((el) => el.type === ProposalSection)
    const commEl = nodes.find((el) => el.type === CommunicationHistorySection)
    expect(proposalEl?.key).toBe(sampleLead.id)
    expect(commEl?.key).toBe(sampleLead.id)
  })

  it('uses updated lead.next_followup_at when clicking Reschedule in FollowUpManagementSection', () => {
    let leadState: LeadRecord = { ...sampleLead, next_followup_at: '2026-12-20T09:00:00+05:30' }
    mockUseFollowUpSummary.mockImplementation(() => ({
      summary: {
        overdue: [],
        today: [],
        upcoming: [leadState],
        stalled: [],
        counts: { overdue: 0, today: 0, upcoming: 1, stalled: 0 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }))

    stateCursor = 0
    collectNodes(FollowUpManagementSection({ onInspectLead: vi.fn() }))

    leadState = { ...sampleLead, next_followup_at: '2026-12-28T09:00:00+05:30' }
    stateCursor = 0
    const updatedNodes = collectNodes(FollowUpManagementSection({ onInspectLead: vi.fn() }))
    const rescheduleBtn = updatedNodes.find(
      (el) =>
        typeof el.type === 'function' &&
        typeof el.props?.onClick === 'function' &&
        textOf(el).includes('Reschedule'),
    )
    expect(rescheduleBtn).toBeDefined()
    if (!rescheduleBtn) throw new Error('Expected Reschedule button')
    ;(rescheduleBtn.props.onClick as () => void)()

    stateCursor = 0
    const editingNodes = collectNodes(FollowUpManagementSection({ onInspectLead: vi.fn() }))
    const dateInput = editingNodes.find(
      (el) => el.type === 'input' && el.props?.type === 'date',
    )
    expect(dateInput).toBeDefined()
    if (!dateInput) throw new Error('Expected date input')
    expect(dateInput.props.value).toBe('2026-12-28')
  })

  it('submits ConvertLeadDialog with approved RPC payload and shows alert on rejection', async () => {
    const onCancel = vi.fn()
    const onConverted = vi.fn()
    mockConvertMutateAsync.mockRejectedValueOnce(
      new Error('This lead has already been converted.'),
    )

    stateCursor = 0
    const initialNodes = collectNodes(
      ConvertLeadDialog({
        open: true,
        onOpenChange: onCancel,
        lead: { ...sampleLead, stage: 'won' },
        onConverted,
      }),
    )
    const form = initialNodes.find((el) => el.type === 'form')
    expect(form).toBeDefined()
    if (!form) throw new Error('Expected conversion form')

    await (form.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: () => {},
    })

    expect(mockConvertMutateAsync).toHaveBeenCalledWith({
      lead: sampleLead.id,
      project_name: sampleLead.title,
      target_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    })
    expect(onConverted).not.toHaveBeenCalled()

    stateCursor = 0
    const errorNodes = collectNodes(
      ConvertLeadDialog({
        open: true,
        onOpenChange: onCancel,
        lead: { ...sampleLead, stage: 'won' },
        onConverted,
      }),
    )
    const alerts = errorNodes.filter((el) => el.props?.role === 'alert')
    expect(alerts).toHaveLength(1)
    expect(textOf(alerts[0])).toContain('This lead has already been converted.')
  })
})
