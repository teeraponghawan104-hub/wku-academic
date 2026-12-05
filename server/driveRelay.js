import { isValidAppsScriptExecUrl } from './submissionsStore.js';

const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 30000;

function isAllowedAppsScriptHost(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'script.google.com' || host === 'script.googleusercontent.com';
  } catch {
    return false;
  }
}

async function postToAppsScript(webAppUrl, payload) {
  if (!isValidAppsScriptExecUrl(webAppUrl)) {
    throw new Error('ลิงก์เว็บแอป Google Apps Script ไม่ถูกต้อง (ต้องลงท้ายด้วย /exec)');
  }

  let currentUrl = webAppUrl.trim();
  let method = 'POST';
  let body = JSON.stringify(payload);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedAppsScriptHost(currentUrl)) {
      throw new Error('ไม่อนุญาตให้เชื่อมต่อปลายทางนอก Google Apps Script');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let res;
    try {
      res = await fetch(currentUrl, {
        method,
        headers:
          method === 'POST'
            ? {
                'Content-Type': 'application/json; charset=utf-8',
                Accept: 'application/json',
              }
            : {
                Accept: 'application/json',
              },
        body: method === 'POST' ? body : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error('เชื่อมต่อ Google Apps Script ใช้เวลานานเกินกำหนด กรุณาลองใหม่อีกครั้ง');
      }
      throw new Error('ไม่สามารถเชื่อมต่อไปยัง Google Apps Script ได้ในขณะนี้');
    } finally {
      clearTimeout(timer);
    }

    // Apps Script executes doPost() on POST and responds with 302 to script.googleusercontent.com/macros/echo
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location') || '';
      if (!location) {
        throw new Error('ไม่ได้รับเส้นทางตอบกลับจาก Google Apps Script');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedAppsScriptHost(nextUrl)) {
        throw new Error(
          'Google Apps Script ส่งกลับหน้าเข้าสู่ระบบ — กรุณาตรวจสอบว่าตั้งค่า "ผู้ที่มีสิทธิ์เข้าถึง (Who has access)" เป็น "ทุกคน (Anyone)" แล้ว Deploy ใหม่',
        );
      }
      currentUrl = nextUrl;
      method = 'GET';
      body = undefined;
      continue;
    }

    const rawText = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const looksLikeLogin =
        rawText.includes('accounts.google.com') ||
        rawText.includes('ServiceLogin') ||
        rawText.includes('Sign in');
      if (looksLikeLogin) {
        throw new Error(
          'สคริปต์ยังไม่ได้เปิดสิทธิ์สาธารณะ — กรุณาไปที่ Apps Script → Deploy → ตั้งค่า "ผู้ที่มีสิทธิ์เข้าถึง" เป็น "ทุกคน (Anyone)" แล้วคัดลอกลิงก์ /exec ใหม่',
        );
      }
      throw new Error(
        `Google Apps Script ตอบกลับผิดรูปแบบ (HTTP ${res.status}) กรุณาตรวจสอบโค้ดและ Deploy เป็น Web app อีกครั้ง`,
      );
    }

    if (!res.ok || !parsed?.ok) {
      throw new Error(
        parsed?.error || `Google Apps Script แจ้งข้อผิดพลาด (HTTP ${res.status})`,
      );
    }

    return parsed;
  }

  throw new Error('Google Apps Script เปลี่ยนเส้นทางมากเกินไป กรุณาตรวจสอบลิงก์ /exec');
}

export async function testDriveRelay({ webAppUrl, sharedSecret, targetFolderId = '' }) {
  const result = await postToAppsScript(webAppUrl, {
    action: 'test',
    secret: sharedSecret,
    targetFolderId: targetFolderId || '',
  });
  return {
    ok: true,
    message: result.message || 'เชื่อมต่อ Google Drive สำเร็จ',
    folderName: result.folderName || '',
  };
}

export async function uploadFileViaDriveRelay({
  webAppUrl,
  sharedSecret,
  targetFolderId,
  workItemTitle,
  teacherName,
  fileName,
  mimeType,
  contentBase64,
  note = '',
}) {
  const result = await postToAppsScript(webAppUrl, {
    action: 'upload',
    secret: sharedSecret,
    targetFolderId,
    workItemTitle,
    teacherName,
    fileName,
    mimeType,
    contentBase64,
    note,
  });

  return {
    driveFileId: String(result.driveFileId || '').trim(),
    driveFileUrl: String(result.driveFileUrl || '').trim(),
    driveFolderUrl: String(result.driveFolderUrl || '').trim(),
    folderName: String(result.folderName || teacherName || '').trim(),
  };
}
