import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ContractPayload,
  EmployeeFinancePayload,
  ExpensePayload,
  InvoicePayload,
} from '@/modules/finance/schemas/finance.schemas'
import {
  archiveContract,
  archiveExpense,
  archiveInvoice,
  calculateFinanceSummary,
  createContract,
  createExpense,
  createInvoice,
  listContracts,
  listEmployeeFinance,
  listExpenses,
  listFinanceAuditLogs,
  listInvoices,
  updateContract,
  updateExpense,
  updateInvoice,
  upsertEmployeeFinance,
} from '@/modules/finance/services/finance.service'

const FINANCE_KEY = ['finance'] as const
const FINANCE_REPORT_KEY = ['reports', 'finance'] as const

function invalidateFinanceCaches(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: FINANCE_KEY })
  void queryClient.invalidateQueries({ queryKey: FINANCE_REPORT_KEY })
}

export function useContracts() {
  return useQuery({
    queryKey: [...FINANCE_KEY, 'contracts'],
    queryFn: listContracts,
    refetchInterval: 30_000,
  })
}

export function useInvoices() {
  return useQuery({
    queryKey: [...FINANCE_KEY, 'invoices'],
    queryFn: listInvoices,
    refetchInterval: 30_000,
  })
}

export function useExpenses() {
  return useQuery({
    queryKey: [...FINANCE_KEY, 'expenses'],
    queryFn: listExpenses,
    refetchInterval: 30_000,
  })
}

export function useEmployeeFinance() {
  return useQuery({
    queryKey: [...FINANCE_KEY, 'employee-finance'],
    queryFn: listEmployeeFinance,
    refetchInterval: 30_000,
  })
}

export function useFinanceAuditLogs() {
  return useQuery({
    queryKey: [...FINANCE_KEY, 'audit-logs'],
    queryFn: listFinanceAuditLogs,
    refetchInterval: 30_000,
  })
}

export function useFinanceSummary() {
  const contractsQuery = useContracts()
  const invoicesQuery = useInvoices()
  const expensesQuery = useExpenses()

  const summary = useMemo(
    () =>
      calculateFinanceSummary(
        contractsQuery.data ?? [],
        invoicesQuery.data ?? [],
        expensesQuery.data ?? [],
      ),
    [contractsQuery.data, invoicesQuery.data, expensesQuery.data],
  )

  return {
    summary,
    isLoading:
      contractsQuery.isLoading || invoicesQuery.isLoading || expensesQuery.isLoading,
    isError: contractsQuery.isError || invoicesQuery.isError || expensesQuery.isError,
  }
}

export function useCreateContractMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ContractPayload) => createContract(input),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useArchiveContractMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => archiveContract(id),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useCreateInvoiceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: InvoicePayload) => createInvoice(input),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useArchiveInvoiceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => archiveInvoice(id),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useCreateExpenseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ExpensePayload) => createExpense(input),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useArchiveExpenseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => archiveExpense(id),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useUpsertEmployeeFinanceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EmployeeFinancePayload) => upsertEmployeeFinance(input),
    onSuccess: () => invalidateFinanceCaches(queryClient),
  })
}

export function useUpdateContractMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof updateContract>[1] }) =>
      updateContract(id, input),
    onSuccess: () => {
      invalidateFinanceCaches(queryClient);
    },
  });
}

export function useUpdateInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof updateInvoice>[1] }) =>
      updateInvoice(id, input),
    onSuccess: () => {
      invalidateFinanceCaches(queryClient);
    },
  });
}

export function useUpdateExpenseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof updateExpense>[1] }) =>
      updateExpense(id, input),
    onSuccess: () => {
      invalidateFinanceCaches(queryClient);
    },
  });
}
