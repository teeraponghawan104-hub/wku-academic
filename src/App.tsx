import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { AdminPortalData, PublicPortalData } from './types';
import { api } from './lib/api';
import { PortalView } from './components/PortalView';
import { AdminLogin } from './components/AdminLogin';
import { AdminPanel } from './components/AdminPanel';

type RouteView = 'public' | 'admin';

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

function readRouteFromPath(): RouteView {
  const path = window.location.pathname;
  const rel = BASE_PATH && path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length) : path;
  return rel.startsWith('/admin') ? 'admin' : 'public';
}

export function App() {
  const [route, setRoute] = useState<RouteView>(readRouteFromPath);
  const [publicData, setPublicData] = useState<PublicPortalData | null>(null);
  const [adminData, setAdminData] = useState<AdminPortalData | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [isDefaultPassword, setIsDefaultPassword] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  const navigate = useCallback((next: RouteView) => {
    const targetPath = next === 'admin' ? `${BASE_PATH}/admin` : `${BASE_PATH}/`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(readRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadPublicData = useCallback(async () => {
    const portal = await api.getPortal();
    setPublicData(portal);
    document.title = `${portal.settings.departmentName} — ${portal.settings.schoolName}`;
  }, []);

  const loadAdminSession = useCallback(async () => {
    const status = await api.getAuthStatus();
    setIsDefaultPassword(status.isDefaultPassword);
    if (status.authenticated) {
      const admin = await api.getAdminData();
      setAdminData(admin);
      setAuthenticated(true);
    } else {
      setAuthenticated(false);
      setAdminData(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        await loadPublicData();
        if (route === 'admin') {
          await loadAdminSession();
        }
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
  }, [route, loadPublicData, loadAdminSession]);

  const handleLoginSuccess = async () => {
    try {
      await loadAdminSession();
      showToast('เข้าสู่ระบบแล้ว');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ', 'error');
    }
  };

  const handleAdminDataChange = (next: AdminPortalData) => {
    setAdminData(next);
    setIsDefaultPassword(next.authInfo.isDefaultPassword);
    setPublicData({
      settings: next.settings,
      categories: next.categories,
      items: next.items.filter((i) => i.isPublished),
      updatedAt: next.updatedAt,
    });
  };

  const handleLogout = () => {
    api.logout();
    setAuthenticated(false);
    setAdminData(null);
    showToast('ออกจากระบบแล้ว');
    navigate('public');
  };

  if (loading && !publicData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F3F6FB] px-6 text-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#143E96]/20 border-t-[#143E96]" />
        <p className="font-heading text-[14.5px] text-[#475569]">
          กำลังโหลดข้อมูล...
        </p>
      </div>
    );
  }

  if (loadError || !publicData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F6FB] px-6">
        <div className="max-w-md rounded-xl border border-[#FECACA] bg-white p-6 text-center shadow-sm">
          <p className="font-heading text-[1.05rem] font-bold text-[#0F2147]">
            ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้
          </p>
          <p className="mt-1.5 text-[13.5px] text-[#64748B]">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-9 cursor-pointer rounded-lg bg-[#0B2559] px-4 text-[13px] font-medium text-white hover:bg-[#143E96]"
          >
            ลองโหลดใหม่
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {route === 'admin' ? (
        authenticated && adminData ? (
          <AdminPanel
            data={adminData}
            onDataChange={handleAdminDataChange}
            onViewPublic={() => navigate('public')}
            onLogout={handleLogout}
            onNotify={showToast}
          />
        ) : (
          <AdminLogin
            settings={publicData.settings}
            isDefaultPassword={isDefaultPassword}
            onSuccess={handleLoginSuccess}
            onBack={() => navigate('public')}
          />
        )
      ) : (
        <PortalView data={publicData} onOpenAdmin={() => navigate('admin')} />
      )}

      {toast && (
        <div className="fixed right-5 bottom-5 z-50">
          <div
            className={`flex items-center gap-2.5 rounded-lg px-4 py-2.5 text-[13px] font-medium shadow-md ${
              toast.tone === 'error'
                ? 'bg-[#B91C1C] text-white'
                : 'bg-[#0B2559] text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FECACA]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#93C5FD]" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
