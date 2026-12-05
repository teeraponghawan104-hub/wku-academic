import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  ensureDataFile,
  readData,
  writeDataAtomic,
  sanitizePublicPayload,
  sanitizeAdminPayload,
} from './store.js';
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  isValidHttpUrl,
} from './auth.js';

import {
  ensureSubmissionsStorage,
  readSubmissionsData,
  writeSubmissionsDataAtomic,
  sanitizeFolderSegment,
  saveSubmissionFile,
  deleteSubmissionFile,
  resolveSafeSubmissionFilePath,
  getSafeMimeTypeForExtension,
  extractGoogleDriveFolderId,
  isValidAppsScriptExecUrl,
  toPublicSubmissionRecord,
  MAX_SUBMISSION_FILE_BYTES,
} from './submissionsStore.js';
import { testDriveRelay, uploadFileViaDriveRelay } from './driveRelay.js';
import { buildZipBuffer } from './zipBuilder.js';
import { verifySupabaseCaller, fetchSupabaseWorkItem } from './supabaseAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

ensureDataFile();
ensureSubmissionsStorage();

const app = express();
const ALLOWED_DEV_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_DEV_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      const allowedHost = (process.env.APP_ORIGIN || '').trim();
      if (allowedHost && origin === allowedHost) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  }),
);
app.use((req, res, next) => {
  if (req.path === '/api/submissions' && req.method === 'POST') {
    return express.json({ limit: '24mb' })(req, res, next);
  }
  return express.json({ limit: '2mb' })(req, res, next);
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบผู้ดูแลก่อนดำเนินการ' });
  }
  req.admin = payload;
  next();
}

// ---------- Public API ----------
app.get('/api/portal', (_req, res) => {
  const data = readData();
  res.json(sanitizePublicPayload(data));
});

app.post('/api/items/:id/click', (req, res) => {
  const data = readData();
  const item = data.items.find((entry) => entry.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'ไม่พบรายการงานที่ระบุ' });
  }
  item.clicks = (item.clicks || 0) + 1;
  writeDataAtomic(data);
  res.json({ id: item.id, clicks: item.clicks });
});

