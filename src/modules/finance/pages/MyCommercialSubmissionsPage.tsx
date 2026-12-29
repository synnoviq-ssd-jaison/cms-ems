import { useMemo, useState } from 'react';
import { FileText, Plus, Search, ExternalLink } from 'lucide-react';
import { useAuth } from '@/modules/auth';
import { useProjects } from '@/modules/projects';
import { formatId, ID_PREFIXES } from '@/utils/formatId';
import { AttachmentUploader } from '@/components/shared/AttachmentUploader';
import { commitDraftAttachments, type DraftAttachment } from '@/lib/attachments';
import {
  useCreateCommercialSubmissionMutation,
  useDirectorSubmissions,
  useMyCommercialSubmissions,
} from '../hooks/useCommercialSubmissions';
import type { CommercialSubmissionRecord } from '../services/commercial-submissions.service';
import type { CommercialStatus, CommercialSubmissionType } from '../schemas/commercial-submissions.schemas';
import { validateCreateCommercialSubmissionInput } from '../utils/commercial-helpers';

const STATUS_BADGE_CLASS: Record<CommercialStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

function formatDateTime(value: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

function formatInr(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function MyCommercialSubmissionsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CommercialStatus>('all');
  const [selected, setSelected] = useState<CommercialSubmissionRecord | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [submissionType, setSubmissionType] = useState<CommercialSubmissionType>('proposal');
  const [requestedAmount, setRequestedAmount] = useState('');
  const [projectId, setProjectId] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [draftAttachments, setDraftAttachments] = useState<DraftAttachment[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isDirector = user?.role === 'director';
  const mySubmissionsQuery = useMyCommercialSubmissions(isDirector ? null : (user?.id ?? null));
  const directorSubmissionsQuery = useDirectorSubmissions(isDirector);
  const submissionsQuery = isDirector ? directorSubmissionsQuery : mySubmissionsQuery;
  const createMutation = useCreateCommercialSubmissionMutation(user?.id ?? null);
  const projectsQuery = useProjects();
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects],
  );

  const filteredSubmissions = useMemo(() => {
    const rows = submissionsQuery.data ?? [];
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) {
        return false;
      }
      if (!term) {
        return true;
      }
      const projectName = row.project_id ? (projectsById.get(row.project_id) ?? '') : '';
      return (
        row.title.toLowerCase().includes(term) ||
        (row.decision_note ?? '').toLowerCase().includes(term) ||
        projectName.toLowerCase().includes(term) ||
        (row.project_id ?? '').toLowerCase().includes(term)
      );
    });
  }, [submissionsQuery.data, search, statusFilter, projectsById]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const validation = validateCreateCommercialSubmissionInput({
      title,
      submission_type: submissionType,
      requested_amount_text: requestedAmount,
      project_id: projectId,
      evidence_url: evidenceUrl,
    });
    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }

    try {
      const created = await createMutation.mutateAsync(validation.data);
      if (draftAttachments.length > 0 && user?.id) {
        await commitDraftAttachments({
          entityType: 'proposal_submission',
          entityId: created.id,
          drafts: draftAttachments,
          userId: user.id,
        });
      }
      setTitle('');
      setSubmissionType('proposal');
      setRequestedAmount('');
      setProjectId('');
      setEvidenceUrl('');
      setDraftAttachments([]);
      setShowCreateForm(false);
      setSuccessMessage('Commercial submission created successfully.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create submission.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">My Commercial Submissions</h1>
          <p className="mt-1 text-sm text-slate-600">
            Submit commercial proposals or cost evidence for Director review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setFormError(null);
            setSuccessMessage(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          New Submission
        </button>
      </div>

      {successMessage ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">Create Commercial Submission</h2>
          {formError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {formError}
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="submission-type">
                Request Type *
              </label>
              <select
                id="submission-type"
                value={submissionType}
                onChange={(e) => setSubmissionType(e.target.value as CommercialSubmissionType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                <option value="proposal">Proposal / Commercial</option>
                <option value="money_request">Money Request</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="submission-requested-amount">
                {submissionType === 'money_request' ? 'Requested Amount (INR) *' : 'Estimated / Requested Amount (INR)'}
              </label>
              <input
                id="submission-requested-amount"
                type="number"
                min="0"
                step="0.01"
                required={submissionType === 'money_request'}
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="submission-title">
                Title *
              </label>
              <input
                id="submission-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q2 Cloud Infrastructure Renewal"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="submission-project-id">
                Project (Optional)
              </label>
              <select
                id="submission-project-id"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                <option value="">No specific project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="submission-evidence-url">
                Evidence URL (Optional)
              </label>
              <input
                id="submission-evidence-url"
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <AttachmentUploader
                entityType="proposal_submission"
                drafts={draftAttachments}
                onDraftsChange={setDraftAttachments}
                title="Proposal / Report Documents & Links"
                compact
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search submissions..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CommercialStatus)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {submissionsQuery.isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your commercial submissions...
        </div>
      ) : submissionsQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {submissionsQuery.error instanceof Error
            ? submissionsQuery.error.message
            : 'Unable to load commercial submissions.'}
        </div>
      ) : filteredSubmissions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-900">No submissions found</p>
          <p className="mt-1 text-xs text-slate-500">
            Create a new commercial submission or adjust your filters.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verified Amount</th>
                <th className="px-4 py-3">Submitted At</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubmissions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{item.title}</span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          item.submission_type === 'money_request'
                            ? 'border-sky-200 bg-sky-50 text-sky-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {item.submission_type === 'money_request' ? 'Money Request' : 'Proposal'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE_CLASS[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{formatInr(item.verified_amount)}</div>
                    {item.requested_amount !== null && item.requested_amount !== undefined ? (
                      <div className="text-[11px] text-slate-500">
                        Requested: {formatInr(item.requested_amount)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(item.saved_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{selected.title}</h3>
              <p className="mt-1 text-xs text-slate-500" title={selected.id}>
                Submission ID: {formatId(selected.id, ID_PREFIXES.FINANCE)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="font-medium capitalize text-slate-900">{selected.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Submitted At</dt>
              <dd className="text-slate-900">{formatDateTime(selected.saved_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Project</dt>
              <dd className="text-slate-900" title={selected.project_id ?? undefined}>
                {selected.project_id
                  ? (projectsById.get(selected.project_id) ?? formatId(selected.project_id, ID_PREFIXES.PROJECT))
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Request Type</dt>
              <dd className="font-medium text-slate-900">
                {selected.submission_type === 'money_request' ? 'Money Request' : 'Proposal / Commercial'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Requested Amount</dt>
              <dd className="text-slate-900">{formatInr(selected.requested_amount ?? null)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Verified Amount</dt>
              <dd className="text-slate-900">{formatInr(selected.verified_amount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Reviewed At</dt>
              <dd className="text-slate-900">{formatDateTime(selected.reviewed_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Evidence</dt>
              <dd className="text-slate-900">
                {selected.evidence_url ? (
                  <a
                    href={selected.evidence_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-800 underline"
                  >
                    Open link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Director Decision Note</dt>
              <dd className="text-slate-900">{selected.decision_note ?? '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <AttachmentUploader
                entityType="proposal_submission"
                entityId={selected.id}
                title="Attached Report Documents & Links"
                readOnly
                compact
              />
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
