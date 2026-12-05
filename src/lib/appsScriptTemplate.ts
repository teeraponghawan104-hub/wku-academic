export function generateAppsScriptCode(sharedSecret: string): string {
  const safeSecret = String(sharedSecret || '').replace(/['\\\r\n]/g, '');
  return `// =========================================================================
// ตัวช่วยส่งไฟล์งานวิชาการเข้าโฟลเดอร์ Google Drive อัตโนมัติ (โรงเรียนวรคุณอุปถัมภ์)
// วิธีติดตั้ง:
//   1. เปิด https://script.google.com/home/projects/create ด้วยบัญชี Google ฝ่ายวิชาการ
//   2. ลบโค้ดเดิมทั้งหมด วางโค้ดนี้ลงไป แล้วกดบันทึก (Ctrl+S)
//   3. กด "ทำให้ใช้งานได้ (Deploy)" -> "การทำให้ใช้งานได้รายการใหม่" -> เลือก "เว็บแอป (Web app)"
//      - เรียกใช้ในฐานะ (Execute as): ฉัน (Me)
//      - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
//   4. คัดลอก URL เว็บแอป (ลงท้ายด้วย /exec) ไปวางในหน้า "ติดตามการส่งงาน" ของเว็บโรงเรียน
// =========================================================================

var RELAY_SECRET = '${safeSecret}';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sanitizeName(name, fallback) {
  var cleaned = String(name || '')
    .replace(/[\\\\/:*?"<>|]+/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function findOrCreateSubfolder(parentFolder, folderName) {
  var cleanName = sanitizeName(folderName, 'ครูผู้ส่งงาน');
  var existing = parentFolder.getFoldersByName(cleanName);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(cleanName);
}

function doGet() {
  return jsonResponse({
    ok: true,
    message: 'Worakhun Academic Google Drive Bridge is ready.',
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'ไม่พบข้อมูลที่ส่งเข้ามา' });
    }

    var payload = JSON.parse(e.postData.contents);
    if (!RELAY_SECRET || payload.secret !== RELAY_SECRET) {
      return jsonResponse({
        ok: false,
        error: 'รหัสลับไม่ตรงกัน กรุณาคัดลอกโค้ด Apps Script ล่าสุดแล้ว Deploy ใหม่',
      });
    }

    if (payload.action === 'test') {
      if (payload.targetFolderId) {
        try {
          var testFolder = DriveApp.getFolderById(payload.targetFolderId);
          return jsonResponse({
            ok: true,
            folderName: testFolder.getName(),
            message: 'เชื่อมต่อสำเร็จ พร้อมส่งไฟล์เข้าโฟลเดอร์ "' + testFolder.getName() + '" แล้ว',
          });
        } catch (folderErr) {
          return jsonResponse({
            ok: false,
            error:
              'เข้าถึงโฟลเดอร์ปลายทางไม่ได้ กรุณาตรวจสอบว่าเจ้าของโฟลเดอร์แชร์สิทธิ์ "แก้ไขได้ (Editor)" ให้บัญชีที่ติดตั้งสคริปต์นี้แล้ว',
          });
        }
      }
      return jsonResponse({
        ok: true,
        message: 'เชื่อมต่อ Google Apps Script สำเร็จ พร้อมส่งไฟล์เข้า Google Drive แล้ว',
      });
    }

    if (payload.action === 'upload') {
      var targetFolderId = String(payload.targetFolderId || '').trim();
      if (!targetFolderId) {
        return jsonResponse({ ok: false, error: 'ไม่พบรหัสโฟลเดอร์ Google Drive ปลายทาง' });
      }

      var parentFolder;
      try {
        parentFolder = DriveApp.getFolderById(targetFolderId);
      } catch (openErr) {
        return jsonResponse({
          ok: false,
          error:
            'ไม่สามารถเปิดโฟลเดอร์ Google Drive ปลายทางได้ (กรุณาแชร์สิทธิ์ "แก้ไขได้ / Editor" ให้บัญชีที่ติดตั้งสคริปต์)',
        });
      }

      var teacherFolder = findOrCreateSubfolder(parentFolder, payload.teacherName);
      var bytes = Utilities.base64Decode(String(payload.contentBase64 || ''));
      var safeFileName = sanitizeName(payload.fileName, 'submission');
      var mimeType = String(payload.mimeType || 'application/octet-stream');
      var blob = Utilities.newBlob(bytes, mimeType, safeFileName);
      var createdFile = teacherFolder.createFile(blob);

      if (payload.note) {
        createdFile.setDescription('หมายเหตุผู้ส่ง: ' + String(payload.note).slice(0, 500));
      }

      return jsonResponse({
        ok: true,
        driveFileId: createdFile.getId(),
        driveFileUrl: createdFile.getUrl(),
        driveFolderUrl: teacherFolder.getUrl(),
        folderName: teacherFolder.getName(),
      });
    }

    return jsonResponse({ ok: false, error: 'ไม่รองรับคำสั่งนี้' });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : 'เกิดข้อผิดพลาดใน Google Apps Script',
    });
  }
}
`;
}
