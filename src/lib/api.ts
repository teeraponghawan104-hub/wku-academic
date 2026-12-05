import type {
  AdminPortalData,
  AuthRole,
  CalendarEvent,
  Category,
  DriveRelayAdminConfig,
  PortalSettings,
  PortalUnit,
  PublicPortalData,
  TeacherPortalData,
  UnitMember,
  UnitTask,
  UnitType,
  UsageStats,
  WorkItem,
  WorkSubmission,
  WorkSubmissionSetting,
} from '../types';
import { supabase } from './supabase';
import {
  SUBCFG_ID_PREFIX,
  SUBREC_ID_PREFIX,
  buildClientZipBytes,
  buildSubmissionConfigTaskId,
  isInternalSubmissionTaskRow,
  parseSubmissionRecordsFromTaskRows,
  parseSubmissionSettingsFromTaskRows,
  serializeSubmissionRecordRow,
  serializeSubmissionSettingRow,
  toPublicWorkSubmission,
  type RawUnitTaskLike,
  type StoredSubmissionPayload,
} from './supabaseSubmissions';

async function getSupabaseAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
  }
  return token;
}

async function fetchSubmissionMetaSafe(): Promise<{
  settings: Record<string, WorkSubmissionSetting>;
  driveRelayActive: boolean;
}> {
  try {
    const res = await fetch('/api/submissions/settings', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return { settings: {}, driveRelayActive: false };
    const body = (await res.json()) as {
      settings?: Record<string, WorkSubmissionSetting>;
      driveRelayActive?: boolean;
    };
    return {
      settings: body?.settings && typeof body.settings === 'object' ? body.settings : {},
      driveRelayActive: Boolean(body?.driveRelayActive),
    };
  } catch {
    return { settings: {}, driveRelayActive: false };
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ที่เลือกได้'));
    reader.readAsDataURL(file);
  });
}

interface SettingsRow {
  id: number;
  school_name: string;
  school_short_name: string;
  department_name: string;
  department_en: string;
  affiliation: string;
  address: string;
  founded_year: string;
  academic_year: string;
  hero_title: string;
  hero_subtitle: string;
  announcement_enabled: boolean;
  announcement_label: string;
  announcement_text: string;
  logo_url: string;
  header_banner_url: string | null;
  is_default_password: boolean;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  code: string;
  name: string;
  description: string;
  icon_image_url: string | null;
  sort_order: number;
}

interface WorkItemRow {
  id: string;
  code: string;
  title: string;
  description: string;
  category_id: string;
  drive_url: string;
  responsible: string;
  icon: string;
  icon_image_url: string | null;
  cover_image_url: string | null;
  featured: boolean;
  badge: string;
  is_published: boolean;
  is_sample: boolean;
  base_clicks: number;
  click_count: number | null;
  sort_order: number;
  updated_at: string;
}

interface DailyVisitRow {
  visit_date: string;
  page_views: number;
  unique_visitors: number;
}

interface CalendarEventRow {
  id: string;
  title: string;
  event_date: string;
  end_date: string | null;
  time_text: string;
  location: string;
  description: string;
  link_url: string;
  image_url: string;
  color: string;
  updated_at: string;
}

interface PortalUnitRow {
  id: string;
  unit_type: UnitType;
  name: string;
  short_name: string;
  description: string;
  icon_image_url: string;
  color: string;
  sort_order: number;
  updated_at: string;
}

interface UnitMemberRow {
  id: string;
  unit_id: string;
  full_name: string;
  position: string;
  photo_url: string;
  has_login?: boolean | null;
  sort_order: number;
  updated_at: string;
}

interface UnitTaskRow {
  id: string;
  unit_id: string;
  member_id: string | null;
  title: string;
  description: string;
  drive_url: string;
  icon_image_url: string;
  sort_order: number;
  updated_at: string;
}

function mapSettings(row: SettingsRow): PortalSettings {
  return {
    schoolName: row.school_name,
    schoolShortName: row.school_short_name,
    departmentName: row.department_name,
    departmentEn: row.department_en,
    affiliation: row.affiliation,
    address: row.address,
    foundedYear: row.founded_year,
    academicYear: row.academic_year,
    heroTitle: row.hero_title,
    heroSubtitle: row.hero_subtitle,
    announcementEnabled: row.announcement_enabled,
    announcementLabel: row.announcement_label,
    announcementText: row.announcement_text,
    logoUrl: row.logo_url,
    headerBannerUrl: row.header_banner_url || '',
  };
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    iconImageUrl: row.icon_image_url || '',
    order: row.sort_order,
  };
}

function mapWorkItem(row: WorkItemRow): WorkItem {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    driveUrl: row.drive_url,
    responsible: row.responsible,
    icon: row.icon,
    iconImageUrl: row.icon_image_url || '',
    coverImageUrl: row.cover_image_url || '',
    featured: row.featured,
    badge: row.badge,
    isPublished: row.is_published,
    isSample: row.is_sample,
    clicks: row.click_count ?? row.base_clicks ?? 0,
    order: row.sort_order,
    updatedAt: row.updated_at,
  };
}

function getBangkokTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function computeUsageStats(rows: DailyVisitRow[]): UsageStats {
  const today = getBangkokTodayIso();
  let todayPageViews = 0;
  let todayVisitors = 0;
  let totalPageViews = 0;
  let totalVisitors = 0;

  for (const row of rows) {
    const pv = row.page_views || 0;
    const uv = row.unique_visitors || 0;
    totalPageViews += pv;
    totalVisitors += uv;
    if (row.visit_date === today) {
      todayPageViews += pv;
      todayVisitors += uv;
    }
  }

  return {
    todayPageViews,
    todayVisitors,
    totalPageViews,
    totalVisitors,
  };
}

let visitRecordedForLoad = false;

function mapCalendarEvent(row: CalendarEventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    eventDate: row.event_date,
    endDate: row.end_date || null,
    timeText: row.time_text || '',
    location: row.location || '',
    description: row.description || '',
    linkUrl: row.link_url || '',
    imageUrl: row.image_url || '',
    color: row.color || '#0058e0',
    updatedAt: row.updated_at,
  };
}

function mapUnits(
  unitRows: PortalUnitRow[],
  memberRows: UnitMemberRow[],
  taskRows: UnitTaskRow[],
): PortalUnit[] {
  const tasksByUnit = new Map<string, UnitTask[]>();
  const tasksByMember = new Map<string, UnitTask[]>();

  for (const row of taskRows) {
    if (isInternalSubmissionTaskRow(row)) {
      continue;
    }
    const task: UnitTask = {
      id: row.id,
      unitId: row.unit_id,
      memberId: row.member_id || null,
      title: row.title,
      description: row.description || '',
      driveUrl: row.drive_url || '',
      iconImageUrl: row.icon_image_url || '',
      order: row.sort_order,
      updatedAt: row.updated_at,
    };
    const uList = tasksByUnit.get(task.unitId) || [];
    uList.push(task);
    tasksByUnit.set(task.unitId, uList);

    if (task.memberId) {
      const mList = tasksByMember.get(task.memberId) || [];
      mList.push(task);
      tasksByMember.set(task.memberId, mList);
    }
  }

  const membersByUnit = new Map<string, UnitMember[]>();
  for (const row of memberRows) {
    const member: UnitMember = {
      id: row.id,
      unitId: row.unit_id,
      fullName: row.full_name,
      position: row.position || '',
      photoUrl: row.photo_url || '',
      hasLogin: Boolean(row.has_login),
      order: row.sort_order,
      updatedAt: row.updated_at,
      tasks: tasksByMember.get(row.id) || [],
    };
    const list = membersByUnit.get(member.unitId) || [];
    list.push(member);
    membersByUnit.set(member.unitId, list);
  }

  return unitRows.map((row) => ({
    id: row.id,
    unitType: row.unit_type,
    name: row.name,
    shortName: row.short_name || row.name,
    description: row.description || '',
    iconImageUrl: row.icon_image_url || '',
    color: row.color || '#0058e0',
    order: row.sort_order,
    updatedAt: row.updated_at,
    members: membersByUnit.get(row.id) || [],
    tasks: tasksByUnit.get(row.id) || [],
  }));
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidOptionalImageUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return true;
  if (clean.startsWith('/') && !clean.startsWith('//')) return true;
  return isValidHttpUrl(clean);
}

function formatUsername(email?: string | null): string {
  if (!email) return 'admin';
  return email.endsWith('@worakhun.local') ? email.replace('@worakhun.local', '') : email;
}

function toTeacherEmail(memberId: string): string {
  const safeId = memberId.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `teacher-${safeId}@wku.local`;
}

function toTeacherAuthPassword(pin: string): string {
  return `wku-pin::${pin.trim()}`;
}

