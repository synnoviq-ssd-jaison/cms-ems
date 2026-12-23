import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MilestoneRecord } from '@/modules/projects/services/milestones.service'
import type { ProjectRecord } from '@/modules/projects/services/projects.service'

const stateSlots: unknown[] = []
let stateCursor = 0

function resetHooksForRender() {
  stateCursor = 0
}

function clearHookSlots() {
  stateSlots.length = 0
  stateCursor = 0
}

const mockUpdateStatusMutateAsync = vi.fn()
const mockUpdateProjectMutateAsync = vi.fn()
const mockArchiveProjectMutateAsync = vi.fn()
const mockCreateMilestoneMutateAsync = vi.fn()
const mockUpdateMilestoneMutateAsync = vi.fn()
const mockUpdateQaMutateAsync = vi.fn()
const mockArchiveMilestoneMutateAsync = vi.fn()
const mockNavigate = vi.fn()
let statusMutationPending = false
let qaMutationPending = false

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] => {
      const idx = stateCursor++
      if (!(idx in stateSlots)) {
        stateSlots[idx] = typeof initial === 'function' ? (initial as () => T)() : initial
      }
      const setter = (next: T | ((prev: T) => T)) => {
        stateSlots[idx] =
          typeof next === 'function' ? (next as (prev: T) => T)(stateSlots[idx] as T) : next
      }
      return [stateSlots[idx] as T, setter]
    },
    useCallback: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
    useMemo: <T,>(factory: () => T) => factory(),
    useEffect: () => {},
    useId: () => 'test-id',
    useRef: <T,>(value: T) => ({ current: value }),
  }
})

vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: 'proj-1' }),
  useNavigate: () => mockNavigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => ({
    type: 'a',
    props: { href: to, children },
  }),
}))

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({
    open,
    onConfirm,
  }: {
    open: boolean
    onConfirm: () => void
  }) => (open ? createElement('div', { 'data-testid': 'confirm-dialog', onConfirm }) : null),
}))

vi.mock('@/modules/auth', () => ({
  useAuth: () => ({
    user: { id: 'dir-1', role: 'director', full_name: 'Director QA' },
  }),
}))

const baseProject: ProjectRecord = {
  id: 'proj-1',
  project_code: 'PRJ-001',
  client_id: 'client-1',
  lead_id: 'lead-1',
  name: 'CMS Verification Project',
  scope_summary: 'Scope',
  deliverables: 'Deliverables',
  agreement_reference: 'AGR-1',
  lead_owner_id: 'dir-1',
  start_date: '2026-12-01',
  target_end: '2026-12-31',
  status: 'active',
  drive_folder_url: null,
  deleted_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

const pendingMilestone: MilestoneRecord = {
  id: 'ms-pending',
  project_id: 'proj-1',
  title: 'Milestone Alpha',
  planned_date: '2026-12-20',
  actual_date: null,
  qa_checklist_json: [],
  defect_severity: 'none',
  test_evidence_url: null,
  completed_deliverables: null,
  handover_url: null,
  client_accepted: false,
  signoff_by: null,
  deleted_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

const acceptedMilestone: MilestoneRecord = {
  ...pendingMilestone,
  id: 'ms-accepted',
  title: 'Milestone Beta',
  client_accepted: true,
  signoff_by: 'dir-1',
}

let currentProject: ProjectRecord = { ...baseProject }
let currentMilestones: MilestoneRecord[] = [{ ...pendingMilestone }, { ...acceptedMilestone }]

vi.mock('@/modules/projects/hooks/useProjects', () => ({
  useProject: () => ({
    isLoading: false,
    isError: false,
    error: null,
    data: currentProject,
  }),
  useUpdateProjectStatusMutation: () => ({
    isPending: statusMutationPending,
    mutateAsync: mockUpdateStatusMutateAsync,
  }),
  useUpdateProjectMutation: () => ({
    isPending: false,
    mutateAsync: mockUpdateProjectMutateAsync,
  }),
  useArchiveProjectMutation: () => ({
    isPending: false,
    mutateAsync: mockArchiveProjectMutateAsync,
  }),
}))

vi.mock('@/modules/projects/hooks/useMilestones', () => ({
  useProjectMilestones: () => ({
    isLoading: false,
    isError: false,
    error: null,
    data: currentMilestones,
  }),
  useCreateMilestoneMutation: () => ({
    isPending: false,
    mutateAsync: mockCreateMilestoneMutateAsync,
  }),
  useUpdateMilestoneMutation: () => ({
    isPending: false,
    mutateAsync: mockUpdateMilestoneMutateAsync,
  }),
  useUpdateMilestoneQaMutation: () => ({
    isPending: qaMutationPending,
    mutateAsync: mockUpdateQaMutateAsync,
  }),
  useArchiveMilestoneMutation: () => ({
    isPending: false,
    mutateAsync: mockArchiveMilestoneMutateAsync,
  }),
}))

import { ProjectDetailsPage } from '@/modules/projects/pages/ProjectDetailsPage'

function collectNodes(
  node: ReactNode,
  predicate: (el: ReactElement<Record<string, unknown>>) => boolean,
  acc: Array<ReactElement<Record<string, unknown>>> = [],
): Array<ReactElement<Record<string, unknown>>> {
  if (!node || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') {
    return acc
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectNodes(child, predicate, acc)
    }
    return acc
  }
  if (isValidElement(node)) {
    const el = node as ReactElement<Record<string, unknown>>
    if (predicate(el)) {
      acc.push(el)
    }
    if (typeof el.type === 'function') {
      const rendered = (el.type as (props: Record<string, unknown>) => ReactNode)(el.props)
      collectNodes(rendered, predicate, acc)
    } else if (el.props.children) {
      collectNodes(el.props.children as ReactNode, predicate, acc)
    }
  }
  return acc
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) {
    const props = node.props as Record<string, unknown>
    return textOf(props.children as ReactNode)
  }
  return ''
}