// ---------- Auth API ----------
app.get('/api/auth/status', (req, res) => {
  const data = readData();
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifySessionToken(token);
  res.json({
    authenticated: Boolean(payload),
    username: payload?.sub || null,
    isDefaultPassword: Boolean(data.auth.isDefaultPassword),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const data = readData();
  const cleanUser = String(username || '').trim();
  const cleanPass = String(password || '');

  if (
    cleanUser !== data.auth.username ||
    !verifyPassword(cleanPass, data.auth.passwordSalt, data.auth.passwordHash)
  ) {
    return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
  }

  const token = createSessionToken(cleanUser);
  res.json({
    token,
    username: cleanUser,
    isDefaultPassword: Boolean(data.auth.isDefaultPassword),
  });
});

app.post('/api/admin/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const data = readData();
  if (!verifyPassword(String(currentPassword || ''), data.auth.passwordSalt, data.auth.passwordHash)) {
    return res.status(400).json({ error: 'รหัสผ่านเดิมไม่ถูกต้อง' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
  }
  const { hash, salt } = hashPassword(String(newPassword));
  data.auth.passwordHash = hash;
  data.auth.passwordSalt = salt;
  data.auth.isDefaultPassword = false;
  writeDataAtomic(data);
  res.json({ ok: true });
});

// ---------- Admin Data API ----------
app.get('/api/admin/data', requireAuth, (_req, res) => {
  const data = readData();
  res.json(sanitizeAdminPayload(data));
});

app.put('/api/admin/settings', requireAuth, (req, res) => {
  const data = readData();
  const body = req.body || {};
  const logoUrl = String(body.logoUrl ?? data.settings.logoUrl ?? '').trim();
  const isLocalAsset = logoUrl.startsWith('/') && !logoUrl.startsWith('//');
  if (logoUrl && !isLocalAsset && !isValidHttpUrl(logoUrl)) {
    return res.status(400).json({ error: 'ลิงก์รูปตราสัญลักษณ์ต้องเป็นพาธภายใน (เช่น /school-logo.png) หรือ URL ที่ขึ้นต้นด้วย http:// หรือ https://' });
  }

  data.settings = {
    schoolName: String(body.schoolName ?? data.settings.schoolName).trim() || data.settings.schoolName,
    schoolShortName: String(body.schoolShortName ?? data.settings.schoolShortName).trim() || 'ว.ค.อ.',
    departmentName: String(body.departmentName ?? data.settings.departmentName).trim() || data.settings.departmentName,
    departmentEn: String(body.departmentEn ?? data.settings.departmentEn).trim() || 'ACADEMIC AFFAIRS DIVISION',
    affiliation: String(body.affiliation ?? data.settings.affiliation).trim(),
    address: String(body.address ?? data.settings.address).trim(),
    foundedYear: String(body.foundedYear ?? data.settings.foundedYear).trim(),
    academicYear: String(body.academicYear ?? data.settings.academicYear).trim(),
    heroTitle: String(body.heroTitle ?? data.settings.heroTitle).trim() || data.settings.heroTitle,
    heroSubtitle: String(body.heroSubtitle ?? data.settings.heroSubtitle).trim(),
    announcementEnabled: Boolean(body.announcementEnabled),
    announcementLabel: String(body.announcementLabel ?? data.settings.announcementLabel).trim() || 'ประกาศวิชาการ',
    announcementText: String(body.announcementText ?? data.settings.announcementText).trim(),
    logoUrl,
  };

  const saved = writeDataAtomic(data);
  res.json(sanitizeAdminPayload(saved));
});

// ---------- Work Items CRUD ----------
app.post('/api/admin/items', requireAuth, (req, res) => {
  const data = readData();
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const driveUrl = String(body.driveUrl || '').trim();

  if (!title) {
    return res.status(400).json({ error: 'กรุณาระบุชื่องาน' });
  }
  if (!isValidHttpUrl(driveUrl)) {
    return res.status(400).json({ error: 'กรุณาระบุลิงก์ Google Drive หรือ URL ที่ถูกต้อง (ขึ้นต้นด้วย https://)' });
  }

  const maxOrder = data.items.reduce((max, item) => Math.max(max, item.order || 0), 0);
  const nextNumber = String(data.items.length + 1).padStart(2, '0');
  const categoryExists = data.categories.some((cat) => cat.id === body.categoryId);
  const categoryId = categoryExists ? body.categoryId : data.categories[0]?.id || 'cat-curriculum';

  const newItem = {
    id: `item-${crypto.randomUUID().slice(0, 8)}`,
    code: String(body.code || `AC-${nextNumber}`).trim(),
    title,
    description: String(body.description || '').trim(),
    categoryId,
    driveUrl,
    responsible: String(body.responsible || 'กลุ่มบริหารงานวิชาการ').trim(),
    icon: String(body.icon || 'folder').trim(),
    featured: Boolean(body.featured),
    badge: String(body.badge || '').trim(),
    isPublished: body.isPublished !== false,
    isSample: false,
    clicks: 0,
    order: maxOrder + 1,
    updatedAt: new Date().toISOString(),
  };

  data.items.push(newItem);
  const saved = writeDataAtomic(data);
  res.status(201).json({ item: newItem, data: sanitizeAdminPayload(saved) });
});

app.put('/api/admin/items/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.items.findIndex((entry) => entry.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ไม่พบรายการงานที่ต้องการแก้ไข' });
  }

  const existing = data.items[idx];
  const body = req.body || {};
  const title = body.title !== undefined ? String(body.title).trim() : existing.title;
  const driveUrl = body.driveUrl !== undefined ? String(body.driveUrl).trim() : existing.driveUrl;

  if (!title) {
    return res.status(400).json({ error: 'ชื่องานต้องไม่ว่าง' });
  }
  if (!isValidHttpUrl(driveUrl)) {
    return res.status(400).json({ error: 'ลิงก์ Google Drive ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)' });
  }

  const isUrlChanged = driveUrl !== existing.driveUrl;

  data.items[idx] = {
    ...existing,
    code: body.code !== undefined ? String(body.code).trim() : existing.code,
    title,
    description: body.description !== undefined ? String(body.description).trim() : existing.description,
    categoryId: body.categoryId !== undefined ? String(body.categoryId) : existing.categoryId,
    driveUrl,
    responsible: body.responsible !== undefined ? String(body.responsible).trim() : existing.responsible,
    icon: body.icon !== undefined ? String(body.icon).trim() : existing.icon,
    featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
    badge: body.badge !== undefined ? String(body.badge).trim() : existing.badge,
    isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : existing.isPublished,
    isSample: isUrlChanged ? false : Boolean(body.isSample ?? existing.isSample),
    updatedAt: new Date().toISOString(),
  };

  const saved = writeDataAtomic(data);
  res.json({ item: data.items[idx], data: sanitizeAdminPayload(saved) });
});

app.delete('/api/admin/items/:id', requireAuth, (req, res) => {
  const data = readData();
  const before = data.items.length;
  data.items = data.items.filter((entry) => entry.id !== req.params.id);
  if (data.items.length === before) {
    return res.status(404).json({ error: 'ไม่พบรายการงานที่ต้องการลบ' });
  }
  // Re-index order cleanly
  data.items
    .sort((a, b) => a.order - b.order)
    .forEach((item, index) => {
      item.order = index + 1;
    });

  const saved = writeDataAtomic(data);
  res.json({ data: sanitizeAdminPayload(saved) });
});

