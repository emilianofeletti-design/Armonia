# Armonia Security Specification (Phase 0)

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read, created, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. `TopicMastery` documents at `/users/{userId}/topicMastery/{topicId}` require the parent `/users/{userId}` document to exist (Master Gate), require `userId == request.auth.uid`, and strictly bound `recentHashes` to at most 40 entries.
3. `PracticeSession` documents at `/users/{userId}/sessions/{sessionId}` are immutable after creation (no `update` allowed), require parent `/users/{userId}` existence, and require `completedAt == request.time`.
4. `DeveloperFeedback` documents at `/feedback/{feedbackId}` can only be created by verified authenticated users with `userId == request.auth.uid`, `status == 'open'`, and `createdAt == request.time`; only the author or verified developer admin (`emiliano.feletti@gmail.com`) can read them, and only the verified developer admin can update `status`.
5. All string fields enforce `.size()` bounds; all IDs match `^[a-zA-Z0-9_\-]+$`; all timestamps equal `request.time`; no shadow fields are permitted (`hasOnly`).

## 2. The Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get` on `/users/userA`.
2. **Unverified Email Write**: User with `email_verified: false` attempts `create` on `/users/{uid}`.
3. **Identity Spoofing on Profile Create**: User A writes `uid: "userB"` inside `/users/userA`.
4. **Shadow Field Injection (Ghost Field)**: User A includes `isAdmin: true` in `/users/userA` create or update.
5. **Immutable `createdAt` Tampering**: User A updates `createdAt` on `/users/userA`.
6. **Client Timestamp Forgery**: User A sets `updatedAt` to a past timestamp instead of `request.time`.
7. **Orphaned Subcollection Write**: User A writes `/users/userA/topicMastery/notazione` before `/users/userA` exists.
8. **ID Poisoning Attack**: User A creates `/users/userA/sessions/<200-char-junk-id>`.
9. **Array Resource Exhaustion**: User A writes 100 strings to `recentHashes` (limit 40).
10. **Value Poisoning on Whitelisted Key**: User A updates `skillLevel` to `"hacker"` or a 1MB string.
11. **Immutable Session Mutation**: User A attempts `update` on an existing `/users/userA/sessions/{sessionId}` to inflate `totalScore`.
12. **Blanket Collection Scrape**: User A attempts `list` on `/users`, `/users/userB/sessions`, or `/feedback` without matching ownership or verified admin role.
13. **Feedback Admin Status Hijack**: Non-admin User A creates feedback with `status: "resolved"` or updates `status` on `/feedback/{id}`.
