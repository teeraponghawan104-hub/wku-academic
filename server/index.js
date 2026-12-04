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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

ensureDataFile();

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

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
