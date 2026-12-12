import { useState } from 'react'
import {
  Calendar,
  Mail,
  MessageSquarePlus,
  Pencil,
  Phone,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { FormField } from '@/components/shared/FormField'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { COMMUNICATION_CHANNELS } from '@/modules/crm/services/crm.mock'
import type {
  CommunicationChannel,
  Lead,
} from '@/modules/crm/types/crm.types'

export interface LeadDetailsDrawerContentProps {
  leadId: string
  onEditLead: (lead: Lead) => void
}

export function LeadDetailsDrawerContent({
  leadId,
  onEditLead,
}: LeadDetailsDrawerContentProps) {
  const { leads, addLeadCommunication } = useCrmStore()
  const lead = leads.find((item) => item.id === leadId)

  const [channel, setChannel] = useState<CommunicationChannel>('Internal Note')
  const [noteText, setNoteText] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [noteFeedback, setNoteFeedback] = useState<string | null>(null)

  if (!lead) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a lead from the table to inspect details and synthetic history.
      </p>
    )
  }

  const handleLogInteraction = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = noteText.trim()
    if (trimmed.length < 3) {
      setNoteError('Enter at least 3 characters for the local log entry.')
      return
    }
    setNoteError(null)
    addLeadCommunication(lead.id, channel, trimmed, 'Preview User')
    setNoteText('')
    setNoteFeedback(
      'Logged to local synthetic history only. No email or external message was sent.',
    )
  }

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={lead.stage} />
          <StatusBadge label={lead.status} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onEditLead(lead)}
        >
          <Pencil aria-hidden="true" className="size-3.5" />
          <span>Edit Lead</span>
        </Button>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">{lead.leadName}</span>
          <span className="text-muted-foreground">({lead.companyName})</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{lead.email}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{lead.phone}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
          <span>Follow-up: {lead.followUpDate}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Owner</p>
          <p className="mt-0.5 font-medium text-foreground">{lead.owner}</p>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Source</p>
          <p className="mt-0.5 font-medium text-foreground">{lead.source}</p>
        </div>
      </div>

      <div className="space-y-1 rounded-lg border border-border p-3 text-xs">
        <p className="font-medium text-foreground">Summary</p>
        <p className="leading-relaxed text-muted-foreground">{lead.summary}</p>
      </div>

      {/* Local-only interaction logger */}
      <form
        onSubmit={handleLogInteraction}
        className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <MessageSquarePlus aria-hidden="true" className="size-3.5" />
            <span>Log Local Communication Note</span>
          </p>
          <Badge variant="outline">Local Only</Badge>
        </div>

        <FormField id="comm-channel" label="Channel">
          <Select
            id="comm-channel"
            value={channel}
            onChange={(event) =>
              setChannel(event.target.value as CommunicationChannel)
            }
          >
            {COMMUNICATION_CHANNELS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="comm-summary"
          label="Note"
          hint="Saved locally in memory; does not send emails or messages."
          error={noteError ?? undefined}
        >
          <Textarea
            id="comm-summary"
            value={noteText}
            onChange={(event) => {
              setNoteText(event.target.value)
              if (noteError) setNoteError(null)
              if (noteFeedback) setNoteFeedback(null)
            }}
            placeholder="Record call summary or internal next step..."
            className="min-h-16"
          />
        </FormField>

        {noteFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className="text-[11px] font-medium text-sky-700 dark:text-sky-300"
          >
            {noteFeedback}
          </p>
        ) : null}

        <Button type="submit" size="sm" className="w-full">
          Add Local Log Entry
        </Button>
      </form>

      {/* Synthetic Communication History */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Synthetic Communication History ({lead.communications.length})
          </h3>
        </div>
        {lead.communications.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            No communication history entries logged yet.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {lead.communications.map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border border-border bg-background p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{entry.channel}</Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {entry.timestamp}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-foreground">
                  {entry.summary}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Recorded by {entry.author} (local mock entry)
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
