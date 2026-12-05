import type { PortalUnit, UnitMember, UnitTask } from '../types';

export type AcademicOrgTier = 'director' | 'deputy' | 'head' | 'staff';

export interface AcademicOrgMemberTemplate {
  id: string;
  tier: AcademicOrgTier;
  fullName: string;
  roleTitle?: string;
  duties: string[];
  defaultPhotoUrl: string;
}

export interface AcademicOrgNode {
  id: string;
  tier: AcademicOrgTier;
  fullName: string;
  roleTitle?: string;
  duties: string[];
  photoUrl: string;
  /** True when the portrait comes from the cropped board photo and needs subtle circular inset zoom. */
  isCroppedBoardPhoto: boolean;
  /** True when this node is backed by a real row in Supabase unit_members. */
  isPersisted: boolean;
  tasks: UnitTask[];
  /** Ready-to-open UnitMember record (live from DB when matched, or read-only org-chart record). */
  memberRecord: UnitMember;
}

export interface AcademicOrgChartData {
  titleTh: string;
  titleEn: string;
  leadership: AcademicOrgNode[];
  staff: AcademicOrgNode[];
  totalMembers: number;
  totalTasks: number;
  isUsingLegacyTemplates: boolean;
}

export interface AcademicOrgTierMeta {
  tier: AcademicOrgTier;
  rank: number;
  label: string;
  shortLabel: string;
  defaultPosition: string;
  badgeClass: string;
}

export const ACADEMIC_ORG_TIER_META: Record<AcademicOrgTier, AcademicOrgTierMeta> = {
  director: {
    tier: 'director',
    rank: 1,
    label: 'ระดับ 1 : ผู้อำนวยการโรงเรียน',
    shortLabel: 'ผู้อำนวยการ',
    defaultPosition: 'ผู้อำนวยการโรงเรียน',
    badgeClass: 'border-[#93c5fd] bg-[#eff6ff] text-[#1d4ed8]',
  },
  deputy: {
    tier: 'deputy',
    rank: 2,
    label: 'ระดับ 2 : รองผู้อำนวยการโรงเรียน',
    shortLabel: 'รองผู้อำนวยการ',
    defaultPosition: 'รองผู้อำนวยการโรงเรียน',
    badgeClass: 'border-[#a5f3fc] bg-[#ecfeff] text-[#0e7490]',
  },
  head: {
    tier: 'head',
    rank: 3,
    label: 'ระดับ 3 : หัวหน้ากลุ่มบริหารงานวิชาการ',
    shortLabel: 'หัวหน้ากลุ่มฯ',
    defaultPosition: 'หัวหน้ากลุ่มบริหารงานวิชาการ',
    badgeClass: 'border-[#c4b5fd] bg-[#f5f3ff] text-[#6d28d9]',
  },
  staff: {
    tier: 'staff',
    rank: 4,
    label: 'ระดับ 4 : บุคลากร / ครูผู้รับผิดชอบงาน',
    shortLabel: 'บุคลากร',
    defaultPosition: '',
    badgeClass: 'border-[#cbd5e1] bg-[#f8fafc] text-[#334155]',
  },
};

export const ACADEMIC_ORG_TIER_ORDER: AcademicOrgTier[] = [
  'director',
  'deputy',
  'head',
  'staff',
];

/** Excluded from initial default templates per school specification (ครูมยุรา & ครูรณ). */
const EXCLUDED_NAME_PATTERNS = ['มยุรา', 'รณสิทธิ์', 'ครูรณ'];

export const ACADEMIC_ORG_LEADERSHIP: AcademicOrgMemberTemplate[] = [
  {
    id: 'org-director-sila',
    tier: 'director',
    fullName: 'นายสีลา มะเค็ง',
    roleTitle: 'ผู้อำนวยการโรงเรียน',
    duties: [],
    defaultPhotoUrl: '/assets/org/sala.jpg',
  },
  {
    id: 'org-deputy-kraisorn',
    tier: 'deputy',
    fullName: 'นายไกรสร คำชีลอง',
    roleTitle: 'รองผู้อำนวยการโรงเรียน',
    duties: [],
    defaultPhotoUrl: '/assets/org/kraisorn.jpg',
  },
  {
    id: 'org-head-sutthisak',
    tier: 'head',
    fullName: 'นายสุทธิศักดิ์ เกตษา',
    roleTitle: 'หัวหน้ากลุ่มบริหารงานวิชาการ',
    duties: [],
    defaultPhotoUrl: '/assets/org/sutthisak.jpg',
  },
];

