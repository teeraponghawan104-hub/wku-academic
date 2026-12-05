import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const SUBMISSIONS_DATA_FILE = path.join(DATA_DIR, 'submissions-data.json');
const SUBMISSIONS_FILES_DIR = path.resolve(DATA_DIR, 'submissions');

export const MAX_SUBMISSION_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.zip',
  '.rar',
  '.7z',
  '.txt',
  '.csv',
  '.odt',
  '.ods',
  '.odp',
]);

function createDefaultDriveRelay() {
  return {
    enabled: false,
    webAppUrl: '',
    sharedSecret: crypto.randomBytes(16).toString('hex'),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeDriveRelay(raw) {
  const base = createDefaultDriveRelay();
  if (!raw || typeof raw !== 'object') return base;
  return {
    enabled: Boolean(raw.enabled),
    webAppUrl: typeof raw.webAppUrl === 'string' ? raw.webAppUrl.trim() : '',
    sharedSecret:
      typeof raw.sharedSecret === 'string' && raw.sharedSecret.trim().length >= 16
        ? raw.sharedSecret.trim()
        : base.sharedSecret,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
  };
}

export function ensureSubmissionsStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SUBMISSIONS_FILES_DIR)) {
    fs.mkdirSync(SUBMISSIONS_FILES_DIR, { recursive: true });
  }
  if (!fs.existsSync(SUBMISSIONS_DATA_FILE)) {
    const initial = {
      settings: {},
      submissions: [],
      driveRelay: createDefaultDriveRelay(),
      updatedAt: new Date().toISOString(),
    };
    writeSubmissionsDataAtomic(initial);
  }
}