async function extractFunctionError(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const ctx = (error as { context?: unknown }).context;
    if (ctx && typeof ctx === 'object' && 'json' in ctx && typeof (ctx as Response).json === 'function') {
      try {
        const body = (await (ctx as Response).clone().json()) as { error?: string };
        if (body?.error) return body.error;
      } catch {
        // ignore JSON parse errors
      }
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

async function optimizeImageForUpload(file: File): Promise<{ blob: Blob; ext: string; contentType: string }> {
  const mime = file.type.toLowerCase();
  if (mime === 'image/svg+xml' || mime === 'image/gif') {
    const ext = mime === 'image/svg+xml' ? 'svg' : 'gif';
    return { blob: file, ext, contentType: mime };
  }

  // Gently downscale large raster images (> 1280px) client-side to keep uploads crisp & fast
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 2048;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale === 1 && file.size <= 3_000_000) {
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        resolve({ blob: file, ext, contentType: mime || 'image/jpeg' });
        return;
      }
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const ext = mime === 'image/png' ? 'png' : 'jpg';
        resolve({ blob: file, ext, contentType: mime || 'image/jpeg' });
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      const outMime = mime === 'image/png' ? 'image/png' : 'image/webp';
      const outExt = outMime === 'image/png' ? 'png' : 'webp';
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({ blob, ext: outExt, contentType: outMime });
          } else {
            const ext = mime === 'image/png' ? 'png' : 'jpg';
            resolve({ blob: file, ext, contentType: mime || 'image/jpeg' });
          }
        },
        outMime,
        0.92,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      resolve({ blob: file, ext, contentType: mime || 'image/jpeg' });
    };
    img.src = objectUrl;
  });
}