function renderPage() {
  resetHooksForRender()
  return ProjectDetailsPage()
}

describe('ProjectDetailsPage mutation error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearHookSlots()
    statusMutationPending = false
    qaMutationPending = false
    currentProject = { ...baseProject }
    currentMilestones = [{ ...pendingMilestone }, { ...acceptedMilestone }]
  })

  it('handles rejected project status updates with role="alert", keeps server status, and clears on retry', async () => {
    mockUpdateStatusMutateAsync.mockRejectedValueOnce(new Error('Status RLS denied'))

    const initialTree = renderPage()
    const statusSelect = collectNodes(
      initialTree,
      (el) => el.type === 'select' && el.props['aria-label'] === 'Project status',
    )[0]
    expect(statusSelect).toBeDefined()
    expect(statusSelect.props.value).toBe('active')

    await (
      statusSelect.props.onChange as (e: { target: { value: string } }) => Promise<void> | void
    )({ target: { value: 'completed' } })

    expect(mockUpdateStatusMutateAsync).toHaveBeenCalledWith({
      id: 'proj-1',
      status: 'completed',
    })

    const updatedTree = renderPage()
    const alerts = collectNodes(updatedTree, (el) => el.props.role === 'alert')
    expect(alerts.map(textOf)).toContain('Status RLS denied')

    const selectAfterError = collectNodes(
      updatedTree,
      (el) => el.type === 'select' && el.props['aria-label'] === 'Project status',
    )[0]
    expect(selectAfterError.props.value).toBe('active')

    mockUpdateStatusMutateAsync.mockImplementationOnce(async () => {
      currentProject = { ...currentProject, status: 'completed' }
      return currentProject
    })
    await (
      selectAfterError.props.onChange as (e: { target: { value: string } }) => Promise<void> | void
    )({ target: { value: 'completed' } })

    const recoveredTree = renderPage()
    expect(collectNodes(recoveredTree, (el) => el.props.role === 'alert')).toHaveLength(0)
    const selectAfterRetry = collectNodes(
      recoveredTree,
      (el) => el.type === 'select' && el.props['aria-label'] === 'Project status',
    )[0]
    expect(selectAfterRetry.props.value).toBe('completed')
  })

  it('handles rejected Approve QA mutation with role="alert", preserves Pending QA state, and clears on retry', async () => {
    mockUpdateQaMutateAsync.mockRejectedValueOnce(new Error('QA approval rejected by policy'))

    const tree = renderPage()
    const approveBtn = collectNodes(
      tree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Approve QA'),
    )[0]
    expect(approveBtn).toBeDefined()

    await (approveBtn.props.onClick as () => Promise<void> | void)()

    expect(mockUpdateQaMutateAsync).toHaveBeenCalledWith({
      id: 'ms-pending',
      projectId: 'proj-1',
      input: {
        defect_severity: 'none',
        client_accepted: true,
      },
    })

    const updatedTree = renderPage()
    const alerts = collectNodes(updatedTree, (el) => el.props.role === 'alert')
    expect(alerts.map(textOf)).toContain('QA approval rejected by policy')
    expect(textOf(updatedTree)).toContain('Pending QA')

    mockUpdateQaMutateAsync.mockImplementationOnce(async () => {
      currentMilestones = currentMilestones.map((m) =>
        m.id === 'ms-pending' ? { ...m, client_accepted: true, signoff_by: 'dir-1' } : m,
      )
      return currentMilestones[0]
    })
    const retryBtn = collectNodes(
      updatedTree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Approve QA'),
    )[0]
    await (retryBtn.props.onClick as () => Promise<void> | void)()

    const recoveredTree = renderPage()
    expect(collectNodes(recoveredTree, (el) => el.props.role === 'alert')).toHaveLength(0)
    expect(textOf(recoveredTree)).not.toContain('Pending QA')
  })

  it('handles rejected Revoke QA mutation with fallback message, preserves QA Accepted state, and clears on retry', async () => {
    mockUpdateQaMutateAsync.mockRejectedValueOnce('unexpected failure')

    const tree = renderPage()
    const revokeBtn = collectNodes(
      tree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Revoke QA'),
    )[0]
    expect(revokeBtn).toBeDefined()

    await (revokeBtn.props.onClick as () => Promise<void> | void)()

    expect(mockUpdateQaMutateAsync).toHaveBeenCalledWith({
      id: 'ms-accepted',
      projectId: 'proj-1',
      input: {
        defect_severity: 'none',
        client_accepted: false,
      },
    })

    const updatedTree = renderPage()
    const alerts = collectNodes(updatedTree, (el) => el.props.role === 'alert')
    expect(alerts.map(textOf)).toContain('Failed to revoke milestone QA.')
    expect(textOf(updatedTree)).toContain('QA Accepted')

    mockUpdateQaMutateAsync.mockImplementationOnce(async () => {
      currentMilestones = currentMilestones.map((m) =>
        m.id === 'ms-accepted' ? { ...m, client_accepted: false, signoff_by: null } : m,
      )
      return currentMilestones[1]
    })
    const retryBtn = collectNodes(
      updatedTree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Revoke QA'),
    )[0]
    await (retryBtn.props.onClick as () => Promise<void> | void)()

    const recoveredTree = renderPage()
    expect(collectNodes(recoveredTree, (el) => el.props.role === 'alert')).toHaveLength(0)
    expect(textOf(recoveredTree)).not.toContain('QA Accepted')
  })

  it('disables status select and QA buttons while mutations are pending', () => {
    statusMutationPending = true
    qaMutationPending = true

    const tree = renderPage()
    const statusSelect = collectNodes(
      tree,
      (el) => el.type === 'select' && el.props['aria-label'] === 'Project status',
    )[0]
    const qaButtons = collectNodes(
      tree,
      (el) =>
        typeof el.type === 'function' &&
        typeof el.props.onClick === 'function' &&
        (textOf(el).includes('Approve QA') || textOf(el).includes('Revoke QA')),
    )

    expect(statusSelect.props.disabled).toBe(true)
    expect(qaButtons).toHaveLength(2)
    for (const btn of qaButtons) {
      expect(btn.props.disabled).toBe(true)
    }
  })

  it('preserves existing QA evidence fields on quick toggle and submits full QA signoff details', async () => {
    currentMilestones = [
      {
        ...pendingMilestone,
        defect_severity: 'low',
        test_evidence_url: 'https://example.test/evidence.pdf',
        completed_deliverables: 'Signed UAT sheet',
        handover_url: 'https://example.test/handover.zip',
      },
    ]
    mockUpdateQaMutateAsync.mockResolvedValueOnce({ ...currentMilestones[0], client_accepted: true })

    const tree = renderPage()
    const approveBtn = collectNodes(
      tree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Approve QA'),
    )[0]
    await (approveBtn.props.onClick as () => Promise<void> | void)()

    expect(mockUpdateQaMutateAsync).toHaveBeenCalledWith({
      id: 'ms-pending',
      projectId: 'proj-1',
      input: {
        defect_severity: 'low',
        client_accepted: true,
        test_evidence_url: 'https://example.test/evidence.pdf',
        completed_deliverables: 'Signed UAT sheet',
        handover_url: 'https://example.test/handover.zip',
      },
    })

    const qaDetailsBtn = collectNodes(
      tree,
      (el) => el.props['aria-label'] === 'QA details for Milestone Alpha',
    )[0]
    ;(qaDetailsBtn.props.onClick as () => void)()

    const qaFormTree = renderPage()
    const severitySelect = collectNodes(
      qaFormTree,
      (el) => el.type === 'select' && el.props.id === 'qa-severity-ms-pending',
    )[0]
    ;(severitySelect.props.onChange as (e: { target: { value: string } }) => void)({
      target: { value: 'medium' },
    })

    const qaUpdatedTree = renderPage()
    const qaForm = collectNodes(
      qaUpdatedTree,
      (el) =>
        el.type === 'form' &&
        collectNodes(el, (child) => child.props.id === 'qa-severity-ms-pending').length > 0,
    )[0]
    mockUpdateQaMutateAsync.mockResolvedValueOnce({
      ...currentMilestones[0],
      defect_severity: 'medium',
    })
    await (qaForm.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: () => {},
    })

    expect(mockUpdateQaMutateAsync).toHaveBeenLastCalledWith({
      id: 'ms-pending',
      projectId: 'proj-1',
      input: {
        defect_severity: 'medium',
        test_evidence_url: 'https://example.test/evidence.pdf',
        completed_deliverables: 'Signed UAT sheet',
        handover_url: 'https://example.test/handover.zip',
        client_accepted: false,
      },
    })
  })

  it('validates project dates on edit and calls updateProject and archive mutations safely', async () => {
    const initialTree = renderPage()
    const editProjectBtn = collectNodes(
      initialTree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Edit Project'),
    )[0]
    ;(editProjectBtn.props.onClick as () => void)()

    const editTree = renderPage()
    const targetEndInput = collectNodes(
      editTree,
      (el) => el.type === 'input' && el.props.id === 'project-target-end-input',
    )[0]
    ;(targetEndInput.props.onChange as (e: { target: { value: string } }) => void)({
      target: { value: '2026-11-01' },
    })

    const invalidTree = renderPage()
    const editForm = collectNodes(
      invalidTree,
      (el) =>
        el.type === 'form' &&
        collectNodes(el, (child) => child.props.id === 'project-name-input').length > 0,
    )[0]
    await (editForm.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: () => {},
    })

    const alertTree = renderPage()
    const alerts = collectNodes(alertTree, (el) => el.props.role === 'alert')
    expect(alerts.map(textOf)).toContain('Target end date must be on or after start date.')
    expect(mockUpdateProjectMutateAsync).not.toHaveBeenCalled()

    const validEndInput = collectNodes(
      alertTree,
      (el) => el.type === 'input' && el.props.id === 'project-target-end-input',
    )[0]
    ;(validEndInput.props.onChange as (e: { target: { value: string } }) => void)({
      target: { value: '2027-01-15' },
    })

    mockUpdateProjectMutateAsync.mockResolvedValueOnce({ ...currentProject, target_end: '2027-01-15' })
    const readyTree = renderPage()
    const readyForm = collectNodes(
      readyTree,
      (el) =>
        el.type === 'form' &&
        collectNodes(el, (child) => child.props.id === 'project-name-input').length > 0,
    )[0]
    await (readyForm.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: () => {},
    })

    expect(mockUpdateProjectMutateAsync).toHaveBeenCalledWith({
      id: 'proj-1',
      input: expect.objectContaining({
        name: 'CMS Verification Project',
        start_date: '2026-12-01',
        target_end: '2027-01-15',
      }),
    })

    const archiveProjectBtn = collectNodes(
      readyTree,
      (el) => typeof el.props.onClick === 'function' && textOf(el).includes('Archive Project'),
    )[0]
    ;(archiveProjectBtn.props.onClick as () => void)()

    mockArchiveProjectMutateAsync.mockResolvedValueOnce(undefined)
    const confirmTree = renderPage()
    const confirmDialog = collectNodes(
      confirmTree,
      (el) => el.props['data-testid'] === 'confirm-dialog',
    )[0]
    await (confirmDialog.props.onConfirm as () => Promise<void> | void)()
    expect(mockArchiveProjectMutateAsync).toHaveBeenCalledWith('proj-1')
    expect(mockNavigate).toHaveBeenCalledWith('/projects')
  })
})