export const ACADEMIC_ORG_STAFF: AcademicOrgMemberTemplate[] = [
  {
    id: 'org-staff-nitipong',
    tier: 'staff',
    fullName: 'นายนิติพงษ์ หลาวทอง',
    duties: [
      'งานทะเบียน',
      'งานสื่อ นวัตกรรม ICT',
      'งานข้อมูลนักเรียนรายบุคคล (DMC)',
    ],
    defaultPhotoUrl: '/assets/org/nitipong.jpg',
  },
  {
    id: 'org-staff-ammala',
    tier: 'staff',
    fullName: 'นางอำมาลา เกตษา',
    duties: [
      'งานทะเบียน',
      'งานตรวจสอบวุฒิการศึกษา',
      'งานประเมินสมรรถนะสำคัญของผู้เรียน',
    ],
    defaultPhotoUrl: '/assets/org/ammala.jpg',
  },
  {
    id: 'org-staff-natthapakorn',
    tier: 'staff',
    fullName: 'นายนัฐปกร ขุนพันธ์',
    duties: [
      'งานหลักสูตร Youtuber',
      'งานข้อมูลสารสนเทศและประชาสัมพันธ์',
      'งานกิจกรรมชุมนุม',
    ],
    defaultPhotoUrl: '/assets/org/natthapakorn.jpg',
  },
  {
    id: 'org-staff-thippaphan',
    tier: 'staff',
    fullName: 'นางสาวทิพย์พาพรรณ เงินถม',
    duties: [
      'งานแนะแนว',
      'งาน 1 อำเภอ 1 โรงเรียนคุณภาพ',
      'งานพัสดุกลุ่มบริหารงานวิชาการ',
    ],
    defaultPhotoUrl: '/assets/org/thippaphan.jpg',
  },
];

export const OFFICIAL_ACADEMIC_ORG_TEMPLATES: AcademicOrgMemberTemplate[] = [
  ...ACADEMIC_ORG_LEADERSHIP,
  ...ACADEMIC_ORG_STAFF,
];

const LEGACY_THREE_NAME_KEYS = new Set(
  ['นายสุทธิศักดิ์ เกตษา', 'นางอำมาลา เกตษา', 'นายนิติพงษ์ หลาวทอง'].map(
    normalizeThaiPersonName
  )
);

function cleanThaiMatchText(value: string): string {
  return String(value || '')
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD\s]+/g, '')
    .replace(/[\u0E48-\u0E4B]/g, '')
    .toLowerCase();
}

export function normalizeThaiPersonName(name: string): string {
  const cleaned = String(name || '')
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]+/g, '')
    .trim()
    .replace(/^(นางสาว|ว่าที่\s*ร\.ต\.|ดร\.|นาย|นาง|ครู)/u, '');
  return cleanThaiMatchText(cleaned);
}

export function isExcludedAcademicOrgMember(fullName: string): boolean {
  const cleaned = cleanThaiMatchText(fullName);
  return EXCLUDED_NAME_PATTERNS.some((pattern) =>
    cleaned.includes(cleanThaiMatchText(pattern))
  );
}

export function parsePositionLines(position: string): string[] {
  return String(position || '')
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]+/g, '')
    .split(/\r?\n|[•▪●◦‣⁃]/)
    .map((line) => line.replace(/^[-–—·*\s]+/, '').trim())
    .filter(Boolean);
}

export function inferAcademicOrgTier(position: string): AcademicOrgTier {
  const lines = parsePositionLines(position);
  const firstLine = cleanThaiMatchText(lines[0] || String(position || ''));
  if (!firstLine) return 'staff';

  if (
    firstLine.includes(cleanThaiMatchText('รองผู้อำนวยการ')) ||
    firstLine.includes(cleanThaiMatchText('รองผอ.'))
  ) {
    return 'deputy';
  }
  if (
    firstLine.includes(cleanThaiMatchText('ผู้อำนวยการ')) ||
    firstLine.includes(cleanThaiMatchText('ผอ.'))
  ) {
    return 'director';
  }
  if (firstLine.includes(cleanThaiMatchText('หัวหน้า'))) {
    return 'head';
  }
  return 'staff';
}

export function applyTierToPosition(
  tier: AcademicOrgTier,
  currentPosition: string
): string {
  const trimmed = String(currentPosition || '').trim();
  if (tier === 'staff') {
    const inferred = inferAcademicOrgTier(trimmed);
    const lines = parsePositionLines(trimmed);
    // Clear single-line leadership title when switching to staff duties
    if (inferred !== 'staff' && lines.length <= 1) {
      return '';
    }
    return trimmed;
  }

  const defaultTitle = ACADEMIC_ORG_TIER_META[tier].defaultPosition;
  if (!trimmed) return defaultTitle;
  const inferred = inferAcademicOrgTier(trimmed);
  if (inferred === tier) return trimmed;
  return defaultTitle;
}

