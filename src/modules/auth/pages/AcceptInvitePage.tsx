import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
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
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/shared/FormField'
import {
  acceptInviteSchema,
  type AcceptInviteFormValues,
} from '@/modules/auth/schemas/auth.schemas'
import { establishAuthSessionFromUrl } from '@/modules/auth/utils/auth-redirect'

export function AcceptInvitePage() {
  const navigate = useNavigate()
  const [invitedEmail, setInvitedEmail] = useState<string | null>(null)
  const [inviteAccessToken, setInviteAccessToken] = useState<string | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [activated, setActivated] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInviteFormValues>({
    resolver: zodResolver(acceptInviteSchema),
    mode: 'onTouched',
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  })

  const passwordValue = useWatch({ control, name: 'password' }) ?? ''
  const confirmPasswordValue = useWatch({ control, name: 'confirmPassword' }) ?? ''
  const isSubmitDisabled =
    isSubmitting || passwordValue.length === 0 || confirmPasswordValue.length === 0

  useEffect(() => {
    let active = true

    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const searchParams = new URLSearchParams(window.location.search)
    const urlError =
      hashParams.get('error_description') ??
      searchParams.get('error_description') ??
      hashParams.get('error') ??
      searchParams.get('error')

    if (urlError) {
      setSessionError(
        `This invitation link is invalid or has expired (${urlError}). Please ask your administrator to send a new invitation.`,
      )
      setCheckingSession(false)
      return
    }

    const accessToken = hashParams.get('access_token') ?? searchParams.get('access_token')
    const tokenHash = searchParams.get('token_hash')
    const otpType = searchParams.get('type') ?? 'invite'
    const pkceCode = searchParams.get('code')

    if (!accessToken && !tokenHash && !pkceCode) {
      setSessionError(
        'No active invitation session found. The link may have expired or already been used.',
      )
      setCheckingSession(false)
      return
    }

    if (pkceCode && !accessToken && !tokenHash) {
      void establishAuthSessionFromUrl(window.location.search, window.location.hash).then(
        (res) => {
          if (!active) return
          if (!res.ok) {
            setSessionError(
              `This invitation link is invalid or has expired${res.errorMessage ? ` (${res.errorMessage})` : ''}. Please ask your administrator to send a new invitation.`,
            )
            setCheckingSession(false)
          }
        },
      )
      return
    }

    const verifyUrl = tokenHash
      ? `/api/auth/accept-invite?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(otpType)}`
      : '/api/auth/accept-invite'

    void fetch(verifyUrl, {
      method: 'GET',
      headers: accessToken
        ? {
            Authorization: `Bearer ${accessToken}`,
          }
        : undefined,
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean
          access_token?: string
          user?: { email?: string }
          error?: { message?: string }
        }
        if (!active) return
        const resolvedToken = body.access_token ?? accessToken
        if (!res.ok || !body.user?.email || !resolvedToken) {
          setSessionError(
            `This invitation link is invalid or has expired${body.error?.message ? ` (${body.error.message})` : ''}. Please ask your administrator to send a new invitation.`,
          )
          setCheckingSession(false)
          return
        }
        setInviteAccessToken(resolvedToken)
        setInvitedEmail(body.user.email)
        setSessionError(null)
        setCheckingSession(false)
      })
      .catch(() => {
        if (!active) return
        setSessionError(
          'Unable to verify your invitation token. Please ask your administrator to send a new invitation.',
        )
        setCheckingSession(false)
      })

    return () => {
      active = false
    }
  }, [])

  const onSubmit = async (values: AcceptInviteFormValues) => {
    setSubmitError(null)
    try {
      if (!inviteAccessToken) {
        setSubmitError(
          'Your invitation session is missing or expired. Please ask your administrator to resend the invitation.',
        )
        return
      }
      const res = await fetch('/api/auth/accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: values.password,
          access_token: inviteAccessToken,
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        error?: { message?: string }
      }
      if (!res.ok) {
        setSubmitError(body.error?.message ?? 'Unable to activate account.')
        return
      }
      setActivated(true)
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 2000)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to activate account. Please try again.',
      )
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 text-foreground lg:grid lg:grid-cols-12">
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
              Activate your organization account.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Set a strong password to complete your onboarding and access your assigned
              workspace.
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Invite-Only Access</p>
          <p className="leading-relaxed">
            Your role and department are pre-configured by your administrator.
          </p>
        </div>
      </aside>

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
                Activate your account
              </CardTitle>
              <CardDescription>
                Create a password to complete your invitation setup.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {checkingSession ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  <span>Verifying invitation...</span>
                </div>
              ) : activated ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-medium">Account activated successfully.</p>
                    <p className="mt-1 text-xs">Redirecting to sign in...</p>
                  </div>
                </div>
              ) : sessionError ? (
                <div className="space-y-4">
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{sessionError}</span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate('/login', { replace: true })}
                  >
                    Return to Sign In
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  noValidate
                  className="space-y-4"
                  aria-busy={isSubmitting}
                >
                  <FormField id="invited-email" label="Invited Email">
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="invited-email"
                        type="email"
                        value={invitedEmail ?? ''}
                        readOnly
                        disabled
                        className="pl-9"
                      />
                    </div>
                  </FormField>

                  <FormField
                    id="invite-password"
                    label="New Password"
                    required
                    error={errors.password?.message}
                  >
                    <div className="relative">
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="invite-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        className="pr-10 pl-9"
                        disabled={isSubmitting}
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </FormField>

                  <FormField
                    id="invite-confirm-password"
                    label="Confirm Password"
                    required
                    error={errors.confirmPassword?.message}
                  >
                    <div className="relative">
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="invite-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        className="pr-10 pl-9"
                        disabled={isSubmitting}
                        {...register('confirmPassword')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </FormField>

                  {submitError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                    >
                      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  ) : null}

                  <Button type="submit" size="lg" disabled={isSubmitDisabled} className="w-full">
                    {isSubmitting ? (
                      <>
                        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                        <span>Activating Account...</span>
                      </>
                    ) : (
                      <span>Activate Account</span>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>

            <CardFooter className="bg-muted/30 text-xs text-muted-foreground">
              <span>Account provisioning is managed by administrators.</span>
            </CardFooter>
          </Card>
        </div>
      </main>
    </div>
  )
}
