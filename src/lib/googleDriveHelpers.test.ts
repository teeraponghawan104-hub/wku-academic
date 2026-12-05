import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDriveFileUrl,
  buildDriveFolderUrl,
  escapeDriveQueryValue,
  isValidGoogleDriveUrl,
  parseDriveApiError,
  sanitizeDriveFolderSegment,
} from './googleDriveHelpers.ts';

describe('googleDriveHelpers', () => {
  it('escapes backslashes and single quotes for Drive API query strings', () => {
    assert.equal(escapeDriveQueryValue("O'Connor\\Room 1"), "O\\'Connor\\\\Room 1");
    assert.equal(escapeDriveQueryValue('นายศักดิ์ชัย แสงมาศ'), 'นายศักดิ์ชัย แสงมาศ');
  });

  it('sanitizes Drive folder segments while preserving Thai names', () => {
    assert.equal(sanitizeDriveFolderSegment('  นายศักดิ์ชัย / แสงมาศ:*?  '), 'นายศักดิ์ชัย แสงมาศ');
    assert.equal(sanitizeDriveFolderSegment('///', 'ครูผู้ส่งงาน'), 'ครูผู้ส่งงาน');
    assert.equal(sanitizeDriveFolderSegment('a'.repeat(120)).length, 80);
  });

  it('validates only https Google Drive and Google Docs URLs', () => {
    assert.equal(
      isValidGoogleDriveUrl('https://drive.google.com/drive/folders/1idOTiBjxEj9YN29qp5MSK-MrJgs_GFQ9'),
      true,
    );
    assert.equal(isValidGoogleDriveUrl('https://docs.google.com/document/d/abc123/edit'), true);
    assert.equal(isValidGoogleDriveUrl('http://drive.google.com/file/d/123/view'), false);
    assert.equal(isValidGoogleDriveUrl('https://evil.example.com/drive.google.com'), false);
    assert.equal(isValidGoogleDriveUrl('javascript:alert(1)'), false);
    assert.equal(isValidGoogleDriveUrl(''), false);
  });

  it('builds canonical Google Drive folder and file URLs', () => {
    assert.equal(
      buildDriveFolderUrl('1idOTiBjxEj9YN29qp5MSK-MrJgs_GFQ9'),
      'https://drive.google.com/drive/folders/1idOTiBjxEj9YN29qp5MSK-MrJgs_GFQ9',
    );
    assert.equal(
      buildDriveFileUrl('file_abc_123'),
      'https://drive.google.com/file/d/file_abc_123/view',
    );
  });

  it('maps Google Drive HTTP status codes into clear Thai error messages', () => {
    assert.match(parseDriveApiError(401, '{}'), /หมดอายุ/);
    assert.match(parseDriveApiError(403, '{}'), /ไม่มีสิทธิ์แก้ไข/);
    assert.match(parseDriveApiError(404, '{}'), /ไม่พบโฟลเดอร์/);
    assert.match(
      parseDriveApiError(500, JSON.stringify({ error: { message: 'Backend error' } })),
      /Backend error/,
    );
  });
});
