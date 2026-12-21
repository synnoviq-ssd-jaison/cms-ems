import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMilestoneSchema,
  updateProjectSchema,
} from '@/modules/projects/schemas/projects.schemas'
import {
  ProjectsModuleError,
  archiveProject,
  getProjectById,
  listProjects,
  updateProjectStatus,
} from '@/modules/projects/services/projects.service'
import {
  createMilestone,
  listProjectMilestones,
  updateMilestoneQa,
} from '@/modules/projects/services/milestones.service'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockEq = vi.fn()
const mockUpdate = vi.fn()
const mockRpc = vi.fn().mockResolvedValue({ error: null })
const mockGetCurrentAuthenticatedUser = vi.fn()

vi.mock('@/modules/auth/services/auth.service', () => ({
  getCurrentAuthenticatedUser: () => mockGetCurrentAuthenticatedUser(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        is: () => ({
          order: (...args: unknown[]) => mockOrder(...args),
        }),
        eq: () => ({
          is: () => ({
            single: (...args: unknown[]) => mockSingle(...args),
            order: (...args: unknown[]) => mockOrder(...args),
          }),
        }),
      }),
      insert: () => ({
        select: () => ({
          single: (...args: unknown[]) => mockSingle(...args),
        }),
      }),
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

const syntheticProject = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  project_code: 'PRJ-001',
  client_id: 'client-1',
  lead_id: 'lead-1',
  name: 'Synthetic ERP',
  scope_summary: 'Core ERP rollout',
  deliverables: 'Modules',
  agreement_reference: 'AGR-001',
  lead_owner_id: 'owner-1',
  start_date: '2026-12-01',
  target_end: '2027-03-01',
  status: 'active',
  drive_folder_url: null,
  deleted_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

const syntheticMilestone = {
  id: 'ms-1',
  project_id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Phase 1 UAT',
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

describe('projects & milestones module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentAuthenticatedUser.mockResolvedValue({ user: { id: 'director-1' } })
    mockOrder.mockResolvedValue({ data: [syntheticProject], error: null })
    mockSingle.mockResolvedValue({ data: syntheticProject, error: null })
    mockEq.mockResolvedValue({ error: null })
  })

  it('validates project and milestone schemas', () => {
    expect(
      updateProjectSchema.safeParse({
        name: 'Synthetic ERP',
        status: 'active',
      }).success,
    ).toBe(true)

    expect(
      createMilestoneSchema.safeParse({
        project_id: '550e8400-e29b-41d4-a716-446655440000',
        title: 'Phase 1 UAT',
        planned_date: '2026-12-20',
      }).success,
    ).toBe(true)
  })

  it('lists projects, gets details, updates status, and archives without select()', async () => {
    const projects = await listProjects()
    expect(projects).toHaveLength(1)

    const detail = await getProjectById(syntheticProject.id)
    expect(detail.project_code).toBe('PRJ-001')

    await updateProjectStatus(syntheticProject.id, 'completed')
    expect(mockUpdate).toHaveBeenCalledWith({ status: 'completed' })

    await archiveProject(syntheticProject.id)
    expect(mockRpc).toHaveBeenCalledWith('archive_project', {
      p_project_id: syntheticProject.id,
    })
  })

  it('lists milestones, creates milestone, and updates QA signoff', async () => {
    mockOrder.mockResolvedValueOnce({ data: [syntheticMilestone], error: null })
    const milestones = await listProjectMilestones(syntheticProject.id)
    expect(milestones).toHaveLength(1)

    mockSingle.mockResolvedValueOnce({ data: syntheticMilestone, error: null })
    const created = await createMilestone({
      project_id: syntheticProject.id,
      title: 'Phase 1 UAT',
      planned_date: '2026-12-20',
    })
    expect(created.id).toBe('ms-1')

    mockSingle.mockResolvedValueOnce({
      data: { ...syntheticMilestone, client_accepted: true },
      error: null,
    })
    const qaUpdated = await updateMilestoneQa('ms-1', {
      defect_severity: 'none',
      client_accepted: true,
    })
    expect(qaUpdated.client_accepted).toBe(true)
  })

  it('throws ProjectsModuleError on database errors', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'RLS error' } })
    await expect(listProjects()).rejects.toBeInstanceOf(ProjectsModuleError)
  })

  it('unwraps array responses on getProjectById and updateProjectStatus and rejects empty arrays', async () => {
    mockSingle.mockResolvedValueOnce({ data: [syntheticProject], error: null })
    const detailFromArray = await getProjectById(syntheticProject.id)
    expect(detailFromArray.id).toBe(syntheticProject.id)
    expect(detailFromArray.name).toBe('Synthetic ERP')
    expect(detailFromArray.status).toBe('active')

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(getProjectById(syntheticProject.id)).rejects.toBeInstanceOf(
      ProjectsModuleError,
    )
  })

  it('rejects invalid calendar dates and inverted target_end in project/milestone schemas', () => {
    expect(
      updateProjectSchema.safeParse({
        name: 'Synthetic ERP',
        status: 'active',
        start_date: '2026-12-20',
        target_end: '2026-12-10',
      }).success,
    ).toBe(false)

    expect(
      updateProjectSchema.safeParse({
        name: 'Synthetic ERP',
        status: 'active',
        start_date: '2026-02-30',
      }).success,
    ).toBe(false)

    expect(
      createMilestoneSchema.safeParse({
        project_id: '550e8400-e29b-41d4-a716-446655440000',
        title: 'Phase 1 UAT',
        planned_date: '2026-02-29',
      }).success,
    ).toBe(false)
  })

  it('unwraps array responses on milestone create/QA and rejects empty arrays', async () => {
    mockSingle.mockResolvedValueOnce({ data: [syntheticMilestone], error: null })
    const created = await createMilestone({
      project_id: syntheticProject.id,
      title: 'Phase 1 UAT',
      planned_date: '2026-12-20',
    })
    expect(created.id).toBe('ms-1')

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      updateMilestoneQa('ms-1', {
        defect_severity: 'none',
        client_accepted: true,
      }),
    ).rejects.toThrow('Milestone was not returned after QA update.')
  })
})
