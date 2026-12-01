import type {
  AdminPortalData,
  Category,
  PortalSettings,
  PublicPortalData,
  WorkItem,
} from '../types';
import { supabase } from './supabase';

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
  is_default_password: boolean;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  code: string;
  name: string;
  description: string;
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
  featured: boolean;
  badge: string;
  is_published: boolean;
  is_sample: boolean;
  base_clicks: number;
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
  };
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    order: row.sort_order,
  };
}

function mapWorkItem(row: WorkItemRow, clickExtras = 0): WorkItem {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    driveUrl: row.drive_url,
    responsible: row.responsible,
    icon: row.icon,
    featured: row.featured,
    badge: row.badge,
    isPublished: row.is_published,
    isSample: row.is_sample,
    clicks: (row.base_clicks || 0) + clickExtras,
    order: row.sort_order,
    updatedAt: row.updated_at,
  };
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatUsername(email?: string | null): string {
  if (!email) return 'admin';
  return email.endsWith('@worakhun.local') ? email.replace('@worakhun.local', '') : email;
}

export const api = {
  getPortal: async (): Promise<PublicPortalData> => {
    const [settingsRes, categoriesRes, itemsRes] = await Promise.all([
      supabase.from('portal_settings').select('*').eq('id', 1).single(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('work_items')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true }),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);

    const settingsRow = settingsRes.data as SettingsRow;
    const itemRows = (itemsRes.data || []) as WorkItemRow[];
    const latestUpdate = [settingsRow.updated_at, ...itemRows.map((i) => i.updated_at)]
      .filter(Boolean)
      .sort()
      .pop() || settingsRow.updated_at;

    return {
      settings: mapSettings(settingsRow),
      categories: ((categoriesRes.data || []) as CategoryRow[]).map(mapCategory),
      items: itemRows.map((row) => mapWorkItem(row, 0)),
      updatedAt: latestUpdate,
    };
  },

  trackClick: (id: string) => {
    void supabase
      .from('work_item_clicks')
      .insert({ item_id: id })
      .then(() => undefined, () => undefined);
  },

  getAuthStatus: async () => {
    const [{ data: sessionData }, settingsRes] = await Promise.all([
      supabase.auth.getSession(),
      supabase.from('portal_settings').select('is_default_password').eq('id', 1).single(),
    ]);

    const user = sessionData.session?.user;
    let isAdmin = false;
    if (user) {
      const { data: adminRow } = await supabase
        .from('portal_admins')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();
      isAdmin = Boolean(adminRow);
    }

    return {
      authenticated: isAdmin,
      username: isAdmin ? formatUsername(user?.email) : null,
      isDefaultPassword: Boolean(settingsRes.data?.is_default_password),
    };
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
      await supabase.auth.signOut();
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
    void supabase.auth.signOut();
  },

  getAdminData: async (): Promise<AdminPortalData> => {
    const [{ data: userData }, settingsRes, categoriesRes, itemsRes, clicksRes] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('portal_settings').select('*').eq('id', 1).single(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('work_items').select('*').order('sort_order', { ascending: true }),
      supabase.from('work_item_clicks').select('item_id'),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);

    const clickCounts = new Map<string, number>();
    for (const row of (clicksRes.data || []) as { item_id: string }[]) {
      clickCounts.set(row.item_id, (clickCounts.get(row.item_id) || 0) + 1);
    }

    const settingsRow = settingsRes.data as SettingsRow;
    const itemRows = (itemsRes.data || []) as WorkItemRow[];
    const latestUpdate = [settingsRow.updated_at, ...itemRows.map((i) => i.updated_at)]
      .filter(Boolean)
      .sort()
      .pop() || settingsRow.updated_at;

    return {
      settings: mapSettings(settingsRow),
      categories: ((categoriesRes.data || []) as CategoryRow[]).map(mapCategory),
      items: itemRows.map((row) => mapWorkItem(row, clickCounts.get(row.id) || 0)),
      authInfo: {
        username: formatUsername(userData.user?.email),
        isDefaultPassword: Boolean(settingsRow.is_default_password),
      },
      updatedAt: latestUpdate,
    };
  },

  updateSettings: async (settings: PortalSettings): Promise<AdminPortalData> => {
    const logoUrl = String(settings.logoUrl || '').trim();
    const isLocalAsset = logoUrl.startsWith('/') && !logoUrl.startsWith('//');
    if (logoUrl && !isLocalAsset && !isValidHttpUrl(logoUrl)) {
      throw new Error('ลิงก์รูปตราสัญลักษณ์ต้องเป็นพาธภายใน (เช่น /school-logo.png) หรือ URL ที่ขึ้นต้นด้วย https://');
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
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    return api.getAdminData();
  },

  createItem: async (payload: Partial<WorkItem>): Promise<{ data: AdminPortalData }> => {
    const title = String(payload.title || '').trim();
    const driveUrl = String(payload.driveUrl || '').trim();
    if (!title) throw new Error('กรุณาระบุชื่องาน');
    if (!isValidHttpUrl(driveUrl)) {
      throw new Error('กรุณาระบุลิงก์ Google Drive ที่ถูกต้อง (ขึ้นต้นด้วย https://)');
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
    if (!name) throw new Error('กรุณาระบุชื่อหมวดหมู่งาน');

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
      sort_order: maxOrder + 1,
    });
    if (error) throw new Error(error.message);
    return { data: await api.getAdminData() };
  },

  updateCategory: async (id: string, payload: Partial<Category>): Promise<{ data: AdminPortalData }> => {
    const name = String(payload.name || '').trim();
    if (!name) throw new Error('ชื่อหมวดหมู่ต้องไม่ว่าง');
    const { error } = await supabase
      .from('categories')
      .update({
        code: String(payload.code || '').trim(),
        name,
        description: String(payload.description || '').trim(),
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
    };
  },

  importBackup: async (payload: unknown): Promise<{ data: AdminPortalData }> => {
    const p = payload as {
      settings?: PortalSettings;
      categories?: Category[];
      items?: WorkItem[];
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

    return { data: await api.getAdminData() };
  },
};
