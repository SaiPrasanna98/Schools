# BoardCheck — API specification

**Status:** Draft for approval — 13 December 2026.  
FastAPI generates OpenAPI at `/api/docs`. No CSRF. Bearer `Authorization` on all family/admin routes except health, metrics, and `POST /api/auth/token`.

## Public / auth

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{status, service}` |
| GET | `/metrics` | Prometheus |
| POST | `/api/auth/token` | password grant via Keycloak; JSON access_token, token_type Bearer, expires_in; no Set-Cookie |

## Family

| Method | Path |
| --- | --- |
| GET/PUT | `/api/profile` (account) |
| GET/POST | `/api/profiles` |
| GET/PUT/DELETE | `/api/profiles/{id}` |
| GET | `/api/schools` query, state, grade, … |
| GET | `/api/schools/{id}` |
| GET | `/api/schools/{id}/requirements` |
| GET | `/api/deadlines` upcoming verified |
| POST | `/api/profiles/{id}/compare` body: school_ids[2..4] |
| POST | `/api/profiles/{id}/eligibility` |
| GET | `/api/profiles/{id}/eligibility/latest` |
| POST | `/api/profiles/{id}/recommendations` |
| GET | `/api/profiles/{id}/recommendations/latest` |
| GET/POST/DELETE | `/api/profiles/{id}/saved` |
| GET/PATCH | `/api/profiles/{id}/applications/{school_id}` |
| GET | `/api/profiles/{id}/calendar` |
| GET | `/api/notifications` |
| POST | `/api/schools/{id}/refresh` | enqueue official fetch |

## Review / admin

| Method | Path |
| --- | --- |
| GET | `/api/review/candidates` |
| POST | `/api/review/candidates/{id}/approve` |
| POST | `/api/review/candidates/{id}/reject` |
| GET | `/api/admin/changes` |
| GET/PATCH | `/api/admin/schedules` |
| POST | `/api/jobs/dispatch` |
| POST | `/api/jobs/{key}` |
| GET | `/api/admin/jobs` |
| GET | `/api/admin/jobs/failed` |
| GET/PATCH | `/api/admin/weights` |
| GET | `/api/admin/audit` |
| GET | `/api/admin/health` |

Pydantic models mirror the JSON field names in camelCase in responses where the current API already uses them (`stateName`, `deadlineLabel`) so the existing web client can migrate in place.

Rate limit (SlowAPI or equivalent): 60 req/min per token for family; discovery POST 5/min per admin.
