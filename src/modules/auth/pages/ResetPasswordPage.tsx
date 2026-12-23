import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Building2, CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/shared/FormField'
import { resetPassword } from '@/modules/auth/services/auth.service'
import { establishAuthSessionFromUrl } from '@/modules/auth/utils/auth-redirect'
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/modules/auth/schemas/auth.schemas'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [completed, setCompleted] = useState(false)
  const [verifiedAccessToken, setVerifiedAccessToken] = useState<string | null>(null)

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const searchParams = new URLSearchParams(window.location.search)
    const tokenHash = searchParams.get('token_hash')
    const otpType = searchParams.get('type') ?? 'recovery'
    const pkceCode = searchParams.get('code')

    if (tokenHash) {
      void fetch(
        `/api/auth/accept-invite?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(otpType)}`,
      )
        .then(async (res) => {
          const body = (await res.json().catch(() => ({}))) as {
            access_token?: string
            error?: { message?: string }
          }
          if (res.ok && body.access_token) {
            setVerifiedAccessToken(body.access_token)
          } else if (!res.ok && body.error?.message) {
            setSubmitError(body.error.message)
          }
        })
        .catch(() => undefined)
      return
    }

    if (pkceCode || hashParams.get('access_token')) {
      void establishAuthSessionFromUrl(window.location.search, window.location.hash).then(
        (res) => {
          if (!res.ok && res.errorMessage) {
            setSubmitError(res.errorMessage)
          }
        },
      )
    }
  }, [])

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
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

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitError(null)
    try {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const searchParams = new URLSearchParams(window.location.search)
      const accessToken =
        verifiedAccessToken ?? hashParams.get('access_token') ?? searchParams.get('access_token')

      if (accessToken) {
        const res = await fetch('/api/auth/accept-invite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            password: values.password,
            access_token: accessToken,
          }),
        })
        const body = (await res.json().catch(() => ({}))) as {
          error?: { message?: string }
        }
        if (!res.ok) {
          setSubmitError(body.error?.message ?? 'Unable to reset password. Please try again.')
          return
        }
      } else {
        await resetPassword({
          password: values.password,
          confirmPassword: values.confirmPassword,
        })
      }
      setCompleted(true)
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 2000)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to reset password. Please try again.',
      )
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2.5">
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
            <CardTitle className="text-xl font-semibold tracking-tight">Reset password</CardTitle>
            <CardDescription>Enter your new password below.</CardDescription>
          </CardHeader>

          <CardContent>
            {completed ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">Password updated successfully.</p>
                  <p className="mt-1 text-xs">Redirecting to sign in...</p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <FormField
                  id="reset-password"
                  label="New Password"
                  required
                  error={errors.password?.message}
                >
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="reset-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="pr-10 pl-9"
                      disabled={isSubmitting}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </FormField>

                <FormField
                  id="reset-confirm-password"
                  label="Confirm Password"
                  required
                  error={errors.confirmPassword?.message}
                >
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="reset-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="pl-9"
                      disabled={isSubmitting}
                      {...register('confirmPassword')}
                    />
                  </div>
                </FormField>

                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                <Button type="submit" size="lg" disabled={isSubmitDisabled} className="w-full">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
