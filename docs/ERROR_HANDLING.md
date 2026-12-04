# Error Handling Specification

## Standard JSON Error Response

All error responses from `/api/v1/*` use one uniform envelope:

```json
{
  "success": false,
  "message": "Human-readable actionable message",
  "code": "MACHINE_READABLE_CODE",
  "errors": []
}
```

## Error Codes & HTTP Status Mapping

| HTTP | Code | Meaning |
| :--- | :--- | :--- |
| 400 | `BAD_REQUEST` / `VALIDATION_ERROR` | Malformed input, invalid file format, oversized upload, self-deactivation |
| 401 | `UNAUTHORIZED` / `INVALID_CREDENTIALS` / `SESSION_EXPIRED` | Missing/invalid token, bad login, expired or revoked session |
| 403 | `FORBIDDEN` / `TENANT_ISOLATION_VIOLATION` / `DEPARTMENT_SCOPE_VIOLATION` / `SALARY_ACCESS_DENIED` / `SUBSCRIPTION_EXPIRED` / `SEAT_LIMIT_REACHED` | Permission, tenant, scope, salary, or entitlement restriction |
| 404 | `NOT_FOUND` | Requested resource not found within tenant scope |
| 409 | `DUPLICATE_USER_EMAIL` / `CONFLICT` | Duplicate active/invited email or conflicting state |
| 422 | `EMPTY_EXPORT_RESULT` / `MIXED_CURRENCY_BLOCKED` | Business validation prevents generating meaningful output |
| 429 | `RATE_LIMITED` | Too many requests on sensitive endpoints |
| 500 | `INTERNAL_ERROR` | Unexpected server error (stack trace hidden in production) |

## Centralized Handling
- Custom `AppError` class carries `statusCode`, `code`, `message`, and optional `errors` array.
- Async route handlers wrap promises cleanly so errors flow to `errorHandler` middleware.
- In `NODE_ENV=production`, unexpected `500` errors return a generic message without stack traces or internal DB details.
