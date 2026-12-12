import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/shared/FormField'
import { mockLoginSubmit } from '@/modules/auth/services/auth.mock'
import type {
  LoginFormValues,
  MockAuthSubmitResult,
} from '@/modules/auth/types/auth.types'

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Work email is required.')
    .pipe(z.email('Enter a valid email address.')),
  password: z
    .string()
    .min(1, 'Password is required.')
    .min(8, 'Password must be at least 8 characters.'),
})

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [submitNotice, setSubmitNotice] = useState<MockAuthSubmitResult | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const emailValue = useWatch({ control, name: 'email' }) ?? ''
  const passwordValue = useWatch({ control, name: 'password' }) ?? ''
  const isSubmitDisabled =
    isSubmitting || emailValue.trim().length === 0 || passwordValue.length === 0

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null)
    setSubmitNotice(null)
    try {
      const result = await mockLoginSubmit(values)
      setSubmitNotice(result)
    } catch {
      setSubmitError('Unable to run the mock sign-in check. Please try again.')
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 text-foreground lg:grid lg:grid-cols-12">
      {/* Left context panel (desktop) */}
      <aside className="hidden border-r border-border bg-card px-10 py-12 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">CMS &amp; EMS</p>
              <p className="text-xs text-muted-foreground">
                Client &amp; Employee Operations
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-6">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Unified workspace for client delivery and operations.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Manage client accounts, track lead follow-ups, and coordinate internal
              delivery schedules from a single interface.
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Authentication Boundary</p>
          <p className="leading-relaxed">
            This sign-in screen provides UI and client-side validation only. Public
            self-registration is disabled, and backend identity verification will be
            connected in a separate phase.
          </p>
        </div>
      </aside>

      {/* Main login form panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">CMS &amp; EMS</p>
              <p className="text-xs text-muted-foreground">Operations Workspace</p>
            </div>
          </div>

          <Card className="border-border shadow-sm">
            <CardHeader className="space-y-1.5">
              <CardTitle className="text-xl font-semibold tracking-tight">
                Sign in to your workspace
              </CardTitle>
              <CardDescription>
                Enter your organization email and password to continue.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="space-y-4"
                aria-busy={isSubmitting}
              >
                <FormField
                  id="login-email"
                  label="Work Email"
                  required
                  error={errors.email?.message}
                >
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company-example.test"
                      aria-invalid={errors.email ? 'true' : 'false'}
                      aria-describedby={errors.email ? 'login-email-error' : undefined}
                      className="pl-9"
                      disabled={isSubmitting}
                      {...register('email')}
                    />
                  </div>
                </FormField>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="inline-flex items-center gap-1 text-sm font-medium leading-none text-foreground"
                    >
                      <span>Password</span>
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="rounded-sm text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      aria-invalid={errors.password ? 'true' : 'false'}
                      aria-describedby={
                        errors.password ? 'login-password-error' : undefined
                      }
                      className="pr-10 pl-9"
                      disabled={isSubmitting}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      disabled={isSubmitting}
                      className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>

                  {errors.password?.message ? (
                    <p
                      id="login-password-error"
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {errors.password.message}
                    </p>
                  ) : null}
                </div>

                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                {submitNotice ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200"
                  >
                    <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-1">
                      <p className="font-medium">
                        Mock Validation Check ({submitNotice.validatedEmail})
                      </p>
                      <p className="leading-relaxed">{submitNotice.message}</p>
                    </div>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitDisabled}
                  className="w-full"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      <span>Checking form...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </Button>
              </form>
            </CardContent>

            <CardFooter className="flex-col items-start gap-2 bg-muted/30 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <span>Account provisioning is managed by administrators.</span>
              <Link
                to="/"
                className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span>Open Dashboard UI</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </CardFooter>
          </Card>
        </div>
      </main>

      {/* Forgot password integration-ready modal */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Password recovery</DialogTitle>
            <DialogDescription>
              Password reset requests are not connected to an authentication service yet.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs leading-relaxed text-muted-foreground">
            No recovery email will be sent from this preview. Once identity integration
            is enabled, this action will route to your organization&apos;s verified
            password reset flow.
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
