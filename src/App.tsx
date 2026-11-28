import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Bell, Globe, Menu, Moon, PenSquare, RotateCcw, Sun } from 'lucide-react';
import { BloggerPublishBar } from './components/BloggerPublishBar';
import { BulkScheduleView } from './components/BulkScheduleView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { DashboardHomeView } from './components/DashboardHomeView';
import { DashboardSidebar } from './components/DashboardSidebar';
import { LivePreviewPanel } from './components/LivePreviewPanel';
import { LoginScreen } from './components/LoginScreen';
import { NoticesView } from './components/NoticesView';
import { SeoPublishKitPanel } from './components/SeoPublishKitPanel';
import {
  SettingsView,
  type GeminiTestResult,
  type PhotoAiTestResult,
} from './components/SettingsView';
import { UrlImporterPanel } from './components/UrlImporterPanel';
import { PHONE_PRESETS, createBlankPhoneTemplate } from './data/presets';
import {
  ADMIN_EMAIL,
  auth,
  connectGoogleBloggerAndSearchConsole,
  getGoogleOAuthToken,
  hasBloggerOAuthToken,
  logoutGoogleAccount,
  signInWithGoogleAccount,
} from './firebase';
import {
  createAdminNotice,
  createPublishedPostRecord,
  createScheduledJobsBatch,
  deleteAdminNotice,
  deletePublishedPostRecord,
  deleteScheduledJobRecord,
  ensureUserWorkspace,
  saveUserWorkspaceSettings,
  subscribeNotices,
  subscribePublishedPosts,
  subscribeScheduledJobs,
  subscribeUserWorkspace,
  updatePublishedPostIndexing,
  updateScheduledJobStatus,
} from './services/workspaceRepository';
import type {
  AdminNotice,
  ConnectedBlog,
  DashboardView,
  GeminiModelPreference,
  PhotoAiMode,
  PhotoPlacement,
  PublishedPostRecord,
  ScheduledBulkJob,
  SearchConsoleIndexResult,
  ThemeMode,
  UserWorkspaceConfig,
} from './types/automation';
import type { ExportOptions, PhoneReviewData, UILanguage } from './types/phone';
import {
  calculateOverallScore,
  DEFAULT_DISCLAIMER_URL,
  generateBloggerPostHtml,
} from './utils/bloggerHtml';
import { findDueScheduledJobs } from './utils/bulkScheduler';
import { applyCopyrightFreePhotoMetadata } from './utils/photoCopyrightCleaner';
import { buildBloggerPublishKit } from './utils/seoOptimizer';

const ImageGalleryEditor = lazy(() =>
  import('./components/ImageGalleryEditor').then((m) => ({
    default: m.ImageGalleryEditor,
  }))
);
const OverviewEditor = lazy(() =>
  import('./components/OverviewEditor').then((m) => ({
    default: m.OverviewEditor,
  }))
);
const SpecsEditor = lazy(() =>
  import('./components/SpecsEditor').then((m) => ({
    default: m.SpecsEditor,
  }))
);
const PageSpeedCheckerPanel = lazy(() =>
  import('./components/PageSpeedCheckerPanel').then((m) => ({
    default: m.PageSpeedCheckerPanel,
  }))
);

const STORAGE_KEY = 'specpress-studio-draft-v1';
const ACCESS_STORAGE_KEY = 'specpress-access-code-v1';
const THEME_STORAGE_KEY = 'specpress-theme-v1';

const INITIAL_DEMO_WORKSPACE: UserWorkspaceConfig = {
  ownerId: 'local-preview',
  displayName: 'Publisher Preview',
  email: 'Sign in with Google to connect Blogger',
  selectedBlogId: 'demo-blog-1',
  selectedBlogName: 'Mobile Dokanas',
  selectedBlogUrl: 'https://mobiledokanas.blogspot.com/',
  blogs: [
    {
      id: 'demo-blog-1',
      name: 'Mobile Dokanas',
      url: 'https://mobiledokanas.blogspot.com/',
    },
  ],
  autoIndexEnabled: true,
  searchConsoleSiteUrl: 'https://mobiledokanas.blogspot.com/',
  savedLabels: ['Mobile Price in Bangladesh', 'Smartphone', 'Xiaomi', 'Samsung', 'Apple', 'Infinix'],
  timezone: 'Asia/Dhaka',
  disclaimerUrl: DEFAULT_DISCLAIMER_URL,
  contactWhatsapp: '',
  contactEmail: '',
  geminiModel: 'gemini-4-hydrogen',
  photoAiMode: 'source-copyright-free',
  photoPlacement: 'post-start',
  autoCoverPhoto: true,
};

const INITIAL_DEMO_POSTS: PublishedPostRecord[] = [
  {
    id: 'demo-post-1',
    ownerId: 'local-preview',
    title: 'Infinix Smart 20 HD Price in Bangladesh 2026 & Full Specs',
    blogId: 'demo-blog-1',
    blogName: 'Mobile Dokanas',
    postUrl: 'https://mobiledokanas.blogspot.com/',
    thumbnailUrl: PHONE_PRESETS[0].images[0]?.url || '',
    status: 'published',
    indexingStatus: 'submitted',
    indexingNote: 'Sitemap submitted to Google Search Console',
    seoScore: 100,
    createdAtMs: Date.now() - 3600 * 1000 * 5,
  },
];

interface PendingConfirmation {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  action: () => Promise<void>;
}

