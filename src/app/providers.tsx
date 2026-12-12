import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/lib/query-client'
import { router } from '@/app/router'
import { CrmProvider } from '@/modules/crm/hooks/CrmProvider'

export function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      <CrmProvider>
        <RouterProvider router={router} />
      </CrmProvider>
    </QueryClientProvider>
  )
}
