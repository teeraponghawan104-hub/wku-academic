import type { WorkSubmission, WorkSubmissionSetting } from '../types';
import { extractGoogleDriveFolderId } from './driveUtils';
import { buildSubmissionFolderPath, sanitizeFolderPart } from './submissionHelpers';

export const SUBCFG_ID_PREFIX = 'subcfg-';
export const SUBREC_ID_PREFIX = 'subrec-';
export const SUBCFG_TITLE_PREFIX = '[SUBCFG]';
export const SUBREC_TITLE_PREFIX = '[SUBREC]';

export interface RawUnitTaskLike {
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

export interface StoredSubmissionPayload extends WorkSubmission {
  storagePath?: string;
  storagePublicUrl?: string;
  inlineBase64?: string;
}

export function isInternalSubmissionTaskRow(row: {
  id?: string | null;
  title?: string | null;
}): boolean {
  const id = String(row.id || '');
  const title = String(row.title || '');
  return (
    id.startsWith(SUBCFG_ID_PREFIX) ||
    id.startsWith(SUBREC_ID_PREFIX) ||
    title.startsWith(SUBCFG_TITLE_PREFIX) ||
    title.startsWith(SUBREC_TITLE_PREFIX)
  );
}

export function buildSubmissionConfigTaskId(workItemId: string): string {
  return `${SUBCFG_ID_PREFIX}${workItemId.trim()}`;
}

export function serializeSubmissionSettingRow(params: {
  workItemId: string;
  unitId: string;
  enabled: boolean;
  deadline?: string;
  note?: string;
  targetDriveUrl?: string;
  existingTargetDriveUrl?: string;
}): RawUnitTaskLike {
  const cleanId = params.workItemId.trim();
  const rawDeadline = String(params.deadline || '').trim();
  const safeDeadline = /^\d{4}-\d{2}-\d{2}$/.test(rawDeadline) ? rawDeadline : '';
  const safeNote = String(params.note || '').trim().slice(0, 300);

  let safeTargetDriveUrl = String(params.existingTargetDriveUrl || '').trim();
  if (params.targetDriveUrl !== undefined) {
    const rawTarget = String(params.targetDriveUrl || '').trim();
    if (!rawTarget) {
      safeTargetDriveUrl = '';
    } else {
      const folderId = extractGoogleDriveFolderId(rawTarget);
      if (!folderId) {
        throw new Error(
          'ลิงก์โฟลเดอร์ Google Drive ปลายทางไม่ถูกต้อง (ต้องเป็นลิงก์โฟลเดอร์ https://drive.google.com/drive/folders/...)',
        );
      }
      safeTargetDriveUrl = rawTarget;
    }
  }

  const now = new Date().toISOString();
  const setting: WorkSubmissionSetting = {
    workItemId: cleanId,
    enabled: Boolean(params.enabled),
    deadline: safeDeadline,
    note: safeNote,
    targetDriveUrl: safeTargetDriveUrl,
    updatedAt: now,
  };

  return {
    id: buildSubmissionConfigTaskId(cleanId),
    unit_id: params.unitId,
    member_id: null,
    title: `${SUBCFG_TITLE_PREFIX} ${cleanId}`,
    description: JSON.stringify(setting),
    drive_url: safeTargetDriveUrl,
    icon_image_url: '',
    sort_order: -100,
    updated_at: now,
  };
}

export function parseSubmissionSettingsFromTaskRows(
  rows: RawUnitTaskLike[],
): Record<string, WorkSubmissionSetting> {
  const settings: Record<string, WorkSubmissionSetting> = {};
  for (const row of rows) {
    const id = String(row.id || '');
    const title = String(row.title || '');
    if (!id.startsWith(SUBCFG_ID_PREFIX) && !title.startsWith(SUBCFG_TITLE_PREFIX)) {
      continue;
    }

    const fallbackItemId = id.startsWith(SUBCFG_ID_PREFIX)
      ? id.slice(SUBCFG_ID_PREFIX.length)
      : title.replace(SUBCFG_TITLE_PREFIX, '').trim();

    try {
      const parsed = JSON.parse(row.description || '{}') as Partial<WorkSubmissionSetting>;
      const workItemId = String(parsed.workItemId || fallbackItemId).trim();
      if (!workItemId) continue;
      settings[workItemId] = {
        workItemId,
        enabled: Boolean(parsed.enabled),
        deadline: String(parsed.deadline || ''),
        note: String(parsed.note || ''),
        targetDriveUrl: String(parsed.targetDriveUrl || row.drive_url || ''),
        updatedAt: String(parsed.updatedAt || row.updated_at || ''),
      };
    } catch {
      if (fallbackItemId) {
        settings[fallbackItemId] = {
          workItemId: fallbackItemId,
          enabled: false,
          deadline: '',
          note: '',
          targetDriveUrl: String(row.drive_url || ''),
          updatedAt: String(row.updated_at || ''),
        };
      }
    }
  }
  return settings;
}

export function serializeSubmissionRecordRow(params: {
  id?: string;
  workItemId: string;
  workItemTitle: string;
  workItemCode?: string;
  memberId: string;
  teacherName: string;
  unitId: string;
  unitName: string;
  position?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  storagePath?: string;
  storagePublicUrl?: string;
  inlineBase64?: string;
  externalUrl?: string;
  driveUploaded?: boolean;
  driveFileUrl?: string;
  driveFolderUrl?: string;
  note?: string;
  submittedAt?: string;
}): { row: RawUnitTaskLike; record: StoredSubmissionPayload } {
  const rawId = String(params.id || '').trim();
  const id = rawId.startsWith(SUBREC_ID_PREFIX)
    ? rawId
    : `${SUBREC_ID_PREFIX}${rawId || crypto.randomUUID().slice(0, 12)}`;
  const submittedAt = params.submittedAt || new Date().toISOString();
  const folderPath = buildSubmissionFolderPath(params.workItemTitle, params.teacherName);
  const fileName = String(params.fileName || '').trim();
  const storagePath = String(params.storagePath || '').trim();
  const storagePublicUrl = String(params.storagePublicUrl || '').trim();
  const inlineBase64 = String(params.inlineBase64 || '').trim();
  const hasFile = Boolean(
    storagePath || storagePublicUrl || inlineBase64 || (fileName && !params.driveFileUrl),
  );

  const record: StoredSubmissionPayload = {
    id,
    workItemId: params.workItemId.trim(),
    workItemTitle: params.workItemTitle.trim(),
    workItemCode: String(params.workItemCode || '').trim(),
    memberId: params.memberId.trim(),
    teacherName: params.teacherName.trim(),
    unitId: params.unitId.trim(),
    unitName: String(params.unitName || '').trim(),
    position: String(params.position || '').trim(),
    folderPath,
    fileName,
    fileSize: Number(params.fileSize || 0),
    mimeType: String(params.mimeType || ''),
    hasFile,
    storagePath: storagePath || undefined,
    storagePublicUrl: storagePublicUrl || undefined,
    inlineBase64: inlineBase64 || undefined,
    externalUrl: String(params.externalUrl || '').trim(),
    driveUploaded: Boolean(params.driveUploaded || params.driveFileUrl),
    driveFileUrl: String(params.driveFileUrl || '').trim() || undefined,
    driveFolderUrl: String(params.driveFolderUrl || '').trim() || undefined,
    note: String(params.note || '').trim().slice(0, 400),
    submittedAt,
  };

  const row: RawUnitTaskLike = {
    id,
    unit_id: params.unitId.trim(),
    member_id: params.memberId.trim() ? params.memberId.trim() : null,
    title: `${SUBREC_TITLE_PREFIX} ${record.workItemId}`,
    description: JSON.stringify(record),
    drive_url:
      record.driveFileUrl || record.externalUrl || record.storagePublicUrl || '',
    icon_image_url: '',
    sort_order: -200,
    updated_at: submittedAt,
  };

  return { row, record };
}

export function parseSubmissionRecordsFromTaskRows(
  rows: RawUnitTaskLike[],
): StoredSubmissionPayload[] {
  const list: StoredSubmissionPayload[] = [];
  for (const row of rows) {
    const id = String(row.id || '');
    const title = String(row.title || '');
    if (!id.startsWith(SUBREC_ID_PREFIX) && !title.startsWith(SUBREC_TITLE_PREFIX)) {
      continue;
    }

    try {
      const parsed = JSON.parse(row.description || '{}') as Partial<StoredSubmissionPayload>;
      const workItemId = String(
        parsed.workItemId || title.replace(SUBREC_TITLE_PREFIX, '').trim(),
      ).trim();
      if (!workItemId) continue;

      const storagePath = String(parsed.storagePath || '').trim() || undefined;
      const storagePublicUrl = String(parsed.storagePublicUrl || '').trim() || undefined;
      const inlineBase64 = String(parsed.inlineBase64 || '').trim() || undefined;
      const driveFileUrl = String(parsed.driveFileUrl || '').trim() || undefined;
      const driveFolderUrl = String(parsed.driveFolderUrl || '').trim() || undefined;
      const fileName = String(parsed.fileName || '').trim();
      const hasFile = Boolean(
        parsed.hasFile || storagePath || storagePublicUrl || inlineBase64,
      );

      list.push({
        id: String(parsed.id || row.id),
        workItemId,
        workItemTitle: String(parsed.workItemTitle || ''),
        workItemCode: String(parsed.workItemCode || ''),
        memberId: String(parsed.memberId || row.member_id || ''),
        teacherName: String(parsed.teacherName || 'ครูผู้ส่งงาน'),
        unitId: String(parsed.unitId || row.unit_id || ''),
        unitName: String(parsed.unitName || ''),
        position: String(parsed.position || ''),
        folderPath:
          String(parsed.folderPath || '') ||
          buildSubmissionFolderPath(
            String(parsed.workItemTitle || workItemId),
            String(parsed.teacherName || 'ครูผู้ส่งงาน'),
          ),
        fileName,
        fileSize: Number(parsed.fileSize || 0),
        mimeType: String(parsed.mimeType || ''),
        hasFile,
        storagePath,
        storagePublicUrl,
        inlineBase64,
        externalUrl: String(parsed.externalUrl || ''),
        driveUploaded: Boolean(parsed.driveUploaded || driveFileUrl),
        driveFileUrl,
        driveFolderUrl,
        note: String(parsed.note || ''),
        submittedAt: String(parsed.submittedAt || row.updated_at || ''),
      });
    } catch {
      // Ignore malformed rows
    }
  }

  return list.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
}

export function toPublicWorkSubmission(rec: StoredSubmissionPayload): WorkSubmission {
  return {
    id: rec.id,
    workItemId: rec.workItemId,
    workItemTitle: rec.workItemTitle,
    workItemCode: rec.workItemCode,
    memberId: rec.memberId,
    teacherName: rec.teacherName,
    unitId: rec.unitId,
    unitName: rec.unitName,
    position: rec.position,
    folderPath: rec.folderPath,
    fileName: rec.fileName,
    fileSize: rec.fileSize,
    mimeType: rec.mimeType,
    hasFile: rec.hasFile,
    externalUrl: rec.externalUrl,
    driveUploaded: rec.driveUploaded,
    driveFileUrl: rec.driveFileUrl,
    driveFolderUrl: rec.driveFolderUrl,
    note: rec.note,
    submittedAt: rec.submittedAt,
  };
}

// ---------- Client-Side UTF-8 PKZIP Builder (Store Method 0, Flag 0x0800) ----------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32Bytes(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(dateInput?: Date): { dosTime: number; dosDate: number } {
  const d =
    dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  const year = Math.max(1980, d.getFullYear());
  const dosTime =
    ((d.getHours() & 0x1f) << 11) |
    ((d.getMinutes() & 0x3f) << 5) |
    (Math.floor(d.getSeconds() / 2) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((d.getMonth() + 1) & 0x0f) << 5) |
    (d.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function dedupeZipEntryPath(usedPaths: Set<string>, rawEntryPath: string): string {
  const segments = String(rawEntryPath || 'file')
    .replace(/\\/g, '/')
    .split('/')
    .map((s) => sanitizeFolderPart(s))
    .filter((s) => s && s !== '.' && s !== '..');
  const normalized = segments.length > 0 ? segments.join('/') : 'file';
  if (!usedPaths.has(normalized)) {
    usedPaths.add(normalized);
    return normalized;
  }
  const slashIdx = normalized.lastIndexOf('/');
  const dir = slashIdx >= 0 ? normalized.slice(0, slashIdx) : '';
  const base = slashIdx >= 0 ? normalized.slice(slashIdx + 1) : normalized;
  const dotIdx = base.lastIndexOf('.');
  const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
  const ext = dotIdx > 0 ? base.slice(dotIdx) : '';

  let counter = 2;
  while (counter < 10000) {
    const nextBase = `${stem} (${counter})${ext}`;
    const candidate = dir ? `${dir}/${nextBase}` : nextBase;
    if (!usedPaths.has(candidate)) {
      usedPaths.add(candidate);
      return candidate;
    }
    counter++;
  }
  return `${normalized}_${Date.now()}`;
}

export function buildClientZipBytes(
  entries: Array<{ path: string; data: Uint8Array; mtime?: Date }>,
): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  const usedPaths = new Set<string>();
  let offset = 0;

  for (const entry of entries) {
    const safePath = dedupeZipEntryPath(usedPaths, entry.path);
    const nameBytes = encoder.encode(safePath);
    const payload = entry.data;
    const fileCrc = crc32Bytes(payload);
    const { dosTime, dosDate } = toDosDateTime(entry.mtime);
    const flags = 0x0800; // UTF-8 filename flag
    const method = 0; // Store

    const localHeader = new Uint8Array(30);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, flags, true);
    ldv.setUint16(8, method, true);
    ldv.setUint16(10, dosTime, true);
    ldv.setUint16(12, dosDate, true);
    ldv.setUint32(14, fileCrc, true);
    ldv.setUint32(18, payload.length, true);
    ldv.setUint32(22, payload.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);

    localParts.push(localHeader, nameBytes, payload);

    const centralHeader = new Uint8Array(46);
    const cdv = new DataView(centralHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, flags, true);
    cdv.setUint16(10, method, true);
    cdv.setUint16(12, dosTime, true);
    cdv.setUint16(14, dosDate, true);
    cdv.setUint32(16, fileCrc, true);
    cdv.setUint32(20, payload.length, true);
    cdv.setUint32(24, payload.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);

    centralParts.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + payload.length;
  }

  let centralLength = 0;
  for (const part of centralParts) centralLength += part.length;

  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, entries.length, true);
  edv.setUint16(10, entries.length, true);
  edv.setUint32(12, centralLength, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalLength = offset + centralLength + eocd.length;
  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}
