# Director User Management API

## Edge Function Overview

- **Function Name**: `admin-invite-user`
- **Endpoint URL**: `POST https://qguixqzsfykvjbmwvpif.supabase.co/functions/v1/admin-invite-user`
- **Authentication**: Required (`Authorization: Bearer <supabase_access_token>`)
- **Authorization**: Active `director` role only

## Request Body

```json
{
  "email": "employee@example.com",
  "full_name": "Jane Doe",
  "role": "employee",
  "department_id": "550e8400-e29b-41d4-a716-446655440000",
  "daily_capacity_hours": 8,
  "is_active": true,
  "redirect_to": "https://your-app.example.com/accept-invite"
}
```

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `email` | `string` | Yes | Valid email address |
| `full_name` | `string` | Yes | Minimum 2 characters |
| `role` | `string` | Yes | `director`, `system_manager`, `dept_lead`, or `employee` |
| `department_id` | `string \| null` | No | Valid department UUID or `null` |
| `daily_capacity_hours` | `number` | Yes | Number between `1` and `24` |
| `is_active` | `boolean` | No | Defaults to `true` |
| `redirect_to` | `string` | No | Optional HTTP(S) redirect URL for invitation acceptance |

## Success Response (`201 Created`)

```json
{
  "user": {
    "id": "uuid",
    "email": "employee@example.com",
    "full_name": "Jane Doe",
    "role": "employee",
    "department_id": "550e8400-e29b-41d4-a716-446655440000",
    "daily_capacity_hours": 8,
    "is_active": true
  }
}
```

## Error Responses

| Status | Code | Description |
| --- | --- | --- |
| `400` | `INVALID_JSON` / `VALIDATION_ERROR` / `INVALID_DEPARTMENT` / `INVITE_FAILED` | Invalid request payload or department |
| `401` | `UNAUTHORIZED` / `INVALID_TOKEN` | Missing or invalid bearer token |
| `403` | `PROFILE_NOT_FOUND` / `ACCOUNT_INACTIVE` / `FORBIDDEN` | Caller is missing, inactive, or not a `director` |
| `405` | `METHOD_NOT_ALLOWED` | Non-POST HTTP method |
| `409` | `DUPLICATE_EMAIL` | Email already exists |
| `500` | `SERVER_CONFIG_ERROR` / `DATABASE_ERROR` / `PROFILE_SYNC_FAILED` / `ROLE_ASSIGNMENT_FAILED` / `PROFILE_CREATE_FAILED` | Server or RPC error |

## Frontend Integration

```typescript
const { data, error } = await supabase.functions.invoke('admin-invite-user', {
  body: {
    email: values.email,
    full_name: values.full_name,
    role: values.role,
    department_id: values.department_id,
    daily_capacity_hours: values.daily_capacity_hours,
    is_active: true,
    redirect_to: `${window.location.origin}/accept-invite`,
  },
})
```

## Invitation Acceptance & Password Setup Flow

1. Director invokes `admin-invite-user`.
2. Invited user receives email and clicks the link to `/accept-invite`.
3. Supabase Auth establishes a recovery/invite session in the browser.
4. Frontend calls `acceptInvite({ password, confirmPassword })` which invokes `supabase.auth.updateUser({ password })` and fetches the `public.users` profile.
5. User is redirected to their role-specific dashboard (`/director`, `/system-manager`, `/dept-lead`, or `/employee`).
