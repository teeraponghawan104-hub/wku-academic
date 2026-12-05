import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientZipBytes,
  isInternalSubmissionTaskRow,
  parseSubmissionRecordsFromTaskRows,
  parseSubmissionSettingsFromTaskRows,
  serializeSubmissionRecordRow,
  serializeSubmissionSettingRow,
} from './supabaseSubmissions';

test('serializes and parses submission settings via unit_tasks rows and filters them from normal unit tasks', () => {
  const row = serializeSubmissionSettingRow({
    workItemId: 'item-13',
    unitId: 'unit-academic',
    enabled: true,
    deadline: '2026-12-15',
    note: 'ส่งไฟล์ PDF ภายในกำหนด',
    targetDriveUrl: 'https://drive.google.com/drive/folders/1idOTiBjxEj9YN29qp5MSK-MrJgs_GFQ9?usp=sharing',
  });

  assert.equal(isInternalSubmissionTaskRow(row), true);
  assert.equal(
    isInternalSubmissionTaskRow({ id: 'task-1234', title: 'งานทะเบียนนักเรียน' }),
    false,
  );

  const parsed = parseSubmissionSettingsFromTaskRows([row]);
  assert.equal(parsed['item-13']?.enabled, true);
  assert.equal(parsed['item-13']?.deadline, '2026-12-15');
  assert.equal(parsed['item-13']?.note, 'ส่งไฟล์ PDF ภายในกำหนด');
  assert.equal(
    parsed['item-13']?.targetDriveUrl,
    'https://drive.google.com/drive/folders/1idOTiBjxEj9YN29qp5MSK-MrJgs_GFQ9?usp=sharing',
  );
});

test('rejects invalid non-folder Google Drive URLs when serializing submission settings', () => {
  assert.throws(
    () =>
      serializeSubmissionSettingRow({
        workItemId: 'item-13',
        unitId: 'unit-academic',
        enabled: true,
        targetDriveUrl: 'https://example.com/not-a-drive-folder',
      }),
    /ลิงก์โฟลเดอร์ Google Drive ปลายทางไม่ถูกต้อง/,
  );
});

test('serializes and parses teacher submission records with Drive and storage metadata', () => {
  const { row } = serializeSubmissionRecordRow({
    id: 'subrec-test01',
    workItemId: 'item-13',
    workItemTitle: 'ตารางติว O-net นักเรียน ม.6',
    workItemCode: 'AC-13',
    memberId: 'mem-01',
    teacherName: 'นายสีลา มะเค็ง',
    unitId: 'unit-academic',
    unitName: 'กลุ่มบริหารงานวิชาการ',
    fileName: 'onet-plan.pdf',
    fileSize: 24500,
    mimeType: 'application/pdf',
    driveFileUrl: 'https://drive.google.com/file/d/abc123/view',
    driveFolderUrl: 'https://drive.google.com/drive/folders/xyz789',
    note: 'ส่งเรียบร้อยครับ',
    submittedAt: '2026-12-04T12:00:00.000Z',
  });

  assert.equal(isInternalSubmissionTaskRow(row), true);
  const records = parseSubmissionRecordsFromTaskRows([row]);
  assert.equal(records.length, 1);
  assert.equal(records[0].workItemId, 'item-13');
  assert.equal(records[0].teacherName, 'นายสีลา มะเค็ง');
  assert.equal(records[0].driveUploaded, true);
  assert.equal(records[0].driveFileUrl, 'https://drive.google.com/file/d/abc123/view');
  assert.equal(records[0].folderPath, 'ตารางติว O-net นักเรียน ม.6/นายสีลา มะเค็ง');
});

test('builds valid UTF-8 client PKZIP bytes with Thai folder names', () => {
  const encoder = new TextEncoder();
  const zip = buildClientZipBytes([
    {
      path: 'ตารางติว O-net/นายสีลา มะเค็ง/แผนการสอน.txt',
      data: encoder.encode('เอกสารทดสอบ'),
    },
  ]);

  // Verify PKZIP Local File Header signature 0x04034b50 (PK\x03\x04)
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
  assert.ok(zip.length > 60);
});