export function templateToPositionText(template: AcademicOrgMemberTemplate): string {
  if (template.tier !== 'staff') {
    return template.roleTitle || ACADEMIC_ORG_TIER_META[template.tier].defaultPosition;
  }
  return template.duties.join('\n');
}

function buildDuplicatePhotoSet(members: UnitMember[]): Set<string> {
  const counts = new Map<string, number>();
  for (const member of members) {
    const url = String(member.photoUrl || '').trim();
    if (!url) continue;
    counts.set(url, (counts.get(url) || 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [url, count] of counts.entries()) {
    if (count > 1) duplicates.add(url);
  }
  return duplicates;
}

function findMatchingTemplate(fullName: string): AcademicOrgMemberTemplate | undefined {
  const key = normalizeThaiPersonName(fullName);
  return OFFICIAL_ACADEMIC_ORG_TEMPLATES.find(
    (tpl) => normalizeThaiPersonName(tpl.fullName) === key
  );
}

/**
 * Detects the initial pre-sync legacy database state (only the 3 original rows:
 * สุทธิศักดิ์, อำมาลา, นิติพงษ์, with no director/deputy added yet).
 * Once the admin imports the official 7 members or adds/edits/removes members,
 * the org chart switches to 100% live DB-driven mode.
 */
export function isLegacyUnseededAcademicUnit(members: UnitMember[]): boolean {
  if (members.length !== 3) return false;
  const hasLeaderTop = members.some((m) => {
    const t = inferAcademicOrgTier(m.position);
    return t === 'director' || t === 'deputy';
  });
  if (hasLeaderTop) return false;
  return members.every((m) =>
    LEGACY_THREE_NAME_KEYS.has(normalizeThaiPersonName(m.fullName))
  );
}

export function getMissingOfficialOrgMembers(
  academicUnit?: PortalUnit | null
): AcademicOrgMemberTemplate[] {
  const existingKeys = new Set(
    (academicUnit?.members || []).map((m) => normalizeThaiPersonName(m.fullName))
  );
  return OFFICIAL_ACADEMIC_ORG_TEMPLATES.filter(
    (tpl) => !existingKeys.has(normalizeThaiPersonName(tpl.fullName))
  );
}

function hydrateTemplateNode(
  template: AcademicOrgMemberTemplate,
  unitId: string,
  liveMembers: UnitMember[],
  duplicatePhotoUrls: Set<string>,
  orderIndex: number
): AcademicOrgNode {
  const targetKey = normalizeThaiPersonName(template.fullName);
  const matched = liveMembers.find(
    (m) =>
      !isExcludedAcademicOrgMember(m.fullName) &&
      normalizeThaiPersonName(m.fullName) === targetKey
  );

  const livePhoto = String(matched?.photoUrl || '').trim();
  const useLivePhoto = Boolean(livePhoto && !duplicatePhotoUrls.has(livePhoto));
  const photoUrl = useLivePhoto ? livePhoto : template.defaultPhotoUrl;
  const isCroppedBoardPhoto = photoUrl.startsWith('/assets/org/');

  const liveDuties =
    template.tier === 'staff' && matched?.position
      ? parsePositionLines(matched.position)
      : [];
  const duties = liveDuties.length > 0 ? liveDuties : template.duties;
  const roleTitle =
    template.tier !== 'staff'
      ? (matched?.position?.trim() && inferAcademicOrgTier(matched.position) === template.tier
          ? parsePositionLines(matched.position)[0]
          : template.roleTitle)
      : undefined;

  const positionText =
    template.tier !== 'staff'
      ? roleTitle || ''
      : duties.join('\n');

  const tasks = matched?.tasks || [];

  const memberRecord: UnitMember = matched
    ? {
        ...matched,
        fullName: matched.fullName || template.fullName,
        position: matched.position?.trim() ? matched.position : positionText,
        photoUrl,
      }
    : {
        id: template.id,
        unitId,
        fullName: template.fullName,
        position: positionText,
        photoUrl,
        hasLogin: false,
        order: orderIndex,
        updatedAt: '',
        tasks,
      };

  return {
    id: matched?.id || template.id,
    tier: template.tier,
    fullName: matched?.fullName || template.fullName,
    roleTitle,
    duties,
    photoUrl,
    isCroppedBoardPhoto,
    isPersisted: Boolean(matched),
    tasks,
    memberRecord,
  };
}

function buildNodeFromLiveMember(
  member: UnitMember,
  duplicatePhotoUrls: Set<string>
): AcademicOrgNode {
  const tier = inferAcademicOrgTier(member.position);
  const lines = parsePositionLines(member.position);
  const matchedTpl = findMatchingTemplate(member.fullName);

  const livePhoto = String(member.photoUrl || '').trim();
  const useLivePhoto = Boolean(livePhoto && !duplicatePhotoUrls.has(livePhoto));
  const photoUrl = useLivePhoto ? livePhoto : matchedTpl?.defaultPhotoUrl || livePhoto;
  const isCroppedBoardPhoto = photoUrl.startsWith('/assets/org/');

  const roleTitle =
    tier !== 'staff'
      ? lines[0] || ACADEMIC_ORG_TIER_META[tier].defaultPosition
      : undefined;
  const duties =
    tier === 'staff'
      ? lines
      : lines.slice(1);

  return {
    id: member.id,
    tier,
    fullName: member.fullName,
    roleTitle,
    duties,
    photoUrl,
    isCroppedBoardPhoto,
    isPersisted: true,
    tasks: member.tasks || [],
    memberRecord: {
      ...member,
      photoUrl,
    },
  };
}

export function buildAcademicOrgChart(
  academicUnit?: PortalUnit | null
): AcademicOrgChartData {
  const unitId = academicUnit?.id || 'unit-academic';
  const rawMembers = academicUnit?.members || [];

  const useLegacyFallback =
    !academicUnit || isLegacyUnseededAcademicUnit(rawMembers);

  if (useLegacyFallback) {
    const liveMembers = rawMembers.filter(
      (m) => !isExcludedAcademicOrgMember(m.fullName)
    );
    const duplicatePhotoUrls = buildDuplicatePhotoSet(liveMembers);

    const leadership = ACADEMIC_ORG_LEADERSHIP.map((tpl, idx) =>
      hydrateTemplateNode(tpl, unitId, liveMembers, duplicatePhotoUrls, idx + 1)
    );

    const staff = ACADEMIC_ORG_STAFF.map((tpl, idx) =>
      hydrateTemplateNode(
        tpl,
        unitId,
        liveMembers,
        duplicatePhotoUrls,
        leadership.length + idx + 1
      )
    );

    return {
      titleTh: academicUnit?.name || 'กลุ่มบริหารงานวิชาการ',
      titleEn: 'Academic department',
      leadership,
      staff,
      totalMembers: leadership.length + staff.length,
      totalTasks: academicUnit?.tasks?.length || 0,
      isUsingLegacyTemplates: true,
    };
  }

  // 100% Live DB-Driven Mode — Admin has full control over add, edit, reorder, and delete
  const duplicatePhotoUrls = buildDuplicatePhotoSet(rawMembers);
  const sortedMembers = [...rawMembers].sort((a, b) => (a.order || 0) - (b.order || 0));
  const nodes = sortedMembers.map((m) =>
    buildNodeFromLiveMember(m, duplicatePhotoUrls)
  );

  const leadership = nodes
    .filter((n) => n.tier !== 'staff')
    .sort((a, b) => {
      const rankDiff =
        ACADEMIC_ORG_TIER_META[a.tier].rank - ACADEMIC_ORG_TIER_META[b.tier].rank;
      if (rankDiff !== 0) return rankDiff;
      return (a.memberRecord.order || 0) - (b.memberRecord.order || 0);
    });

  const staff = nodes
    .filter((n) => n.tier === 'staff')
    .sort((a, b) => (a.memberRecord.order || 0) - (b.memberRecord.order || 0));

  return {
    titleTh: academicUnit.name || 'กลุ่มบริหารงานวิชาการ',
    titleEn: 'Academic department',
    leadership,
    staff,
    totalMembers: leadership.length + staff.length,
    totalTasks: academicUnit.tasks?.length || 0,
    isUsingLegacyTemplates: false,
  };
}

export function chunkStaffRows(
  staff: AcademicOrgNode[],
  variant: 'sidebar' | 'full'
): AcademicOrgNode[][] {
  if (staff.length === 0) return [];
  const perRow =
    variant === 'sidebar'
      ? 2
      : staff.length <= 2
        ? staff.length
        : staff.length === 4
          ? 2
          : 3;

  const rows: AcademicOrgNode[][] = [];
  for (let i = 0; i < staff.length; i += perRow) {
    rows.push(staff.slice(i, i + perRow));
  }
  return rows;
}
