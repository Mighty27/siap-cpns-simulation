import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DriveReference,
  FriendEntry,
  LearnerStats,
  ScoreHistoryEntry,
} from '../types/cpns';
import {
  buildEmailLookupDocId,
  buildLearnerStatsSummary,
  deriveFriendCode,
  parseFriendLookupTarget,
} from '../utils/friendLogic';

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return clean || `id-${Date.now()}`;
}

function clampString(val: string, min: number, max: number, fallback: string): string {
  const trimmed = val.trim();
  if (trimmed.length < min) return fallback.slice(0, max);
  return trimmed.slice(0, max);
}

export function derivePublicContributorName(user: User): string {
  if (user.displayName && user.displayName.trim().length >= 2) {
    return user.displayName.trim().slice(0, 80);
  }
  const emailPrefix = user.email ? user.email.split('@')[0] : '';
  if (emailPrefix && emailPrefix.length >= 2) {
    return emailPrefix.slice(0, 80);
  }
  return 'Kontributor SiapCPNS';
}

export async function ensureUserProfileDoc(
  user: User,
  displayNameOverride?: string
): Promise<void> {
  if (!user.emailVerified || !user.email) return;

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const safeName = clampString(
    displayNameOverride || derivePublicContributorName(user),
    2,
    80,
    'Peserta CPNS'
  );
  const safeEmail = user.email.trim().slice(0, 160);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: safeName,
        email: safeEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (displayNameOverride && snap.data()?.displayName !== safeName) {
      await updateDoc(userRef, {
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeVerifiedDriveReferences(
  onUpdate: (refs: DriveReference[]) => void,
  onError?: (err: Error) => void
): () => void {
  const collectionPath = 'driveReferences';
  const q = query(
    collection(db, collectionPath),
    where('isPublic', '==', true),
    where('status', '==', 'verified')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DriveReference[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const addedAt =
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().toISOString()
            : new Date().toISOString();

        return {
          id: String(data.id || d.id),
          label: String(data.label || 'Materi CPNS'),
          url: String(data.url || ''),
          isDefault: false,
          contributorUid: typeof data.contributorUid === 'string' ? data.contributorUid : undefined,
          contributorName: String(data.contributorName || 'Kontributor SiapCPNS'),
          addedAt,
          detectedTopics: Array.isArray(data.detectedTopics)
            ? data.detectedTopics.map(String)
            : [],
          verificationNote:
            typeof data.verificationNote === 'string' ? data.verificationNote : undefined,
        };
      });

      items.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveVerifiedDriveReference(params: {
  user: User;
  label: string;
  url: string;
  detectedTopics: string[];
  verificationNote: string;
}): Promise<string> {
  const refId = sanitizeId(`ref-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const docPath = `driveReferences/${refId}`;

  const safeTopics = params.detectedTopics
    .map((t) => t.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 6);
  if (safeTopics.length === 0) {
    safeTopics.push('Materi SKD CPNS');
  }

  try {
    await setDoc(doc(db, 'driveReferences', refId), {
      id: refId,
      label: clampString(params.label, 3, 120, 'Materi Referensi CPNS'),
      url: params.url.trim().slice(0, 500),
      contributorUid: params.user.uid,
      contributorName: clampString(
        derivePublicContributorName(params.user),
        2,
        80,
        'Kontributor SiapCPNS'
      ),
      detectedTopics: safeTopics,
      verificationNote: clampString(
        params.verificationNote,
        5,
        300,
        'Terverifikasi berisi materi belajar CPNS.'
      ),
      status: 'verified',
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    return refId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deleteVerifiedDriveReference(refId: string): Promise<void> {
  const docPath = `driveReferences/${refId}`;
  try {
    await deleteDoc(doc(db, 'driveReferences', refId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function subscribeUserScoreHistory(
  uid: string,
  onUpdate: (entries: ScoreHistoryEntry[]) => void
): () => void {
  const path = `users/${uid}/scoreHistory`;
  const q = query(collection(db, 'users', uid, 'scoreHistory'), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: ScoreHistoryEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          dateIso: String(data.dateIso || new Date().toISOString()),
          label: String(data.label || 'Sesi'),
          mode: data.mode as ScoreHistoryEntry['mode'],
          tiuPercent: typeof data.tiuPercent === 'number' ? data.tiuPercent : null,
          twkPercent: typeof data.twkPercent === 'number' ? data.twkPercent : null,
          tkpPercent: typeof data.tkpPercent === 'number' ? data.tkpPercent : null,
          totalScore: Number(data.totalScore ?? 0),
          maxScore: Number(data.maxScore ?? 1),
        };
      });
      entries.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
      onUpdate(entries.slice(-20));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveUserScoreHistoryEntry(
  uid: string,
  entry: ScoreHistoryEntry
): Promise<void> {
  const safeId = sanitizeId(entry.id);
  const path = `users/${uid}/scoreHistory/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'scoreHistory', safeId), {
      id: safeId,
      uid,
      dateIso: entry.dateIso.slice(0, 40),
      label: clampString(entry.label, 1, 40, 'Sesi'),
      mode: entry.mode,
      tiuPercent: entry.tiuPercent,
      twkPercent: entry.twkPercent,
      tkpPercent: entry.tkpPercent,
      totalScore: entry.totalScore,
      maxScore: entry.maxScore,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearUserScoreHistoryDocs(uid: string): Promise<void> {
  const path = `users/${uid}/scoreHistory`;
  try {
    const q = query(collection(db, 'users', uid, 'scoreHistory'), where('uid', '==', uid));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function upsertFriendLookupDoc(
  lookupKey: string,
  uid: string,
  displayName: string,
  friendCode: string
): Promise<void> {
  const path = `friendLookups/${lookupKey}`;
  const ref = doc(db, 'friendLookups', lookupKey);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        lookupKey,
        uid,
        displayName,
        friendCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== displayName && snap.data()?.uid === uid) {
      await updateDoc(ref, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUserLearnerStatsAndLookups(
  user: User,
  history: ScoreHistoryEntry[]
): Promise<LearnerStats | null> {
  if (!user.emailVerified) return null;

  const safeName = clampString(derivePublicContributorName(user), 2, 80, 'Peserta CPNS');
  const summary = buildLearnerStatsSummary({
    uid: user.uid,
    displayName: safeName,
    history,
  });

  const statsPath = `learnerStats/${user.uid}`;
  const statsRef = doc(db, 'learnerStats', user.uid);

  try {
    const snap = await getDoc(statsRef);
    const dynamicFields = {
      displayName: summary.displayName,
      sessionsCount: summary.sessionsCount,
      bestPercentage: summary.bestPercentage,
      averagePercentage: summary.averagePercentage,
      latestPercentage: summary.latestPercentage,
      latestScore: summary.latestScore,
      latestMaxScore: summary.latestMaxScore,
      latestMode: summary.latestMode,
      latestTiuPercent: summary.latestTiuPercent,
      latestTwkPercent: summary.latestTwkPercent,
      latestTkpPercent: summary.latestTkpPercent,
      latestStudyIso: summary.latestStudyIso.slice(0, 40),
    };

    if (!snap.exists()) {
      await setDoc(statsRef, {
        uid: user.uid,
        friendCode: summary.friendCode,
        ...dynamicFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(statsRef, {
        ...dynamicFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, statsPath);
  }

  const codeLookupKey = sanitizeId(`code_${summary.friendCode}`);
  await upsertFriendLookupDoc(codeLookupKey, user.uid, summary.displayName, summary.friendCode);

  if (user.email) {
    const emailLookupKey = sanitizeId(await buildEmailLookupDocId(user.email));
    await upsertFriendLookupDoc(emailLookupKey, user.uid, summary.displayName, summary.friendCode);
  }

  return summary;
}

function parseLearnerStatsDoc(data: Record<string, unknown>, fallbackUid: string): LearnerStats {
  const friendCode =
    typeof data.friendCode === 'string' && data.friendCode.startsWith('CPNS-')
      ? data.friendCode
      : deriveFriendCode(fallbackUid);

  return {
    uid: String(data.uid || fallbackUid),
    displayName: String(data.displayName || 'Peserta CPNS'),
    friendCode,
    sessionsCount: Number(data.sessionsCount ?? 0),
    bestPercentage: Number(data.bestPercentage ?? 0),
    averagePercentage: Number(data.averagePercentage ?? 0),
    latestPercentage: Number(data.latestPercentage ?? 0),
    latestScore: Number(data.latestScore ?? 0),
    latestMaxScore: Number(data.latestMaxScore ?? 0),
    latestMode: (data.latestMode as LearnerStats['latestMode']) || 'BARU',
    latestTiuPercent: typeof data.latestTiuPercent === 'number' ? data.latestTiuPercent : null,
    latestTwkPercent: typeof data.latestTwkPercent === 'number' ? data.latestTwkPercent : null,
    latestTkpPercent: typeof data.latestTkpPercent === 'number' ? data.latestTkpPercent : null,
    latestStudyIso: String(data.latestStudyIso || new Date().toISOString()),
  };
}

export function subscribeUserFriends(
  uid: string,
  onUpdate: (friends: FriendEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/friends`;
  const q = query(collection(db, 'users', uid, 'friends'), where('ownerUid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FriendEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const addedAt =
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().toISOString()
            : new Date().toISOString();

        return {
          friendUid: String(data.friendUid || d.id),
          displayName: String(data.displayName || 'Teman SiapCPNS'),
          friendCode: String(data.friendCode || deriveFriendCode(d.id)),
          addedAt,
        };
      });
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchFriendsLearnerStats(
  friendUids: string[]
): Promise<Record<string, LearnerStats>> {
  const result: Record<string, LearnerStats> = {};
  if (friendUids.length === 0) return result;

  await Promise.all(
    friendUids.map(async (friendUid) => {
      const safeUid = sanitizeId(friendUid);
      const path = `learnerStats/${safeUid}`;
      try {
        const snap = await getDoc(doc(db, 'learnerStats', safeUid));
        if (snap.exists()) {
          result[safeUid] = parseLearnerStatsDoc(snap.data() as Record<string, unknown>, safeUid);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    })
  );

  return result;
}

export async function findAndAddFriend(params: {
  currentUser: User;
  identifierInput: string;
  existingFriendUids: string[];
}): Promise<{ added: boolean; message: string; friend?: FriendEntry }> {
  const { currentUser, identifierInput, existingFriendUids } = params;
  if (!currentUser.emailVerified) {
    return {
      added: false,
      message: 'Verifikasi email akun Anda terlebih dahulu untuk menambahkan teman.',
    };
  }

  const parsed = parseFriendLookupTarget(identifierInput);
  if (parsed.kind === 'invalid') {
    return { added: false, message: parsed.error };
  }

  const lookupKey =
    parsed.kind === 'email'
      ? sanitizeId(await buildEmailLookupDocId(parsed.email))
      : sanitizeId(parsed.docId);
  const lookupPath = `friendLookups/${lookupKey}`;

  let targetUid = '';
  let targetName = '';
  let targetCode = '';

  try {
    const lookupSnap = await getDoc(doc(db, 'friendLookups', lookupKey));
    if (!lookupSnap.exists()) {
      return {
        added: false,
        message:
          parsed.kind === 'email'
            ? 'Akun teman dengan email tersebut belum ditemukan. Pastikan teman sudah login dan memverifikasi akunnya di SiapCPNS.'
            : `Kode teman ${parsed.code} tidak ditemukan. Periksa kembali kode atau minta teman membuka halaman beranda SiapCPNS.`,
      };
    }

    const data = lookupSnap.data();
    targetUid = String(data.uid || '');
    targetName = clampString(String(data.displayName || 'Teman SiapCPNS'), 2, 80, 'Teman SiapCPNS');
    targetCode = String(data.friendCode || deriveFriendCode(targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lookupPath);
  }

  if (!targetUid || targetUid === currentUser.uid) {
    return {
      added: false,
      message: 'Anda tidak dapat menambahkan akun Anda sendiri ke daftar teman.',
    };
  }

  if (existingFriendUids.includes(targetUid)) {
    return {
      added: false,
      message: `${targetName} sudah berada di daftar teman Anda.`,
    };
  }

  // Pastikan dokumen learnerStats teman ada agar rule relasional `exists()` terpenuhi
  const targetStatsPath = `learnerStats/${targetUid}`;
  try {
    const statsSnap = await getDoc(doc(db, 'learnerStats', targetUid));
    if (!statsSnap.exists()) {
      return {
        added: false,
        message: `Profil statistik ${targetName} belum siap disinkronkan. Minta teman masuk ulang ke beranda SiapCPNS.`,
      };
    }
    const statsData = statsSnap.data();
    if (typeof statsData.displayName === 'string' && statsData.displayName.trim().length >= 2) {
      targetName = statsData.displayName.trim().slice(0, 80);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, targetStatsPath);
  }

  const friendDocPath = `users/${currentUser.uid}/friends/${targetUid}`;
  try {
    await setDoc(doc(db, 'users', currentUser.uid, 'friends', targetUid), {
      ownerUid: currentUser.uid,
      friendUid: targetUid,
      displayName: targetName,
      friendCode: targetCode,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, friendDocPath);
  }

  return {
    added: true,
    message: `${targetName} (${targetCode}) berhasil ditambahkan ke daftar teman.`,
    friend: {
      friendUid: targetUid,
      displayName: targetName,
      friendCode: targetCode,
      addedAt: new Date().toISOString(),
    },
  };
}

export async function removeFriendConnection(uid: string, friendUid: string): Promise<void> {
  const safeFriendUid = sanitizeId(friendUid);
  const path = `users/${uid}/friends/${safeFriendUid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'friends', safeFriendUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