export const api = {
  uploadImage: async (
    file: File,
    folder = 'general',
    options?: { preserveOriginal?: boolean },
  ): Promise<string> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP, GIF, SVG)');
    }
    const preserveOriginal = Boolean(options?.preserveOriginal);
    const maxBytes = preserveOriginal ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(`ขนาดรูปภาพต้องไม่เกิน ${preserveOriginal ? '10' : '5'} MB`);
    }

    const { data: userCheck, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userCheck.user) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('เซสชันหมดอายุ กรุณากด “ออกจากระบบ” แล้วเข้าสู่ระบบใหม่อีกครั้ง');
    }

    const userId = userCheck.user.id;
    const [{ data: adminRow }, { data: memberRow }] = await Promise.all([
      supabase.from('portal_admins').select('user_id').eq('user_id', userId).maybeSingle(),
      supabase.from('unit_members').select('id').eq('auth_user_id', userId).maybeSingle(),
    ]);

    if (!adminRow && !memberRow) {
      throw new Error('บัญชีนี้ไม่มีสิทธิ์อัปโหลดรูปภาพ');
    }

    let blob: Blob;
    let ext: string;
    let contentType: string;

    if (preserveOriginal) {
      const mime = file.type.toLowerCase();
      ext =
        mime === 'image/png'
          ? 'png'
          : mime === 'image/webp'
            ? 'webp'
            : mime === 'image/svg+xml'
              ? 'svg'
              : mime === 'image/gif'
                ? 'gif'
                : 'jpg';
      blob = file;
      contentType = mime || 'image/jpeg';
    } else {
      ({ blob, ext, contentType } = await optimizeImageForUpload(file));
    }

    const safeFolder = folder.replace(/[^a-z0-9-_]/gi, '') || 'general';
    const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const filePath = adminRow
      ? `${safeFolder}/${fileName}`
      : `teachers/${userId}/${safeFolder}/${fileName}`;

    const { error } = await supabase.storage
      .from('portal-media')
      .upload(filePath, blob, { upsert: true, contentType });

    if (error) {
      if (error.message.toLowerCase().includes('row-level security')) {
        throw new Error('ไม่มีสิทธิ์อัปโหลด (เซสชันอาจหมดอายุ) กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่อีกครั้ง');
      }
      throw new Error(`อัปโหลดรูปภาพไม่สำเร็จ: ${error.message}`);
    }

    const { data } = supabase.storage.from('portal-media').getPublicUrl(filePath);
    return data.publicUrl;
  },

  recordVisit: async (): Promise<void> => {
    if (visitRecordedForLoad) return;
    visitRecordedForLoad = true;
    let isNewVisitor = true;
    try {
      const key = 'wku_academic_visitor_counted';
      if (window.sessionStorage.getItem(key)) {
        isNewVisitor = false;
      } else {
        window.sessionStorage.setItem(key, '1');
      }
    } catch {
      isNewVisitor = true;
    }

    try {
      await supabase
        .from('portal_visit_logs')
        .insert({ is_new_visitor: isNewVisitor });
    } catch {
      // Never block portal rendering if stats recording fails
    }
  },

  getPortal: async (): Promise<PublicPortalData> => {
    await api.recordVisit();

    const [
      settingsRes,
      categoriesRes,
      itemsRes,
      eventsRes,
      unitsRes,
      membersRes,
      tasksRes,
      visitsRes,
      submissionMeta,
    ] = await Promise.all([
      supabase.from('portal_settings').select('*').eq('id', 1).single(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('work_items')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true }),
      supabase.from('calendar_events').select('*').order('event_date', { ascending: true }),
      supabase.from('portal_units').select('*').order('sort_order', { ascending: true }),
      supabase.from('unit_members').select('*').order('sort_order', { ascending: true }),
      supabase.from('unit_tasks').select('*').order('sort_order', { ascending: true }),
      supabase.from('portal_daily_visits').select('visit_date, page_views, unique_visitors'),
      fetchSubmissionMetaSafe(),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);
    if (eventsRes.error) throw new Error(eventsRes.error.message);
    if (unitsRes.error) throw new Error(unitsRes.error.message);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (tasksRes.error) throw new Error(tasksRes.error.message);

    const settingsRow = settingsRes.data as SettingsRow;
    const itemRows = (itemsRes.data || []) as WorkItemRow[];
    const eventRows = (eventsRes.data || []) as CalendarEventRow[];
    const unitRows = (unitsRes.data || []) as PortalUnitRow[];
    const memberRows = (membersRes.data || []) as UnitMemberRow[];
    const taskRows = (tasksRes.data || []) as UnitTaskRow[];
    const visitRows = (visitsRes.data || []) as DailyVisitRow[];

    const latestUpdate =
      [
        settingsRow.updated_at,
        ...itemRows.map((i) => i.updated_at),
        ...eventRows.map((e) => e.updated_at),
        ...unitRows.map((u) => u.updated_at),
      ]
        .filter(Boolean)
        .sort()
        .pop() || settingsRow.updated_at;

    const supabaseSubmissionSettings = parseSubmissionSettingsFromTaskRows(
      taskRows as unknown as RawUnitTaskLike[],
    );

    return {
      settings: mapSettings(settingsRow),
      categories: ((categoriesRes.data || []) as CategoryRow[]).map(mapCategory),
      items: itemRows.map(mapWorkItem),
      calendarEvents: eventRows.map(mapCalendarEvent),
      units: mapUnits(unitRows, memberRows, taskRows),
      usageStats: computeUsageStats(visitRows),
      submissionSettings: {
        ...submissionMeta.settings,
        ...supabaseSubmissionSettings,
      },
      driveRelayActive: submissionMeta.driveRelayActive,
      updatedAt: latestUpdate,
    };
  },

  trackClick: (id: string) => {
    void supabase
      .from('work_item_clicks')
      .insert({ item_id: id })
      .then(() => undefined, () => undefined);
  },

  getAuthStatus: async (): Promise<{
    authenticated: boolean;
    role: AuthRole;
    username: string | null;
    memberId: string | null;
    isDefaultPassword: boolean;
  }> => {
    const [{ data: sessionData }, settingsRes] = await Promise.all([
      supabase.auth.getSession(),
      supabase.from('portal_settings').select('is_default_password').eq('id', 1).single(),
    ]);

    let user = sessionData.session?.user ?? null;
    if (user) {
      // Verify session is still active on server (prevents stale/revoked JWT from staying logged in)
      const { data: verified, error: verifyErr } = await supabase.auth.getUser();
      if (verifyErr || !verified.user) {
        await supabase.auth.signOut({ scope: 'local' });
        user = null;
      } else {
        user = verified.user;
      }
    }

    if (user) {
      const [{ data: adminRow }, { data: memberRow }] = await Promise.all([
        supabase.from('portal_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
        supabase
          .from('unit_members')
          .select('id, full_name')
          .eq('auth_user_id', user.id)
          .maybeSingle(),
      ]);

      if (adminRow) {
        return {
          authenticated: true,
          role: 'admin',
          username: formatUsername(user.email),
          memberId: null,
          isDefaultPassword: Boolean(settingsRes.data?.is_default_password),
        };
      }

      if (memberRow) {
        return {
          authenticated: true,
          role: 'teacher',
          username: memberRow.full_name,
          memberId: memberRow.id,
          isDefaultPassword: false,
        };
      }

      await supabase.auth.signOut({ scope: 'local' });
    }

    return {
      authenticated: false,
      role: null,
      username: null,
      memberId: null,
      isDefaultPassword: Boolean(settingsRes.data?.is_default_password),
    };
  },

  loginTeacher: async (memberId: string, pin: string) => {
    const cleanId = memberId.trim();
    const cleanPin = pin.trim();
    if (!cleanId) throw new Error('กรุณาเลือกชื่อของคุณครู');
    if (cleanPin.length < 4) throw new Error('กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร');

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: toTeacherEmail(cleanId),
      password: toTeacherAuthPassword(cleanPin),
    });

    if (error || !authData.user) {
      throw new Error('รหัสผ่านไม่ถูกต้อง หรือยังไม่ได้เปิดใช้งานรหัสครู (ติดต่อผู้ดูแลระบบ)');
    }

    const { data: memberRow } = await supabase
      .from('unit_members')
      .select('id, full_name, has_login')
      .eq('id', cleanId)
      .eq('auth_user_id', authData.user.id)
      .maybeSingle();

    if (!memberRow) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('บัญชีนี้ยังไม่ได้ผูกกับรายชื่อครูที่เลือก');
    }

    return {
      memberId: memberRow.id,
      fullName: memberRow.full_name,
    };
  },

  getTeacherData: async (): Promise<TeacherPortalData> => {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบครูใหม่อีกครั้ง');
    }

    const { data: myMemberRow, error: myMemberErr } = await supabase
      .from('unit_members')
      .select('*')
      .eq('auth_user_id', userData.user.id)
      .maybeSingle();

    if (myMemberErr || !myMemberRow) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('ไม่พบข้อมูลบัญชีครูในระบบ กรุณาติดต่อผู้ดูแลระบบ');
    }

    const [settingsRes, unitRes, unitMembersRes, unitTasksRes] = await Promise.all([
      supabase.from('portal_settings').select('*').eq('id', 1).single(),
      supabase.from('portal_units').select('*').eq('id', myMemberRow.unit_id).single(),
      supabase
        .from('unit_members')
        .select('*')
        .eq('unit_id', myMemberRow.unit_id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('unit_tasks')
        .select('*')
        .eq('unit_id', myMemberRow.unit_id)
        .order('sort_order', { ascending: true }),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (unitRes.error) throw new Error(unitRes.error.message);
    if (unitMembersRes.error) throw new Error(unitMembersRes.error.message);
    if (unitTasksRes.error) throw new Error(unitTasksRes.error.message);

    const units = mapUnits(
      [unitRes.data as PortalUnitRow],
      (unitMembersRes.data || []) as UnitMemberRow[],
      (unitTasksRes.data || []) as UnitTaskRow[],
    );
    const unit = units[0];
    const member = unit.members.find((m) => m.id === myMemberRow.id);
    if (!member) {
      throw new Error('ไม่สามารถโหลดข้อมูลบุคลากรได้');
    }

    return {
      settings: mapSettings(settingsRes.data as SettingsRow),
      unit,
      member,
      groupTasks: unit.tasks.filter((t) => !t.memberId),
      updatedAt: new Date().toISOString(),
    };
  },

  updateTeacherProfile: async (
    memberId: string,
    payload: { fullName: string; position?: string; photoUrl?: string },
  ): Promise<{ data: TeacherPortalData }> => {
    const fullName = String(payload.fullName || '').trim();
    const photoUrl = String(payload.photoUrl || '').trim();
    if (!fullName) throw new Error('กรุณาระบุชื่อ–สกุล');
    if (!isValidOptionalImageUrl(photoUrl)) throw new Error('ลิงก์รูปประจำตัวไม่ถูกต้อง');

    const { error } = await supabase
      .from('unit_members')
      .update({
        full_name: fullName,
        position: String(payload.position || '').trim(),
        photo_url: photoUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', memberId);

    if (error) throw new Error(error.message);
    return { data: await api.getTeacherData() };
  },

  createTeacherTask: async (payload: {
    unitId: string;
    memberId: string | null;
    title: string;
    description?: string;
    driveUrl?: string;
    iconImageUrl?: string;
  }): Promise<{ data: TeacherPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (driveUrl && !isValidHttpUrl(driveUrl)) {
      throw new Error('ลิงก์เอกสารต้องขึ้นต้นด้วย https://');
    }
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนงานไม่ถูกต้อง');

    const { data: existing } = await supabase
      .from('unit_tasks')
      .select('sort_order')
      .eq('unit_id', payload.unitId)
      .order('sort_order', { ascending: false })
      .limit(1);
    const maxOrder = existing?.[0]?.sort_order ?? 0;

    const { error } = await supabase.from('unit_tasks').insert({
      id: `task-${crypto.randomUUID().slice(0, 8)}`,
      unit_id: payload.unitId,
      member_id: payload.memberId || null,
      title,
      description: String(payload.description || '').trim(),
      drive_url: driveUrl,
      icon_image_url: iconImageUrl,
      sort_order: maxOrder + 1,
      updated_at: new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    return { data: await api.getTeacherData() };
  },

  updateTeacherTask: async (
    taskId: string,
    payload: {
      memberId: string | null;
      title: string;
      description?: string;
      driveUrl?: string;
      iconImageUrl?: string;
    },
  ): Promise<{ data: TeacherPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (driveUrl && !isValidHttpUrl(driveUrl)) {
      throw new Error('ลิงก์เอกสารต้องขึ้นต้นด้วย https://');
    }
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนงานไม่ถูกต้อง');

    const { error } = await supabase
      .from('unit_tasks')
      .update({
        member_id: payload.memberId || null,
        title,
        description: String(payload.description || '').trim(),
        drive_url: driveUrl,
        icon_image_url: iconImageUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    if (error) throw new Error(error.message);
    return { data: await api.getTeacherData() };
  },

  deleteTeacherTask: async (taskId: string): Promise<{ data: TeacherPortalData }> => {
    const { error } = await supabase.from('unit_tasks').delete().eq('id', taskId);
    if (error) throw new Error(error.message);
    return { data: await api.getTeacherData() };
  },

  changeTeacherPin: async (memberId: string, currentPin: string, newPin: string) => {
    const cleanNew = newPin.trim();
    if (cleanNew.length < 4 || cleanNew.length > 24) {
      throw new Error('รหัสผ่านใหม่ต้องมี 4–24 ตัวอักษร');
    }
    const email = toTeacherEmail(memberId);
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email,
      password: toTeacherAuthPassword(currentPin),
    });
    if (verifyErr) {
      throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง');
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: toTeacherAuthPassword(cleanNew),
    });
    if (updateErr) throw new Error(updateErr.message);

    // Keep admin-visible teacher PIN directory in sync via verified Edge Function
    await supabase.functions.invoke('manage-teacher-account', {
      body: { action: 'sync_own_pin', pin: cleanNew },
    });
    return { ok: true };
  },

  login: async (username: string, password: string) => {
    const clean = username.trim();
    const email = clean.includes('@') ? clean : `${clean.toLowerCase()}@worakhun.local`;

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !authData.user) {
      throw new Error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    }

    const { data: adminRow } = await supabase
      .from('portal_admins')
      .select('user_id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (!adminRow) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('บัญชีนี้ไม่มีสิทธิ์เข้าใช้งานระบบแอดมิน');
    }

    const { data: settingsRow } = await supabase
      .from('portal_settings')
      .select('is_default_password')
      .eq('id', 1)
      .single();

    return {
      username: formatUsername(authData.user.email),
      isDefaultPassword: Boolean(settingsRow?.is_default_password),
    };
  },

  logout: () => {
    void supabase.auth.signOut({ scope: 'local' });
  },

  getAdminData: async (): Promise<AdminPortalData> => {
    const [
      { data: userData },
      settingsRes,
      categoriesRes,
      itemsRes,
      eventsRes,
      unitsRes,
      membersRes,
      tasksRes,
      visitsRes,
      pinsRes,
      submissionMeta,
    ] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('portal_settings').select('*').eq('id', 1).single(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('work_items').select('*').order('sort_order', { ascending: true }),
      supabase.from('calendar_events').select('*').order('event_date', { ascending: true }),
      supabase.from('portal_units').select('*').order('sort_order', { ascending: true }),
      supabase.from('unit_members').select('*').order('sort_order', { ascending: true }),
      supabase.from('unit_tasks').select('*').order('sort_order', { ascending: true }),
      supabase.from('portal_daily_visits').select('visit_date, page_views, unique_visitors'),
      supabase.from('teacher_login_pins').select('member_id, pin_code'),
      fetchSubmissionMetaSafe(),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);
    if (eventsRes.error) throw new Error(eventsRes.error.message);
    if (unitsRes.error) throw new Error(unitsRes.error.message);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (tasksRes.error) throw new Error(tasksRes.error.message);

    const settingsRow = settingsRes.data as SettingsRow;
    const itemRows = (itemsRes.data || []) as WorkItemRow[];
    const eventRows = (eventsRes.data || []) as CalendarEventRow[];
    const unitRows = (unitsRes.data || []) as PortalUnitRow[];
    const memberRows = (membersRes.data || []) as UnitMemberRow[];
    const taskRows = (tasksRes.data || []) as UnitTaskRow[];
    const visitRows = (visitsRes.data || []) as DailyVisitRow[];
    const teacherPins: Record<string, string> = {};
    for (const row of (pinsRes.data || []) as Array<{ member_id: string; pin_code: string }>) {
      if (row.member_id && row.pin_code) {
        teacherPins[row.member_id] = row.pin_code;
      }
    }

    const latestUpdate =
      [
        settingsRow.updated_at,
        ...itemRows.map((i) => i.updated_at),
        ...eventRows.map((e) => e.updated_at),
        ...unitRows.map((u) => u.updated_at),
      ]
        .filter(Boolean)
        .sort()
        .pop() || settingsRow.updated_at;

    const supabaseSubmissionSettings = parseSubmissionSettingsFromTaskRows(
      taskRows as unknown as RawUnitTaskLike[],
    );

    return {
      settings: mapSettings(settingsRow),
      categories: ((categoriesRes.data || []) as CategoryRow[]).map(mapCategory),
      items: itemRows.map(mapWorkItem),
      calendarEvents: eventRows.map(mapCalendarEvent),
      units: mapUnits(unitRows, memberRows, taskRows),
      usageStats: computeUsageStats(visitRows),
      submissionSettings: {
        ...submissionMeta.settings,
        ...supabaseSubmissionSettings,
      },
      driveRelayActive: submissionMeta.driveRelayActive,
      teacherPins,
      authInfo: {
        username: formatUsername(userData.user?.email),
        isDefaultPassword: Boolean(settingsRow.is_default_password),
      },
      updatedAt: latestUpdate,
    };
  },

  updateSettings: async (settings: PortalSettings): Promise<AdminPortalData> => {
    const logoUrl = String(settings.logoUrl || '').trim();
    const headerBannerUrl = String(settings.headerBannerUrl || '').trim();
    if (!isValidOptionalImageUrl(logoUrl)) {
      throw new Error('ลิงก์รูปตราสัญลักษณ์ต้องเป็นพาธภายใน (เช่น /school-logo.png) หรือ URL ที่ขึ้นต้นด้วย https://');
    }
    if (!isValidOptionalImageUrl(headerBannerUrl)) {
      throw new Error('ลิงก์รูปพื้นหลังหัวเว็บไม่ถูกต้อง');
    }

    const { error } = await supabase
      .from('portal_settings')
      .update({
        school_name: settings.schoolName.trim(),
        school_short_name: settings.schoolShortName.trim() || 'ว.ค.อ.',
        department_name: settings.departmentName.trim(),
        department_en: settings.departmentEn.trim(),
        affiliation: settings.affiliation.trim(),
        address: settings.address.trim(),
        founded_year: settings.foundedYear.trim(),
        academic_year: settings.academicYear.trim(),
        hero_title: settings.heroTitle.trim(),
        hero_subtitle: settings.heroSubtitle.trim(),
        announcement_enabled: Boolean(settings.announcementEnabled),
        announcement_label: settings.announcementLabel.trim() || 'ประกาศ',
        announcement_text: settings.announcementText.trim(),
        logo_url: logoUrl || '/school-logo.png',
        header_banner_url: headerBannerUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    return api.getAdminData();
  },

  createItem: async (payload: Partial<WorkItem>): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    const coverImageUrl = String(payload.coverImageUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (!isValidHttpUrl(driveUrl)) {
      throw new Error('กรุณาระบุลิงก์ Google Drive ที่ถูกต้อง (ขึ้นต้นด้วย https://)');
    }
    if (!isValidOptionalImageUrl(iconImageUrl) || !isValidOptionalImageUrl(coverImageUrl)) {
      throw new Error('ลิงก์รูปภาพไม่ถูกต้อง');
    }

    const { data: existing } = await supabase
      .from('work_items')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1);
    const maxOrder = existing?.[0]?.sort_order ?? 0;

    const id = `item-${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await supabase.from('work_items').insert({
      id,
      code: String(payload.code || '').trim(),
      title,
      description: String(payload.description || '').trim(),
      category_id: String(payload.categoryId || 'cat-curriculum'),
      drive_url: driveUrl,
      responsible: String(payload.responsible || 'กลุ่มบริหารงานวิชาการ').trim(),
      icon: String(payload.icon || 'folder').trim(),
      icon_image_url: iconImageUrl,
      cover_image_url: coverImageUrl,
      featured: Boolean(payload.featured),
      badge: String(payload.badge || '').trim(),
      is_published: payload.isPublished !== false,
      is_sample: false,
      base_clicks: 0,
      sort_order: maxOrder + 1,
      updated_at: new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateItem: async (id: string, payload: Partial<WorkItem>): Promise<{ data: AdminPortalData }> => {
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (payload.title !== undefined) {
      const title = String(payload.title).trim();
      if (!title) throw new Error('ชื่องานต้องไม่ว่าง');
      updateData.title = title;
    }
    if (payload.driveUrl !== undefined) {
      const driveUrl = String(payload.driveUrl).trim();
      if (!isValidHttpUrl(driveUrl)) {
        throw new Error('ลิงก์ Google Drive ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://)');
      }
      updateData.drive_url = driveUrl;
      updateData.is_sample = false;
    }
    if (payload.code !== undefined) updateData.code = String(payload.code).trim();
    if (payload.description !== undefined) updateData.description = String(payload.description).trim();
    if (payload.categoryId !== undefined) updateData.category_id = String(payload.categoryId);
    if (payload.responsible !== undefined) updateData.responsible = String(payload.responsible).trim();
    if (payload.icon !== undefined) updateData.icon = String(payload.icon).trim();
    if (payload.iconImageUrl !== undefined) {
      const val = String(payload.iconImageUrl).trim();
      if (!isValidOptionalImageUrl(val)) throw new Error('ลิงก์รูปไอคอนไม่ถูกต้อง');
      updateData.icon_image_url = val;
    }
    if (payload.coverImageUrl !== undefined) {
      const val = String(payload.coverImageUrl).trim();
      if (!isValidOptionalImageUrl(val)) throw new Error('ลิงก์รูปหน้าปกไม่ถูกต้อง');
      updateData.cover_image_url = val;
    }
    if (payload.featured !== undefined) updateData.featured = Boolean(payload.featured);
    if (payload.badge !== undefined) updateData.badge = String(payload.badge).trim();
    if (payload.isPublished !== undefined) updateData.is_published = Boolean(payload.isPublished);
    if (payload.isSample !== undefined) updateData.is_sample = Boolean(payload.isSample);

    const { error } = await supabase.from('work_items').update(updateData).eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  deleteItem: async (id: string): Promise<{ data: AdminPortalData }> => {
    const { error } = await supabase.from('work_items').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  reorderItems: async (orderedIds: string[]): Promise<{ data: AdminPortalData }> => {
    await Promise.all(
      orderedIds.map((id, idx) =>
        supabase
          .from('work_items')
          .update({ sort_order: idx + 1 })
          .eq('id', id),
      ),
    );
    return { data: await api.getAdminData() };
  },

  createCategory: async (payload: Partial<Category>): Promise<{ data: AdminPortalData }> => {
    const name = String(payload.name || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!name) throw new Error('กรุณาระบุชื่อหมวดหมู่งาน');
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนหมวดหมู่ไม่ถูกต้อง');

    const { data: existing } = await supabase
      .from('categories')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1);
    const maxOrder = existing?.[0]?.sort_order ?? 0;

    const { error } = await supabase.from('categories').insert({
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      code: String(payload.code || '').trim(),
      name,
      description: String(payload.description || '').trim(),
      icon_image_url: iconImageUrl,
      sort_order: maxOrder + 1,
    });
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateCategory: async (id: string, payload: Partial<Category>): Promise<{ data: AdminPortalData }> => {
    const name = String(payload.name || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!name) throw new Error('ชื่อหมวดหมู่ต้องไม่ว่าง');
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนหมวดหมู่ไม่ถูกต้อง');
    const { error } = await supabase
      .from('categories')
      .update({
        code: String(payload.code || '').trim(),
        name,
        description: String(payload.description || '').trim(),
        icon_image_url: iconImageUrl,
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  deleteCategory: async (id: string): Promise<{ data: AdminPortalData }> => {
    const { data: cats, error: listError } = await supabase
      .from('categories')
      .select('id, sort_order')
      .order('sort_order', { ascending: true });
    if (listError) throw new Error(listError.message);
    const remaining = (cats || []).filter((c) => c.id !== id);
    if (remaining.length === 0) {
      throw new Error('ต้องมีหมวดหมู่อย่างน้อย 1 หมวดหมู่');
    }
    const fallbackId = remaining[0].id;
    const { error: reassignError } = await supabase
      .from('work_items')
      .update({ category_id: fallbackId })
      .eq('category_id', id);
    if (reassignError) throw new Error(reassignError.message);

    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  // --- Calendar Events CRUD (Admin Only) ---
  createCalendarEvent: async (payload: Partial<CalendarEvent>): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const eventDate = String(payload.eventDate || '').trim();
    const endDate = payload.endDate ? String(payload.endDate).trim() : null;
    const linkUrl = String(payload.linkUrl || '').trim();
    const imageUrl = String(payload.imageUrl || '').trim();

    if (!title) throw new Error('กรุณาระบุชื่อกิจกรรม');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) throw new Error('กรุณาเลือกวันที่กิจกรรม');
    if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) throw new Error('วันสิ้นสุดไม่ถูกต้อง');
    if (endDate && endDate < eventDate) throw new Error('วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น');
    if (linkUrl && !isValidHttpUrl(linkUrl)) throw new Error('ลิงก์เพิ่มเติมต้องขึ้นต้นด้วย https://');
    if (!isValidOptionalImageUrl(imageUrl)) throw new Error('ลิงก์รูปภาพกิจกรรมไม่ถูกต้อง');

    const { error } = await supabase.from('calendar_events').insert({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      title,
      event_date: eventDate,
      end_date: endDate || null,
      time_text: String(payload.timeText || '').trim(),
      location: String(payload.location || '').trim(),
      description: String(payload.description || '').trim(),
      link_url: linkUrl,
      image_url: imageUrl,
      color: String(payload.color || '#0058e0').trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateCalendarEvent: async (
    id: string,
    payload: Partial<CalendarEvent>,
  ): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const eventDate = String(payload.eventDate || '').trim();
    const endDate = payload.endDate ? String(payload.endDate).trim() : null;
    const linkUrl = String(payload.linkUrl || '').trim();
    const imageUrl = String(payload.imageUrl || '').trim();

    if (!title) throw new Error('กรุณาระบุชื่อกิจกรรม');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) throw new Error('กรุณาเลือกวันที่กิจกรรม');
    if (endDate && endDate < eventDate) throw new Error('วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น');
    if (linkUrl && !isValidHttpUrl(linkUrl)) throw new Error('ลิงก์เพิ่มเติมต้องขึ้นต้นด้วย https://');
    if (!isValidOptionalImageUrl(imageUrl)) throw new Error('ลิงก์รูปภาพกิจกรรมไม่ถูกต้อง');

    const { error } = await supabase
      .from('calendar_events')
      .update({
        title,
        event_date: eventDate,
        end_date: endDate || null,
        time_text: String(payload.timeText || '').trim(),
        location: String(payload.location || '').trim(),
        description: String(payload.description || '').trim(),
        link_url: linkUrl,
        image_url: imageUrl,
        color: String(payload.color || '#0058e0').trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  deleteCalendarEvent: async (id: string): Promise<{ data: AdminPortalData }> => {
    const { error } = await supabase.from('calendar_events').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  // --- Portal Units / Academic Staff / 8 Subject Groups CRUD (Admin Only) ---
  updateUnit: async (id: string, payload: Partial<PortalUnit>): Promise<{ data: AdminPortalData }> => {
    const name = String(payload.name || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!name) throw new Error('กรุณาระบุชื่อหน่วยงาน/กลุ่มสาระ');
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนไม่ถูกต้อง');

    const { error } = await supabase
      .from('portal_units')
      .update({
        name,
        short_name: String(payload.shortName || name).trim(),
        description: String(payload.description || '').trim(),
        icon_image_url: iconImageUrl,
        color: String(payload.color || '#0058e0').trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  createUnitMember: async (payload: {
    unitId: string;
    fullName: string;
    position?: string;
    photoUrl?: string;
  }): Promise<{ data: AdminPortalData }> => {
    const fullName = String(payload.fullName || '').trim();
    const photoUrl = String(payload.photoUrl || '').trim();
    if (!fullName) throw new Error('กรุณาระบุชื่อ-สกุลบุคลากร');
    if (!isValidOptionalImageUrl(photoUrl)) throw new Error('ลิงก์รูปบุคลากรไม่ถูกต้อง');

    const { data: existing } = await supabase
      .from('unit_members')
      .select('sort_order')
      .eq('unit_id', payload.unitId)
      .order('sort_order', { ascending: false })
      .limit(1);
    const maxOrder = existing?.[0]?.sort_order ?? 0;

    const { error } = await supabase.from('unit_members').insert({
      id: `mem-${crypto.randomUUID().slice(0, 8)}`,
      unit_id: payload.unitId,
      full_name: fullName,
      position: String(payload.position || '').trim(),
      photo_url: photoUrl,
      sort_order: maxOrder + 1,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateUnitMember: async (
    id: string,
    payload: { fullName: string; position?: string; photoUrl?: string },
  ): Promise<{ data: AdminPortalData }> => {
    const fullName = String(payload.fullName || '').trim();
    const photoUrl = String(payload.photoUrl || '').trim();
    if (!fullName) throw new Error('กรุณาระบุชื่อ-สกุลบุคลากร');
    if (!isValidOptionalImageUrl(photoUrl)) throw new Error('ลิงก์รูปบุคลากรไม่ถูกต้อง');

    const { error } = await supabase
      .from('unit_members')
      .update({
        full_name: fullName,
        position: String(payload.position || '').trim(),
        photo_url: photoUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  deleteUnitMember: async (id: string): Promise<{ data: AdminPortalData }> => {
    // Best-effort cleanup of linked teacher auth account before deleting the member row
    try {
      const { data: memberRow } = await supabase
        .from('unit_members')
        .select('has_login')
        .eq('id', id)
        .maybeSingle();
      if (memberRow?.has_login) {
        await supabase.functions.invoke('manage-teacher-account', {
          body: { action: 'disable_login', memberId: id },
        });
      }
    } catch {
      // Proceed to delete member row even if auth cleanup fails
    }
    const { error } = await supabase.from('unit_members').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  reorderUnitMembers: async (orderedIds: string[]): Promise<{ data: AdminPortalData }> => {
    await Promise.all(
      orderedIds.map((id, idx) =>
        supabase
          .from('unit_members')
          .update({ sort_order: idx + 1, updated_at: new Date().toISOString() })
          .eq('id', id),
      ),
    );
    return { data: await api.getAdminData() };
  },

  syncAcademicOrgChartMembers: async (
    unitId: string,
    entries: Array<{
      existingMemberId?: string;
      fullName: string;
      position: string;
      photoUrl: string;
      sortOrder: number;
    }>,
  ): Promise<{ data: AdminPortalData }> => {
    const now = new Date().toISOString();
    for (const entry of entries) {
      const fullName = String(entry.fullName || '').trim();
      const photoUrl = String(entry.photoUrl || '').trim();
      if (!fullName) continue;
      if (!isValidOptionalImageUrl(photoUrl)) {
        throw new Error(`ลิงก์รูปของ ${fullName} ไม่ถูกต้อง`);
      }

      if (entry.existingMemberId) {
        const { error } = await supabase
          .from('unit_members')
          .update({ sort_order: entry.sortOrder, updated_at: now })
          .eq('id', entry.existingMemberId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('unit_members').insert({
          id: `mem-${crypto.randomUUID().slice(0, 8)}`,
          unit_id: unitId,
          full_name: fullName,
          position: String(entry.position || '').trim(),
          photo_url: photoUrl,
          sort_order: entry.sortOrder,
          updated_at: now,
        });
        if (error) throw new Error(error.message);
      }
    }
    return { data: await api.getAdminData() };
  },

  setTeacherPin: async (memberId: string, pin: string): Promise<{ data: AdminPortalData }> => {
    const cleanPin = pin.trim();
    if (cleanPin.length < 4 || cleanPin.length > 24) {
      throw new Error('รหัสผ่านครูต้องมี 4–24 ตัวอักษร');
    }
    const { data: userCheck, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userCheck.user) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('เซสชันผู้ดูแลหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }
    const { data, error } = await supabase.functions.invoke('manage-teacher-account', {
      body: { action: 'set_pin', memberId, pin: cleanPin },
    });
    if (error || (data && typeof data === 'object' && 'error' in data && data.error)) {
      const msg =
        data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
          ? data.error
          : await extractFunctionError(error, 'ตั้งรหัสผ่านครูไม่สำเร็จ');
      throw new Error(msg);
    }
    return { data: await api.getAdminData() };
  },

  disableTeacherLogin: async (memberId: string): Promise<{ data: AdminPortalData }> => {
    const { data: userCheck, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userCheck.user) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('เซสชันผู้ดูแลหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }
    const { data, error } = await supabase.functions.invoke('manage-teacher-account', {
      body: { action: 'disable_login', memberId },
    });
    if (error || (data && typeof data === 'object' && 'error' in data && data.error)) {
      const msg =
        data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
          ? data.error
          : await extractFunctionError(error, 'ปิดสิทธิ์เข้าสู่ระบบครูไม่สำเร็จ');
      throw new Error(msg);
    }
    return { data: await api.getAdminData() };
  },

  createUnitTask: async (payload: {
    unitId: string;
    memberId?: string | null;
    title: string;
    description?: string;
    driveUrl?: string;
    iconImageUrl?: string;
  }): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (driveUrl && !isValidHttpUrl(driveUrl)) {
      throw new Error('ลิงก์เอกสารต้องขึ้นต้นด้วย https://');
    }
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนงานไม่ถูกต้อง');

    const { data: existing } = await supabase
      .from('unit_tasks')
      .select('sort_order')
      .eq('unit_id', payload.unitId)
      .order('sort_order', { ascending: false })
      .limit(1);
    const maxOrder = existing?.[0]?.sort_order ?? 0;

    const { error } = await supabase.from('unit_tasks').insert({
      id: `task-${crypto.randomUUID().slice(0, 8)}`,
      unit_id: payload.unitId,
      member_id: payload.memberId || null,
      title,
      description: String(payload.description || '').trim(),
      drive_url: driveUrl,
      icon_image_url: iconImageUrl,
      sort_order: maxOrder + 1,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateUnitTask: async (
    id: string,
    payload: {
      memberId?: string | null;
      title: string;
      description?: string;
      driveUrl?: string;
      iconImageUrl?: string;
    },
  ): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    const iconImageUrl = String(payload.iconImageUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (driveUrl && !isValidHttpUrl(driveUrl)) {
      throw new Error('ลิงก์เอกสารต้องขึ้นต้นด้วย https://');
    }
    if (!isValidOptionalImageUrl(iconImageUrl)) throw new Error('ลิงก์รูปไอคอนงานไม่ถูกต้อง');

    const { error } = await supabase
      .from('unit_tasks')
      .update({
        member_id: payload.memberId || null,
        title,
        description: String(payload.description || '').trim(),
        drive_url: driveUrl,
        icon_image_url: iconImageUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  deleteUnitTask: async (id: string): Promise<{ data: AdminPortalData }> => {
    const { error } = await supabase.from('unit_tasks').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    if (!newPassword || newPassword.length < 6) {
      throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
    }
    const { data: userData } = await supabase.auth.getUser();
    const email = userData.user?.email;
    if (!email) throw new Error('กรุณาเข้าสู่ระบบใหม่');

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง');
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) throw new Error(updateError.message);

    await supabase
      .from('portal_settings')
      .update({ is_default_password: false, updated_at: new Date().toISOString() })
      .eq('id', 1);

    return { ok: true };
  },

  exportBackup: async () => {
    const admin = await api.getAdminData();
    return {
      exportedAt: new Date().toISOString(),
      settings: admin.settings,
      categories: admin.categories,
      items: admin.items,
      calendarEvents: admin.calendarEvents,
      units: admin.units,
    };
  },

  importBackup: async (payload: unknown): Promise<{ data: AdminPortalData }> => {
    const p = payload as {
      settings?: PortalSettings;
      categories?: Category[];
      items?: WorkItem[];
      calendarEvents?: CalendarEvent[];
      units?: PortalUnit[];
    };
    if (!Array.isArray(p?.categories) || !Array.isArray(p?.items)) {
      throw new Error('รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง');
    }
    for (const item of p.items) {
      if (!item?.title || !isValidHttpUrl(item?.driveUrl)) {
        throw new Error(`พบรายการงานที่มีลิงก์ไม่ถูกต้อง: ${item?.title || 'ไม่ทราบชื่อ'}`);
      }
    }

    if (p.settings) {
      await api.updateSettings(p.settings);
    }

    const { error: catError } = await supabase.from('categories').upsert(
      p.categories.map((c, idx) => ({
        id: c.id,
        code: c.code || String(idx + 1).padStart(2, '0'),
        name: c.name,
        description: c.description || '',
        icon_image_url: c.iconImageUrl || '',
        sort_order: c.order ?? idx + 1,
      })),
    );
    if (catError) throw new Error(catError.message);

    const { error: itemError } = await supabase.from('work_items').upsert(
      p.items.map((item, idx) => ({
        id: item.id,
        code: item.code || '',
        title: item.title,
        description: item.description || '',
        category_id: item.categoryId,
        drive_url: item.driveUrl,
        responsible: item.responsible || 'กลุ่มบริหารงานวิชาการ',
        icon: item.icon || 'folder',
        icon_image_url: item.iconImageUrl || '',
        cover_image_url: item.coverImageUrl || '',
        featured: Boolean(item.featured),
        badge: item.badge || '',
        is_published: item.isPublished !== false,
        is_sample: Boolean(item.isSample),
        base_clicks: item.clicks || 0,
        sort_order: item.order ?? idx + 1,
        updated_at: new Date().toISOString(),
      })),
    );
    if (itemError) throw new Error(itemError.message);

    if (Array.isArray(p.calendarEvents) && p.calendarEvents.length > 0) {
      const { error: evtError } = await supabase.from('calendar_events').upsert(
        p.calendarEvents.map((evt) => ({
          id: evt.id,
          title: evt.title,
          event_date: evt.eventDate,
          end_date: evt.endDate || null,
          time_text: evt.timeText || '',
          location: evt.location || '',
          description: evt.description || '',
          link_url: evt.linkUrl || '',
          image_url: evt.imageUrl || '',
          color: evt.color || '#0058e0',
          updated_at: new Date().toISOString(),
        })),
      );
      if (evtError) throw new Error(evtError.message);
    }

    if (Array.isArray(p.units) && p.units.length > 0) {
      const { error: unitError } = await supabase.from('portal_units').upsert(
        p.units.map((u, idx) => ({
          id: u.id,
          unit_type: u.unitType,
          name: u.name,
          short_name: u.shortName || u.name,
          description: u.description || '',
          icon_image_url: u.iconImageUrl || '',
          color: u.color || '#0058e0',
          sort_order: u.order ?? idx + 1,
          updated_at: new Date().toISOString(),
        })),
      );
      if (unitError) throw new Error(unitError.message);

      const members = p.units.flatMap((u) =>
        (u.members || []).map((m, idx) => ({
          id: m.id,
          unit_id: u.id,
          full_name: m.fullName,
          position: m.position || '',
          photo_url: m.photoUrl || '',
          sort_order: m.order ?? idx + 1,
          updated_at: new Date().toISOString(),
        })),
      );
      if (members.length > 0) {
        const { error: memError } = await supabase.from('unit_members').upsert(members);
        if (memError) throw new Error(memError.message);
      }

      const tasks = p.units.flatMap((u) =>
        (u.tasks || []).map((t, idx) => ({
          id: t.id,
          unit_id: u.id,
          member_id: t.memberId || null,
          title: t.title,
          description: t.description || '',
          drive_url: t.driveUrl || '',
          icon_image_url: t.iconImageUrl || '',
          sort_order: t.order ?? idx + 1,
          updated_at: new Date().toISOString(),
        })),
      );
      if (tasks.length > 0) {
        const { error: taskError } = await supabase.from('unit_tasks').upsert(tasks);
        if (taskError) throw new Error(taskError.message);
      }
    }

    return { data: await api.getAdminData() };
  },

  // --- Work Submissions & Tracking (Supabase-Native for Vercel & Local Parity) ---
  getSubmissionSettings: async (): Promise<Record<string, WorkSubmissionSetting>> => {
    const [{ data: rows }, meta] = await Promise.all([
      supabase.from('unit_tasks').select('*').like('id', `${SUBCFG_ID_PREFIX}%`),
      fetchSubmissionMetaSafe(),
    ]);
    const fromSupabase = parseSubmissionSettingsFromTaskRows(
      (rows || []) as unknown as RawUnitTaskLike[],
    );
    return {
      ...meta.settings,
      ...fromSupabase,
    };
  },

  getDriveRelayConfig: async (): Promise<DriveRelayAdminConfig> => {
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch('/api/submissions/drive-relay', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          driveRelay?: DriveRelayAdminConfig;
        };
        if (body.driveRelay) return body.driveRelay;
      }
    } catch {
      // Fall through to default disabled config when running on static Vercel hosting
    }
    return {
      enabled: false,
      webAppUrl: '',
      sharedSecret: '',
      updatedAt: '',
    };
  },

  updateDriveRelayConfig: async (payload: {
    enabled: boolean;
    webAppUrl: string;
  }): Promise<DriveRelayAdminConfig> => {
    const token = await getSupabaseAccessToken();
    const res = await fetch('/api/submissions/drive-relay', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        enabled: Boolean(payload.enabled),
        webAppUrl: (payload.webAppUrl || '').trim(),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      driveRelay?: DriveRelayAdminConfig;
    };
    if (!res.ok || !body.driveRelay) {
      throw new Error(body.error || 'บันทึกการตั้งค่าตัวช่วย Google Drive ไม่สำเร็จ');
    }
    return body.driveRelay;
  },

  rotateDriveRelaySecret: async (): Promise<DriveRelayAdminConfig> => {
    const token = await getSupabaseAccessToken();
    const res = await fetch('/api/submissions/drive-relay/rotate-secret', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      driveRelay?: DriveRelayAdminConfig;
    };
    if (!res.ok || !body.driveRelay) {
      throw new Error(body.error || 'สร้างรหัสลับใหม่ไม่สำเร็จ');
    }
    return body.driveRelay;
  },

  testDriveRelay: async (payload: {
    webAppUrl: string;
    testFolderUrl?: string;
  }): Promise<{ ok: boolean; message: string; folderName?: string }> => {
    const token = await getSupabaseAccessToken();
    const res = await fetch('/api/submissions/drive-relay/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        webAppUrl: (payload.webAppUrl || '').trim(),
        testFolderUrl: (payload.testFolderUrl || '').trim(),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      message?: string;
      folderName?: string;
    };
    if (!res.ok || !body.ok) {
      throw new Error(body.error || 'ทดสอบเชื่อมต่อ Google Apps Script ไม่สำเร็จ');
    }
    return {
      ok: true,
      message: body.message || 'เชื่อมต่อ Google Drive สำเร็จ',
      folderName: body.folderName,
    };
  },

  syncSubmissionsToDrive: async (workItemId: string): Promise<{
    syncedCount: number;
    failedCount: number;
    lastError?: string;
    submissions: WorkSubmission[];
  }> => {
    const token = await getSupabaseAccessToken();
    const res = await fetch('/api/submissions/drive-relay/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ workItemId }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      syncedCount?: number;
      failedCount?: number;
      lastError?: string;
      submissions?: WorkSubmission[];
    };
    if (!res.ok) {
      throw new Error(body.error || 'ซิงก์ไฟล์เข้า Google Drive ไม่สำเร็จ');
    }
    return {
      syncedCount: body.syncedCount || 0,
      failedCount: body.failedCount || 0,
      lastError: body.lastError,
      submissions: Array.isArray(body.submissions) ? body.submissions : [],
    };
  },

  updateSubmissionSetting: async (
    workItemId: string,
    payload: { enabled: boolean; deadline?: string; note?: string; targetDriveUrl?: string },
  ): Promise<Record<string, WorkSubmissionSetting>> => {
    const cleanId = workItemId.trim();
    if (!cleanId) {
      throw new Error('ไม่พบรหัสรายการงาน');
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบผู้ดูแลใหม่อีกครั้ง');
    }

    const configTaskId = buildSubmissionConfigTaskId(cleanId);
    const [{ data: existingRow }, { data: unitRows }] = await Promise.all([
      supabase.from('unit_tasks').select('*').eq('id', configTaskId).maybeSingle(),
      supabase.from('portal_units').select('id').order('sort_order', { ascending: true }).limit(5),
    ]);

    const preferredUnitId =
      existingRow?.unit_id ||
      unitRows?.find((u) => u.id === 'unit-academic')?.id ||
      unitRows?.[0]?.id ||
      'unit-academic';

    let existingTargetDriveUrl = '';
    if (existingRow) {
      const parsed = parseSubmissionSettingsFromTaskRows([
        existingRow as unknown as RawUnitTaskLike,
      ]);
      existingTargetDriveUrl = parsed[cleanId]?.targetDriveUrl || '';
    }

    const row = serializeSubmissionSettingRow({
      workItemId: cleanId,
      unitId: preferredUnitId,
      enabled: payload.enabled,
      deadline: payload.deadline,
      note: payload.note,
      targetDriveUrl: payload.targetDriveUrl,
      existingTargetDriveUrl,
    });

    const { error: upsertErr } = await supabase.from('unit_tasks').upsert(row);
    if (upsertErr) {
      throw new Error(`ไม่สามารถบันทึกการตั้งค่าการรับส่งงานได้: ${upsertErr.message}`);
    }

    // Best-effort sync with local Express store when running in local dev environment
    try {
      const token = await getSupabaseAccessToken();
      await fetch(`/api/submissions/settings/${encodeURIComponent(cleanId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: Boolean(payload.enabled),
          deadline: (payload.deadline || '').trim(),
          note: (payload.note || '').trim(),
          ...(payload.targetDriveUrl !== undefined
            ? { targetDriveUrl: payload.targetDriveUrl.trim() }
            : {}),
        }),
      });
    } catch {
      // Ignore on static Vercel hosting
    }

    return api.getSubmissionSettings();
  },

  getMySubmissions: async (): Promise<{
    settings: Record<string, WorkSubmissionSetting>;
    submissions: WorkSubmission[];
  }> => {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }

    const [{ data: memberRow }, { data: taskRows }] = await Promise.all([
      supabase
        .from('unit_members')
        .select('id')
        .eq('auth_user_id', userData.user.id)
        .maybeSingle(),
      supabase
        .from('unit_tasks')
        .select('*')
        .or(`id.like.${SUBCFG_ID_PREFIX}%,id.like.${SUBREC_ID_PREFIX}%`),
    ]);

    const rawRows = (taskRows || []) as unknown as RawUnitTaskLike[];
    const settings = parseSubmissionSettingsFromTaskRows(rawRows);
    const allRecords = parseSubmissionRecordsFromTaskRows(rawRows);
    const myMemberId = memberRow?.id || `admin-${userData.user.id}`;
    const mySubmissions = allRecords
      .filter((rec) => rec.memberId === myMemberId || rec.memberId === memberRow?.id)
      .map(toPublicWorkSubmission);

    return {
      settings,
      submissions: mySubmissions,
    };
  },

  getAdminSubmissions: async (): Promise<{
    settings: Record<string, WorkSubmissionSetting>;
    submissions: WorkSubmission[];
  }> => {
    const { data: taskRows, error } = await supabase
      .from('unit_tasks')
      .select('*')
      .or(`id.like.${SUBCFG_ID_PREFIX}%,id.like.${SUBREC_ID_PREFIX}%`);

    if (error) {
      throw new Error(`ไม่สามารถโหลดรายงานการส่งงานได้: ${error.message}`);
    }

    const rawRows = (taskRows || []) as unknown as RawUnitTaskLike[];
    const settings = parseSubmissionSettingsFromTaskRows(rawRows);
    const submissions = parseSubmissionRecordsFromTaskRows(rawRows).map(toPublicWorkSubmission);

    return {
      settings,
      submissions,
    };
  },

  submitWork: async (payload: {
    workItemId: string;
    file?: File | null;
    externalUrl?: string;
    driveUploaded?: boolean;
    directDriveUpload?: {
      driveFileUrl: string;
      driveFolderUrl?: string;
      fileName: string;
      fileSize: number;
      mimeType?: string;
    } | null;
    note?: string;
  }): Promise<WorkSubmission> => {
    const cleanWorkItemId = (payload.workItemId || '').trim();
    if (!cleanWorkItemId) {
      throw new Error('ไม่พบรหัสรายการงานที่ต้องการส่ง');
    }

    const cleanUrl = (payload.externalUrl || '').trim();
    const directDrive = payload.directDriveUpload || null;
    const driveUploaded = Boolean(payload.driveUploaded || directDrive);
    if (cleanUrl && !isValidHttpUrl(cleanUrl)) {
      throw new Error('ลิงก์เอกสารแนบต้องขึ้นต้นด้วย https:// หรือ http://');
    }

    if (!payload.file && !directDrive && !cleanUrl && !driveUploaded) {
      throw new Error('กรุณาเลือกไฟล์งาน แนบลิงก์เอกสาร หรือยืนยันการส่งเข้าโฟลเดอร์ Google Drive');
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }

    const userId = userData.user.id;
    const [{ data: adminRow }, { data: memberRow }, { data: itemRow }, { data: unitRows }] =
      await Promise.all([
        supabase.from('portal_admins').select('user_id').eq('user_id', userId).maybeSingle(),
        supabase
          .from('unit_members')
          .select('id, full_name, unit_id, position')
          .eq('auth_user_id', userId)
          .maybeSingle(),
        supabase
          .from('work_items')
          .select('id, code, title')
          .eq('id', cleanWorkItemId)
          .maybeSingle(),
        supabase.from('portal_units').select('id, name, short_name'),
      ]);

    if (!adminRow && !memberRow) {
      throw new Error('บัญชีนี้ไม่มีสิทธิ์ส่งงานในระบบ');
    }
    if (!itemRow) {
      throw new Error('ไม่พบรายการงานที่ต้องการส่ง');
    }

    const unitMap = new Map(
      (unitRows || []).map((u) => [u.id, u.short_name || u.name || '']),
    );
    const fallbackUnitId =
      unitRows?.find((u) => u.id === 'unit-academic')?.id ||
      unitRows?.[0]?.id ||
      'unit-academic';

    const effectiveUnitId = memberRow?.unit_id || fallbackUnitId;
    const effectiveMemberId = memberRow?.id || '';
    const teacherName = memberRow?.full_name || 'ผู้ดูแลระบบ';
    const unitName = unitMap.get(effectiveUnitId) || 'กลุ่มบริหารงานวิชาการ';
    const position = memberRow?.position || '';

    const subId = `${SUBREC_ID_PREFIX}${crypto.randomUUID().slice(0, 12)}`;
    let fileName = directDrive?.fileName || '';
    let fileSize = directDrive?.fileSize || 0;
    let mimeType = directDrive?.mimeType || '';
    let storagePath = '';
    let storagePublicUrl = '';
    let inlineBase64 = '';

    // When a file is selected and was NOT already uploaded directly to Google Drive,
    // store it in Supabase Storage (`portal-media`) under the caller's authorized prefix.
    if (payload.file && !directDrive) {
      if (payload.file.size > 15 * 1024 * 1024) {
        throw new Error(
          'ขนาดไฟล์ต้องไม่เกิน 15 MB (หรือเข้าสู่ระบบ Google Drive เพื่อส่งไฟล์ขนาดใหญ่ถึง 50 MB)',
        );
      }
      fileName = payload.file.name;
      fileSize = payload.file.size;
      mimeType = payload.file.type || 'application/octet-stream';

      const extMatch = /\.([a-z0-9]{1,8})$/i.exec(fileName);
      const safeExt = extMatch ? extMatch[1].toLowerCase() : 'bin';
      const candidatePath = adminRow
        ? `submissions/${subId}.${safeExt}`
        : `teachers/${userId}/submissions/${subId}.${safeExt}`;

      let uploadRes = await supabase.storage
        .from('portal-media')
        .upload(candidatePath, payload.file, {
          upsert: true,
          contentType: mimeType,
        });

      // If bucket restricts MIME types to image/*, store raw bytes with image/png content-type
      if (uploadRes.error) {
        uploadRes = await supabase.storage
          .from('portal-media')
          .upload(candidatePath, payload.file, {
            upsert: true,
            contentType: 'image/png',
          });
      }

      if (!uploadRes.error) {
        storagePath = candidatePath;
        const { data: pubData } = supabase.storage
          .from('portal-media')
          .getPublicUrl(candidatePath);
        storagePublicUrl = pubData.publicUrl;
      } else if (payload.file.size <= 4 * 1024 * 1024) {
        inlineBase64 = await fileToBase64(payload.file);
      } else {
        throw new Error(
          `อัปโหลดไฟล์งานไม่สำเร็จ (${uploadRes.error.message}) กรุณาเข้าสู่ระบบ Google Drive ด้านบนเพื่อส่งไฟล์เข้าโฟลเดอร์ Drive โดยตรง`,
        );
      }
    }

    const { row, record } = serializeSubmissionRecordRow({
      id: subId,
      workItemId: itemRow.id,
      workItemTitle: itemRow.title,
      workItemCode: itemRow.code || '',
      memberId: effectiveMemberId,
      teacherName,
      unitId: effectiveUnitId,
      unitName,
      position,
      fileName,
      fileSize,
      mimeType,
      storagePath,
      storagePublicUrl,
      inlineBase64,
      externalUrl: cleanUrl,
      driveUploaded,
      driveFileUrl: directDrive?.driveFileUrl || '',
      driveFolderUrl: directDrive?.driveFolderUrl || '',
      note: payload.note,
    });

    const { error: insertErr } = await supabase.from('unit_tasks').insert(row);
    if (insertErr) {
      throw new Error(`ส่งงานไม่สำเร็จ: ${insertErr.message}`);
    }

    return toPublicWorkSubmission(record);
  },

  attachSubmissionDriveLink: async (
    submissionId: string,
    payload: { driveFileUrl: string; driveFolderUrl?: string },
  ): Promise<WorkSubmission> => {
    const cleanId = submissionId.trim();
    const { data: row, error } = await supabase
      .from('unit_tasks')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (error || !row) {
      throw new Error('ไม่พบรายการส่งงานที่ต้องการอัปเดตลิงก์ Google Drive');
    }

    const parsedList = parseSubmissionRecordsFromTaskRows([row as unknown as RawUnitTaskLike]);
    const existing = parsedList[0];
    if (!existing) {
      throw new Error('ข้อมูลรายการส่งงานไม่สมบูรณ์');
    }

    const updatedRecord: StoredSubmissionPayload = {
      ...existing,
      driveUploaded: true,
      driveFileUrl: payload.driveFileUrl.trim(),
      driveFolderUrl: (payload.driveFolderUrl || '').trim() || existing.driveFolderUrl,
    };

    const { error: updateErr } = await supabase
      .from('unit_tasks')
      .update({
        description: JSON.stringify(updatedRecord),
        drive_url: updatedRecord.driveFileUrl || row.drive_url || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', cleanId);

    if (updateErr) {
      throw new Error(`ไม่สามารถบันทึกลิงก์ Google Drive ของไฟล์งานนี้ได้: ${updateErr.message}`);
    }

    return toPublicWorkSubmission(updatedRecord);
  },

  fetchSubmissionFileBlob: async (submissionId: string): Promise<Blob> => {
    const cleanId = submissionId.trim();
    const { data: row } = await supabase
      .from('unit_tasks')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (row) {
      const parsed = parseSubmissionRecordsFromTaskRows([row as unknown as RawUnitTaskLike])[0];
      if (parsed) {
        const targetMime = parsed.mimeType || 'application/octet-stream';
        if (parsed.storagePath) {
          const { data: downloaded } = await supabase.storage
            .from('portal-media')
            .download(parsed.storagePath);
          if (downloaded) {
            const ab = await downloaded.arrayBuffer();
            return new Blob([ab], { type: targetMime });
          }
        }
        if (parsed.storagePublicUrl) {
          const res = await fetch(parsed.storagePublicUrl);
          if (res.ok) {
            const ab = await res.arrayBuffer();
            return new Blob([ab], { type: targetMime });
          }
        }
        if (parsed.inlineBase64) {
          const bin = atob(parsed.inlineBase64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
          }
          return new Blob([bytes], { type: targetMime });
        }
      }
    }

    throw new Error('ไม่พบไฟล์งานในระบบ (ไฟล์อาจถูกส่งเข้าโฟลเดอร์ Google Drive โดยตรงแล้ว)');
  },

  deleteSubmission: async (submissionId: string): Promise<void> => {
    const cleanId = submissionId.trim();
    const { data: row } = await supabase
      .from('unit_tasks')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (row) {
      const parsed = parseSubmissionRecordsFromTaskRows([row as unknown as RawUnitTaskLike])[0];
      if (parsed?.storagePath) {
        await supabase.storage
          .from('portal-media')
          .remove([parsed.storagePath])
          .catch(() => undefined);
      }
    }

    const { error } = await supabase.from('unit_tasks').delete().eq('id', cleanId);
    if (error) {
      throw new Error(`ลบรายการส่งงานไม่สำเร็จ: ${error.message}`);
    }
  },

  downloadSubmissionFile: async (
    submissionId: string,
    fallbackFileName = 'submission',
  ): Promise<void> => {
    const blob = await api.fetchSubmissionFileBlob(submissionId);
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fallbackFileName || 'submission';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  },

  downloadSubmissionZip: async (
    workItemId: string,
    workItemTitle = 'submissions',
  ): Promise<void> => {
    const { data: taskRows, error } = await supabase
      .from('unit_tasks')
      .select('*')
      .like('id', `${SUBREC_ID_PREFIX}%`);

    if (error) {
      throw new Error(`ไม่สามารถดึงรายการไฟล์เพื่อรวม ZIP ได้: ${error.message}`);
    }

    const records = parseSubmissionRecordsFromTaskRows(
      (taskRows || []) as unknown as RawUnitTaskLike[],
    ).filter((rec) => rec.workItemId === workItemId && rec.hasFile);

    if (records.length === 0) {
      throw new Error('ยังไม่มีไฟล์ที่อัปโหลดเก็บไว้ในระบบสำหรับรายการงานนี้');
    }

    const zipEntries: Array<{ path: string; data: Uint8Array; mtime?: Date }> = [];
    for (const rec of records) {
      try {
        const blob = await api.fetchSubmissionFileBlob(rec.id);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const entryPath = `${rec.folderPath}/${rec.fileName || rec.id}`;
        zipEntries.push({
          path: entryPath,
          data: bytes,
          mtime: rec.submittedAt ? new Date(rec.submittedAt) : new Date(),
        });
      } catch {
        // Skip files that exist only on external Google Drive
      }
    }

    if (zipEntries.length === 0) {
      throw new Error('ไฟล์ทั้งหมดถูกส่งเข้าโฟลเดอร์ Google Drive โดยตรงแล้ว (เปิดดูได้จากปุ่มเปิดใน Drive)');
    }

    const zipBytes = buildClientZipBytes(zipEntries);
    const zipBlob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
    const blobUrl = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = blobUrl;
    const safeTitle = workItemTitle.replace(/[\\/:*?"<>|]+/g, ' ').trim() || workItemId;
    link.download = `${safeTitle}-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  },
};
