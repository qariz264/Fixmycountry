# FixMyCountry Kenya — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Public vs. Confidential Isolation**: `/reports/{reportId}` MUST strictly enforce `isConfidential == false` and `sensitivityLevel in ['Standard', 'Corruption_PublicWhistleblower']`. Any confidential non-public report (`Confidential_NonPublic`) MUST only be written to `/confidentialReports/{trackingCode}` and MUST NEVER be listable (`allow list: if false`).
2. **Path & Identity Integrity**: All document IDs (`reportId`, `trackingCode`, `uid`) must match `^[a-zA-Z0-9_\\-]+$` and `size() <= 128`. Document `id` field must match path variable.
3. **Volumetric & Payload Caps**: Every string and array is strictly bounded (`title <= 300`, `description <= 5000`, `photos.size() <= 4`, `comments.size() <= 200`, `timeline.size() <= 50`, `affectedUserIds.size() <= 5000`) to prevent Denial-of-Wallet and 1 MiB document overflow.
4. **Temporal Integrity**: `createdAt` and `updatedAt` MUST equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt == request.time`.
5. **Action-Based Updates & Terminal Locking**: Updates on `/reports/{reportId}` only permit explicitly allowlisted fields (`affectedCount/affectedUserIds`, `views`, `comments`, `status/resolutionDetails/timeline` for resolution, or `isAdmin()` moderation). Once `status == 'Closed'`, non-admin updates are blocked.
6. **Privilege Protection**: `allow delete` is restricted exclusively to `isAdmin()`, where `isAdmin()` requires `request.auth != null` and either `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified admin email (`stephenkariuki955@gmail.com` with `email_verified == true`).
7. **Compact Summary Isolation**: `/publicCache/{cacheId}` only exposes `get` for `cacheId == 'analytics'` (`allow list: if false`) and restricts `create`/`update`/`delete` strictly to `isAdmin()` with bounded fields and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Confidential Leak into Public Feed**: Create on `/reports/r1` with `isConfidential: true` -> DENIED.
2. **Confidential List Scraping**: `list` query on `/confidentialReports` -> DENIED (`allow list: if false`).
3. **Ghost / Shadow Field Injection**: Create on `/reports/r2` with extra key `isAdminVerified: true` -> DENIED (`keys().hasOnly(...)`).
4. **Oversized Document ID Poisoning**: Create on `/reports/` with 500-char ID or invalid characters `../etc` -> DENIED (`isValidId`).
5. **Timestamp Spoofing on Create**: Create on `/reports/r3` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> DENIED.
6. **Immutable Field Mutation**: Update on `/reports/r1` changing `referenceNumber` or `createdAt` -> DENIED.
7. **Unauthorized Delete**: Unauthenticated or non-admin `delete` on `/reports/r1` -> DENIED.
8. **Email Spoofing Admin Bypass**: `request.auth.token.email == 'stephenkariuki955@gmail.com'` with `email_verified: false` attempting admin delete -> DENIED.
9. **Terminal State Violation**: Non-admin attempting to update `/reports/r1` when `existing().status == 'Closed'` -> DENIED.
10. **Array Bombing**: Create/update `/reports/r1` with `photos` array of length 20 -> DENIED (`photos.size() <= 4`).
11. **Value Type Poisoning**: Update `/reports/r1` setting `affectedCount: "many"` (string instead of int) -> DENIED (`isValidPublicReport`).
12. **Blanket Query Without Confidentiality Filter**: `list` on `/reports` without `where('isConfidential', '==', false)` -> DENIED (`existing().isConfidential == false`).
13. **Unauthorized Public Cache Tampering**: Non-admin `create`/`update` or `list` on `/publicCache/analytics` -> DENIED.
