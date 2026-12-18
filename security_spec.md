# Security Specification — SiJadwal F4 Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` can only be read or written by the authenticated user whose `request.auth.uid == userId` and `email_verified == true`.
2. **Schedule Isolation**: Every document in `/schedules/{scheduleId}` must carry an immutable `ownerId` matching `request.auth.uid`. No user can read, list, create, update, or delete another user's schedule.
3. **Strict Schema Enforcement**: Only explicitly allowed keys (`hasOnly`) and required keys (`hasAll`) are permitted on create, and updates must pass `isValidScheduleProject()` plus `affectedKeys().hasOnly(...)` action allowlisting.
4. **Temporal & Identity Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates. `updatedAt` must equal `request.time` on both creation and updates.
5. **Bounded Payloads**: All strings and arrays have strict upper bounds to prevent storage exhaustion and document-bloat abuse.

## 2. Adversarial Test Matrix ("Dirty Dozen" Payloads)
1. **Unauthenticated Read/Write**: Anonymous caller reads `/schedules/sched_1` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated caller with `email_verified: false` creates `/schedules/sched_1` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read**: User B (`uid_b`) reads User A's `/schedules/sched_a` -> `PERMISSION_DENIED`.
4. **Blanket List Scraping**: User B queries `/schedules` without filtering `where('ownerId', '==', 'uid_b')` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A creates `/schedules/sched_1` with `ownerId: "uid_b"` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: User A creates `/schedules/sched_1` with extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Owner Transfer on Update**: User A updates `/schedules/sched_1` attempting to mutate `ownerId` -> `PERMISSION_DENIED`.
8. **CreatedAt Tampering**: User A updates `/schedules/sched_1` attempting to mutate `createdAt` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A creates `/schedules/sched_1` with backdated `updatedAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Path ID Poisoning**: User A creates `/schedules/invalid$id*with*bad*chars` or >128 chars -> `PERMISSION_DENIED`.
11. **PII Cross-User Access**: User B reads `/users/uid_a` -> `PERMISSION_DENIED`.
12. **Array/String Overflow**: User A creates `/schedules/sched_1` with `title` > 120 chars or `cards` > 1500 items -> `PERMISSION_DENIED`.
