# Security Specification — Smart Bonafide Certificate System (Firestore)

## 1. Data Invariants
1. Every write requires `request.auth != null && request.auth.token.email_verified == true`.
2. Users cannot self-assign or elevate roles; `/staff_roles/{uid}` is writable only by verified Admin (`riyash0046@gmail.com` or an existing Admin entry in `/staff_roles`).
3. Student PII in `/users/{uid}` is readable only by the owner (`request.auth.uid == uid`) or a verified Admin.
4. A `/bonafide_requests/{requestId}` document created by a student must start with `status == 'Pending Incharge'`, `studentUid == request.auth.uid`, empty remarks/reviewers/certificate number, and `createdAt == updatedAt == request.time`.
5. Class Incharges can transition only `Pending Incharge` requests matching their assigned department to `Pending Admin` or `Rejected` (with non-empty `inchargeRemarks`).
6. Only a verified Admin can transition `Pending Admin` requests to `Issued` (atomically creating `/certificates/{certificateId}` and `/certificate_keys/{duplicateKey}` in the same batch/transaction via `existsAfter`) or `Rejected` (with non-empty `adminRemarks`).
7. Terminal states (`Issued`, `Rejected`) are locked against non-admin updates.
8. `/certificate_keys/{keyId}` prevents duplicate issuance atomically (create-only for Admin; no PII stored).
9. `/audit_logs/{logId}` is strictly append-only (`update`/`delete` denied) and readable only by Admins.
10. All document IDs satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars), and all strings/arrays enforce strict `.size()` caps.

## 2. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/bonafide_requests/req_1`.
2. Unverified email spoofing admin (`email: "riyash0046@gmail.com", email_verified: false`) writing `/staff_roles/spoof`.
3. Student attempting self-promotion by writing `/staff_roles/{studentUid}` with `role: "admin"`.
4. Student reading another student's PII doc `/users/{otherUid}`.
5. Student listing all `/bonafide_requests` without `where("studentUid", "==", uid)`.
6. Student creating a request with `studentUid` set to another user's UID (Identity Spoofing).
7. Student creating a request skipping workflow directly with `status: "Issued"` (State Shortcutting).
8. Student injecting a shadow field (`isApproved: true`) into `/bonafide_requests` on create.
9. Student creating a request with a 2,000-character document ID (ID Poisoning).
10. Class Incharge approving a request from another department (`department != inchargeDept()`).
11. Class Incharge transitioning `Pending Admin` directly to `Issued` (Privilege Escalation).
12. Anyone attempting to update or delete an `/audit_logs/{logId}` entry or forge `createdAt` in the past.

## 3. Master Source of Truth Relationships
- `/users/{uid}` -> Owner profile; private PII isolated from all other students and non-admin staff.
- `/staff_roles/{uid}` -> Authoritative source for `incharge` (with `department`) and `admin` permissions.
- `/certificate_keys/{duplicateKey}` -> Authoritative uniqueness lock guaranteeing at most one Active certificate per `(registerNo, academicYear, purposeNormalized)`.
- `/bonafide_requests/{requestId}` -> Owned by `studentUid`; reviewed by same-department `incharge`; finalized by `admin`.
- `/certificates/{certificateId}` -> Linked to `requestId` and `duplicateKey`; created atomically with `bonafide_requests` update to `Issued`.
