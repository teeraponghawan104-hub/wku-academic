function getSupabaseConfig() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  return { url, anonKey };
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

export async function verifySupabaseCaller(req) {
  const token = extractBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
  }

  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    return {
      ok: false,
      status: 503,
      error: 'ระบบยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูลผู้ใช้ (Supabase)',
    };
  }

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!userRes.ok) {
      return { ok: false, status: 401, error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
    }

    const user = await userRes.json();
    if (!user?.id) {
      return { ok: false, status: 401, error: 'ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่' };
    }

    const encodedUid = encodeURIComponent(user.id);
    const restHeaders = {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };

    const [adminRes, memberRes] = await Promise.all([
      fetch(`${url}/rest/v1/portal_admins?user_id=eq.${encodedUid}&select=user_id`, {
        headers: restHeaders,
      }),
      fetch(
        `${url}/rest/v1/unit_members?auth_user_id=eq.${encodedUid}&select=id,full_name,unit_id,position`,
        { headers: restHeaders },
      ),
    ]);

    const adminRows = adminRes.ok ? await adminRes.json() : [];
    if (Array.isArray(adminRows) && adminRows.length > 0) {
      return {
        ok: true,
        role: 'admin',
        userId: user.id,
        email: user.email || null,
        token,
      };
    }

    const memberRows = memberRes.ok ? await memberRes.json() : [];
    if (Array.isArray(memberRows) && memberRows.length > 0) {
      const member = memberRows[0];
      let unitName = '';
      if (member.unit_id) {
        const unitRes = await fetch(
          `${url}/rest/v1/portal_units?id=eq.${encodeURIComponent(member.unit_id)}&select=id,name,short_name`,
          { headers: restHeaders },
        );
        if (unitRes.ok) {
          const unitRows = await unitRes.json();
          if (Array.isArray(unitRows) && unitRows[0]) {
            unitName = unitRows[0].short_name || unitRows[0].name || '';
          }
        }
      }

      return {
        ok: true,
        role: 'teacher',
        userId: user.id,
        memberId: member.id,
        fullName: member.full_name,
        unitId: member.unit_id || '',
        unitName,
        position: member.position || '',
        token,
      };
    }

    return { ok: false, status: 403, error: 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการในระบบ' };
  } catch {
    return { ok: false, status: 502, error: 'ไม่สามารถตรวจสอบสิทธิ์การเข้าสู่ระบบได้ในขณะนี้' };
  }
}

export async function fetchSupabaseWorkItem(token, workItemId) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  try {
    const res = await fetch(
      `${url}/rest/v1/work_items?id=eq.${encodeURIComponent(workItemId)}&select=id,title,code,drive_url,is_published`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    return {
      id: row.id,
      title: row.title,
      code: row.code || '',
      driveUrl: row.drive_url || '',
      isPublished: row.is_published !== false,
    };
  } catch {
    return null;
  }
}
