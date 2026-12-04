import type { PortalUnit, WorkSubmission } from '../types';

export interface TeacherTrackingRow {
  memberId: string;
  fullName: string;
  position: string;
  unitId: string;
  unitName: string;
  submitted: boolean;
  submissionCount: number;
  latestSubmittedAt: string | null;
  submissions: WorkSubmission[];
}

export interface TrackingSummary {
  totalTeachers: number;
  submittedCount: number;
  pendingCount: number;
  totalFiles: number;
  completionRate: number;
  rows: TeacherTrackingRow[];
}

export function sanitizeFolderPart(raw: string, fallback = 'ทั่วไป'): string {
  const cleaned = String(raw || '')
    .replace(/\0/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 80)
    .trim();
  return cleaned || fallback;
}

export function buildSubmissionFolderPath(
  workItemTitle: string,
  teacherName: string,
  fileName?: string,
): string {
  const workFolder = sanitizeFolderPart(workItemTitle, 'งานวิชาการ');
  const teacherFolder = sanitizeFolderPart(teacherName, 'ครูผู้ส่งงาน');
  const cleanFile = fileName ? sanitizeFolderPart(fileName, '') : '';
  return cleanFile
    ? `${workFolder}/${teacherFolder}/${cleanFile}`
    : `${workFolder}/${teacherFolder}`;
}

export function formatThaiDateTime(isoString?: string | null): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const day = Number(get('day'));
    const monthIdx = Number(get('month')) - 1;
    const year = Number(get('year')) + 543;
    const hour = get('hour');
    const minute = get('minute');
    return `${day} ${months[monthIdx] || ''} ${year} เวลา ${hour}:${minute} น.`;
  } catch {
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear() + 543;
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year} เวลา ${hh}:${mm} น.`;
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildTrackingSummary(
  units: PortalUnit[],
  submissions: WorkSubmission[],
  workItemId: string,
): TrackingSummary {
  const itemSubmissions = submissions.filter((sub) => sub.workItemId === workItemId);
  const subsByMember = new Map<string, WorkSubmission[]>();

  for (const sub of itemSubmissions) {
    const list = subsByMember.get(sub.memberId) || [];
    list.push(sub);
    subsByMember.set(sub.memberId, list);
  }

  for (const list of subsByMember.values()) {
    list.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  const seenMemberIds = new Set<string>();
  const rows: TeacherTrackingRow[] = [];

  for (const unit of units) {
    const unitLabel = unit.shortName || unit.name;
    for (const member of unit.members) {
      seenMemberIds.add(member.id);
      const memberSubs = subsByMember.get(member.id) || [];
      rows.push({
        memberId: member.id,
        fullName: member.fullName,
        position: member.position,
        unitId: unit.id,
        unitName: unitLabel,
        submitted: memberSubs.length > 0,
        submissionCount: memberSubs.length,
        latestSubmittedAt: memberSubs[0]?.submittedAt || null,
        submissions: memberSubs,
      });
    }
  }

  // Include any historical submissions whose member was later removed from units
  for (const [memberId, memberSubs] of subsByMember.entries()) {
    if (seenMemberIds.has(memberId) || memberSubs.length === 0) continue;
    const latest = memberSubs[0];
    rows.push({
      memberId,
      fullName: latest.teacherName,
      position: '',
      unitId: latest.unitId,
      unitName: latest.unitName || 'ไม่ระบุสังกัด',
      submitted: true,
      submissionCount: memberSubs.length,
      latestSubmittedAt: latest.submittedAt,
      submissions: memberSubs,
    });
  }

  const totalTeachers = rows.length;
  const submittedCount = rows.filter((r) => r.submitted).length;
  const pendingCount = totalTeachers - submittedCount;
  const completionRate =
    totalTeachers > 0 ? Math.round((submittedCount / totalTeachers) * 100) : 0;

  return {
    totalTeachers,
    submittedCount,
    pendingCount,
    totalFiles: itemSubmissions.length,
    completionRate,
    rows,
  };
}

function escapeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildTrackingCsv(workItemTitle: string, rows: TeacherTrackingRow[]): string {
  const header = [
    'ลำดับ',
    'ชื่อ-สกุลครู',
    'สังกัด/กลุ่มสาระ',
    'สถานะการส่งงาน',
    'จำนวนไฟล์ที่ส่ง',
    'วัน-เวลาส่งล่าสุด',
    'โฟลเดอร์จัดเก็บ',
    'ชื่อไฟล์ล่าสุด',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  rows.forEach((row, index) => {
    const latest = row.submissions[0];
    const values = [
      String(index + 1),
      row.fullName,
      row.unitName,
      row.submitted ? 'ส่งแล้ว' : 'ยังไม่ส่ง',
      String(row.submissionCount),
      row.latestSubmittedAt ? formatThaiDateTime(row.latestSubmittedAt) : '-',
      latest?.folderPath || buildSubmissionFolderPath(workItemTitle, row.fullName),
      latest?.fileName || latest?.externalUrl || '-',
    ];
    lines.push(values.map(escapeCsvCell).join(','));
  });

  // Prefix with UTF-8 BOM for proper Thai display in Excel
  return `\uFEFF${lines.join('\r\n')}`;
}
