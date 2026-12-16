import {
  createCommercialSubmissionSchema,
  reviewCommercialSchema,
  type CommercialDecision,
  type CreateCommercialSubmissionPayload,
  type ReviewCommercialPayload,
} from '@/modules/finance/schemas/commercial-submissions.schemas'

export function validateCreateCommercialSubmissionInput(input: {
  title: string
  project_id?: string | null
  evidence_url?: string | null
}):
  | { ok: true; data: CreateCommercialSubmissionPayload }
  | { ok: false; message: string } {
  const parsed = createCommercialSubmissionSchema.safeParse({
    title: input.title,
    project_id: input.project_id?.trim() ? input.project_id.trim() : null,
    evidence_url: input.evidence_url?.trim() ? input.evidence_url.trim() : null,
  })
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid commercial submission input.',
    }
  }
  return { ok: true, data: parsed.data }
}

export function validateReviewCommercialSubmissionInput(input: {
  submission: string
  decision: CommercialDecision
  amountText: string
  project?: string | null
  note?: string
}):
  | { ok: true; data: ReviewCommercialPayload }
  | { ok: false; message: string } {
  const numericAmount = input.amountText.trim() ? Number(input.amountText) : 0
  if (!Number.isFinite(numericAmount)) {
    return {
      ok: false,
      message: 'Verified amount must be a valid number.',
    }
  }

  const parsed = reviewCommercialSchema.safeParse({
    submission: input.submission,
    decision: input.decision,
    amount: numericAmount,
    project: input.project?.trim() ? input.project.trim() : null,
    note: input.note ?? '',
  })

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid commercial review values.',
    }
  }

  return { ok: true, data: parsed.data }
}