app.post('/api/admin/items/reorder', requireAuth, (req, res) => {
  const { orderedIds } = req.body || {};
  if (!Array.isArray(orderedIds)) {
    return res.status(400).json({ error: 'ข้อมูลลำดับไม่ถูกต้อง' });
  }
  const data = readData();
  const orderMap = new Map(orderedIds.map((id, i) => [id, i + 1]));
  data.items.forEach((item) => {
    if (orderMap.has(item.id)) {
      item.order = orderMap.get(item.id);
    }
  });
  const saved = writeDataAtomic(data);
  res.json({ data: sanitizeAdminPayload(saved) });
});

// ---------- Categories CRUD ----------
app.post('/api/admin/categories', requireAuth, (req, res) => {
  const data = readData();
  const body = req.body || {};
  const name = String(body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'กรุณาระบุชื่อหมวดหมู่งาน' });
  }
  const maxOrder = data.categories.reduce((max, cat) => Math.max(max, cat.order || 0), 0);
  const newCat = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    code: String(body.code || String(data.categories.length + 1).padStart(2, '0')).trim(),
    name,
    description: String(body.description || '').trim(),
    order: maxOrder + 1,
  };
  data.categories.push(newCat);
  const saved = writeDataAtomic(data);
  res.status(201).json({ category: newCat, data: sanitizeAdminPayload(saved) });
});

app.put('/api/admin/categories/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข' });
  }
  const body = req.body || {};
  const name = String(body.name ?? data.categories[idx].name).trim();
  if (!name) {
    return res.status(400).json({ error: 'ชื่อหมวดหมู่ต้องไม่ว่าง' });
  }
  data.categories[idx] = {
    ...data.categories[idx],
    code: String(body.code ?? data.categories[idx].code).trim(),
    name,
    description: String(body.description ?? data.categories[idx].description).trim(),
  };
  const saved = writeDataAtomic(data);
  res.json({ data: sanitizeAdminPayload(saved) });
});

app.delete('/api/admin/categories/:id', requireAuth, (req, res) => {
  const data = readData();
  if (data.categories.length <= 1) {
    return res.status(400).json({ error: 'ต้องมีหมวดหมู่อย่างน้อย 1 หมวดหมู่' });
  }
  const remaining = data.categories.filter((c) => c.id !== req.params.id);
  if (remaining.length === data.categories.length) {
    return res.status(404).json({ error: 'ไม่พบหมวดหมู่ที่ต้องการลบ' });
  }
  const fallbackId = remaining.sort((a, b) => a.order - b.order)[0].id;
  data.categories = remaining;
  data.items.forEach((item) => {
    if (item.categoryId === req.params.id) {
      item.categoryId = fallbackId;
    }
  });
  const saved = writeDataAtomic(data);
  res.json({ data: sanitizeAdminPayload(saved) });
});

// ---------- Backup & Restore ----------
app.get('/api/admin/export', requireAuth, (_req, res) => {
  const data = readData();
  res.json({
    exportedAt: new Date().toISOString(),
    settings: data.settings,
    categories: data.categories,
    items: data.items,
  });
});

app.post('/api/admin/import', requireAuth, (req, res) => {
  const payload = req.body || {};
  if (!Array.isArray(payload.categories) || !Array.isArray(payload.items)) {
    return res.status(400).json({ error: 'รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง' });
  }
  for (const item of payload.items) {
    if (!item?.title || !isValidHttpUrl(item?.driveUrl)) {
      return res.status(400).json({ error: `พบรายการงานที่มีลิงก์ไม่ถูกต้อง: ${item?.title || 'ไม่ทราบชื่อ'}` });
    }
  }
  const data = readData();
  if (payload.settings && typeof payload.settings === 'object') {
    data.settings = { ...data.settings, ...payload.settings };
  }
  data.categories = payload.categories;
  data.items = payload.items;
  const saved = writeDataAtomic(data);
  res.json({ data: sanitizeAdminPayload(saved) });
});

// ---------- Work Submissions & Tracking API (Supabase-Verified Auth) ----------
const MAX_ZIP_EXPORT_BYTES = 150 * 1024 * 1024; // 150 MB guard for ZIP bundling

app.get('/api/submissions/settings', (_req, res) => {
  const data = readSubmissionsData();
  res.json({
    settings: data.settings,
    driveRelayActive: Boolean(data.driveRelay?.enabled && data.driveRelay?.webAppUrl),
    updatedAt: data.updatedAt,
  });
});

