# SmartCampus API overview

Base URL: `http://localhost:8080/api`  
Authentication: `Authorization: Bearer <JWT>` unless stated otherwise.  
JSON request bodies use `Content-Type: application/json`.

## Authentication and account

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Service health |
| POST | `/auth/register` | Public | Create a student account (`name`, `email`, `password`) |
| POST | `/auth/login` | Public | Sign in and receive JWT |
| POST | `/auth/forgot-password` | Public | Request a one-hour reset link; response does not reveal whether the email exists |
| POST | `/auth/reset-password` | Public | Consume one-time token and set a new password |
| GET / PUT | `/users/me` | Signed in | Read/update own profile |

## Rooms and equipment

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/rooms` | Signed in | Browse active rooms; admins may use `?all=1` |
| GET | `/rooms/available` | Signed in | Search by date, time, capacity, and building |
| GET | `/rooms/:id` | Signed in | Room details and schedule |
| POST / PUT / DELETE | `/rooms[/:id]` | Admin | Create/update/deactivate rooms |
| GET | `/equipments` | Signed in | Browse equipment |
| POST / DELETE | `/equipments[/:id]` | Admin | Manage equipment |

## Reservations and notifications

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/bookings` | Signed in | Own history; admins may use `?all=1`; supports `page`, `limit`, `status`, `from`, `to` |
| GET | `/bookings/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` | Signed in | Calendar view |
| POST | `/bookings` | Signed in | Create one reservation |
| POST | `/bookings/recurring` | Staff/admin | Create 2–12 weekly reservations atomically |
| POST | `/bookings/:id/check-in-code` | Owner/admin | Issue a short-lived one-time arrival QR URL for today’s approved reservation |
| POST | `/bookings/check-in` | Staff/admin | Consume a QR token and record arrival |
| PUT / DELETE | `/bookings/:id` | Owner/admin | Edit/cancel reservation |
| PATCH | `/bookings/:id/status` | Admin | Approve/reject a pending reservation |
| GET | `/bookings/export.csv` | Admin | Export reservation list as CSV |
| GET | `/notifications` | Signed in | Read the current user’s reservation notification history |
| GET | `/stats/occupancy?month=YYYY-MM` | Admin | Monthly room occupancy summary |

## Responses and configuration

Common errors: `400` invalid input, `401` missing/invalid token, `403` forbidden,
`404` not found, `409` room/time conflict, `422` booking rule, `429` rate limit.
Approved reservations without check-in are automatically cancelled after a 15-minute
grace period; the API process runs this sweep at startup and once a minute.

Password reset and reservation emails use Resend when `RESEND_API_KEY` and `MAIL_FROM`
are configured. `FRONTEND_URL` sets reset-link origin. Without mail credentials, the
application remains usable and notification records show delivery as disabled.

The OpenAPI contract is documented in this file; route implementations are in
`backend/src/routes/`.
