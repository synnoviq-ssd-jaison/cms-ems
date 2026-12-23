export { ProjectsPage } from '@/modules/projects/pages/ProjectsPage'
export { ProjectDetailsPage } from '@/modules/projects/pages/ProjectDetailsPage'
export {
  useArchiveProjectMutation,
  useArchivedProjects,
  useProject,
  useProjects,
  useRestoreProjectMutation,
  useUpdateProjectMutation,
  useUpdateProjectStatusMutation,
} from '@/modules/projects/hooks/useProjects'
export {
  useArchiveMilestoneMutation,
  useCreateMilestoneMutation,
  useProjectMilestones,
  useUpdateMilestoneMutation,
  useUpdateMilestoneQaMutation,
} from '@/modules/projects/hooks/useMilestones'
export {
  ProjectsModuleError,
  archiveProject,
  getProjectById,
  listArchivedProjects,
  listProjects,
  restoreProject,
  updateProject,
  updateProjectStatus,
} from '@/modules/projects/services/projects.service'
export {
  MilestonesModuleError,
  archiveMilestone,
  createMilestone,
  listProjectMilestones,
  updateMilestone,
  updateMilestoneQa,
} from '@/modules/projects/services/milestones.service'
export type { ProjectFilters, ProjectRecord } from '@/modules/projects/services/projects.service'
export type { MilestoneRecord } from '@/modules/projects/services/milestones.service'