export default function App() {
  const autoStartFromQuery = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const [lang, setLang] = useState<UILanguage>('bn');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [activeView, setActiveView] = useState<DashboardView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firebase Auth & Cloud Workspace State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localPreviewMode, setLocalPreviewMode] = useState(autoStartFromQuery);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleBloggerConnected, setGoogleBloggerConnected] = useState(false);
  const [globalBanner, setGlobalBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [workspace, setWorkspace] = useState<UserWorkspaceConfig | null>(INITIAL_DEMO_WORKSPACE);
  const [posts, setPosts] = useState<PublishedPostRecord[]>(INITIAL_DEMO_POSTS);
  const [scheduledJobs, setScheduledJobs] = useState<ScheduledBulkJob[]>([]);
  const [notices, setNotices] = useState<AdminNotice[]>([]);

  // Studio Publish State
  const [studioSaveAsDraft, setStudioSaveAsDraft] = useState(false);
  const [studioAutoIndex, setStudioAutoIndex] = useState(true);
  const [isPublishingStudio, setIsPublishingStudio] = useState(false);
  const [publishFeedback, setPublishFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    postUrl?: string;
  } | null>(null);
  const [indexingPostId, setIndexingPostId] = useState<string | null>(null);
  const [runningJobId, setRunningJobId] = useState<string | null>(null);
  const runningJobRef = useRef<string | null>(null);

  // Explicit Confirmation Modal
  const [confirmModal, setConfirmModal] = useState<PendingConfirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Existing Phone Review Studio State
  const [activePresetId, setActivePresetId] = useState<string>(PHONE_PRESETS[0].id);
  const [phone, setPhone] = useState<PhoneReviewData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PhoneReviewData;
        if (parsed && parsed.name && Array.isArray(parsed.sections)) {
          if (Array.isArray(parsed.images)) {
            parsed.images = parsed.images.map((img) =>
              typeof img?.url === 'string' &&
              /^\/src\/assets\/images\/phone_.*\.jpg$/i.test(img.url)
                ? { ...img, url: img.url.replace(/\.jpg$/i, '.webp') }
                : img
            );
          }
          return parsed;
        }
      }
    } catch {
      // ignore invalid localStorage
    }
    return structuredClone(PHONE_PRESETS[0]);
  });

  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    imageSizeUpgrade: 's800',
    includeDots: true,
    includeThumbs: true,
    photoPlacement: 'post-start',
  });
  const [editorTab, setEditorTab] = useState<'import' | 'gallery' | 'overview' | 'specs'>('import');
  const [previewMode, setPreviewMode] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);

  // Server access / Gemini status check
  const [accessCode, setAccessCode] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ACCESS_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [accessState, setAccessState] = useState<{
    checking: boolean;
    protected: boolean;
    authorized: boolean;
    geminiConfigured: boolean;
  }>({
    checking: true,
    protected: false,
    authorized: true,
    geminiConfigured: false,
  });

  // Apply Dark/Light theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(phone));
    } catch {
      // ignore
    }
  }, [phone]);

  // Keep studio disclaimer URL synced with user's Settings disclaimerUrl
  useEffect(() => {
    if (workspace?.disclaimerUrl && workspace.disclaimerUrl !== phone.disclaimerUrl) {
      setPhone((prev) => ({
        ...prev,
        disclaimerUrl: workspace.disclaimerUrl,
      }));
    }
  }, [workspace?.disclaimerUrl]);

  // Keep studio photoPlacement synced with user's Settings photoPlacement
  useEffect(() => {
    const targetPlacement = workspace?.photoPlacement || 'post-start';
    setExportOptions((prev) =>
      prev.photoPlacement === targetPlacement
        ? prev
        : { ...prev, photoPlacement: targetPlacement }
    );
  }, [workspace?.photoPlacement]);

  // Check server passcode / Gemini readiness
  useEffect(() => {
    let cancelled = false;
    const verifyAccess = async () => {
      try {
        const headers: Record<string, string> = {};
        if (accessCode) headers['x-access-code'] = accessCode;
        const res = await fetch('/api/access-check', { headers });
        if (!res.ok) {
          if (!cancelled) {
            setAccessState({
              checking: false,
              protected: false,
              authorized: true,
              geminiConfigured: false,
            });
          }
          return;
        }
        const data = (await res.json()) as {
          protected?: boolean;
          authorized?: boolean;
          geminiConfigured?: boolean;
        };
        if (!cancelled) {
          setAccessState({
            checking: false,
            protected: Boolean(data.protected),
            authorized: Boolean(data.authorized),
            geminiConfigured: Boolean(data.geminiConfigured),
          });
        }
      } catch {
        if (!cancelled) {
          setAccessState({
            checking: false,
            protected: false,
            authorized: true,
            geminiConfigured: false,
          });
        }
      }
    };
    void verifyAccess();
    return () => {
      cancelled = true;
    };
  }, [accessCode]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setGoogleBloggerConnected(hasBloggerOAuthToken());
      if (user) {
        setLocalPreviewMode(false);
        try {
          const ws = await ensureUserWorkspace(user);
          setWorkspace(ws);
          setStudioAutoIndex(ws.autoIndexEnabled !== false);
        } catch (err) {
          console.error('Failed to ensure workspace:', err);
        }
      } else {
        setWorkspace(INITIAL_DEMO_WORKSPACE);
        setPosts(INITIAL_DEMO_POSTS);
        setScheduledJobs([]);
        setNotices([]);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Firestore real-time subscriptions when authenticated
  useEffect(() => {
    if (!firebaseUser) return;

    const uid = firebaseUser.uid;
    const unsubWs = subscribeUserWorkspace(uid, (ws) => {
      if (ws) {
        setWorkspace(ws);
        setStudioAutoIndex(ws.autoIndexEnabled !== false);
      }
    });
    const unsubPosts = subscribePublishedPosts(uid, setPosts);
    const unsubJobs = subscribeScheduledJobs(uid, setScheduledJobs);
    const unsubNotices = subscribeNotices(setNotices);

    return () => {
      unsubWs();
      unsubPosts();
      unsubJobs();
      unsubNotices();
    };
  }, [firebaseUser]);

  const handleUnlock = async (candidateCode: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/access-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: candidateCode }),
      });
      const data = (await res.json()) as {
        protected?: boolean;
        authorized?: boolean;
        geminiConfigured?: boolean;
      };
      if (res.ok && data.authorized) {
        try {
          sessionStorage.setItem(ACCESS_STORAGE_KEY, candidateCode);
        } catch {
          // ignore
        }
        setAccessCode(candidateCode);
        setAccessState({
          checking: false,
          protected: Boolean(data.protected),
          authorized: true,
          geminiConfigured: Boolean(data.geminiConfigured),
        });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleUnauthorized = () => {
    try {
      sessionStorage.removeItem(ACCESS_STORAGE_KEY);
    } catch {
      // ignore
    }
    setAccessCode('');
    setAccessState((prev) => ({
      ...prev,
      checking: false,
      protected: true,
      authorized: false,
    }));
  };

  // Sign in with Google
  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'Google লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।'
            : 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  // Connect Google Blogger + Search Console OAuth scopes & fetch user's blogs
  const handleConnectGoogleBlogger = async () => {
    setGlobalBanner(null);
    setIsConnectingGoogle(true);
    try {
      const { user, accessToken } = await connectGoogleBloggerAndSearchConsole();
      setGoogleBloggerConnected(true);
      await ensureUserWorkspace(user);

      const res = await fetch('/api/blogger/blogs', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        blogs?: ConnectedBlog[];
        error?: string;
      };

      if (!res.ok) {
        setGlobalBanner({
          type: 'err',
          text:
            data.error ||
            (lang === 'bn'
              ? 'Google কানেক্ট হয়েছে, তবে ব্লগার ব্লগ লিস্ট আনতে সমস্যা হয়েছে (Blogger API চালু আছে কিনা দেখুন)।'
              : 'Google connected, but Blogger blog list could not be loaded.'),
        });
        return;
      }

      const blogs = data.blogs || [];
      const firstBlog = blogs[0];
      await saveUserWorkspaceSettings(user.uid, {
        blogs,
        ...(firstBlog && !workspace?.selectedBlogId
          ? {
              selectedBlogId: firstBlog.id,
              selectedBlogName: firstBlog.name,
              selectedBlogUrl: firstBlog.url,
              searchConsoleSiteUrl: workspace?.searchConsoleSiteUrl || firstBlog.url,
            }
          : {}),
      });

      setGlobalBanner({
        type: 'ok',
        text:
          blogs.length > 0
            ? lang === 'bn'
              ? `Google Blogger ও Search Console কানেক্ট হয়েছে! ${blogs.length}টি ব্লগ পাওয়া গেছে।`
              : `Connected Google Blogger & Search Console! Found ${blogs.length} blog(s).`
            : lang === 'bn'
              ? 'Google কানেক্ট হয়েছে, তবে এই অ্যাকাউন্টে এখনো কোনো Blogger ব্লগ পাওয়া যায়নি।'
              : 'Google connected, but no Blogger blogs were found on this account yet.',
      });
    } catch (err) {
      setGlobalBanner({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : lang === 'bn'
              ? 'Google Blogger কানেকশন বাতিল বা ব্যর্থ হয়েছে।'
              : 'Google Blogger connection failed.',
      });
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleSelectBlog = async (blog: ConnectedBlog) => {
    if (firebaseUser) {
      await saveUserWorkspaceSettings(firebaseUser.uid, {
        selectedBlogId: blog.id,
        selectedBlogName: blog.name,
        selectedBlogUrl: blog.url,
        searchConsoleSiteUrl: blog.url,
      });
    } else {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              selectedBlogId: blog.id,
              selectedBlogName: blog.name,
              selectedBlogUrl: blog.url,
              searchConsoleSiteUrl: blog.url,
            }
          : prev
      );
    }
  };

  // Call Search Console Indexing Proxy
  const callSearchConsoleIndex = useCallback(
    async (siteUrl: string, postUrl?: string): Promise<SearchConsoleIndexResult> => {
      const token = getGoogleOAuthToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/search-console/index', {
        method: 'POST',
        headers,
        body: JSON.stringify({ siteUrl, postUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<SearchConsoleIndexResult> & {
        error?: string;
      };
      if (!res.ok) {
        return {
          indexingStatus: 'failed',
          indexingNote: data.error || 'Search Console indexing request failed.',
          sitemapSubmitted: false,
        };
      }
      return {
        indexingStatus: data.indexingStatus || 'submitted',
        indexingNote: data.indexingNote || 'Submitted to Google Search Console.',
        sitemapSubmitted: Boolean(data.sitemapSubmitted),
        inspectionVerdict: data.inspectionVerdict,
        indexingApiNotified: data.indexingApiNotified,
      };
    },
    []
  );

  // Studio generated HTML & score
  const generatedHtml = useMemo(
    () => generateBloggerPostHtml(phone, exportOptions),
    [phone, exportOptions]
  );
  const overallScore = useMemo(() => calculateOverallScore(phone.scores), [phone.scores]);

  // Execute Publish from Write with AI Studio (invoked after ConfirmActionModal)
  const executeStudioPublish = async () => {
    const token = getGoogleOAuthToken();
    const targetBlogId = workspace?.selectedBlogId || workspace?.blogs?.[0]?.id || '';
    const targetBlogName = workspace?.selectedBlogName || workspace?.blogs?.[0]?.name || 'Blogger';
    const targetBlogUrl =
      workspace?.searchConsoleSiteUrl ||
      workspace?.selectedBlogUrl ||
      workspace?.blogs?.[0]?.url ||
      '';

    if (!token || !targetBlogId) {
      setPublishFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? 'আগে Google Blogger কানেক্ট করে একটি ব্লগ সিলেক্ট করুন।'
            : 'Please connect Google Blogger and select a blog first.',
      });
      return;
    }

    setPublishFeedback(null);
    setIsPublishingStudio(true);
    try {
      const publishKit = buildBloggerPublishKit(phone, targetBlogUrl);
      const res = await fetch('/api/blogger/publish', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          blogId: targetBlogId,
          title: publishKit.postTitle,
          contentHtml: generatedHtml,
          labels: publishKit.labels,
          isDraft: studioSaveAsDraft,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        bloggerPostId?: string;
        postUrl?: string;
        title?: string;
        status?: 'published' | 'draft';
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Blogger publish failed.');
      }

      let indexingStatus: PublishedPostRecord['indexingStatus'] = studioAutoIndex ? 'pending' : 'off';
      let indexingNote = studioAutoIndex ? 'Waiting for Search Console' : 'Auto-indexing off';

      if (studioAutoIndex && !studioSaveAsDraft && targetBlogUrl) {
        const idxResult = await callSearchConsoleIndex(targetBlogUrl, data.postUrl);
        indexingStatus = idxResult.indexingStatus;
        indexingNote = idxResult.indexingNote;
      }

      if (firebaseUser) {
        await createPublishedPostRecord(firebaseUser.uid, {
          title: data.title || publishKit.postTitle,
          blogId: targetBlogId,
          blogName: targetBlogName,
          bloggerPostId: data.bloggerPostId,
          postUrl: data.postUrl,
          thumbnailUrl: phone.images[0]?.url || '',
          labels: publishKit.labels,
          status: studioSaveAsDraft ? 'draft' : 'published',
          indexingStatus,
          indexingNote,
          seoScore: 100,
        });
      }

      setPublishFeedback({
        type: 'ok',
        text: studioSaveAsDraft
          ? lang === 'bn'
            ? `"${data.title || publishKit.postTitle}" ব্লগারে ড্রাফট হিসেবে সেভ হয়েছে!`
            : `Saved "${data.title || publishKit.postTitle}" as a Blogger draft!`
          : lang === 'bn'
            ? `"${data.title || publishKit.postTitle}" ব্লগারে পাবলিশ হয়েছে! (${indexingNote})`
            : `Published "${data.title || publishKit.postTitle}" to Blogger! (${indexingNote})`,
        postUrl: data.postUrl,
      });
    } catch (err) {
      setPublishFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish post.',
      });
    } finally {
      setIsPublishingStudio(false);
    }
  };

  const handleRequestStudioPublish = () => {
    const publishKit = buildBloggerPublishKit(
      phone,
      workspace?.selectedBlogUrl || workspace?.blogs?.[0]?.url
    );
    const blogName = workspace?.selectedBlogName || workspace?.blogs?.[0]?.name || 'Blogger';
    setConfirmModal({
      title: studioSaveAsDraft
        ? lang === 'bn'
          ? 'ব্লগারে ড্রাফট সেভ করবেন?'
          : 'Save draft to Blogger?'
        : lang === 'bn'
          ? 'ব্লগারে পোস্ট পাবলিশ করবেন?'
          : 'Publish post to Blogger?',
      description:
        lang === 'bn'
          ? 'কনফার্ম করলে আপনার কানেক্টেড Blogger ব্লগে এই ১০০% SEO পোস্টটি আপলোড হবে।'
          : 'Confirm to send this 100% SEO post directly to your connected Blogger blog.',
      details: [
        `${lang === 'bn' ? 'টাইটেল:' : 'Title:'} ${publishKit.postTitle}`,
        `${lang === 'bn' ? 'ব্লগ:' : 'Blog:'} ${blogName}`,
        `${lang === 'bn' ? 'মোড:' : 'Mode:'} ${
          studioSaveAsDraft
            ? lang === 'bn'
              ? 'ড্রাফট (Draft)'
              : 'Draft'
            : lang === 'bn'
              ? 'সরাসরি পাবলিশ (Live)'
              : 'Live Publish'
        }`,
        `${lang === 'bn' ? 'Search Console ইন্ডেক্সিং:' : 'Search Console Auto-Index:'} ${
          studioAutoIndex && !studioSaveAsDraft
            ? lang === 'bn'
              ? 'চালু (পাবলিশের সাথে সাথে সাবমিট হবে)'
              : 'Enabled (will submit after publish)'
            : lang === 'bn'
              ? 'বন্ধ'
              : 'Off'
        }`,
      ],
      confirmLabel: studioSaveAsDraft
        ? lang === 'bn'
          ? 'হ্যাঁ, ড্রাফট সেভ করুন'
          : 'Confirm Save Draft'
        : lang === 'bn'
          ? 'হ্যাঁ, পাবলিশ ও ইন্ডেক্স করুন'
          : 'Confirm Publish & Index',
      action: executeStudioPublish,
    });
  };

  // Run a single scheduled bulk job end-to-end
  const executeScheduledJob = useCallback(
    async (job: ScheduledBulkJob) => {
      if (runningJobRef.current) return;
      runningJobRef.current = job.id;
      setRunningJobId(job.id);

      try {
        if (firebaseUser) {
          await updateScheduledJobStatus(job.id, { status: 'publishing', errorMessage: '' });
        } else {
          setScheduledJobs((prev) =>
            prev.map((j) => (j.id === job.id ? { ...j, status: 'publishing', errorMessage: '' } : j))
          );
        }

        // 1. Scrape & rewrite phone specs
        const importHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (accessCode) importHeaders['x-access-code'] = accessCode;
        if (firebaseUser) {
          const idToken = await firebaseUser.getIdToken().catch(() => null);
          if (idToken) importHeaders.Authorization = `Bearer ${idToken}`;
        }

        const importRes = await fetch('/api/import-phone-url', {
          method: 'POST',
          headers: importHeaders,
          body: JSON.stringify({
            url: job.sourceUrl,
            rewriteMode: job.rewriteMode,
            preferredModel: workspace?.geminiModel || 'gemini-4-hydrogen',
          }),
        });
        const importData = (await importRes.json().catch(() => ({}))) as {
          phone?: PhoneReviewData;
          error?: string;
        };

        if (!importRes.ok || !importData.phone) {
          throw new Error(
            importData.error || 'Could not extract phone specifications from that URL.'
          );
        }

        const cleanedImportedPhone =
          workspace?.autoCoverPhoto !== false
            ? applyCopyrightFreePhotoMetadata(importData.phone)
            : importData.phone;

        const readyPhone: PhoneReviewData = {
          ...cleanedImportedPhone,
          disclaimerUrl: workspace?.disclaimerUrl || DEFAULT_DISCLAIMER_URL,
        };
        const siteUrl =
          job.blogUrl || workspace?.searchConsoleSiteUrl || workspace?.selectedBlogUrl || '';
        const publishKit = buildBloggerPublishKit(readyPhone, siteUrl);
        const postHtml = generateBloggerPostHtml(readyPhone, exportOptions);
        const mergedLabels = Array.from(
          new Set([...(job.labels || []), ...publishKit.labels])
        ).slice(0, 15);

        // 2. Publish to Blogger if connected
        const token = getGoogleOAuthToken();
        const blogId = job.blogId || workspace?.selectedBlogId || '';

        if (!token || !blogId) {
          throw new Error(
            lang === 'bn'
              ? 'Blogger কানেক্ট করা নেই। অটো পাবলিশের জন্য Settings বা Dashboard থেকে Google Blogger কানেক্ট করুন।'
              : 'Google Blogger is not connected. Connect Google Blogger first to auto-publish scheduled jobs.'
          );
        }

        const pubRes = await fetch('/api/blogger/publish', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            blogId,
            title: publishKit.postTitle,
            contentHtml: postHtml,
            labels: mergedLabels,
            isDraft: job.saveAsDraft,
          }),
        });
        const pubData = (await pubRes.json().catch(() => ({}))) as {
          bloggerPostId?: string;
          postUrl?: string;
          title?: string;
          error?: string;
        };

        if (!pubRes.ok) {
          throw new Error(pubData.error || 'Failed to publish scheduled post to Blogger.');
        }

        // 3. Auto-submit to Google Search Console
        let indexingStatus: 'submitted' | 'pending' | 'off' | 'failed' = job.autoIndex
          ? 'pending'
          : 'off';
        let indexingNote = job.autoIndex ? 'Submitted to Search Console' : 'Auto-indexing off';

        if (job.autoIndex && !job.saveAsDraft && siteUrl) {
          const idxResult = await callSearchConsoleIndex(siteUrl, pubData.postUrl);
          indexingStatus =
            idxResult.indexingStatus === 'indexed' || idxResult.indexingStatus === 'submitted'
              ? 'submitted'
              : 'failed';
          indexingNote = idxResult.indexingNote;
        }

        if (firebaseUser) {
          await createPublishedPostRecord(firebaseUser.uid, {
            title: pubData.title || publishKit.postTitle,
            blogId,
            blogName: job.blogName,
            bloggerPostId: pubData.bloggerPostId,
            postUrl: pubData.postUrl,
            thumbnailUrl: readyPhone.images[0]?.url || '',
            sourceUrl: job.sourceUrl,
            labels: mergedLabels,
            status: job.saveAsDraft ? 'draft' : 'published',
            indexingStatus,
            indexingNote,
            seoScore: 100,
          });
          await updateScheduledJobStatus(job.id, {
            status: 'published',
            publishedPostUrl: pubData.postUrl || '',
            indexingStatus,
            errorMessage: '',
          });
        } else {
          setScheduledJobs((prev) =>
            prev.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: 'published',
                    publishedPostUrl: pubData.postUrl || '',
                    indexingStatus,
                    errorMessage: '',
                  }
                : j
            )
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Scheduled publish failed.';
        if (firebaseUser) {
          await updateScheduledJobStatus(job.id, {
            status: 'failed',
            errorMessage: msg,
          });
        } else {
          setScheduledJobs((prev) =>
            prev.map((j) => (j.id === job.id ? { ...j, status: 'failed', errorMessage: msg } : j))
          );
        }
      } finally {
        runningJobRef.current = null;
        setRunningJobId(null);
      }
    },
    [accessCode, callSearchConsoleIndex, exportOptions, firebaseUser, lang, workspace]
  );

  // Automatic Background Schedule Runner (checks every 15s when Blogger is connected)
  useEffect(() => {
    if (!googleBloggerConnected) return;
    const timer = window.setInterval(() => {
      if (runningJobRef.current) return;
      const due = findDueScheduledJobs(scheduledJobs, Date.now());
      if (due.length > 0) {
        void executeScheduledJob(due[0]);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [executeScheduledJob, googleBloggerConnected, scheduledJobs]);

  const handleScheduleBatch = async (
    items: Array<{
      sourceUrl: string;
      topicTitle: string;
      blogId?: string;
      blogName: string;
      blogUrl?: string;
      labels: string[];
      rewriteMode: 'balanced' | 'distinct';
      saveAsDraft: boolean;
      autoIndex: boolean;
      scheduledForIso: string;
    }>
  ) => {
    if (firebaseUser) {
      await createScheduledJobsBatch(firebaseUser.uid, items);
    } else {
      const created: ScheduledBulkJob[] = items.map((item, idx) => ({
        ...item,
        id: `local_job_${Date.now()}_${idx}`,
        ownerId: 'local-preview',
        status: 'scheduled',
        indexingStatus: item.autoIndex ? 'pending' : 'off',
        createdAtMs: Date.now(),
      }));
      setScheduledJobs((prev) =>
        [...prev, ...created].sort(
          (a, b) => Date.parse(a.scheduledForIso) - Date.parse(b.scheduledForIso)
        )
      );
    }
  };

  const handleRunJobNowWithConfirm = (job: ScheduledBulkJob) => {
    setConfirmModal({
      title: lang === 'bn' ? 'এই শিডিউল পোস্টটি এখনই চালাবেন?' : 'Run scheduled post now?',
      description:
        lang === 'bn'
          ? 'এটি লিংক থেকে ডেটা সংগ্রহ করে কপিরাইট-মুক্ত HTML তৈরি করে সরাসরি আপনার ব্লগারে পোস্ট করবে।'
          : 'This will extract specs from the URL, build copyright-safe HTML, and publish to your Blogger blog now.',
      details: [
        `${lang === 'bn' ? 'ফোন:' : 'Item:'} ${job.topicTitle}`,
        `${lang === 'bn' ? 'ব্লগ:' : 'Blog:'} ${job.blogName}`,
        `${lang === 'bn' ? 'লিংক:' : 'Source:'} ${job.sourceUrl}`,
      ],
      confirmLabel: lang === 'bn' ? 'হ্যাঁ, এখনই পোস্ট করুন' : 'Run Now',
      action: () => executeScheduledJob(job),
    });
  };

  const handleRunDueJobsNow = () => {
    const due = findDueScheduledJobs(scheduledJobs, Date.now());
    const nextJob = due[0] || scheduledJobs.find((j) => j.status === 'scheduled');
    if (!nextJob) return;
    handleRunJobNowWithConfirm(nextJob);
  };

  const handleRetryJob = async (job: ScheduledBulkJob) => {
    const soonIso = new Date(Date.now() + 60_000).toISOString();
    if (firebaseUser) {
      await updateScheduledJobStatus(job.id, {
        status: 'scheduled',
        scheduledForIso: soonIso,
        errorMessage: '',
      });
    } else {
      setScheduledJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? { ...j, status: 'scheduled', scheduledForIso: soonIso, errorMessage: '' }
            : j
        )
      );
    }
  };

  const handleDeleteJob = (job: ScheduledBulkJob) => {
    setConfirmModal({
      title: lang === 'bn' ? 'শিডিউল আইটেম মুছবেন?' : 'Remove scheduled item?',
      description:
        lang === 'bn'
          ? `"${job.topicTitle}" আপনার শিডিউল কিউ থেকে মুছে ফেলা হবে।`
          : `Remove "${job.topicTitle}" from your scheduled queue?`,
      confirmLabel: lang === 'bn' ? 'মুছে ফেলুন' : 'Delete',
      tone: 'danger',
      action: async () => {
        if (firebaseUser) {
          await deleteScheduledJobRecord(job.id);
        } else {
          setScheduledJobs((prev) => prev.filter((j) => j.id !== job.id));
        }
      },
    });
  };

  const handleRequestIndexPost = (post: PublishedPostRecord) => {
    const siteUrl =
      workspace?.searchConsoleSiteUrl ||
      workspace?.selectedBlogUrl ||
      (post.postUrl ? new URL(post.postUrl).origin + '/' : '');

    setConfirmModal({
      title: lang === 'bn' ? 'Google Search Console-এ সাবমিট করবেন?' : 'Submit to Google Search Console?',
      description:
        lang === 'bn'
          ? 'আপনার ব্লগের sitemap.xml সাবমিট করে এই পোস্টটির URL Inspection চালানো হবে।'
          : 'Submits your blog sitemap and inspects this post URL in Google Search Console.',
      details: [
        `${lang === 'bn' ? 'পোস্ট:' : 'Post:'} ${post.title}`,
        `${lang === 'bn' ? 'সাইট:' : 'Site:'} ${siteUrl}`,
      ],
      confirmLabel: lang === 'bn' ? 'ইন্ডেক্স রিকোয়েস্ট পাঠান' : 'Submit Now',
      action: async () => {
        setIndexingPostId(post.id);
        try {
          const result = await callSearchConsoleIndex(siteUrl, post.postUrl);
          if (firebaseUser) {
            await updatePublishedPostIndexing(post.id, {
              indexingStatus: result.indexingStatus,
              indexingNote: result.indexingNote,
            });
          } else {
            setPosts((prev) =>
              prev.map((p) =>
                p.id === post.id
                  ? {
                      ...p,
                      indexingStatus: result.indexingStatus,
                      indexingNote: result.indexingNote,
                    }
                  : p
              )
            );
          }
          setGlobalBanner({
            type: result.indexingStatus === 'failed' ? 'err' : 'ok',
            text: result.indexingNote,
          });
        } finally {
          setIndexingPostId(null);
        }
      },
    });
  };

  const handleDeletePost = (post: PublishedPostRecord) => {
    setConfirmModal({
      title: lang === 'bn' ? 'পোস্ট হিস্ট্রি মুছবেন?' : 'Delete post record?',
      description:
        lang === 'bn'
          ? `"${post.title}" ড্যাশবোর্ডের হিস্ট্রি থেকে মুছে যাবে (আপনার ব্লগার সাইটে লাইভ পোস্ট অক্ষত থাকবে)।`
          : `Remove "${post.title}" from your dashboard history? (Your live Blogger post will remain untouched.)`,
      confirmLabel: lang === 'bn' ? 'মুছে ফেলুন' : 'Delete',
      tone: 'danger',
      action: async () => {
        if (firebaseUser) {
          await deletePublishedPostRecord(post.id);
        } else {
          setPosts((prev) => prev.filter((p) => p.id !== post.id));
        }
      },
    });
  };

  const handleSaveSettings = async (patch: {
    geminiModel: GeminiModelPreference;
    photoAiMode: PhotoAiMode;
    photoPlacement: PhotoPlacement;
    autoCoverPhoto: boolean;
    autoIndexEnabled: boolean;
    searchConsoleSiteUrl: string;
    savedLabels: string[];
    timezone: string;
    disclaimerUrl: string;
    contactWhatsapp: string;
    contactEmail: string;
  }) => {
    if (firebaseUser) {
      await saveUserWorkspaceSettings(firebaseUser.uid, patch);
    } else {
      setWorkspace((prev) => (prev ? { ...prev, ...patch } : prev));
    }
    setStudioAutoIndex(patch.autoIndexEnabled);
    setExportOptions((prev) => ({
      ...prev,
      photoPlacement: patch.photoPlacement,
    }));
  };

  const handleTestGemini = async (model: GeminiModelPreference): Promise<GeminiTestResult> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessCode) headers['x-access-code'] = accessCode;
    if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken().catch(() => null);
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }
    const res = await fetch('/api/ai/test', {
      method: 'POST',
      headers,
      body: JSON.stringify({ model }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<GeminiTestResult>;
    if (!res.ok) {
      return {
        ok: false,
        mode: model === 'auto-fallback' ? 'auto-fallback' : 'gemini',
        model,
        latencyMs: data.latencyMs || 0,
        message: '',
        error: data.error || 'Gemini test request failed.',
      };
    }
    return {
      ok: Boolean(data.ok),
      mode: data.mode || 'gemini',
      model: data.model || model,
      latencyMs: data.latencyMs || 0,
      message: data.message || 'AI engine verified successfully.',
      error: data.error,
    };
  };

  const handleTestPhotoAi = async (): Promise<PhotoAiTestResult> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessCode) headers['x-access-code'] = accessCode;
    if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken().catch(() => null);
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }
    const res = await fetch('/api/photo-ai/clean', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        testMode: true,
        phoneName: phone.name || 'SpecPress Studio Phone',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      dataUrl?: string;
      cleanAltText?: string;
      filenameSlug?: string;
      removedMetadataChunks?: number;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || 'Photo AI test failed.',
      };
    }
    return {
      ok: Boolean(data.ok),
      dataUrl: data.dataUrl,
      altText: data.cleanAltText,
      fileName: data.filenameSlug,
      strippedMetadataBytes: data.removedMetadataChunks,
      summary:
        data.message ||
        'Photo AI Copyright-Free Engine ready (EXIF stripped & SEO alt verified).',
      error: data.error,
    };
  };

  const handleImportBloggerLabels = async (): Promise<{ labels: string[]; count: number }> => {
    const token = getGoogleOAuthToken();
    const blogIds = (workspace?.blogs || []).map((b) => b.id).filter(Boolean);
    if (!token || blogIds.length === 0) {
      throw new Error(
        lang === 'bn'
          ? 'আগে Google Blogger কানেক্ট করে অন্তত একটি ব্লগ লোড করুন।'
          : 'Connect Google Blogger first so we can read labels from your blogs.'
      );
    }
    const res = await fetch('/api/blogger/labels', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ blogIds }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      labels?: string[];
      count?: number;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Could not import labels from Blogger.');
    }
    return {
      labels: data.labels || [],
      count: data.count ?? (data.labels?.length || 0),
    };
  };

  const handleTestSearchConsoleSite = async (siteUrl: string): Promise<string> => {
    const result = await callSearchConsoleIndex(siteUrl);
    if (result.indexingStatus === 'failed') {
      throw new Error(result.indexingNote);
    }
    return result.indexingNote;
  };

  const handleSelectPreset = (presetId: string) => {
    setActivePresetId(presetId);
    if (presetId === 'blank') {
      setPhone({
        ...createBlankPhoneTemplate(),
        disclaimerUrl: workspace?.disclaimerUrl || DEFAULT_DISCLAIMER_URL,
      });
      return;
    }
    const found = PHONE_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setPhone({
        ...structuredClone(found),
        disclaimerUrl: workspace?.disclaimerUrl || DEFAULT_DISCLAIMER_URL,
      });
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(generatedHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setPreviewMode('code');
    }
  };

  const handleImportComplete = (importedPhone: PhoneReviewData) => {
    setActivePresetId('custom-imported');
    const cleanedPhone =
      workspace?.autoCoverPhoto !== false
        ? applyCopyrightFreePhotoMetadata(importedPhone)
        : importedPhone;
    setPhone({
      ...cleanedPhone,
      disclaimerUrl: workspace?.disclaimerUrl || DEFAULT_DISCLAIMER_URL,
    });
    setPreviewMode('preview');
  };

  const handleConfirmExecute = async () => {
    if (!confirmModal) return;
    setConfirmBusy(true);
    try {
      await confirmModal.action();
      setConfirmModal(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  if (accessState.checking || !authReady) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#0B111E] flex flex-col items-center justify-center gap-2 px-4 text-center">
        <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
          SpecPress Auto
        </h1>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {lang === 'bn' ? 'ওয়ার্কস্পেস লোড হচ্ছে...' : 'Loading workspace...'}
        </p>
      </main>
    );
  }

  // Show multi-user Login Screen until signed in (or exploring offline preview)
  if (!firebaseUser && !localPreviewMode) {
    return (
      <LoginScreen
        lang={lang}
        onLangChange={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isSigningIn={isSigningIn}
        errorMsg={authError}
        onGoogleLogin={() => void handleGoogleLogin()}
        onContinueLocal={() => setLocalPreviewMode(true)}
      />
    );
  }

  const isAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const userDisplayName =
    firebaseUser?.displayName || workspace?.displayName || 'Publisher';
  const userEmail =
    firebaseUser?.email ||
    workspace?.email ||
    (lang === 'bn' ? 'অফলাইন প্রিভিউ মোড' : 'Offline preview mode');

  const viewTitles: Record<DashboardView, { en: string; bn: string }> = {
    dashboard: { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
    studio: { en: 'Write with AI', bn: 'পোস্ট তৈরি (AI)' },
    bulk: { en: 'Bulk schedule', bn: 'বাল্ক শিডিউল' },
    settings: { en: 'Settings', bn: 'সেটিংস' },
    notices: { en: 'Notices', bn: 'নোটিশ' },
  };

  const scheduledPendingCount = scheduledJobs.filter((j) => j.status === 'scheduled').length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B111E] text-slate-900 dark:text-slate-100 flex">
      <DashboardSidebar
        activeView={activeView}
        onSelectView={setActiveView}
        lang={lang}
        userDisplayName={userDisplayName}
        userEmail={userEmail}
        userPhotoUrl={firebaseUser?.photoURL || workspace?.photoURL}
        isSignedIn={Boolean(firebaseUser)}
        scheduledCount={scheduledPendingCount}
        noticesCount={notices.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => {
          void logoutGoogleAccount();
          setLocalPreviewMode(false);
        }}
        onLoginClick={() => void handleGoogleLogin()}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#0B111E]/90 backdrop-blur-sm px-4 sm:px-6 h-14">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
              {lang === 'bn' ? viewTitles[activeView].bn : viewTitles[activeView].en}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('notices')}
              aria-label={lang === 'bn' ? 'নোটিশ দেখুন' : 'Open notices'}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {notices.length > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-orange-500"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>{lang === 'bn' ? 'বাং' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('studio')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-orange-400 hover:to-rose-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'পোস্ট তৈরি (AI)' : 'Write with AI'}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
          {globalBanner && (
            <div
              role={globalBanner.type === 'err' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                globalBanner.type === 'err'
                  ? 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                  : 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span>{globalBanner.text}</span>
              <button
                type="button"
                onClick={() => setGlobalBanner(null)}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
              </button>
            </div>
          )}

          {activeView === 'dashboard' && (
            <DashboardHomeView
              lang={lang}
              userDisplayName={userDisplayName}
              userEmail={userEmail}
              workspace={workspace}
              posts={posts}
              scheduledJobs={scheduledJobs}
              googleBloggerConnected={googleBloggerConnected}
              isConnectingGoogle={isConnectingGoogle}
              indexingPostId={indexingPostId}
              onNavigate={setActiveView}
              onConnectGoogle={() => void handleConnectGoogleBlogger()}
              onSelectBlog={(blog) => void handleSelectBlog(blog)}
              onRequestIndexPost={handleRequestIndexPost}
              onDeletePost={handleDeletePost}
              onRunDueJobsNow={handleRunDueJobsNow}
            />
          )}

          {activeView === 'studio' && (
            <div className="space-y-5">
              {/* Direct Blogger Auto-Publish & Search Console Bar */}
              <BloggerPublishBar
                lang={lang}
                blogs={workspace?.blogs || []}
                selectedBlogId={workspace?.selectedBlogId || ''}
                selectedBlogName={workspace?.selectedBlogName || 'Mobile Dokanas'}
                onSelectBlogId={(id) => {
                  const found = workspace?.blogs?.find((b) => b.id === id);
                  if (found) void handleSelectBlog(found);
                }}
                saveAsDraft={studioSaveAsDraft}
                onToggleDraft={setStudioSaveAsDraft}
                autoIndex={studioAutoIndex}
                onToggleAutoIndex={setStudioAutoIndex}
                googleBloggerConnected={googleBloggerConnected}
                isPublishing={isPublishingStudio}
                copied={copied}
                publishFeedback={publishFeedback}
                onConnectGoogle={() => void handleConnectGoogleBlogger()}
                onRequestPublish={handleRequestStudioPublish}
                onCopyHtml={() => void handleCopyHtml()}
              />

              {/* Existing MobileDokan Phone Review Studio Toolbar */}
              <section
                aria-label="Template presets and studio controls"
                className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-white p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <h1 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    {lang === 'bn'
                      ? 'ব্লগার মোবাইল রিভিউ HTML স্টুডিও'
                      : 'Blogger Phone Review HTML Builder'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>
                      {phone.images.length}{' '}
                      {lang === 'bn' ? 'টি ছবি' : phone.images.length === 1 ? 'image' : 'images'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {lang === 'bn' ? 'স্কোর' : 'Score'} {overallScore.toFixed(1)} / 10
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {phone.sections.length}{' '}
                      {lang === 'bn' ? 'টি স্পেক সেকশন' : 'spec sections'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 border border-transparent dark:border-slate-800 p-1"
                    role="group"
                    aria-label="Phone presets"
                  >
                    {PHONE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          activePresetId === preset.id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSelectPreset('blank')}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        activePresetId === 'blank'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'bn' ? '+ নতুন ফোন' : '+ New Phone'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectPreset(activePresetId)}
                    aria-label="Reset current template"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
                  </button>
                </div>
              </section>

              {/* Split Editor + Live Preview Grid */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                <div className="lg:col-span-5 space-y-5 text-slate-900">
                  <section
                    aria-label="Post editor controls"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-hidden"
                  >
                    <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 pt-2 gap-1">
                      {(
                        [
                          { id: 'import', labelBn: 'লিংক ইম্পোর্ট', labelEn: 'URL Import' },
                          { id: 'gallery', labelBn: 'ছবি ও স্লাইডার', labelEn: 'Image & Slider' },
                          { id: 'overview', labelBn: 'দাম ও স্কোর', labelEn: 'Price & Score' },
                          { id: 'specs', labelBn: 'স্পেসিফিকেশন', labelEn: 'Spec Tables' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setEditorTab(tab.id)}
                          className={`rounded-t-lg border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            editorTab === tab.id
                              ? 'border-orange-600 bg-white text-slate-900'
                              : 'border-transparent text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {lang === 'bn' ? tab.labelBn : tab.labelEn}
                        </button>
                      ))}
                    </div>

                    <div className="p-4 sm:p-5">
                      {editorTab === 'import' && (
                        <UrlImporterPanel
                          onImportComplete={handleImportComplete}
                          lang={lang}
                          preferredModel={workspace?.geminiModel || 'gemini-4-hydrogen'}
                          accessCode={accessCode}
                          getIdToken={
                            firebaseUser ? () => firebaseUser.getIdToken() : undefined
                          }
                          onUnauthorized={handleUnauthorized}
                        />
                      )}

                      <Suspense
                        fallback={
                          <div className="py-8 text-center text-xs text-slate-600">
                            {lang === 'bn' ? 'এডিটর লোড হচ্ছে...' : 'Loading editor...'}
                          </div>
                        }
                      >
                        {editorTab === 'gallery' && (
                          <ImageGalleryEditor
                            phoneName={phone.name}
                            images={phone.images}
                            exportOptions={exportOptions}
                            onChangeImages={(nextImages) =>
                              setPhone((prev) => ({ ...prev, images: nextImages }))
                            }
                            onChangeOptions={setExportOptions}
                            lang={lang}
                            accessCode={accessCode}
                            getIdToken={
                              firebaseUser ? () => firebaseUser.getIdToken() : undefined
                            }
                          />
                        )}
                        {editorTab === 'overview' && (
                          <OverviewEditor phone={phone} onChange={setPhone} lang={lang} />
                        )}
                        {editorTab === 'specs' && (
                          <SpecsEditor
                            sections={phone.sections}
                            onChangeSections={(nextSections) =>
                              setPhone((prev) => ({ ...prev, sections: nextSections }))
                            }
                            lang={lang}
                          />
                        )}
                      </Suspense>
                    </div>
                  </section>

                  <Suspense fallback={null}>
                    <PageSpeedCheckerPanel
                      lang={lang}
                      accessCode={accessCode}
                      onUnauthorized={handleUnauthorized}
                    />
                  </Suspense>
                </div>

                <div className="lg:col-span-7 space-y-5 text-slate-900">
                  <section id="live-preview-section" aria-label="Live post preview and HTML export">
                    <LivePreviewPanel
                      phone={phone}
                      exportOptions={exportOptions}
                      generatedHtml={generatedHtml}
                      viewMode={previewMode}
                      onChangeViewMode={setPreviewMode}
                      onCopyHtml={() => void handleCopyHtml()}
                      copied={copied}
                      lang={lang}
                    />
                  </section>

                  <SeoPublishKitPanel
                    phone={phone}
                    generatedHtml={generatedHtml}
                    lang={lang}
                  />
                </div>
              </div>
            </div>
          )}

          {activeView === 'bulk' && (
            <BulkScheduleView
              lang={lang}
              workspace={workspace}
              scheduledJobs={scheduledJobs}
              googleBloggerConnected={googleBloggerConnected}
              runningJobId={runningJobId}
              onScheduleBatch={handleScheduleBatch}
              onRunJobNow={handleRunJobNowWithConfirm}
              onRunDueJobsNow={handleRunDueJobsNow}
              onRetryJob={(job) => void handleRetryJob(job)}
              onDeleteJob={handleDeleteJob}
              onConnectGoogle={() => void handleConnectGoogleBlogger()}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              lang={lang}
              isSignedIn={Boolean(firebaseUser)}
              workspace={workspace}
              googleBloggerConnected={googleBloggerConnected}
              isConnectingGoogle={isConnectingGoogle}
              geminiConfigured={accessState.geminiConfigured}
              onConnectGoogle={() => void handleConnectGoogleBlogger()}
              onSelectBlog={(blog) => void handleSelectBlog(blog)}
              onTestSearchConsoleSite={handleTestSearchConsoleSite}
              onTestGemini={handleTestGemini}
              onTestPhotoAi={handleTestPhotoAi}
              onImportBloggerLabels={handleImportBloggerLabels}
              onSaveSettings={handleSaveSettings}
            />
          )}

          {activeView === 'notices' && (
            <NoticesView
              lang={lang}
              notices={notices}
              isAdmin={isAdmin}
              onCreateNotice={async (title, body) => {
                if (!firebaseUser) return;
                await createAdminNotice(firebaseUser.uid, title, body);
              }}
              onDeleteNotice={async (id) => {
                await deleteAdminNotice(id);
              }}
            />
          )}
        </main>

        {/* Quiet Workspace Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800/80 px-6 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} SpecPress Auto</span>
            {workspace?.contactWhatsapp && (
              <span>WhatsApp: {workspace.contactWhatsapp}</span>
            )}
            {workspace?.contactEmail && (
              <span>Email: {workspace.contactEmail}</span>
            )}
          </div>
        </footer>
      </div>

      {/* Explicit Confirmation Modal for Blogger / Search Console / Delete Actions */}
      <ConfirmActionModal
        open={Boolean(confirmModal)}
        title={confirmModal?.title || ''}
        description={confirmModal?.description || ''}
        details={confirmModal?.details}
        confirmLabel={confirmModal?.confirmLabel || 'Confirm'}
        tone={confirmModal?.tone || 'primary'}
        busy={confirmBusy}
        lang={lang}
        onConfirm={() => void handleConfirmExecute()}
        onCancel={() => {
          if (!confirmBusy) setConfirmModal(null);
        }}
      />
    </div>
  );
}
