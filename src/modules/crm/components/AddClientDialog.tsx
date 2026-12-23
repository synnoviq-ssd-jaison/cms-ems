import { ClientFormDialog } from '@/modules/crm/components/ClientFormDialog'
import type { Client, CreateClientInput } from '@/modules/crm/types/crm.types'

export interface AddClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClientCreated: (client: Client) => void
  onCreateClient: (input: CreateClientInput) => Client | Promise<Client>
}

export function AddClientDialog({
  open,
  onOpenChange,
  onClientCreated,
  onCreateClient,
}: AddClientDialogProps) {
  return (
    <ClientFormDialog
      open={open}
      onOpenChange={onOpenChange}
      editingClient={null}
      onSaveClient={async (values) => {
        const created = await onCreateClient(values)
        onClientCreated(created)
      }}
    />
  )
}