app.get('/api/submissions/drive-relay', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถตั้งค่า Google Drive ได้' });
  }

  const data = readSubmissionsData();
  return res.json({
    driveRelay: {
      enabled: Boolean(data.driveRelay?.enabled),
      webAppUrl: data.driveRelay?.webAppUrl || '',
      sharedSecret: data.driveRelay?.sharedSecret || '',
      updatedAt: data.driveRelay?.updatedAt || data.updatedAt,
    },
  });
});

app.put('/api/submissions/drive-relay', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถตั้งค่า Google Drive ได้' });
  }

  const body = req.body || {};
  const enabled = Boolean(body.enabled);
  const webAppUrl = String(body.webAppUrl || '').trim();

  if (webAppUrl && !isValidAppsScriptExecUrl(webAppUrl)) {
    return res.status(400).json({
      error: 'ลิงก์เว็บแอปต้องมาจาก https://script.google.com/macros/s/.../exec เท่านั้น',
    });
  }
  if (enabled && !webAppUrl) {
    return res.status(400).json({
      error: 'กรุณาวางลิงก์เว็บแอป Google Apps Script ก่อนเปิดใช้งาน',
    });
  }

  const data = readSubmissionsData();
  data.driveRelay = {
    enabled,
    webAppUrl,
    sharedSecret: data.driveRelay?.sharedSecret || crypto.randomBytes(16).toString('hex'),
    updatedAt: new Date().toISOString(),
  };
  const saved = writeSubmissionsDataAtomic(data);

  return res.json({
    driveRelay: saved.driveRelay,
  });
});

app.post('/api/submissions/drive-relay/rotate-secret', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถสร้างรหัสลับใหม่ได้' });
  }

  const data = readSubmissionsData();
  data.driveRelay = {
    ...data.driveRelay,
    sharedSecret: crypto.randomBytes(16).toString('hex'),
    updatedAt: new Date().toISOString(),
  };
  const saved = writeSubmissionsDataAtomic(data);
  return res.json({ driveRelay: saved.driveRelay });
});

app.post('/api/submissions/drive-relay/test', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถทดสอบการเชื่อมต่อได้' });
  }

  const data = readSubmissionsData();
  const body = req.body || {};
  const candidateUrl = String(body.webAppUrl ?? data.driveRelay?.webAppUrl ?? '').trim();
  const testFolderUrl = String(body.testFolderUrl || '').trim();

  if (!isValidAppsScriptExecUrl(candidateUrl)) {
    return res.status(400).json({
      error: 'กรุณาวางลิงก์เว็บแอป Google Apps Script ที่ลงท้ายด้วย /exec ก่อนทดสอบ',
    });
  }

  let targetFolderId = '';
  if (testFolderUrl) {
    targetFolderId = extractGoogleDriveFolderId(testFolderUrl);
    if (!targetFolderId) {
      return res.status(400).json({
        error: 'ลิงก์โฟลเดอร์ Google Drive ทดสอบไม่ถูกต้อง (ตัวอย่าง: https://drive.google.com/drive/folders/...)',
      });
    }
  }

  try {
    const result = await testDriveRelay({
      webAppUrl: candidateUrl,
      sharedSecret: data.driveRelay.sharedSecret,
      targetFolderId,
    });
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Apps Script ได้',
    });
  }
});

