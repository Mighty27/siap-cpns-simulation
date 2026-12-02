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
import { DriveReference, ScoreHistoryEntry } from '../types/cpns';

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
