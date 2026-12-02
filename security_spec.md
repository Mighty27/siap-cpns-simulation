# Security Specification — SiapCPNS Firestore Rules

## 1. Data Invariants
1. **UserProfile (`/users/{userId}`)**: Hanya pemilik akun terverifikasi (`request.auth.uid == userId && request.auth.token.email_verified == true`) yang dapat membaca atau menulis profilnya sendiri. Tidak ada akses `list` global pada `/users` untuk mencegah kebocoran PII (`email`). Field `uid` dan `createdAt` bersifat immutable.
2. **DriveReference (`/driveReferences/{refId}`)**: Hanya pengguna terautentikasi dan terverifikasi (`email_verified == true`) yang dapat menambahkan referensi Drive. Setiap dokumen wajib berstatus `'verified'`, `isPublic == true`, memiliki `contributorUid == request.auth.uid`, URL valid berawalan `https://drive.google.com/` atau `https://docs.google.com/`, array `detectedTopics` berbatas `1..6` elemen bertipe string, serta `createdAt == request.time`. Referensi bersifat immutable (tidak dapat di-update); hanya pembuat (`contributorUid`) yang boleh menghapusnya.
3. **ScoreHistoryEntry (`/users/{userId}/scoreHistory/{entryId}`)**: Hanya pemilik akun (`request.auth.uid == userId`) dengan `uid == request.auth.uid` yang dapat membaca, mendaftar (`list` terikat `resource.data.uid == request.auth.uid`), membuat, atau menghapus riwayat skor miliknya sendiri, dengan `createdAt == request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `create` on `/driveReferences/ref1` -> DENIED (`request.auth == null`).
2. Unverified email user (`email_verified: false`) `create` on `/driveReferences/ref1` -> DENIED.
3. Spoofed contributor (`contributorUid: "other-uid"`) on `/driveReferences/ref1` -> DENIED.
4. Non-Drive URL (`url: "https://evil.example.com/cpns"`) on `/driveReferences/ref1` -> DENIED.
5. Client-forged timestamp (`createdAt != request.time`) on `/driveReferences/ref1` -> DENIED.
6. Shadow/ghost field injection (`{ ..., isAdmin: true }`) on `/users/{uid}` or `/driveReferences/ref1` -> DENIED (`keys().hasOnly(...)`).
7. Unbounded `detectedTopics` array (`size > 6` or `size == 0`) on `/driveReferences/ref1` -> DENIED.
8. Non-owner `get` on `/users/victimUid` (PII leak attempt) -> DENIED.
9. Global `list` query on `/users` -> DENIED.
10. Poisoned oversized document ID (`refId` > 128 chars or invalid regex) -> DENIED (`isValidId`).
11. Non-owner `delete` on `/driveReferences/ref1` -> DENIED.
12. `update` attempt on `/driveReferences/ref1` -> DENIED (immutable record).