app.post('/api/submissions/drive-relay/sync', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถซิงก์ไฟล์เข้า Google Drive ได้' });
  }

  const workItemId = String(req.body?.workItemId || '').trim();
  if (!workItemId || workItemId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(workItemId)) {
    return res.status(400).json({ error: 'รหัสรายการงานไม่ถูกต้อง' });
  }

  const data = readSubmissionsData();
  if (!data.driveRelay?.enabled || !data.driveRelay?.webAppUrl) {
    return res.status(400).json({
      error: 'กรุณาเปิดใช้งานและบันทึกตัวช่วย Google Apps Script ก่อนซิงก์ไฟล์เข้า Drive',
    });
  }

  const itemSetting = data.settings[workItemId] || {};
  const workItemMeta = await fetchSupabaseWorkItem(caller.token, workItemId);
  const effectiveDriveUrl = (itemSetting.targetDriveUrl || workItemMeta?.driveUrl || '').trim();
  const targetFolderId = extractGoogleDriveFolderId(effectiveDriveUrl);
  if (!targetFolderId) {
    return res.status(400).json({
      error: 'รายการงานนี้ยังไม่มีลิงก์โฟลเดอร์ Google Drive ปลายทาง',
    });
  }

  const pendingSubs = data.submissions.filter(
    (entry) => entry.workItemId === workItemId && Boolean(entry.storedRelPath) && !entry.driveFileUrl,
  );
  if (pendingSubs.length === 0) {
    return res.json({
      syncedCount: 0,
      failedCount: 0,
      submissions: data.submissions
        .slice()
        .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
        .map(toPublicSubmissionRecord),
    });
  }

  let syncedCount = 0;
  let failedCount = 0;
  let lastError = '';

  for (const sub of pendingSubs) {
    let absPath;
    try {
      absPath = resolveSafeSubmissionFilePath(sub.storedRelPath);
    } catch {
      failedCount++;
      continue;
    }
    if (!fs.existsSync(absPath)) {
      failedCount++;
      continue;
    }

    try {
      const buffer = fs.readFileSync(absPath);
      const ext = path.extname(sub.fileName || absPath).toLowerCase();
      const driveRes = await uploadFileViaDriveRelay({
        webAppUrl: data.driveRelay.webAppUrl,
        sharedSecret: data.driveRelay.sharedSecret,
        targetFolderId,
        workItemTitle: sub.workItemTitle || workItemMeta?.title || 'งานวิชาการ',
        teacherName: sub.teacherName || 'ครูผู้ส่งงาน',
        fileName: sub.fileName || path.basename(absPath),
        mimeType: getSafeMimeTypeForExtension(ext),
        contentBase64: buffer.toString('base64'),
        note: sub.note || '',
      });
      sub.driveFileUrl = driveRes.driveFileUrl;
      sub.driveFolderUrl = driveRes.driveFolderUrl || effectiveDriveUrl;
      sub.storageMode = 'google_drive';
      syncedCount++;
    } catch (err) {
      failedCount++;
      lastError = err instanceof Error ? err.message : 'ส่งไฟล์เข้า Google Drive ไม่สำเร็จ';
    }
  }

  const saved = writeSubmissionsDataAtomic(data);
  if (syncedCount === 0 && failedCount > 0) {
    return res.status(502).json({
      error: lastError || 'ไม่สามารถซิงก์ไฟล์เข้า Google Drive ได้',
    });
  }

  return res.json({
    syncedCount,
    failedCount,
    lastError,
    submissions: saved.submissions
      .slice()
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
      .map(toPublicSubmissionRecord),
  });
});

app.put('/api/submissions/settings/:itemId', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถตั้งค่าการรับส่งงานได้' });
  }

  const itemId = String(req.params.itemId || '').trim();
  if (!itemId || itemId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(itemId)) {
    return res.status(400).json({ error: 'รหัสรายการงานไม่ถูกต้อง' });
  }

  const body = req.body || {};
  const enabled = Boolean(body.enabled);
  const deadline = String(body.deadline || '').trim();
  const note = String(body.note || '').trim().slice(0, 300);
  const targetDriveUrl = String(body.targetDriveUrl || '').trim();

  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    return res.status(400).json({ error: 'รูปแบบวันครบกำหนดส่งไม่ถูกต้อง (YYYY-MM-DD)' });
  }
  if (targetDriveUrl && !extractGoogleDriveFolderId(targetDriveUrl)) {
    return res.status(400).json({
      error: 'ลิงก์โฟลเดอร์ Google Drive ปลายทางต้องเป็นลิงก์โฟลเดอร์ (เช่น https://drive.google.com/drive/folders/...)',
    });
  }

  const data = readSubmissionsData();
  const prevSetting = data.settings[itemId] || {};
  const setting = {
    workItemId: itemId,
    enabled,
    deadline,
    note,
    targetDriveUrl: body.targetDriveUrl !== undefined ? targetDriveUrl : prevSetting.targetDriveUrl || '',
    updatedAt: new Date().toISOString(),
  };
  data.settings[itemId] = setting;
  const saved = writeSubmissionsDataAtomic(data);

  return res.json({
    setting,
    settings: saved.settings,
    driveRelayActive: Boolean(saved.driveRelay?.enabled && saved.driveRelay?.webAppUrl),
    updatedAt: saved.updatedAt,
  });
});

app.get('/api/submissions/mine', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'teacher') {
    return res.status(403).json({ error: 'ส่วนนี้สำหรับบัญชีครูเท่านั้น' });
  }

  const data = readSubmissionsData();
  const mine = data.submissions
    .filter((entry) => entry.memberId === caller.memberId)
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
    .map(toPublicSubmissionRecord);

  return res.json({
    settings: data.settings,
    submissions: mine,
    teacher: {
      memberId: caller.memberId,
      fullName: caller.fullName,
      unitId: caller.unitId,
      unitName: caller.unitName,
    },
    updatedAt: data.updatedAt,
  });
});

app.get('/api/submissions/admin', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถดูรายงานติดตามการส่งงานได้' });
  }

  const data = readSubmissionsData();
  const list = data.submissions
    .slice()
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
    .map(toPublicSubmissionRecord);

  return res.json({
    settings: data.settings,
    submissions: list,
    updatedAt: data.updatedAt,
  });
});

