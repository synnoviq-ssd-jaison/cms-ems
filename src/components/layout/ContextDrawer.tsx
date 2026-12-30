import { useEffect } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLayoutContext } from '@/components/layout/layout-context'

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

  if (!isDrawerOpen || !drawerPayload) {
    return null
  }

  const title = drawerPayload.title
  const subtitle = drawerPayload.subtitle ?? ''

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
          {drawerPayload.content}
        </div>
      </aside>
    </>
  )
}