export function readSubmissionsData() {
  ensureSubmissionsStorage();
  try {
    const raw = fs.readFileSync(SUBMISSIONS_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const driveRelay = normalizeDriveRelay(parsed?.driveRelay);
    if (!parsed?.driveRelay?.sharedSecret) {
      const migrated = {
        settings: parsed && typeof parsed.settings === 'object' && parsed.settings ? parsed.settings : {},
        submissions: Array.isArray(parsed?.submissions) ? parsed.submissions : [],
        driveRelay,
        updatedAt: parsed?.updatedAt || new Date().toISOString(),
      };
      writeSubmissionsDataAtomic(migrated);
      return migrated;
    }
    return {
      settings: parsed && typeof parsed.settings === 'object' && parsed.settings ? parsed.settings : {},
      submissions: Array.isArray(parsed?.submissions) ? parsed.submissions : [],
      driveRelay,
      updatedAt: parsed?.updatedAt || new Date().toISOString(),
    };
  } catch {
    return {
      settings: {},
      submissions: [],
      driveRelay: createDefaultDriveRelay(),
      updatedAt: new Date().toISOString(),
    };
  }
}

export function writeSubmissionsDataAtomic(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const next = {
    settings: data.settings || {},
    submissions: Array.isArray(data.submissions) ? data.submissions : [],
    driveRelay: normalizeDriveRelay(data.driveRelay),
    updatedAt: new Date().toISOString(),
  };
  const tmpFile = `${SUBMISSIONS_DATA_FILE}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpFile, SUBMISSIONS_DATA_FILE);
  return next;
}

export function isValidAppsScriptExecUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== 'script.google.com') return false;
    return (
      /^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname) ||
      /^\/a\/macros\/[a-zA-Z0-9.-]+\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function extractGoogleDriveFolderId(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return '';

    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch) return folderMatch[1];

    const idParam = parsed.searchParams.get('id');
    if (
      idParam &&
      /^[a-zA-Z0-9_-]{10,}$/.test(idParam) &&
      (parsed.pathname.includes('folderview') || parsed.pathname === '/open')
    ) {
      return idParam;
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeFolderSegment(raw, fallback = 'ทั่วไป') {
  const cleaned = String(raw || '')
    .replace(/\0/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 80)
    .trim();
  return cleaned || fallback;
}

export function sanitizeUploadFileName(rawName) {
  const base = path.basename(String(rawName || '').replace(/\0/g, '').replace(/\\/g, '/'));
  const ext = path.extname(base).toLowerCase();
  const stemRaw = ext ? base.slice(0, -ext.length) : base;
  const safeStem = sanitizeFolderSegment(stemRaw, 'ไฟล์งาน').slice(0, 90);
  return {
    displayFileName: `${safeStem}${ext}`,
    ext,
  };
}

const SAFE_MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.odt': 'application/vnd.oasis.opendocument.text',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
};

export function isAllowedExtension(ext) {
  return ALLOWED_EXTENSIONS.has(String(ext || '').toLowerCase());
}

export function getSafeMimeTypeForExtension(ext) {
  return SAFE_MIME_BY_EXT[String(ext || '').toLowerCase()] || 'application/octet-stream';
}

export function resolveSafeSubmissionFilePath(relativePath) {
  const cleanRel = String(relativePath || '').replace(/^[/\\]+/, '');
  const resolved = path.resolve(SUBMISSIONS_FILES_DIR, cleanRel);
  if (!resolved.startsWith(SUBMISSIONS_FILES_DIR + path.sep)) {
    throw new Error('เส้นทางไฟล์ไม่ถูกต้อง');
  }
  return resolved;
}

export function saveSubmissionFile({ workItemTitle, teacherName, originalFileName, buffer }) {
  ensureSubmissionsStorage();
  const workFolder = sanitizeFolderSegment(workItemTitle, 'งานวิชาการ');
  const teacherFolder = sanitizeFolderSegment(teacherName, 'ครูผู้ส่งงาน');
  const { displayFileName, ext } = sanitizeUploadFileName(originalFileName);

  if (!isAllowedExtension(ext)) {
    throw new Error(
      'ชนิดไฟล์ไม่รองรับ กรุณาอัปโหลดไฟล์เอกสารหรือรูปภาพ (PDF, Word, Excel, PowerPoint, JPG, PNG, ZIP)',
    );
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('ไม่พบข้อมูลไฟล์ที่อัปโหลด');
  }
  if (buffer.length > MAX_SUBMISSION_FILE_BYTES) {
    throw new Error('ขนาดไฟล์ต้องไม่เกิน 15 MB');
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const uniquePrefix = `${stamp}_${crypto.randomBytes(3).toString('hex')}`;
  const storedFileName = `${uniquePrefix}_${displayFileName}`;
  const folderPath = `${workFolder}/${teacherFolder}`;
  const storedRelPath = `${folderPath}/${storedFileName}`;

  const absTargetPath = resolveSafeSubmissionFilePath(storedRelPath);
  const absFolderDir = path.dirname(absTargetPath);
  if (!absFolderDir.startsWith(SUBMISSIONS_FILES_DIR + path.sep)) {
    throw new Error('เส้นทางโฟลเดอร์ไม่ถูกต้อง');
  }

  fs.mkdirSync(absFolderDir, { recursive: true });
  fs.writeFileSync(absTargetPath, buffer);

  return {
    folderPath,
    displayFileName,
    storedRelPath,
    fileSize: buffer.length,
  };
}

export function deleteSubmissionFile(storedRelPath) {
  if (!storedRelPath) return;
  try {
    const absPath = resolveSafeSubmissionFilePath(storedRelPath);
    if (fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  } catch {
    // Ignore file cleanup errors if already removed
  }
}

export function toPublicSubmissionRecord(record) {
  return {
    id: record.id,
    workItemId: record.workItemId,
    workItemTitle: record.workItemTitle,
    memberId: record.memberId,
    teacherName: record.teacherName,
    unitId: record.unitId,
    unitName: record.unitName,
    folderPath: record.folderPath,
    fileName: record.fileName || '',
    mimeType: record.mimeType || '',
    fileSize: record.fileSize || 0,
    hasFile: Boolean(record.storedRelPath),
    externalUrl: record.externalUrl || '',
    driveFileUrl: record.driveFileUrl || '',
    driveFolderUrl: record.driveFolderUrl || '',
    driveUploaded: Boolean(record.driveUploaded),
    storageMode: record.storageMode || 'portal_server',
    note: record.note || '',
    submittedAt: record.submittedAt,
  };
}
