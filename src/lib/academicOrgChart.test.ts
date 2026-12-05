import test from 'node:test';
import assert from 'node:assert/strict';
import type { PortalUnit, UnitMember } from '../types';
import {
  applyTierToPosition,
  buildAcademicOrgChart,
  chunkStaffRows,
  getMissingOfficialOrgMembers,
  inferAcademicOrgTier,
  isExcludedAcademicOrgMember,
  normalizeThaiPersonName,
} from './academicOrgChart';

function makeMember(overrides: Partial<UnitMember> = {}): UnitMember {
  return {
    id: 'm-1',
    unitId: 'unit-academic',
    fullName: 'นายสุทธิศักดิ์ เกตษา',
    position: 'หัวหน้ากลุ่มบริหารงานวิชาการ',
    photoUrl: 'https://example.com/sutthisak.jpg',
    hasLogin: true,
    order: 1,
    updatedAt: '2026-01-01',
    tasks: [],
    ...overrides,
  };
}

function makeAcademicUnit(members: UnitMember[]): PortalUnit {
  return {
    id: 'unit-academic',
    unitType: 'academic',
    name: 'กลุ่มบริหารงานวิชาการ',
    shortName: 'งานวิชาการ',
    description: 'โครงสร้างกลุ่มบริหารงานวิชาการ',
    iconImageUrl: '/school-logo.png',
    color: '#006BFF',
    order: 1,
    updatedAt: '2026-01-01',
    members,
    tasks: [],
  };
}

test('builds exact 3 leadership tiers and 4 staff members without ครูมยุรา and ครูรณ when unseeded', () => {
  const chart = buildAcademicOrgChart(null);

  assert.equal(chart.isUsingLegacyTemplates, true);
  assert.equal(chart.leadership.length, 3);
  assert.equal(chart.staff.length, 4);
  assert.equal(chart.totalMembers, 7);

  assert.deepEqual(
    chart.leadership.map((n) => [n.fullName, n.roleTitle]),
    [
      ['นายสีลา มะเค็ง', 'ผู้อำนวยการโรงเรียน'],
      ['นายไกรสร คำชีลอง', 'รองผู้อำนวยการโรงเรียน'],
      ['นายสุทธิศักดิ์ เกตษา', 'หัวหน้ากลุ่มบริหารงานวิชาการ'],
    ]
  );

  assert.deepEqual(
    chart.staff.map((n) => n.fullName),
    [
      'นายนิติพงษ์ หลาวทอง',
      'นางอำมาลา เกตษา',
      'นายนัฐปกร ขุนพันธ์',
      'นางสาวทิพย์พาพรรณ เงินถม',
    ]
  );
});

test('hydrates legacy 3-member DB with templates and deduplicates shared photos', () => {
  const sharedWrongPhoto = 'https://example.com/nitipong-duplicate.jpg';
  const unit = makeAcademicUnit([
    makeMember({
      id: 'db-sutthisak',
      fullName: 'นายสุทธิศักดิ์ เกตษา',
      photoUrl: 'https://example.com/sutthisak-hd.jpg',
      order: 1,
      tasks: [
        {
          id: 't-1',
          unitId: 'unit-academic',
          memberId: 'db-sutthisak',
          title: 'แผนปฏิบัติการวิชาการ',
          description: '',
          driveUrl: 'https://drive.google.com/example',
          iconImageUrl: '',
          order: 1,
          updatedAt: '2026-01-01',
        },
      ],
    }),
    makeMember({
      id: 'db-ammala',
      fullName: 'นางอำมาลา เกตษา',
      photoUrl: sharedWrongPhoto,
      position: '• งานทะเบียน\n• งานตรวจสอบวุฒิการศึกษา\n• งานประเมินสมรรถนะสำคัญของผู้เรียน',
      order: 2,
    }),
    makeMember({
      id: 'db-nitipong',
      fullName: 'นายนิติพงษ์ หลาวทอง',
      photoUrl: sharedWrongPhoto,
      position: '• งานทะเบียน\n• งานสื่อ นวัตกรรม ICT\n• งานข้อมูลนักเรียนรายบุคคล (DMC)',
      order: 3,
    }),
  ]);

  const chart = buildAcademicOrgChart(unit);
  assert.equal(chart.isUsingLegacyTemplates, true);
  assert.equal(chart.leadership[2].isPersisted, true);
  assert.equal(chart.leadership[0].isPersisted, false);
  assert.equal(chart.leadership[2].photoUrl, 'https://example.com/sutthisak-hd.jpg');
  assert.equal(chart.staff[0].photoUrl, '/assets/org/nitipong.jpg');
  assert.equal(chart.staff[1].photoUrl, '/assets/org/ammala.jpg');
  assert.equal(getMissingOfficialOrgMembers(unit).length, 4);
});

