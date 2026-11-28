import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AdminNotice,
  ConnectedBlog,
  IndexingStatus,
  PostPublishStatus,
  PublishedPostRecord,
  ScheduledBulkJob,
  ScheduledJobStatus,
  UserWorkspaceConfig,
} from '../types/automation';

const DEFAULT_DISCLAIMER_URL = 'https://mobiledokanas.blogspot.com/p/disclaimer.html';

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds?: unknown }).seconds);
    if (!Number.isNaN(secs)) return secs * 1000;
  }
  return Date.now();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeBlogs(blogs?: ConnectedBlog[]): ConnectedBlog[] {
  if (!Array.isArray(blogs)) return [];
  return blogs
    .filter((b) => b && typeof b.id === 'string' && typeof b.url === 'string')
    .slice(0, 25)
    .map((b) => ({
      id: b.id.slice(0, 120),
      name: (b.name || b.url).slice(0, 180),
      url: b.url.slice(0, 480),
    }));
}

function sanitizeStringList(items: string[] | undefined, maxCount: number, maxLen = 60): string[] {
  if (!Array.isArray(items)) return [];
  return Array.from(
    new Set(
      items
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, maxLen))
        .filter(Boolean)
    )
  ).slice(0, maxCount);
}

export async function ensureUserWorkspace(user: User): Promise<UserWorkspaceConfig> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserWorkspaceConfig;
    }

    const initialPayload = {
      ownerId: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Publisher').slice(0, 120),
      email: (user.email || '').slice(0, 200),
      photoURL: (user.photoURL || '').slice(0, 500),
      selectedBlogId: '',
      selectedBlogName: '',
      selectedBlogUrl: '',
      blogs: [] as ConnectedBlog[],
      autoIndexEnabled: true,
      searchConsoleSiteUrl: '',
      savedLabels: ['Mobile Price in Bangladesh', 'Smartphone', 'Xiaomi', 'Samsung', 'Apple'],
      timezone: 'Asia/Dhaka',
      disclaimerUrl: DEFAULT_DISCLAIMER_URL,
      contactWhatsapp: '',
      contactEmail: '',
      geminiModel: 'gemini-4-hydrogen' as const,
      photoAiMode: 'source-copyright-free' as const,
      photoPlacement: 'post-start' as const,
      autoCoverPhoto: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, initialPayload);
    return {
      ...initialPayload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  onData: (workspace: UserWorkspaceConfig | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserWorkspaceConfig) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveUserWorkspaceSettings(
  uid: string,
  patch: Partial<
    Pick<
      UserWorkspaceConfig,
      | 'displayName'
      | 'email'
      | 'photoURL'
      | 'selectedBlogId'
      | 'selectedBlogName'
      | 'selectedBlogUrl'
      | 'blogs'
      | 'autoIndexEnabled'
      | 'searchConsoleSiteUrl'
      | 'savedLabels'
      | 'timezone'
      | 'disclaimerUrl'
      | 'contactWhatsapp'
      | 'contactEmail'
      | 'geminiModel'
      | 'photoAiMode'
      | 'photoPlacement'
      | 'autoCoverPhoto'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.displayName !== undefined) cleanPatch.displayName = patch.displayName.slice(0, 120);
  if (patch.email !== undefined) cleanPatch.email = patch.email.slice(0, 200);
  if (patch.photoURL !== undefined) cleanPatch.photoURL = patch.photoURL.slice(0, 500);
  if (patch.selectedBlogId !== undefined) cleanPatch.selectedBlogId = patch.selectedBlogId.slice(0, 128);
  if (patch.selectedBlogName !== undefined) cleanPatch.selectedBlogName = patch.selectedBlogName.slice(0, 200);
  if (patch.selectedBlogUrl !== undefined) cleanPatch.selectedBlogUrl = patch.selectedBlogUrl.slice(0, 500);
  if (patch.blogs !== undefined) cleanPatch.blogs = sanitizeBlogs(patch.blogs);
  if (patch.autoIndexEnabled !== undefined) cleanPatch.autoIndexEnabled = Boolean(patch.autoIndexEnabled);
  if (patch.searchConsoleSiteUrl !== undefined) {
    cleanPatch.searchConsoleSiteUrl = patch.searchConsoleSiteUrl.slice(0, 500);
  }
  if (patch.savedLabels !== undefined) cleanPatch.savedLabels = sanitizeStringList(patch.savedLabels, 30);
  if (patch.timezone !== undefined) cleanPatch.timezone = (patch.timezone || 'Asia/Dhaka').slice(0, 64);
  if (patch.disclaimerUrl !== undefined) {
    cleanPatch.disclaimerUrl = (patch.disclaimerUrl || DEFAULT_DISCLAIMER_URL).slice(0, 500);
  }
  if (patch.contactWhatsapp !== undefined) cleanPatch.contactWhatsapp = patch.contactWhatsapp.slice(0, 40);
  if (patch.contactEmail !== undefined) cleanPatch.contactEmail = patch.contactEmail.slice(0, 200);
  if (
    patch.geminiModel === 'gemini-4-hydrogen' ||
    patch.geminiModel === 'gemini-3.1-flash-lite' ||
    patch.geminiModel === 'auto-fallback'
  ) {
    cleanPatch.geminiModel = patch.geminiModel;
  }
  if (
    patch.photoAiMode === 'source-copyright-free' ||
    patch.photoAiMode === 'source-clean-gemini-meta'
  ) {
    cleanPatch.photoAiMode = patch.photoAiMode;
  }
  if (patch.photoPlacement === 'post-start' || patch.photoPlacement === 'featured-only') {
    cleanPatch.photoPlacement = patch.photoPlacement;
  }
  if (patch.autoCoverPhoto !== undefined) {
    cleanPatch.autoCoverPhoto = Boolean(patch.autoCoverPhoto);
  }

  try {
    await updateDoc(doc(db, 'users', uid), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePublishedPosts(
  uid: string,
  onData: (posts: PublishedPostRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'publishedPosts';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: PublishedPostRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Omit<PublishedPostRecord, 'id'>;
          return {
            ...data,
            id: d.id,
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createPublishedPostRecord(
  uid: string,
  input: {
    title: string;
    blogId?: string;
    blogName: string;
    bloggerPostId?: string;
    postUrl?: string;
    thumbnailUrl?: string;
    sourceUrl?: string;
    labels?: string[];
    status: PostPublishStatus;
    indexingStatus: IndexingStatus;
    indexingNote?: string;
    seoScore?: number;
  }
): Promise<string> {
  const id = makeDocId('post');
  const path = `publishedPosts/${id}`;
  try {
    await setDoc(doc(db, 'publishedPosts', id), {
      ownerId: uid,
      title: input.title.trim().slice(0, 300) || 'Untitled Phone Post',
      blogId: (input.blogId || '').slice(0, 128),
      blogName: (input.blogName || 'Blogger').trim().slice(0, 200),
      bloggerPostId: (input.bloggerPostId || '').slice(0, 128),
      postUrl: (input.postUrl || '').slice(0, 1000),
      thumbnailUrl: (input.thumbnailUrl || '').slice(0, 1000),
      sourceUrl: (input.sourceUrl || '').slice(0, 1000),
      labels: sanitizeStringList(input.labels, 15),
      status: input.status,
      indexingStatus: input.indexingStatus,
      indexingNote: (input.indexingNote || '').slice(0, 500),
      seoScore: Math.max(0, Math.min(100, Math.round(input.seoScore ?? 100))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePublishedPostIndexing(
  postId: string,
  patch: {
    indexingStatus: IndexingStatus;
    indexingNote: string;
  }
): Promise<void> {
  const path = `publishedPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'publishedPosts', postId), {
      indexingStatus: patch.indexingStatus,
      indexingNote: patch.indexingNote.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePublishedPostRecord(postId: string): Promise<void> {
  const path = `publishedPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'publishedPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeScheduledJobs(
  uid: string,
  onData: (jobs: ScheduledBulkJob[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'scheduledJobs';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: ScheduledBulkJob[] = snap.docs
        .map((d) => {
          const data = d.data() as Omit<ScheduledBulkJob, 'id'>;
          return {
            ...data,
            id: d.id,
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => {
          const timeA = Date.parse(a.scheduledForIso) || 0;
          const timeB = Date.parse(b.scheduledForIso) || 0;
          return timeA - timeB;
        });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createScheduledJobsBatch(
  uid: string,
  items: Array<{
    sourceUrl: string;
    topicTitle: string;
    blogId?: string;
    blogName: string;
    blogUrl?: string;
    labels?: string[];
    rewriteMode: 'balanced' | 'distinct';
    saveAsDraft: boolean;
    autoIndex: boolean;
    scheduledForIso: string;
  }>
): Promise<string[]> {
  const path = 'scheduledJobs';
  try {
    const batch = writeBatch(db);
    const ids: string[] = [];
    for (const item of items.slice(0, 50)) {
      const id = makeDocId('job');
      ids.push(id);
      batch.set(doc(db, 'scheduledJobs', id), {
        ownerId: uid,
        sourceUrl: item.sourceUrl.trim().slice(0, 1000),
        topicTitle: item.topicTitle.trim().slice(0, 300),
        blogId: (item.blogId || '').slice(0, 128),
        blogName: (item.blogName || 'Blogger').trim().slice(0, 200),
        blogUrl: (item.blogUrl || '').slice(0, 500),
        labels: sanitizeStringList(item.labels, 15),
        rewriteMode: item.rewriteMode,
        saveAsDraft: Boolean(item.saveAsDraft),
        autoIndex: Boolean(item.autoIndex),
        scheduledForIso: item.scheduledForIso.slice(0, 64),
        status: 'scheduled',
        publishedPostUrl: '',
        indexingStatus: item.autoIndex ? 'pending' : 'off',
        errorMessage: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return ids;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateScheduledJobStatus(
  jobId: string,
  patch: {
    status: ScheduledJobStatus;
    publishedPostUrl?: string;
    indexingStatus?: 'submitted' | 'pending' | 'off' | 'failed';
    errorMessage?: string;
    scheduledForIso?: string;
  }
): Promise<void> {
  const path = `scheduledJobs/${jobId}`;
  const payload: Record<string, unknown> = {
    status: patch.status,
    updatedAt: serverTimestamp(),
  };
  if (patch.publishedPostUrl !== undefined) {
    payload.publishedPostUrl = patch.publishedPostUrl.slice(0, 1000);
  }
  if (patch.indexingStatus !== undefined) {
    payload.indexingStatus = patch.indexingStatus;
  }
  if (patch.errorMessage !== undefined) {
    payload.errorMessage = patch.errorMessage.slice(0, 500);
  }
  if (patch.scheduledForIso !== undefined) {
    payload.scheduledForIso = patch.scheduledForIso.slice(0, 64);
  }
  try {
    await updateDoc(doc(db, 'scheduledJobs', jobId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScheduledJobRecord(jobId: string): Promise<void> {
  const path = `scheduledJobs/${jobId}`;
  try {
    await deleteDoc(doc(db, 'scheduledJobs', jobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeNotices(
  onData: (notices: AdminNotice[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'notices';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: AdminNotice[] = snap.docs.map((d) => {
        const data = d.data() as Omit<AdminNotice, 'id'>;
        return {
          ...data,
          id: d.id,
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createAdminNotice(
  uid: string,
  title: string,
  body: string
): Promise<string> {
  const id = makeDocId('notice');
  const path = `notices/${id}`;
  try {
    await setDoc(doc(db, 'notices', id), {
      title: title.trim().slice(0, 200),
      body: body.trim().slice(0, 2000),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminNotice(noticeId: string): Promise<void> {
  const path = `notices/${noticeId}`;
  try {
    await deleteDoc(doc(db, 'notices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
