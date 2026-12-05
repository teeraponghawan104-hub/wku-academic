import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSubmissionFolderPath,
  buildTrackingCsv,
  buildTrackingSummary,
  formatFileSize,
  formatThaiDateTime,
  isSafeHttpUrl,
  sanitizeFolderPart,
} from './submissionHelpers';
import type { PortalUnit, WorkSubmission } from '../types';

const SAMPLE_UNITS: PortalUnit[] = [
  {
    id: 'unit-academic',
    unitType: 'academic',
    name: 'กลุ่มบริหารงานวิชาการ',
    shortName: 'วิชาการ',
    description: '',
    iconImageUrl: '',
    color: '#0058e0',
    order: 1,
    updatedAt: '2026-12-01T00:00:00Z',
    tasks: [],
    members: [
      {
        id: 'mem-1',
        unitId: 'unit-academic',
        fullName: 'นายสุทธิศักดิ์ เกตษา',
        position: 'หัวหน้ากลุ่มบริหารงานวิชาการ',
        photoUrl: '',
        hasLogin: true,
        order: 1,
        updatedAt: '2026-12-01T00:00:00Z',
        tasks: [],
      },
      {
        id: 'mem-2',
        unitId: 'unit-academic',
        fullName: 'นางอำมาลา เกตษา',
        position: 'งานทะเบียน',
        photoUrl: '',
        hasLogin: true,
        order: 2,
        updatedAt: '2026-12-01T00:00:00Z',
        tasks: [],
      },
    ],
  },
];

const SAMPLE_SUBMISSIONS: WorkSubmission[] = [
  {
    id: 'sub-1',
    workItemId: 'item-plan',
    workItemTitle: 'งานแผนการสอน',
    memberId: 'mem-1',
    teacherName: 'นายสุทธิศักดิ์ เกตษา',
    unitId: 'unit-academic',
    unitName: 'วิชาการ',
    folderPath: 'งานแผนการสอน/นายสุทธิศักดิ์ เกตษา',
    fileName: 'แผนการสอน_ม6.pdf',
    mimeType: 'application/pdf',
    fileSize: 1024 * 500,
    hasFile: true,
    externalUrl: '',
    note: 'ส่งครบแล้ว',
    submittedAt: '2026-12-04T03:30:00.000Z',
  },
];

test('sanitizeFolderPart removes path traversal and illegal filename characters', () => {
  assert.equal(sanitizeFolderPart('../งานแผน/การสอน*?:'), 'งานแผน การสอน');
  assert.equal(sanitizeFolderPart('   ...  ', 'ค่าเริ่มต้น'), 'ค่าเริ่มต้น');
});

test('buildSubmissionFolderPath creates WorkItem/Teacher/File structure', () => {
  assert.equal(
    buildSubmissionFolderPath('งานแผนการสอน', 'นายสุทธิศักดิ์ เกตษา'),
    'งานแผนการสอน/นายสุทธิศักดิ์ เกตษา',
  );
  assert.equal(
    buildSubmissionFolderPath('งานแผนการสอน', 'นายสุทธิศักดิ์ เกตษา', 'แผน_ม6.pdf'),
    'งานแผนการสอน/นายสุทธิศักดิ์ เกตษา/แผน_ม6.pdf',
  );
});

test('buildTrackingSummary accurately separates submitted vs pending teachers', () => {
  const summary = buildTrackingSummary(SAMPLE_UNITS, SAMPLE_SUBMISSIONS, 'item-plan');
  assert.equal(summary.totalTeachers, 2);
  assert.equal(summary.submittedCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.totalFiles, 1);
  assert.equal(summary.completionRate, 50);

  const teacher1 = summary.rows.find((r) => r.memberId === 'mem-1');
  const teacher2 = summary.rows.find((r) => r.memberId === 'mem-2');
  assert.equal(teacher1?.submitted, true);
  assert.equal(teacher1?.submissionCount, 1);
  assert.equal(teacher2?.submitted, false);
  assert.equal(teacher2?.latestSubmittedAt, null);
});

test('buildTrackingCsv prefixes UTF-8 BOM and neutralizes formula injection', () => {
  const summary = buildTrackingSummary(
    [
      {
        ...SAMPLE_UNITS[0],
        members: [
          {
            ...SAMPLE_UNITS[0].members[0],
            fullName: '=HYPERLINK("http://evil")',
          },
        ],
      },
    ],
    [],
    'item-plan',
  );
  const csv = buildTrackingCsv('งานแผนการสอน', summary.rows);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes("'=HYPERLINK"));
});

test('formatFileSize and formatThaiDateTime format cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
  assert.equal(formatThaiDateTime(null), '-');
  assert.ok(formatThaiDateTime('2026-12-04T03:30:00.000Z').includes('2569'));
});

test('isSafeHttpUrl allows only http and https protocols', () => {
  assert.equal(isSafeHttpUrl('https://drive.google.com/file/d/abc'), true);
  assert.equal(isSafeHttpUrl('http://example.com/doc.pdf'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

import { extractGoogleDriveFolderId, isValidAppsScriptExecUrl } from './driveUtils';
import { generateAppsScriptCode } from './appsScriptTemplate';

test('client Drive folder ID & Apps Script helpers validate cleanly', () => {
  assert.equal(
    extractGoogleDriveFolderId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQr'),
    '1AbCdEfGhIjKlMnOpQr',
  );
  assert.equal(
    extractGoogleDriveFolderId('https://drive.google.com/drive/u/0/folders/9ZyXwVuTsRqPoNmLkJiHg?usp=sharing'),
    '9ZyXwVuTsRqPoNmLkJiHg',
  );
  assert.equal(extractGoogleDriveFolderId('https://example.com/folders/123'), '');
  assert.equal(isValidAppsScriptExecUrl('https://script.google.com/macros/s/AKfycb123/exec'), true);
  assert.equal(isValidAppsScriptExecUrl('https://example.com/exec'), false);

  const code = generateAppsScriptCode('abc123secret');
  assert.ok(code.includes("var RELAY_SECRET = 'abc123secret';"));
  assert.ok(code.includes('function doPost(e)'));
  assert.ok(code.includes('findOrCreateSubfolder'));
});