test('switches to 100% live DB-driven mode once admin adds or edits members', () => {
  const unit = makeAcademicUnit([
    makeMember({
      id: 'm-dir',
      fullName: 'นายสีลา มะเค็ง (แก้ไขชื่อ)',
      position: 'ผู้อำนวยการโรงเรียน',
      photoUrl: '/assets/org/sala.jpg',
      order: 1,
    }),
    makeMember({
      id: 'm-dep',
      fullName: 'นายไกรสร คำชีลอง',
      position: 'รองผู้อำนวยการโรงเรียน',
      photoUrl: '/assets/org/kraisorn.jpg',
      order: 2,
    }),
    makeMember({
      id: 'm-head',
      fullName: 'นายสุทธิศักดิ์ เกตษา',
      position: 'หัวหน้ากลุ่มบริหารงานวิชาการ',
      photoUrl: '/assets/org/sutthisak.jpg',
      order: 3,
    }),
    makeMember({
      id: 'm-s1',
      fullName: 'นายสมชาย ทดสอบ',
      position: 'งานวัดผล\nงานหลักสูตร',
      photoUrl: 'https://example.com/somchai.jpg',
      order: 4,
    }),
  ]);

  const chart = buildAcademicOrgChart(unit);
  assert.equal(chart.isUsingLegacyTemplates, false);
  assert.equal(chart.totalMembers, 4);
  assert.equal(chart.leadership.length, 3);
  assert.equal(chart.leadership[0].fullName, 'นายสีลา มะเค็ง (แก้ไขชื่อ)');
  assert.equal(chart.staff.length, 1);
  assert.equal(chart.staff[0].fullName, 'นายสมชาย ทดสอบ');
  assert.deepEqual(chart.staff[0].duties, ['งานวัดผล', 'งานหลักสูตร']);
  assert.equal(chart.staff[0].isPersisted, true);
});

test('infers org tiers and applies tier changes cleanly even with invisible chars or bullet prefixes', () => {
  assert.equal(inferAcademicOrgTier('ผู้อำนวยการโรงเรียน'), 'director');
  assert.equal(inferAcademicOrgTier('รองผู้อำนวยการโรงเรียน'), 'deputy');
  assert.equal(inferAcademicOrgTier('หัวหน้ากลุ่มบริหารงานวิชาการ'), 'head');
  assert.equal(inferAcademicOrgTier('\u200b• หัวหน้ากลุ่มบริหารงานวิชาการ'), 'head');
  assert.equal(inferAcademicOrgTier('งานทะเบียน\nงานสื่อ ICT'), 'staff');

  assert.equal(applyTierToPosition('director', ''), 'ผู้อำนวยการโรงเรียน');
  assert.equal(applyTierToPosition('deputy', 'ผู้อำนวยการโรงเรียน'), 'รองผู้อำนวยการโรงเรียน');
  assert.equal(applyTierToPosition('staff', 'ผู้อำนวยการโรงเรียน'), '');
  assert.equal(applyTierToPosition('staff', 'งานทะเบียน\nงานวัดผล'), 'งานทะเบียน\nงานวัดผล');

  const highOrderLegacy = makeAcademicUnit([
    makeMember({ id: 'a', fullName: 'นายสุทธิศักดิ์ เกตษา', order: 10 }),
    makeMember({ id: 'b', fullName: 'นางอำมาลา เกตษา', position: 'งานทะเบียน', order: 11 }),
    makeMember({ id: 'c', fullName: 'นายนิติพงษ์ หลาวทอง', position: 'งานทะเบียน', order: 12 }),
  ]);
  assert.equal(buildAcademicOrgChart(highOrderLegacy).totalMembers, 7);
});

test('chunks staff rows symmetrically for any count across sidebar and full variants', () => {
  const makeNodes = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `n-${i}`,
      tier: 'staff' as const,
      fullName: `ครู ${i + 1}`,
      duties: [],
      photoUrl: '',
      isCroppedBoardPhoto: false,
      isPersisted: true,
      tasks: [],
      memberRecord: makeMember({ id: `n-${i}`, fullName: `ครู ${i + 1}` }),
    }));

  assert.deepEqual(chunkStaffRows(makeNodes(4), 'sidebar').map((r) => r.length), [2, 2]);
  assert.deepEqual(chunkStaffRows(makeNodes(5), 'sidebar').map((r) => r.length), [2, 2, 1]);
  assert.deepEqual(chunkStaffRows(makeNodes(4), 'full').map((r) => r.length), [2, 2]);
  assert.deepEqual(chunkStaffRows(makeNodes(3), 'full').map((r) => r.length), [3]);
  assert.deepEqual(chunkStaffRows(makeNodes(5), 'full').map((r) => r.length), [3, 2]);
  assert.deepEqual(chunkStaffRows(makeNodes(6), 'full').map((r) => r.length), [3, 3]);
});

test('excludes ครูมยุรา and ครูรณ in helper check and normalizes Thai names', () => {
  assert.equal(isExcludedAcademicOrgMember('นางสาวมยุรา สอนภักดี'), true);
  assert.equal(isExcludedAcademicOrgMember('นายรณสิทธิ์ ประดับศรี'), true);
  assert.equal(
    normalizeThaiPersonName('นาย สีลา   มะเค็ง'),
    normalizeThaiPersonName('สีลามะเค็ง')
  );
});
