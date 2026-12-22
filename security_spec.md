# Security Specification — LipiType Studio

## 1. Data Invariants
1. **Owner Isolation (`/users/{uid}` and `/users/{uid}/sessions/{sessionId}`)**: A user may only read, create, update (profile only), or delete their own profile and session records. No PII (email, phone, address) is stored in Firestore at all.
2. **Master Gate on Subcollections**: Access to `/users/{uid}/sessions/{sessionId}` requires the parent `/users/{uid}` document to exist and `uid == request.auth.uid`.
3. **Immutable Typing Sessions**: Once recorded, a `/users/{uid}/sessions/{sessionId}` document cannot be updated (`allow update: if false`). Owners may delete their own history entries.
4. **Public Non-PII Leaderboard (`/leaderboard/{entryId}`)**: Publicly readable (`get` and `list`) only for records matching valid schema invariants (`mode`, `wpm` bounds, no email fields). Only verified signed-in users can create an entry with `uid == request.auth.uid` and `createdAt == request.time`. Entries are immutable once created (`allow update: if false`), and only the owner may delete their own entry.
5. **Strict Server Timestamps**: All `createdAt` and `updatedAt` fields must equal `request.time`.
6. **Zero Shadow Fields & Bounded Sizes**: Every `create` validates exact `hasAll` + `hasOnly` keys; every `update` validates `affectedKeys().hasOnly(...)`; every string and array enforces `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile Create**: `{ uid, displayName, ..., isAdmin: true }` -> DENIED (`hasOnly`).
2. **Identity Spoofing on Leaderboard Create**: `{ uid: "other-user-uid", displayName: "Spoofer", ... }` -> DENIED (`uid == request.auth.uid`).
3. **Cross-User Profile Read**: User A reads `/users/userB` -> DENIED (`isOwner(uid)`).
4. **Cross-User Session List**: User A lists `/users/userB/sessions` -> DENIED (`uid == request.auth.uid`).
5. **Impossible WPM Value Poisoning**: Leaderboard entry with `wpm: 9999` -> DENIED (`wpm <= 300`).
6. **Client Timestamp Forgery**: Session created with `createdAt: "2020-01-01T00:00:00Z"` -> DENIED (`createdAt == request.time`).
7. **Unverified Email Write**: Token with `email_verified: false` attempts to create leaderboard entry -> DENIED.
8. **ID Poisoning**: Document ID containing spaces, slashes, or 500 chars -> DENIED (`isValidId()`).
9. **Oversized Array Exhaustion**: `completedLessons` with 200 entries -> DENIED (`size() <= 50`).
10. **Immutable Session Tampering**: Owner attempts `update` on `/users/{uid}/sessions/{id}` changing `wpm` -> DENIED (`allow update: if false`).
11. **Leaderboard Score Manipulation**: Owner attempts `update` on `/leaderboard/{entryId}` increasing `wpm` -> DENIED (`allow update: if false`).
12. **PII Leak Attempt on Leaderboard**: Leaderboard entry includes `email: "a@b.com"` -> DENIED (`hasOnly`).
