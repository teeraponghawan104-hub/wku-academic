export interface DriveLinkInfo {
  valid: boolean;
  isGoogle: boolean;
  kind: 'folder' | 'sheets' | 'docs' | 'slides' | 'forms' | 'file' | 'external';
  label: string;
  shortLabel: string;
  accentDot: string;
}

export function analyzeDriveUrl(rawUrl: string): DriveLinkInfo {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      isGoogle: false,
      kind: 'external',
      label: 'ยังไม่ได้ระบุลิงก์',
      shortLabel: 'ไม่มีลิงก์',
      accentDot: '#9CA3AF',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Invalid protocol');
    }
  } catch {
    return {
      valid: false,
      isGoogle: false,
      kind: 'external',
      label: 'รูปแบบ URL ไม่ถูกต้อง',
      shortLabel: 'ลิงก์ไม่ถูกต้อง',
      accentDot: '#B91C1C',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  if (host.includes('docs.google.com')) {
    if (pathname.includes('/spreadsheets')) {
      return {
        valid: true,
        isGoogle: true,
        kind: 'sheets',
        label: 'Google Sheets (ตารางข้อมูล)',
        shortLabel: 'Google Sheets',
        accentDot: '#1E7E4E',
      };
    }
    if (pathname.includes('/document')) {
      return {
        valid: true,
        isGoogle: true,
        kind: 'docs',
        label: 'Google Docs (เอกสาร)',
        shortLabel: 'Google Docs',
        accentDot: '#2B5EA7',
      };
    }
    if (pathname.includes('/presentation')) {
      return {
        valid: true,
        isGoogle: true,
        kind: 'slides',
        label: 'Google Slides (งานนำเสนอ)',
        shortLabel: 'Google Slides',
        accentDot: '#C0811B',
      };
    }
    if (pathname.includes('/forms')) {
      return {
        valid: true,
        isGoogle: true,
        kind: 'forms',
        label: 'Google Forms (แบบฟอร์ม)',
        shortLabel: 'Google Forms',
        accentDot: '#68429B',
      };
    }
  }

  if (host === 'forms.gle') {
    return {
      valid: true,
      isGoogle: true,
      kind: 'forms',
      label: 'Google Forms (แบบฟอร์ม)',
      shortLabel: 'Google Forms',
      accentDot: '#68429B',
    };
  }

  if (host.includes('drive.google.com')) {
    if (pathname.includes('/folders') || pathname.includes('/my-drive') || pathname.includes('/shared-drives')) {
      return {
        valid: true,
        isGoogle: true,
        kind: 'folder',
        label: 'Google Drive โฟลเดอร์',
        shortLabel: 'Drive โฟลเดอร์',
        accentDot: '#1A6B4A',
      };
    }
    return {
      valid: true,
      isGoogle: true,
      kind: 'file',
      label: 'Google Drive ไฟล์เอกสาร',
      shortLabel: 'Drive ไฟล์',
      accentDot: '#2563EB',
    };
  }

  return {
    valid: true,
    isGoogle: false,
    kind: 'external',
    label: `ลิงก์ภายนอก (${host})`,
    shortLabel: 'ลิงก์เอกสาร',
    accentDot: '#A67C37',
  };
}

export function formatThaiDate(isoString: string): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const months = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear() + 543;
  return `${day} ${month} ${year}`;
}

function stripPunctuation(s: string): string {
  return s.toLowerCase().replace(/[\s.\-–—_/(),•]+/g, '');
}

export function matchesSearchQuery(fields: (string | undefined)[], rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const joined = fields.filter(Boolean).join(' ').toLowerCase();
  const joinedStripped = stripPunctuation(joined);
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    const strippedToken = stripPunctuation(token);
    return (
      joined.includes(token) ||
      (strippedToken.length > 0 && joinedStripped.includes(strippedToken))
    );
  });
}

export function extractGoogleDriveFolderId(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return '';

    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch) return folderMatch[1];

    const idParam = parsed.searchParams.get('id');
    if (
      idParam &&
      /^[a-zA-Z0-9_-]{10,}$/.test(idParam) &&
      (parsed.pathname.includes('folderview') || parsed.pathname === '/open')
    ) {
      return idParam;
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidAppsScriptExecUrl(rawUrl?: string | null): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== 'script.google.com') return false;
    return (
      /^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname) ||
      /^\/a\/macros\/[a-zA-Z0-9.-]+\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}
