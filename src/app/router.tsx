import { createBrowserRouter } from 'react-router-dom'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">CMS &amp; EMS</h1>
          <p className="text-sm text-muted-foreground">Project foundation ready.</p>
        </div>
      </main>
    ),
  },
])
