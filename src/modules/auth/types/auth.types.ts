export interface LoginFormValues {
  email: string
  password: string
}

export interface MockAuthSubmitResult {
  status: 'integration_pending'
  validatedEmail: string
  message: string
}
