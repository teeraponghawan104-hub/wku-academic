export function escapeDriveQueryValue(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
}

export function sanitizeDriveFolderSegment(raw: string, fallback = 'ครูผู้ส่งงาน'): string {
  const cleaned = String(raw || '')
    .replace(/\0/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();
  return cleaned || fallback;
}

export function isValidGoogleDriveUrl(rawUrl?: string | null): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'drive.google.com' || host === 'docs.google.com';
  } catch {
    return false;
  }
}

export function buildDriveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

export function buildDriveFileUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

export function parseDriveApiError(status: number, bodyText: string): string {
  let apiMessage = '';
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string; errors?: Array<{ reason?: string; message?: string }> };
    };
    apiMessage = parsed?.error?.message || '';
  } catch {
    apiMessage = '';
  }

  if (status === 401) {
    return 'สิทธิ์การเชื่อมต่อ Google Drive หมดอายุ กรุณากด “เข้าสู่ระบบ Google Drive” ใหม่อีกครั้ง';
  }
  if (status === 403) {
    return 'บัญชี Google นี้ไม่มีสิทธิ์แก้ไขโฟลเดอร์ปลายทาง กรุณาให้เจ้าของโฟลเดอร์แชร์สิทธิ์ “แก้ไขได้ (Editor)” หรือสลับไปใช้บัญชี Google ที่เป็นเจ้าของโฟลเดอร์';
  }
  if (status === 404) {
    return 'ไม่พบโฟลเดอร์ Google Drive ปลายทาง หรือบัญชี Google นี้ยังไม่ได้รับสิทธิ์เข้าถึงโฟลเดอร์ดังกล่าว';
  }
  return apiMessage
    ? `Google Drive แจ้งข้อผิดพลาด: ${apiMessage}`
    : `ไม่สามารถเชื่อมต่อ Google Drive ได้ (HTTP ${status})`;
}
