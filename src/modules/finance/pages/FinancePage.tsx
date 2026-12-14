import { useState } from 'react'
import { useAuth } from '@/modules/auth'
import {
  useContracts,
  useEmployeeFinance,
  useExpenses,
  useFinanceAuditLogs,
  useFinanceSummary,
  useInvoices,
} from '@/modules/finance/hooks/useFinance'

type FinanceTab = 'overview' | 'contracts' | 'invoices' | 'expenses' | 'employee' | 'audit'

export function FinancePage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview')

  const { summary, isLoading: summaryLoading } = useFinanceSummary()
  const contractsQuery = useContracts()
  const invoicesQuery = useInvoices()
  const expensesQuery = useExpenses()
  const employeeFinanceQuery = useEmployeeFinance()
  const auditLogsQuery = useFinanceAuditLogs()

  if (user?.role !== 'director') {
    return (
      <main className="p-6">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Access denied. Director role is required to access Finance Management.
        </div>
      </main>
    )
  }

  const tabs: { id: FinanceTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'contracts', label: 'Contracts' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'expenses', label: 'Expenses' },
    { id: 'employee', label: 'Employee Finance' },
    { id: 'audit', label: 'Audit History' },
  ]

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Finance Management</h1>
        <p className="text-sm text-muted-foreground">
          Director-only contracts, invoices, expenses, employee rates, and audit history.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        summaryLoading ? (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
            Loading financial summary...
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Total Contract Value</p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.totalContractValue.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Total Invoiced</p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.totalInvoicedAmount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Received Payments</p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.totalReceivedPayments.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Outstanding Payments</p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.totalOutstandingPayments.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Total Expenses</p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.totalExpenses.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">
                Net Cash Flow (Overdue: {summary.overdueInvoicesCount})
              </p>
              <p className="mt-1 text-2xl font-semibold">
                INR {summary.netCashFlow.toLocaleString()}
              </p>
            </div>
          </div>
        )
      ) : null}

      {activeTab === 'contracts' ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Project ID</th>
                <th className="px-4 py-3 font-medium">Contract Value</th>
                <th className="px-4 py-3 font-medium">Currency</th>
                <th className="px-4 py-3 font-medium">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(contractsQuery.data ?? []).map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-mono text-xs">{c.project_id}</td>
                  <td className="px-4 py-3">{c.contract_val ?? '—'}</td>
                  <td className="px-4 py-3">{c.currency}</td>
                  <td className="px-4 py-3">{c.verified_at ? 'Yes' : 'Pending'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'invoices' ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Invoice #</th>
                <th className="px-4 py-3 font-medium">Billed</th>
                <th className="px-4 py-3 font-medium">Paid</th>
                <th className="px-4 py-3 font-medium">Due Date</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(invoicesQuery.data ?? []).map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-medium">{inv.inv_no}</td>
                  <td className="px-4 py-3">{inv.billed_amt}</td>
                  <td className="px-4 py-3">{inv.paid_amt}</td>
                  <td className="px-4 py-3">{inv.due_date}</td>
                  <td className="px-4 py-3 capitalize">{inv.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'expenses' ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(expensesQuery.data ?? []).map((exp) => (
                <tr key={exp.id}>
                  <td className="px-4 py-3">{exp.expense_date}</td>
                  <td className="px-4 py-3">{exp.category}</td>
                  <td className="px-4 py-3">
                    {exp.currency} {exp.amount}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{exp.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'employee' ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">User ID</th>
                <th className="px-4 py-3 font-medium">Hourly Cost Rate</th>
                <th className="px-4 py-3 font-medium">Currency</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(employeeFinanceQuery.data ?? []).map((ef) => (
                <tr key={ef.user_id}>
                  <td className="px-4 py-3 font-mono text-xs">{ef.user_id}</td>
                  <td className="px-4 py-3">{ef.hourly_cost_rate}</td>
                  <td className="px-4 py-3">{ef.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'audit' ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Actor ID</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(auditLogsQuery.data ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs">{log.created_at}</td>
                  <td className="px-4 py-3 font-medium">{log.action}</td>
                  <td className="px-4 py-3">{log.entity_type}</td>
                  <td className="px-4 py-3 font-mono text-xs">{log.actor_id ?? 'system'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
