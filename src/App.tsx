import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AdminPortalData,
  AuthRole,
  PublicPortalData,
  TeacherPortalData,
  WorkItem,
  WorkSubmission,
} from './types';
import { api } from './lib/api';
import { PortalView } from './components/PortalView';
import { AdminLogin } from './components/AdminLogin';
import { AdminPanel, type AdminTab } from './components/AdminPanel';
import { TeacherPanel, type TeacherTab } from './components/TeacherPanel';
import { WorkSubmissionModal } from './components/WorkSubmissionModal';

type RouteView = 'public' | 'portal';

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

function cleanRootUrl(): string {
  return `${BASE_PATH}/`;
}

function hasPortalUrlHint(): boolean {
  const path = window.location.pathname;
  const rel = BASE_PATH && path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length) : path;
  return (
    rel.startsWith('/admin') ||
    rel.startsWith('/teacher') ||
    window.location.hash === '#admin' ||
    window.location.hash === '#teacher'
  );
}

function readInitialRoute(): RouteView {
  if (hasPortalUrlHint()) return 'portal';
  const stateView = (window.history.state as { view?: string } | null)?.view;
  return stateView === 'portal' || stateView === 'admin' ? 'portal' : 'public';
}

export function App() {
  const [route, setRoute] = useState<RouteView>(readInitialRoute);
  const [publicData, setPublicData] = useState<PublicPortalData | null>(null);
  const [adminData, setAdminData] = useState<AdminPortalData | null>(null);
  const [teacherData, setTeacherData] = useState<TeacherPortalData | null>(null);
  const [teacherSubmissions, setTeacherSubmissions] = useState<WorkSubmission[]>([]);
  const [authRole, setAuthRole] = useState<AuthRole>(null);
  const [isDefaultPassword, setIsDefaultPassword] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  // Contextual navigation & submission modal states
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('items');
  const [teacherInitialTab, setTeacherInitialTab] = useState<TeacherTab>('submissions');
  const [pendingSubmitItem, setPendingSubmitItem] = useState<WorkItem | null>(null);
  const [portalSubmitItem, setPortalSubmitItem] = useState<WorkItem | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  const navigate = useCallback(
    (next: RouteView) => {
      const rootUrl = cleanRootUrl();
      if (route !== next || window.location.pathname !== rootUrl) {
        window.history.pushState({ view: next }, '', rootUrl);
      }
      setRoute(next);
      if (next === 'public' && authRole) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [route, authRole],
  );

  useEffect(() => {
    if (hasPortalUrlHint()) {
      window.history.replaceState({ view: 'portal' }, '', cleanRootUrl());
    }
    const onPopState = (event: PopStateEvent) => {
      const stateView = (event.state as { view?: string } | null)?.view;
      setRoute(stateView === 'portal' || stateView === 'admin' ? 'portal' : 'public');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadPublicData = useCallback(async () => {
    const portal = await api.getPortal();
    setPublicData(portal);
    const shortName = portal.settings.schoolShortName || 'ว.ค.อ.';
    document.title = `${portal.settings.departmentName} ${portal.settings.schoolName} (${shortName})`;
  }, []);

  const loadSession = useCallback(async () => {
    const status = await api.getAuthStatus();
    setIsDefaultPassword(status.isDefaultPassword);
    if (status.authenticated && status.role === 'admin') {
      const admin = await api.getAdminData();
      setAdminData(admin);
      setTeacherData(null);
      setTeacherSubmissions([]);
      setAuthRole('admin');
    } else if (status.authenticated && status.role === 'teacher') {
      const teacher = await api.getTeacherData();
      setTeacherData(teacher);
      setAdminData(null);
      setAuthRole('teacher');
      try {
        const subRes = await api.getMySubmissions();
        setTeacherSubmissions(subRes.submissions);
      } catch {
        setTeacherSubmissions([]);
      }
    } else {
      setAuthRole(null);
      setAdminData(null);
      setTeacherData(null);
      setTeacherSubmissions([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        await Promise.all([loadPublicData(), loadSession()]);
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลเว็บไซต์ได้');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPublicData, loadSession]);

  const handleLoginSuccess = async (role: Exclude<AuthRole, null>) => {
    try {
      await loadSession();
      if (role === 'teacher' && pendingSubmitItem) {
        setTeacherInitialTab('submissions');
      } else if (role === 'admin' && pendingSubmitItem) {
        setAdminInitialTab('submissions');
        setPendingSubmitItem(null);
      }
      showToast(role === 'teacher' ? 'เข้าสู่ระบบครูเรียบร้อยแล้ว' : 'เข้าสู่ระบบผู้ดูแลแล้ว');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ', 'error');
    }
  };

  const handleAdminDataChange = useCallback(
    (nextOrUpdater: AdminPortalData | ((prev: AdminPortalData) => AdminPortalData)) => {
      setAdminData((prev) => {
        const next =
          typeof nextOrUpdater === 'function'
            ? prev
              ? nextOrUpdater(prev)
              : null
            : nextOrUpdater;
        if (!next) return prev;
        setIsDefaultPassword(next.authInfo.isDefaultPassword);
        setPublicData({
          settings: next.settings,
          categories: next.categories,
          items: next.items.filter((i) => i.isPublished),
          calendarEvents: next.calendarEvents,
          units: next.units,
          usageStats: next.usageStats,
          submissionSettings: next.submissionSettings,
          driveRelayActive: next.driveRelayActive,
          updatedAt: next.updatedAt,
        });
        return next;
      });
    },
    [],
  );

  const handleTeacherDataChange = (next: TeacherPortalData) => {
    setTeacherData(next);
    setPublicData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        units: prev.units.map((u) => (u.id === next.unit.id ? next.unit : u)),
        updatedAt: next.updatedAt,
      };
    });
  };

  const handleRequestSubmitWork = (item: WorkItem) => {
    if (authRole === 'teacher' && teacherData) {
      setPortalSubmitItem(item);
      return;
    }
    if (authRole === 'admin') {
      setAdminInitialTab('submissions');
      navigate('portal');
      showToast('คุณเข้าสู่ระบบเป็นผู้ดูแลระบบ เปิดหน้าติดตามการส่งงานให้แล้ว');
      return;
    }
    setPendingSubmitItem(item);
    navigate('portal');
  };

  const handleLogout = () => {
    api.logout();
    setAuthRole(null);
    setAdminData(null);
    setTeacherData(null);
    setTeacherSubmissions([]);
    setPendingSubmitItem(null);
    setPortalSubmitItem(null);
    showToast('ออกจากระบบแล้ว');
    navigate('public');
  };

  const submittedItemIds = useMemo(
    () => new Set(teacherSubmissions.map((sub) => sub.workItemId)),
    [teacherSubmissions],
  );

  if (loading && !publicData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f8fafc] px-6 text-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0058e0]/20 border-t-[#0058e0]" />
        <p className="text-[14px] leading-[20px] text-[#64748b]">กำลังโหลดข้อมูล...</p>
      </div>
    );
  }

  if (loadError || !publicData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-6">
        <div className="max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6 shadow-sm">
          <p className="font-display text-[16px] leading-[24px] font-semibold text-[#1b1b1b]">
            ไม่สามารถเชื่อมต่อข้อมูลได้
          </p>
          <p className="mt-2 text-[14px] leading-[20px] text-[#64748b]">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-10 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white hover:bg-[#0044b3]"
          >
            ลองโหลดใหม่
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {route === 'portal' && authRole === 'admin' && adminData ? (
        <AdminPanel
          data={adminData}
          initialTab={adminInitialTab}
          onDataChange={handleAdminDataChange}
          onViewPublic={() => {
            setAdminInitialTab('items');
            navigate('public');
          }}
          onLogout={handleLogout}
          onNotify={showToast}
        />
      ) : route === 'portal' && authRole === 'teacher' && teacherData ? (
        <TeacherPanel
          data={teacherData}
          workItems={publicData.items}
          submissionSettings={publicData.submissionSettings}
          driveRelayActive={Boolean(publicData.driveRelayActive)}
          initialTab={teacherInitialTab}
          initialSubmitItemId={pendingSubmitItem?.id || null}
          onClearInitialSubmitItem={() => setPendingSubmitItem(null)}
          onSubmissionsUpdated={setTeacherSubmissions}
          onDataChange={handleTeacherDataChange}
          onViewPublic={() => navigate('public')}
          onLogout={handleLogout}
          onNotify={showToast}
        />
      ) : (
        <>
          <PortalView
            data={publicData}
            authRole={authRole}
            currentTeacherName={teacherData?.member.fullName || null}
            submittedItemIds={submittedItemIds}
            onOpenAdmin={() => {
              setPendingSubmitItem(null);
              navigate('portal');
            }}
            onRequestSubmitWork={handleRequestSubmitWork}
          />
          {route === 'portal' && (
            <AdminLogin
              settings={publicData.settings}
              units={publicData.units}
              isDefaultPassword={isDefaultPassword}
              pendingSubmitItemTitle={pendingSubmitItem?.title || null}
              onSuccess={handleLoginSuccess}
              onBack={() => {
                setPendingSubmitItem(null);
                navigate('public');
              }}
            />
          )}
        </>
      )}

      {authRole === 'teacher' && teacherData && (
        <WorkSubmissionModal
          open={Boolean(portalSubmitItem)}
          item={portalSubmitItem}
          setting={
            portalSubmitItem
              ? publicData.submissionSettings?.[portalSubmitItem.id] || null
              : null
          }
          driveRelayActive={Boolean(publicData.driveRelayActive)}
          teacherName={teacherData.member.fullName}
          unitName={teacherData.unit.shortName || teacherData.unit.name}
          existingSubmissions={
            portalSubmitItem
              ? teacherSubmissions.filter((sub) => sub.workItemId === portalSubmitItem.id)
              : []
          }
          onClose={() => setPortalSubmitItem(null)}
          onSubmitted={(created) => {
            setTeacherSubmissions((prev) => [created, ...prev]);
            showToast(`ส่งงาน “${created.workItemTitle}” เรียบร้อยแล้ว`);
          }}
        />
      )}

      {toast && (
        <div className="fixed right-4 bottom-4 z-50">
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[14px] leading-[20px] font-medium shadow-md ${
              toast.tone === 'error'
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-[#0058e0] bg-[#0058e0] text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
