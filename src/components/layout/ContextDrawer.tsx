import { useEffect } from 'react'
import { Info, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLayoutContext } from '@/components/layout/layout-context'

function DefaultDrawerBody() {
  return (
    <div className="space-y-4 text-xs leading-relaxed text-muted-foreground">
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Context Drawer Ready</p>
          <p>
            Select a record in Leads, Clients, or Employee Directory to inspect
            details and local activity history here.
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3">
        <p className="font-medium text-foreground">Integration Notes</p>
        <ul className="list-disc space-y-1 pl-4">
          <li>All records shown are synthetic mock data.</li>
          <li>Changes persist only in local browser memory.</li>
          <li>Auth and Supabase persistence are intentionally decoupled.</li>
        </ul>
      </div>
    </div>
  )
}

export function ContextDrawer() {
  const { isDrawerOpen, drawerPayload, closeDrawer } = useLayoutContext()

  useEffect(() => {
    if (!isDrawerOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDrawerOpen, closeDrawer])

  if (!isDrawerOpen) {
    return null
  }

  const title = drawerPayload?.title ?? 'Context Panel'
  const subtitle =
    drawerPayload?.subtitle ?? 'Contextual details & synthetic notes'

  return (
    <>
      {/* Mobile/tablet overlay backdrop */}
      <div
        className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-[1px] xl:hidden"
        onClick={() => closeDrawer()}
        aria-hidden="true"
      />

      <aside
        aria-label={title}
        className="fixed top-0 right-0 z-50 flex h-full w-full max-w-sm flex-col border-l border-border bg-card text-card-foreground shadow-xl xl:sticky xl:top-14 xl:z-20 xl:h-[calc(100vh-3.5rem)] xl:w-96 xl:shrink-0 xl:shadow-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => closeDrawer()}
            aria-label="Close context drawer"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {drawerPayload?.content ?? <DefaultDrawerBody />}
        </div>
      </aside>
    </>
  )
}
