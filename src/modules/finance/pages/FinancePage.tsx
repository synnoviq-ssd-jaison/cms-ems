import { useState } from 'react';
import { useAuth } from '@/modules/auth';
import { formatId, ID_PREFIXES } from '@/utils/formatId';
import { useProjects } from '@/modules/projects/hooks/useProjects';
import { useEmployees } from '@/modules/users/hooks/useUsers';
import {
  useArchiveContractMutation,
  useArchiveExpenseMutation,
  useArchiveInvoiceMutation,
  useContracts,
  useCreateContractMutation,
  useCreateExpenseMutation,
  useCreateInvoiceMutation,
  useEmployeeFinance,
  useExpenses,
  useFinanceAuditLogs,
  useFinanceSummary,
  useInvoices,
  useUpdateContractMutation,
  useUpdateExpenseMutation,
  useUpdateInvoiceMutation,
  useUpsertEmployeeFinanceMutation,
} from '@/modules/finance/hooks/useFinance';

type FinanceTab = 'overview' | 'contracts' | 'invoices' | 'expenses' | 'employee' | 'audit';

function formatInr(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}

export function FinancePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [contractProjectId, setContractProjectId] = useState('');
  const [contractVal, setContractVal] = useState('');
  const [editingContractId, setEditingContractId] = useState<string | null>(null);

  const [invProjectId, setInvProjectId] = useState('');
  const [invNo, setInvNo] = useState('');
  const [billedAmt, setBilledAmt] = useState('');
  const [paidAmt, setPaidAmt] = useState('0');
  const [dueDate, setDueDate] = useState('');
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);

  const [expCategory, setExpCategory] = useState('Software');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState('');
  const [expNote, setExpNote] = useState('');
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  const [empUserId, setEmpUserId] = useState('');
  const [empRate, setEmpRate] = useState('');

  const { summary, isLoading: summaryLoading } = useFinanceSummary();
  const projectsQuery = useProjects();
  const employeesQuery = useEmployees({});
  const contractsQuery = useContracts();
  const invoicesQuery = useInvoices();
  const expensesQuery = useExpenses();
  const employeeFinanceQuery = useEmployeeFinance();
  const auditLogsQuery = useFinanceAuditLogs();

  const createContractMut = useCreateContractMutation();
  const updateContractMut = useUpdateContractMutation();
  const archiveContractMut = useArchiveContractMutation();

  const createInvoiceMut = useCreateInvoiceMutation();
  const updateInvoiceMut = useUpdateInvoiceMutation();
  const archiveInvoiceMut = useArchiveInvoiceMutation();

  const createExpenseMut = useCreateExpenseMutation();
  const updateExpenseMut = useUpdateExpenseMutation();
  const archiveExpenseMut = useArchiveExpenseMutation();

  const upsertEmployeeMut = useUpsertEmployeeFinanceMutation();

  if (user?.role !== 'director') {
    return (
      <main className="p-6">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Permission Declined. Director role is required to access Finance Management.
        </div>
      </main>
    );
  }

  const tabs: { id: FinanceTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'contracts', label: 'Contracts' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'expenses', label: 'Expenses' },
    { id: 'employee', label: 'Employee Finance' },
    { id: 'audit', label: 'Audit History' },
  ];

  const handleContractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const val = Number(contractVal);
    if (!contractProjectId.trim() || !Number.isFinite(val) || val < 0) {
      setFeedback({ type: 'error', text: 'Please select a Project and enter a non-negative Contract Value.' });
      return;
    }
    try {
      if (editingContractId) {
        await updateContractMut.mutateAsync({
          id: editingContractId,
          input: { project_id: contractProjectId.trim(), contract_val: val },
        });
        setFeedback({ type: 'success', text: 'Contract updated successfully.' });
        setEditingContractId(null);
      } else {
        await createContractMut.mutateAsync({
          project_id: contractProjectId.trim(),
          contract_val: val,
          currency: 'INR',
        });
        setFeedback({ type: 'success', text: 'Contract created successfully.' });
      }
      setContractProjectId('');
      setContractVal('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Contract operation failed.' });
    }
  };

  const handleInvoiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const billed = Number(billedAmt);
    const paid = Number(paidAmt || '0');
    if (!invProjectId.trim() || !invNo.trim() || !dueDate || !Number.isFinite(billed) || billed <= 0) {
      setFeedback({ type: 'error', text: 'Please select a Project and enter Invoice No, Due Date, and positive Billed Amount.' });
      return;
    }
    try {
      if (editingInvoiceId) {
        await updateInvoiceMut.mutateAsync({
          id: editingInvoiceId,
          input: {
            project_id: invProjectId.trim(),
            inv_no: invNo.trim(),
            billed_amt: billed,
            paid_amt: paid,
            due_date: dueDate,
          },
        });
        setFeedback({ type: 'success', text: 'Invoice updated successfully.' });
        setEditingInvoiceId(null);
      } else {
        await createInvoiceMut.mutateAsync({
          project_id: invProjectId.trim(),
          inv_no: invNo.trim(),
          billed_amt: billed,
          paid_amt: paid,
          refund_amt: 0,
          currency: 'INR',
          issued_date: new Date().toISOString().slice(0, 10),
          due_date: dueDate,
          paid_date: null,
        });
        setFeedback({ type: 'success', text: 'Invoice created successfully.' });
      }
      setInvProjectId('');
      setInvNo('');
      setBilledAmt('');
      setPaidAmt('0');
      setDueDate('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Invoice operation failed.' });
    }
  };

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(expAmount);
    if (!expCategory.trim() || !expDate || !Number.isFinite(amt) || amt <= 0) {
      setFeedback({ type: 'error', text: 'Category, Date, and positive Amount are required.' });
      return;
    }
    try {
      if (editingExpenseId) {
        await updateExpenseMut.mutateAsync({
          id: editingExpenseId,
          input: {
            category: expCategory.trim(),
            amount: amt,
            expense_date: expDate,
            note: expNote.trim() || null,
          },
        });
        setFeedback({ type: 'success', text: 'Expense updated successfully.' });
        setEditingExpenseId(null);
      } else {
        await createExpenseMut.mutateAsync({
          project_id: null,
          category: expCategory.trim(),
          amount: amt,
          currency: 'INR',
          expense_date: expDate,
          note: expNote.trim() || null,
          is_direct: true,
        });
        setFeedback({ type: 'success', text: 'Expense created successfully.' });
      }
      setExpAmount('');
      setExpDate('');
      setExpNote('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Expense operation failed.' });
    }
  };

  const handleEmployeeFinanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const rate = Number(empRate);
    if (!empUserId.trim() || !Number.isFinite(rate) || rate <= 0) {
      setFeedback({ type: 'error', text: 'Valid User UUID and positive Hourly Cost Rate are required.' });
      return;
    }
    try {
      await upsertEmployeeMut.mutateAsync({
        user_id: empUserId.trim(),
        hourly_cost_rate: rate,
        currency: 'INR',
      });
      setFeedback({ type: 'success', text: 'Employee finance rate saved.' });
      setEmpUserId('');
      setEmpRate('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save employee rate.' });
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Finance Management</h1>
        <p className="text-sm text-muted-foreground">
          Director-only contracts, invoices, expenses, employee rates, and audit history.
        </p>
      </div>

      {feedback ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setFeedback(null);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Contract Value</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.totalContractValue)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Invoiced</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.totalInvoicedAmount)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Received Payments</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.totalReceivedPayments)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Outstanding Payments</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.totalOutstandingPayments)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Expenses</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.totalExpenses)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Net Cash Flow</p>
            <p className="mt-1 text-2xl font-semibold">
              {summaryLoading ? '...' : formatInr(summary.netCashFlow)}
            </p>
          </div>
        </section>
      )}

      {activeTab === 'contracts' && (
        <section className="space-y-4">
          <form onSubmit={handleContractSubmit} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
            <select
              aria-label="Contract Project"
              value={contractProjectId}
              onChange={(e) => setContractProjectId(e.target.value)}
              className="rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="">Select Project...</option>
              {(projectsQuery.data ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} ({formatId(project.id, ID_PREFIXES.PROJECT)})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              value={contractVal}
              onChange={(e) => setContractVal(e.target.value)}
              placeholder="Contract Value (INR)"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createContractMut.isPending || updateContractMut.isPending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {editingContractId ? 'Update Contract' : 'Add Contract'}
              </button>
              {editingContractId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingContractId(null);
                    setContractProjectId('');
                    setContractVal('');
                  }}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Contract ID</th>
                  <th className="px-4 py-3">Project ID</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Currency</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(contractsQuery.data ?? []).map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-mono text-xs" title={row.id}>
                      {formatId(row.id, ID_PREFIXES.FINANCE)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs" title={row.project_id}>
                      {formatId(row.project_id, ID_PREFIXES.PROJECT)}
                    </td>
                    <td className="px-4 py-3">{formatInr(Number(row.contract_val ?? 0))}</td>
                    <td className="px-4 py-3">{row.currency}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingContractId(row.id);
                          setContractProjectId(row.project_id);
                          setContractVal(String(row.contract_val ?? 0));
                        }}
                        className="text-xs underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void archiveContractMut.mutateAsync(row.id)}
                        className="text-xs text-destructive underline"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
                {(contractsQuery.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No contracts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'invoices' && (
        <section className="space-y-4">
          <form onSubmit={handleInvoiceSubmit} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
            <select
              aria-label="Invoice Project"
              value={invProjectId}
              onChange={(e) => setInvProjectId(e.target.value)}
              className="rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="">Select Project...</option>
              {(projectsQuery.data ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} ({formatId(project.id, ID_PREFIXES.PROJECT)})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={invNo}
              onChange={(e) => setInvNo(e.target.value)}
              placeholder="Invoice No (e.g. QA-INV-01)"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={billedAmt}
              onChange={(e) => setBilledAmt(e.target.value)}
              placeholder="Billed Amount"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={paidAmt}
              onChange={(e) => setPaidAmt(e.target.value)}
              placeholder="Paid Amount"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-md border px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createInvoiceMut.isPending || updateInvoiceMut.isPending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {editingInvoiceId ? 'Update Invoice' : 'Add Invoice'}
              </button>
              {editingInvoiceId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingInvoiceId(null);
                    setInvProjectId('');
                    setInvNo('');
                    setBilledAmt('');
                    setPaidAmt('0');
                    setDueDate('');
                  }}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Invoice No</th>
                  <th className="px-4 py-3">Billed</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(invoicesQuery.data ?? []).map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{row.inv_no}</td>
                    <td className="px-4 py-3">{formatInr(Number(row.billed_amt))}</td>
                    <td className="px-4 py-3">{formatInr(Number(row.paid_amt))}</td>
                    <td className="px-4 py-3">{row.due_date}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInvoiceId(row.id);
                          setInvProjectId(row.project_id);
                          setInvNo(row.inv_no);
                          setBilledAmt(String(row.billed_amt));
                          setPaidAmt(String(row.paid_amt));
                          setDueDate(row.due_date);
                        }}
                        className="text-xs underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void archiveInvoiceMut.mutateAsync(row.id)}
                        className="text-xs text-destructive underline"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
                {(invoicesQuery.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No invoices found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'expenses' && (
        <section className="space-y-4">
          <form onSubmit={handleExpenseSubmit} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-4">
            <input
              type="text"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              placeholder="Category"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Amount (INR)"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Note (e.g. QA-20261216-FINANCE)"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <div className="flex gap-2 sm:col-span-4">
              <button
                type="submit"
                disabled={createExpenseMut.isPending || updateExpenseMut.isPending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {editingExpenseId ? 'Update Expense' : 'Add Expense'}
              </button>
              {editingExpenseId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpenseId(null);
                    setExpAmount('');
                    setExpDate('');
                    setExpNote('');
                  }}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(expensesQuery.data ?? []).map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-4 py-3">{row.expense_date}</td>
                    <td className="px-4 py-3">{row.category}</td>
                    <td className="px-4 py-3">{formatInr(Number(row.amount))}</td>
                    <td className="px-4 py-3">{row.note ?? '—'}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpenseId(row.id);
                          setExpCategory(row.category);
                          setExpAmount(String(row.amount));
                          setExpDate(row.expense_date);
                          setExpNote(row.note ?? '');
                        }}
                        className="text-xs underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void archiveExpenseMut.mutateAsync(row.id)}
                        className="text-xs text-destructive underline"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
                {(expensesQuery.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No expenses found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'employee' && (
        <section className="space-y-4">
          <form onSubmit={handleEmployeeFinanceSubmit} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
            <select
              value={empUserId}
              onChange={(e) => {
                const selectedId = e.target.value;
                setEmpUserId(selectedId);
                const existing = (employeeFinanceQuery.data ?? []).find((r) => r.user_id === selectedId);
                setEmpRate(existing ? String(existing.hourly_cost_rate) : '');
              }}
              className="rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select Employee...</option>
              {(employeesQuery.data ?? [])
                .filter((emp) => emp.is_active)
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.email} — {emp.department})
                  </option>
                ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              value={empRate}
              onChange={(e) => setEmpRate(e.target.value)}
              placeholder="Hourly Cost Rate (INR)"
              className="rounded-md border px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={upsertEmployeeMut.isPending || !empUserId}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {upsertEmployeeMut.isPending ? 'Saving...' : 'Save Employee Rate'}
            </button>
          </form>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Hourly Cost Rate</th>
                  <th className="px-4 py-3">Currency</th>
                </tr>
              </thead>
              <tbody>
                {(employeeFinanceQuery.data ?? []).map((row) => {
                  const matched = (employeesQuery.data ?? []).find((e) => e.id === row.user_id);
                  return (
                    <tr key={row.user_id} className="border-b last:border-0">
                      <td className="px-4 py-3">
                        {matched ? `${matched.full_name} (${matched.email})` : row.user_id}
                      </td>
                      <td className="px-4 py-3">{formatInr(Number(row.hourly_cost_rate))}</td>
                      <td className="px-4 py-3">{row.currency}</td>
                    </tr>
                  );
                })}
                {(employeeFinanceQuery.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                      No employee finance metadata found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'audit' && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
              </tr>
            </thead>
            <tbody>
              {(auditLogsQuery.data ?? []).map((row) => (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="px-4 py-3">{new Date(row.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium">{row.action}</td>
                  <td className="px-4 py-3">{row.entity_type}</td>
                </tr>
              ))}
              {(auditLogsQuery.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                    No audit records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