app.get('/api/submissions/export-zip', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถดาวน์โหลดไฟล์รวมได้' });
  }

  const workItemId = String(req.query.workItemId || '').trim();
  if (!workItemId || workItemId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(workItemId)) {
    return res.status(400).json({ error: 'รหัสรายการงานไม่ถูกต้อง' });
  }

  const data = readSubmissionsData();
  const matching = data.submissions
    .filter((entry) => entry.workItemId === workItemId && Boolean(entry.storedRelPath))
    .sort((a, b) => String(a.teacherName).localeCompare(String(b.teacherName)));

  const entries = [];
  let totalBytes = 0;
  let archiveTitle = '';

  for (const sub of matching) {
    let absPath;
    try {
      absPath = resolveSafeSubmissionFilePath(sub.storedRelPath);
    } catch {
      continue;
    }
    if (!fs.existsSync(absPath)) continue;

    const stat = fs.statSync(absPath);
    if (!stat.isFile()) continue;
    totalBytes += stat.size;
    if (totalBytes > MAX_ZIP_EXPORT_BYTES) {
      return res.status(413).json({
        error: 'ขนาดไฟล์รวมเกิน 150 MB กรุณาดาวน์โหลดแยกตามรายบุคคล',
      });
    }

    const workSeg = sanitizeFolderSegment(sub.workItemTitle, 'งานวิชาการ');
    const teacherSeg = sanitizeFolderSegment(sub.teacherName, 'ครูผู้ส่งงาน');
    const fileSeg = sanitizeFolderSegment(sub.fileName || path.basename(absPath), 'submission');
    if (!archiveTitle) archiveTitle = workSeg;

    entries.push({
      path: `${workSeg}/${teacherSeg}/${fileSeg}`,
      data: fs.readFileSync(absPath),
      mtime: sub.submittedAt ? new Date(sub.submittedAt) : stat.mtime,
    });
  }

  if (entries.length === 0) {
    return res.status(404).json({
      error: 'ยังไม่มีไฟล์ที่อัปโหลดเข้ามาในรายการงานนี้',
    });
  }

  const zipBuffer = buildZipBuffer(entries);
  const downloadZipName = `${archiveTitle || workItemId}-${new Date().toISOString().slice(0, 10)}.zip`;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="submissions.zip"; filename*=UTF-8''${encodeURIComponent(downloadZipName)}`,
  );
  return res.send(zipBuffer);
});

function isValidGoogleDriveUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'drive.google.com' || host === 'docs.google.com';
  } catch {
    return false;
  }
}

app.post('/api/submissions', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'teacher') {
    return res.status(403).json({ error: 'กรุณาเข้าสู่ระบบด้วยบัญชีครูเพื่อส่งงาน' });
  }

  const body = req.body || {};
  const workItemId = String(body.workItemId || '').trim();
  const note = String(body.note || '').trim().slice(0, 500);
  const externalUrl = String(body.externalUrl || '').trim();
  const driveUploaded = Boolean(body.driveUploaded);
  const fileName = String(body.fileName || '').trim();
  const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64.trim() : '';
  const directDriveFileUrl = String(body.driveFileUrl || '').trim();
  const directDriveFolderUrl = String(body.driveFolderUrl || '').trim();
  const directDriveFileName = String(body.directDriveFileName || '').trim();
  const directDriveMimeType = String(body.directDriveMimeType || '').trim().slice(0, 120);
  const directDriveFileSizeRaw = Number(body.directDriveFileSize || 0);

  if (!workItemId || workItemId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(workItemId)) {
    return res.status(400).json({ error: 'กรุณาเลือกรายการงานที่ต้องการส่ง' });
  }

  const data = readSubmissionsData();
  const itemSetting = data.settings[workItemId];
  if (!itemSetting?.enabled) {
    return res.status(403).json({ error: 'รายการงานนี้ยังไม่ได้เปิดรับส่งงานในขณะนี้' });
  }

  if (externalUrl && !isValidHttpUrl(externalUrl)) {
    return res.status(400).json({ error: 'ลิงก์เอกสารแนบต้องขึ้นต้นด้วย https:// หรือ http://' });
  }
  if (directDriveFileUrl && !isValidGoogleDriveUrl(directDriveFileUrl)) {
    return res.status(400).json({ error: 'ลิงก์ไฟล์ Google Drive ไม่ถูกต้อง' });
  }
  if (directDriveFolderUrl && !isValidGoogleDriveUrl(directDriveFolderUrl)) {
    return res.status(400).json({ error: 'ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง' });
  }

  const hasFilePayload = Boolean(fileName && contentBase64);
  const hasDirectDriveUpload = Boolean(directDriveFileUrl);
  if (!hasFilePayload && !hasDirectDriveUpload && !externalUrl && !driveUploaded) {
    return res.status(400).json({
      error: 'กรุณาเลือกไฟล์งาน แนบลิงก์เอกสาร หรือยืนยันการส่งเข้าโฟลเดอร์ Google Drive',
    });
  }

  const workItemMeta = await fetchSupabaseWorkItem(caller.token, workItemId);
  if (!workItemMeta) {
    return res.status(404).json({ error: 'ไม่พบรายการงานที่ระบุในระบบ' });
  }

  const workFolder = sanitizeFolderSegment(workItemMeta.title, 'งานวิชาการ');
  const teacherFolder = sanitizeFolderSegment(caller.fullName, 'ครูผู้ส่งงาน');
  const effectiveDriveUrl = (itemSetting.targetDriveUrl || workItemMeta.driveUrl || '').trim();
  let folderPath = `${workFolder}/${teacherFolder}`;
  let storedRelPath = '';
  let savedFileName = '';
  let savedFileSize = 0;
  let resolvedMimeType = '';
  let driveFileUrl = directDriveFileUrl;
  let driveFolderUrl = directDriveFolderUrl || (isValidHttpUrl(effectiveDriveUrl) ? effectiveDriveUrl : '');
  let storageMode =
    hasDirectDriveUpload || (driveUploaded && !hasFilePayload) ? 'google_drive' : 'portal_server';

  if (hasFilePayload) {
    let buffer;
    try {
      const cleanedBase64 = contentBase64.includes(',')
        ? contentBase64.slice(contentBase64.indexOf(',') + 1)
        : contentBase64;
      buffer = Buffer.from(cleanedBase64, 'base64');
    } catch {
      return res.status(400).json({ error: 'ข้อมูลไฟล์ไม่ถูกต้อง' });
    }

    if (buffer.length === 0 || buffer.length > MAX_SUBMISSION_FILE_BYTES) {
      return res.status(400).json({ error: 'ขนาดไฟล์ต้องมากกว่า 0 และไม่เกิน 15 MB' });
    }

    try {
      const savedFile = saveSubmissionFile({
        workItemTitle: workItemMeta.title,
        teacherName: caller.fullName,
        originalFileName: fileName,
        buffer,
      });
      folderPath = savedFile.folderPath;
      storedRelPath = savedFile.storedRelPath;
      savedFileName = savedFile.displayFileName;
      savedFileSize = savedFile.fileSize;
      const ext = path.extname(savedFileName).toLowerCase();
      resolvedMimeType = getSafeMimeTypeForExtension(ext);

      // Forward uploaded file into attached Google Drive folder via Apps Script relay ONLY if not already uploaded directly
      const targetFolderId = extractGoogleDriveFolderId(effectiveDriveUrl);
      if (
        !hasDirectDriveUpload &&
        data.driveRelay?.enabled &&
        data.driveRelay?.webAppUrl &&
        targetFolderId
      ) {
        try {
          const driveRes = await uploadFileViaDriveRelay({
            webAppUrl: data.driveRelay.webAppUrl,
            sharedSecret: data.driveRelay.sharedSecret,
            targetFolderId,
            workItemTitle: workItemMeta.title,
            teacherName: caller.fullName,
            fileName: savedFileName,
            mimeType: resolvedMimeType,
            contentBase64: buffer.toString('base64'),
            note,
          });
          driveFileUrl = driveRes.driveFileUrl;
          driveFolderUrl = driveRes.driveFolderUrl || effectiveDriveUrl;
          storageMode = 'google_drive';
        } catch (driveErr) {
          deleteSubmissionFile(storedRelPath);
          return res.status(502).json({
            error:
              driveErr instanceof Error
                ? `ส่งไฟล์เข้า Google Drive ไม่สำเร็จ: ${driveErr.message}`
                : 'ไม่สามารถส่งไฟล์เข้า Google Drive ปลายทางได้',
          });
        }
      }
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกไฟล์ที่อัปโหลดได้',
      });
    }
  } else if (hasDirectDriveUpload) {
    savedFileName = sanitizeFolderSegment(directDriveFileName || fileName, 'submission').slice(0, 180);
    savedFileSize = Number.isFinite(directDriveFileSizeRaw)
      ? Math.max(0, Math.min(200 * 1024 * 1024, Math.floor(directDriveFileSizeRaw)))
      : 0;
    const ext = path.extname(savedFileName).toLowerCase();
    resolvedMimeType = directDriveMimeType || getSafeMimeTypeForExtension(ext);
    storageMode = 'google_drive';
  } else if (driveUploaded && !driveFolderUrl) {
    return res.status(400).json({
      error: 'รายการงานนี้ยังไม่มีลิงก์โฟลเดอร์ Google Drive กรุณาอัปโหลดไฟล์หรือแนบลิงก์แทน',
    });
  }

  const record = {
    id: `sub-${crypto.randomUUID().slice(0, 10)}`,
    workItemId: workItemMeta.id,
    workItemTitle: workItemMeta.title,
    memberId: caller.memberId,
    teacherName: caller.fullName,
    unitId: caller.unitId,
    unitName: caller.unitName,
    folderPath,
    fileName: savedFileName,
    storedRelPath,
    mimeType: resolvedMimeType,
    fileSize: savedFileSize,
    externalUrl,
    driveFileUrl,
    driveFolderUrl,
    driveUploaded: Boolean(driveUploaded || hasDirectDriveUpload || storageMode === 'google_drive'),
    storageMode,
    note,
    submittedAt: new Date().toISOString(),
  };

  data.submissions.push(record);
  const saved = writeSubmissionsDataAtomic(data);

  return res.status(201).json({
    submission: toPublicSubmissionRecord(record),
    updatedAt: saved.updatedAt,
  });
});

app.patch('/api/submissions/:id/drive-link', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถผุกลิงก์ Google Drive ได้' });
  }

  const subId = String(req.params.id || '').trim();
  const body = req.body || {};
  const driveFileUrl = String(body.driveFileUrl || '').trim();
  const driveFolderUrl = String(body.driveFolderUrl || '').trim();

  if (!isValidGoogleDriveUrl(driveFileUrl)) {
    return res.status(400).json({ error: 'ลิงก์ไฟล์ Google Drive ไม่ถูกต้อง' });
  }
  if (driveFolderUrl && !isValidGoogleDriveUrl(driveFolderUrl)) {
    return res.status(400).json({ error: 'ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง' });
  }

  const data = readSubmissionsData();
  const record = data.submissions.find((entry) => entry.id === subId);
  if (!record) {
    return res.status(404).json({ error: 'ไม่พบรายการส่งงานที่ต้องการอัปเดต' });
  }

  record.driveFileUrl = driveFileUrl;
  if (driveFolderUrl) {
    record.driveFolderUrl = driveFolderUrl;
  }
  record.driveUploaded = true;
  record.storageMode = 'google_drive';

  const saved = writeSubmissionsDataAtomic(data);
  return res.json({
    submission: toPublicSubmissionRecord(record),
    updatedAt: saved.updatedAt,
  });
});

app.get('/api/submissions/files/:id', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }

  const subId = String(req.params.id || '').trim();
  const data = readSubmissionsData();
  const record = data.submissions.find((entry) => entry.id === subId);
  if (!record || !record.storedRelPath) {
    return res.status(404).json({ error: 'ไม่พบไฟล์ที่ต้องการดาวน์โหลด' });
  }

  if (caller.role !== 'admin' && record.memberId !== caller.memberId) {
    return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงไฟล์งานของครูท่านอื่น' });
  }

  let absPath;
  try {
    absPath = resolveSafeSubmissionFilePath(record.storedRelPath);
  } catch {
    return res.status(400).json({ error: 'เส้นทางไฟล์ไม่ถูกต้อง' });
  }

  if (!fs.existsSync(absPath)) {
    return res.status(404).json({ error: 'ไม่พบไฟล์บนเซิร์ฟเวอร์' });
  }

  const downloadName = record.fileName || path.basename(absPath);
  const ext = path.extname(downloadName).toLowerCase();
  const encodedName = encodeURIComponent(downloadName);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="submission${ext || ''}"; filename*=UTF-8''${encodedName}`,
  );
  res.setHeader('Content-Type', getSafeMimeTypeForExtension(ext));
  return res.sendFile(absPath);
});

app.delete('/api/submissions/:id', async (req, res) => {
  const caller = await verifySupabaseCaller(req);
  if (!caller.ok) {
    return res.status(caller.status).json({ error: caller.error });
  }

  const subId = String(req.params.id || '').trim();
  const data = readSubmissionsData();
  const idx = data.submissions.findIndex((entry) => entry.id === subId);
  if (idx === -1) {
    return res.status(404).json({ error: 'ไม่พบรายการส่งงานที่ต้องการลบ' });
  }

  const target = data.submissions[idx];
  if (caller.role !== 'admin' && target.memberId !== caller.memberId) {
    return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ลบงานของครูท่านอื่น' });
  }

  deleteSubmissionFile(target.storedRelPath);
  data.submissions.splice(idx, 1);
  const saved = writeSubmissionsDataAtomic(data);

  return res.json({
    ok: true,
    deletedId: subId,
    updatedAt: saved.updatedAt,
  });
});

// ---------- Static Frontend Serving (Production) ----------
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT =
  Number(process.env.API_PORT) ||
  (process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3001 : 3001);
app.listen(PORT, () => {
  console.log(`[Worakhun Academic Portal] API listening on http://localhost:${PORT}`);
});
