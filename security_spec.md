# Security Specification — SiapCPNS Firestore Rules

## 1. Data Invariants
1. **UserProfile (`/users/{userId}`)**: Hanya pemilik akun terverifikasi (`request.auth.uid == userId && request.auth.token.email_verified == true`) yang dapat membaca atau menulis profilnya sendiri. Tidak ada akses `list` global pada `/users` untuk mencegah kebocoran PII (`email`). Field `uid` dan `createdAt` bersifat immutable.
2. **DriveReference (`/driveReferences/{refId}`)**: Hanya pengguna terautentikasi dan terverifikasi (`email_verified == true`) yang dapat menambahkan referensi Drive. Setiap dokumen wajib berstatus `'verified'`, `isPublic == true`, memiliki `contributorUid == request.auth.uid`, URL valid berawalan `https://drive.google.com/` atau `https://docs.google.com/`, array `detectedTopics` berbatas `1..6` elemen bertipe string, serta `createdAt == request.time`. Referensi bersifat immutable (tidak dapat di-update); hanya pembuat (`contributorUid`) yang boleh menghapusnya.
3. **ScoreHistoryEntry (`/users/{userId}/scoreHistory/{entryId}`)**: Hanya pemilik akun (`request.auth.uid == userId`) dengan `uid == request.auth.uid` yang dapat membaca, mendaftar (`list` terikat `resource.data.uid == request.auth.uid`), membuat, atau menghapus riwayat skor miliknya sendiri, dengan `createdAt == request.time`.
4. **LearnerStats (`/learnerStats/{uid}`)**: Ringkasan statistik belajar non-PII (tanpa email). Pengguna masuk dapat melakukan `get` langsung berdasarkan UID teman, sedangkan `list` global dinonaktifkan (`false`) untuk mencegah scraping. Hanya pemilik terverifikasi yang dapat membuat/memperbarui statistik dirinya sendiri dengan `friendCode` dan `createdAt` immutable.
5. **FriendLookup (`/friendLookups/{lookupKey}`)**: Indeks lookup eksak berdasarkan Kode Teman atau hash SHA-256 email (`allow list: if false;`, hanya `get` eksak). Hanya pemilik terverifikasi yang boleh mendaftarkan lookup UID miliknya sendiri.
6. **FriendConnection (`/users/{userId}/friends/{friendUid}`)**: Hanya pemilik akun terverifikasi yang dapat mengelola daftar temannya sendiri (`friendUid != userId`) dengan validasi eksistensi dokumen target di `/learnerStats/{friendUid}` (`exists()`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `create` on `/driveReferences/ref1` -> DENIED (`request.auth == null`).
2. Unverified email user (`email_verified: false`) `create` on `/driveReferences/ref1` or `/learnerStats/{uid}` -> DENIED.
3. Spoofed contributor (`contributorUid: "other-uid"`) on `/driveReferences/ref1` -> DENIED.
4. Non-Drive URL (`url: "https://evil.example.com/cpns"`) on `/driveReferences/ref1` -> DENIED.
5. Client-forged timestamp (`createdAt != request.time`) on `/learnerStats/{uid}` -> DENIED.
6. Shadow/ghost field injection (`{ ..., isAdmin: true }`) on `/users/{uid}`, `/learnerStats/{uid}`, or `/users/{uid}/friends/{f}` -> DENIED (`keys().hasOnly(...)`).
7. Unbounded `detectedTopics` array (`size > 6` or `size == 0`) on `/driveReferences/ref1` -> DENIED.
8. Non-owner `get` on `/users/victimUid` (PII leak attempt) -> DENIED.
9. Global `list` query on `/users`, `/learnerStats`, or `/friendLookups` -> DENIED (`allow list: if false`).
10. Poisoned oversized document ID (`refId` > 128 chars or invalid regex) -> DENIED (`isValidId`).
11. Self-friending (`friendUid == userId`) or adding non-existent `learnerStats/{friendUid}` on `/users/{userId}/friends/{friendUid}` -> DENIED.
12. Spoofed friend lookup ownership (`uid != request.auth.uid`) on `/friendLookups/{lookupKey}` -> DENIED.
