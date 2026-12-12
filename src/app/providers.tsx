import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/lib/query-client'
import { router } from '@/app/router'
import { AuthProvider } from '@/modules/auth'
import { CrmProvider } from '@/modules/crm/hooks/CrmProvider'

export function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CrmProvider>
          <RouterProvider router={router} />
        </CrmProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
