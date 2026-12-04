import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSafeMimeTypeForExtension,
  isAllowedExtension,
  resolveSafeSubmissionFilePath,
  sanitizeFolderSegment,
  sanitizeUploadFileName,
} from './submissionsStore.js';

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
