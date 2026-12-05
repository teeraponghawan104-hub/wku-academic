import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGoogleDriveFolderId,
  getSafeMimeTypeForExtension,
  isAllowedExtension,
  isValidAppsScriptExecUrl,
  resolveSafeSubmissionFilePath,
  sanitizeFolderSegment,
  sanitizeUploadFileName,
} from './submissionsStore.js';
import { buildZipBuffer, crc32, dedupeArchivePath } from './zipBuilder.js';

test('resolveSafeSubmissionFilePath rejects path traversal attempts', () => {
  assert.throws(() => resolveSafeSubmissionFilePath('../../etc/passwd'));
  assert.throws(() => resolveSafeSubmissionFilePath('งานแผน/../../../secret.json'));
  assert.throws(() => resolveSafeSubmissionFilePath('..'));

  const okPath = resolveSafeSubmissionFilePath('งานแผนการสอน/นายสุทธิศักดิ์ เกตษา/plan.pdf');
  assert.ok(okPath.includes('งานแผนการสอน'));
  assert.ok(okPath.endsWith('plan.pdf'));
});

test('sanitizeUploadFileName strips directories and preserves safe extension', () => {
  const result = sanitizeUploadFileName('../../แผนการสอน:ม6?.PDF');
  assert.equal(result.ext, '.pdf');
  assert.equal(result.displayFileName, 'แผนการสอน ม6.pdf');
});

test('extension allowlist and safe MIME map block executable/HTML types', () => {
  assert.equal(isAllowedExtension('.pdf'), true);
  assert.equal(isAllowedExtension('.docx'), true);
  assert.equal(isAllowedExtension('.html'), false);
  assert.equal(isAllowedExtension('.svg'), false);
  assert.equal(isAllowedExtension('.js'), false);

  assert.equal(getSafeMimeTypeForExtension('.pdf'), 'application/pdf');
  assert.equal(getSafeMimeTypeForExtension('.html'), 'application/octet-stream');
  assert.equal(sanitizeFolderSegment('...///**'), 'ทั่วไป');
});

test('extractGoogleDriveFolderId extracts folder IDs from Drive folder URLs only', () => {
  assert.equal(
    extractGoogleDriveFolderId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWx?usp=sharing'),
    '1AbCdEfGhIjKlMnOpQrStUvWx',
  );
  assert.equal(
    extractGoogleDriveFolderId('https://drive.google.com/drive/u/0/folders/9ZyXwVuTsRqPoNmLkJiHg'),
    '9ZyXwVuTsRqPoNmLkJiHg',
  );
  assert.equal(
    extractGoogleDriveFolderId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWx'),
    '1AbCdEfGhIjKlMnOpQrStUvWx',
  );
  assert.equal(extractGoogleDriveFolderId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view'), '');
  assert.equal(extractGoogleDriveFolderId('https://evil.example.com/drive/folders/1AbCdEfGhIjKlMnOp'), '');
});

test('isValidAppsScriptExecUrl strictly allows Google Apps Script exec URLs over HTTPS', () => {
  assert.equal(
    isValidAppsScriptExecUrl('https://script.google.com/macros/s/AKfycbx12345_abc-XYZ/exec'),
    true,
  );
  assert.equal(
    isValidAppsScriptExecUrl('https://script.google.com/a/macros/school.ac.th/s/AKfycbx12345/exec'),
    true,
  );
  assert.equal(isValidAppsScriptExecUrl('http://script.google.com/macros/s/AKfycbx12345/exec'), false);
  assert.equal(isValidAppsScriptExecUrl('https://script.google.com/macros/s/AKfycbx12345/dev'), false);
  assert.equal(isValidAppsScriptExecUrl('http://127.0.0.1:3001/exec'), false);
  assert.equal(isValidAppsScriptExecUrl('http://169.254.169.254/latest/meta-data'), false);
});

test('zipBuilder creates valid UTF-8 PKZIP archives and neutralizes traversal or duplicate paths', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);

  const used = new Set();
  assert.equal(dedupeArchivePath(used, '../../งานแผน/ครู ก/plan.pdf'), 'งานแผน/ครู ก/plan.pdf');
  assert.equal(dedupeArchivePath(used, 'งานแผน/ครู ก/plan.pdf'), 'งานแผน/ครู ก/plan (2).pdf');

  const zip = buildZipBuffer([
    {
      path: 'งานแผนการสอน/นายสุทธิศักดิ์ เกตษา/แผน_ม6.txt',
      data: Buffer.from('เนื้อหาแผนการสอน', 'utf8'),
      mtime: new Date('2026-12-04T03:30:00.000Z'),
    },
    {
      path: 'งานแผนการสอน/นายสุทธิศักดิ์ เกตษา/แผน_ม6.txt',
      data: Buffer.from('ฉบับแก้ไขเพิ่มเติมซ้ำๆ'.repeat(20), 'utf8'),
    },
  ]);

  assert.equal(zip.readUInt32LE(0), 0x04034b50); // Local File Header signature
  assert.equal(zip.readUInt16LE(6), 0x0800); // UTF-8 filename bit flag
  const eocdOffset = zip.length - 22;
  assert.equal(zip.readUInt32LE(eocdOffset), 0x06054b50); // EOCD signature
  assert.equal(zip.readUInt16LE(eocdOffset + 8), 2); // Total entries
  assert.ok(zip.includes(Buffer.from('แผน_ม6 (2).txt', 'utf8')));
});


