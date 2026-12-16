import { useQuery } from '@tanstack/react-query';
import type { UserRole } from '@/modules/auth';
import type { ReportCategory, ReportFilters } from '../schemas/reports.schemas';
import {
  fetchCapacityLeaveReport,
  fetchCommercialReport,
  fetchCrmReport,
  fetchFinanceReport,
  fetchProjectReport,
  fetchTaskReport,
  fetchTimeLogReport,
} from '../services/reports.service';

export function useCrmReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'crm', userId, role, filters],
    queryFn: () => fetchCrmReport(filters),
    enabled: Boolean(userId && role && role !== 'employee' && activeCategory === 'crm'),
    refetchInterval: 30000,
  });
}

export function useProjectReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'projects', userId, role, filters],
    queryFn: () => fetchProjectReport(filters),
    enabled: Boolean(userId && role && activeCategory === 'projects'),
    refetchInterval: 30000,
  });
}

export function useTaskReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'tasks', userId, role, filters],
    queryFn: () => fetchTaskReport(filters),
    enabled: Boolean(userId && role && activeCategory === 'tasks'),
    refetchInterval: 30000,
  });
}

export function useTimeLogReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'time-logs', userId, role, filters],
    queryFn: () => fetchTimeLogReport(role!, userId!, filters),
    enabled: Boolean(userId && role && activeCategory === 'time-logs'),
    refetchInterval: 30000,
  });
}

export function useCapacityLeaveReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'capacity-leaves', userId, role, filters],
    queryFn: () => fetchCapacityLeaveReport(role!, filters),
    enabled: Boolean(userId && role && activeCategory === 'capacity-leaves'),
    refetchInterval: 30000,
  });
}

export function useFinanceReport(
  userId: string | null,
  role: UserRole | null,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'finance', userId, role],
    queryFn: () => fetchFinanceReport(),
    enabled: Boolean(userId && role === 'director' && activeCategory === 'finance'),
    refetchInterval: 30000,
  });
}

export function useCommercialReport(
  userId: string | null,
  role: UserRole | null,
  filters: ReportFilters,
  activeCategory: ReportCategory,
) {
  return useQuery({
    queryKey: ['reports', 'commercial', userId, role, filters],
    queryFn: () => fetchCommercialReport(role!, userId!, filters),
    enabled: Boolean(
      userId &&
        (role === 'director' || role === 'employee') &&
        activeCategory === 'commercial',
    ),
    refetchInterval: 30000,
  });
}
