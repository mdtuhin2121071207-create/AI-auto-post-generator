# Firestore Security Specification (Phase 0)

## Data Invariants
1. **Strict PII & Tenant Isolation**: Every `/users/{userId}` document contains PII (`email`) and may ONLY be read or mutated by the matching authenticated, email-verified user (`request.auth.uid == userId`) or a verified admin.
2. **Owner-Scoped Posts & Queue**: Every `/publishedPosts/{postId}` and `/scheduledJobs/{jobId}` document MUST store `ownerId == request.auth.uid` on creation, `ownerId` and `createdAt` are immutable on update, and list queries strictly enforce `resource.data.ownerId == request.auth.uid`.
3. **Terminal State Locking**: Once a `/scheduledJobs/{jobId}` reaches terminal status `'published'` or `'cancelled'`, non-admin clients cannot mutate it back to `'scheduled'`.
4. **Admin-Only Notices**: `/notices/{noticeId}` documents may only be created, updated, or deleted by a verified admin (`email_verified == true` and matching bootstrapped admin email or `/admins/{uid}` document).
5. **Server Timestamps & Bounded Payloads**: `createdAt` and `updatedAt` MUST equal `request.time`, all strings/lists have explicit `.size()` caps, and all document IDs match `^[a-zA-Z0-9_\\-]+$` (<= 128 chars).

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-Tenant User Read**: Authenticated user B calls `get(/users/userA)` -> DENIED (PII Isolation).
2. **Owner Spoofing on Create**: User A creates `/publishedPosts/p1` with `ownerId: "userB"` -> DENIED.
3. **Ghost / Shadow Field Injection**: User A creates `/users/userA` with extra key `isAdmin: true` -> DENIED (`hasOnly`).
4. **Unverified Email Admin Spoof**: Token with `email: "mdtuhin456027@gmail.com"` and `email_verified: false` attempts to create `/notices/n1` -> DENIED.
5. **Client Forged Timestamp**: User A creates `/scheduledJobs/j1` with backdated `createdAt` != `request.time` -> DENIED.
6. **Immutable Field Tampering**: User A updates `/publishedPosts/p1` trying to change `ownerId` or `createdAt` -> DENIED.
7. **Terminal Job Resurrection**: Non-admin user updates `/scheduledJobs/j1` whose `existing().status == "published"` back to `"scheduled"` -> DENIED.
8. **ID Poisoning**: User A attempts `create` on `/scheduledJobs/<200-char-invalid$id>` -> DENIED (`isValidId`).
9. **Resource Exhaustion (Oversized String)**: User A sends a 5,000-character `title` on `/publishedPosts/p2` -> DENIED (`size() <= 300`).
10. **Array Flood Attack**: User A writes 100 items into `savedLabels` on `/users/userA` -> DENIED (`size() <= 30`).
11. **Unscoped List Scraping**: User B queries `list /scheduledJobs` without `where("ownerId", "==", "userB")` -> DENIED (`resource.data.ownerId == request.auth.uid`).
12. **Non-Admin Notice Forgery**: Regular signed-in user attempts `create` or `delete` on `/notices/n2` -> DENIED.
