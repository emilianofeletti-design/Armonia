import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  DeveloperFeedbackRecord,
  FeedbackCategory,
  FeedbackStatus,
} from '../shared/types';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

const LOCAL_FEEDBACK_KEY = 'armonia_feedback_v1';
export const DEVELOPER_ADMIN_EMAIL = 'emiliano.feletti@gmail.com';
export const GITHUB_NEW_ISSUE_BASE = 'https://github.com/emilianofeletti-design/Armonia/issues/new';

function safeParseList(raw: string | null): DeveloperFeedbackRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DeveloperFeedbackRecord[]) : [];
  } catch {
    return [];
  }
}

export function loadLocalFeedback(): DeveloperFeedbackRecord[] {
  return safeParseList(localStorage.getItem(LOCAL_FEEDBACK_KEY));
}

function saveLocalFeedback(items: DeveloperFeedbackRecord[]): void {
  localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(items.slice(0, 40)));
}

export function buildAppContextSnapshot(): string {
  if (typeof window === 'undefined') return 'Ambiente: server';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ? 'PWA' : 'Browser';
  const net = navigator.onLine ? 'Online' : 'Offline';
  const viewport = `${window.innerWidth}x${window.innerHeight}`;
  const lang = navigator.language || 'it';
  return `Modalità: ${standalone} | Rete: ${net} | Schermo: ${viewport} | Lingua: ${lang}`.slice(0, 300);
}

export function buildGitHubIssueUrl(params: {
  category: FeedbackCategory;
  area: string;
  title: string;
  message: string;
  appContext: string;
}): string {
  const prefix = params.category === 'bug' ? '[Bug]' : '[Consiglio]';
  const issueTitle = `${prefix} ${params.title.trim() || params.area}`.slice(0, 120);
  const bodyLines = [
    `**Tipo**: ${params.category === 'bug' ? 'Segnalazione bug' : 'Consiglio / Proposta'}`,
    `**Sezione**: ${params.area}`,
    '',
    '### Descrizione',
    params.message.trim() || '(descrivi qui)',
    '',
    params.appContext ? `### Contesto tecnico\n\`${params.appContext}\`` : '',
  ].filter(Boolean);

  const search = new URLSearchParams({
    title: issueTitle,
    body: bodyLines.join('\n'),
    labels: params.category === 'bug' ? 'bug' : 'enhancement',
  });
  return `${GITHUB_NEW_ISSUE_BASE}?${search.toString()}`;
}

function isPermissionDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

export async function submitFeedbackReport(input: {
  category: FeedbackCategory;
  area: string;
  title: string;
  message: string;
  includeContext: boolean;
  authorName: string;
}): Promise<{ record: DeveloperFeedbackRecord; syncedToCloud: boolean }> {
  const id = `fb_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const user = auth?.currentUser;
  const cleanTitle = input.title.trim().slice(0, 120);
  const cleanMessage = input.message.trim().slice(0, 2000);
  const cleanArea = (input.area.trim() || 'Generale').slice(0, 64);
  const cleanAuthor = (input.authorName.trim() || 'Studente').slice(0, 80);
  const appContext = input.includeContext ? buildAppContextSnapshot() : '';

  const baseRecord: DeveloperFeedbackRecord = {
    id,
    userId: user?.uid ?? 'local-guest',
    authorName: cleanAuthor,
    category: input.category,
    area: cleanArea,
    title: cleanTitle,
    message: cleanMessage,
    appContext,
    status: 'open',
    createdAt: new Date().toISOString(),
    syncStatus: 'pending-local',
  };

  let syncedToCloud = false;
  if (user && db && navigator.onLine) {
    const docPath = `feedback/${id}`;
    try {
      await setDoc(doc(db, 'feedback', id), {
        userId: user.uid,
        authorName: cleanAuthor,
        category: input.category,
        area: cleanArea,
        title: cleanTitle,
        message: cleanMessage,
        appContext,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedToCloud = true;
    } catch (error) {
      if (isPermissionDenied(error)) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
      // Transient offline / network issue: keep local queue entry
    }
  }

  const finalRecord: DeveloperFeedbackRecord = {
    ...baseRecord,
    syncStatus: syncedToCloud ? 'synced' : 'pending-local',
  };

  const existing = loadLocalFeedback();
  saveLocalFeedback([finalRecord, ...existing]);

  return { record: finalRecord, syncedToCloud };
}

export async function flushPendingFeedback(): Promise<number> {
  const user = auth?.currentUser;
  if (!user || !db || !navigator.onLine) return 0;

  const items = loadLocalFeedback();
  const pending = items.filter((item) => item.syncStatus === 'pending-local');
  if (pending.length === 0) return 0;

  let syncedCount = 0;
  const updatedMap = new Map<string, DeveloperFeedbackRecord>();
  for (const item of items) {
    updatedMap.set(item.id, item);
  }

  for (const item of pending) {
    const docPath = `feedback/${item.id}`;
    try {
      await setDoc(doc(db, 'feedback', item.id), {
        userId: user.uid,
        authorName: item.authorName.slice(0, 80) || 'Studente',
        category: item.category,
        area: item.area.slice(0, 64) || 'Generale',
        title: item.title.slice(0, 120),
        message: item.message.slice(0, 2000),
        appContext: item.appContext.slice(0, 300),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      updatedMap.set(item.id, { ...item, userId: user.uid, syncStatus: 'synced' });
      syncedCount += 1;
    } catch (error) {
      if (isPermissionDenied(error)) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
      break;
    }
  }

  saveLocalFeedback(Array.from(updatedMap.values()));
  return syncedCount;
}

export async function fetchCloudFeedback(isAdmin: boolean): Promise<DeveloperFeedbackRecord[]> {
  const user = auth?.currentUser;
  if (!user || !db || !navigator.onLine) return [];

  const path = 'feedback';
  try {
    const q = isAdmin
      ? query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'feedback'), where('userId', '==', user.uid), limit(25));

    const snaps = await getDocs(q);
    const items: DeveloperFeedbackRecord[] = [];
    snaps.forEach((docSnap) => {
      const d = docSnap.data();
      const createdAt =
        d.createdAt && typeof d.createdAt.toDate === 'function'
          ? d.createdAt.toDate().toISOString()
          : new Date().toISOString();
      items.push({
        id: docSnap.id,
        userId: String(d.userId || ''),
        authorName: String(d.authorName || 'Studente'),
        category: d.category === 'bug' ? 'bug' : 'suggestion',
        area: String(d.area || 'Generale'),
        title: String(d.title || ''),
        message: String(d.message || ''),
        appContext: String(d.appContext || ''),
        status:
          d.status === 'reviewed' || d.status === 'resolved' ? d.status : 'open',
        createdAt,
        syncStatus: 'synced',
      });
    });

    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items;
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return [];
  }
}

export async function updateFeedbackStatus(
  feedbackId: string,
  status: FeedbackStatus,
): Promise<void> {
  if (!db) return;
  const docPath = `feedback/${feedbackId}`;
  try {
    await updateDoc(doc(db, 'feedback', feedbackId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
    throw error;
  }
}
