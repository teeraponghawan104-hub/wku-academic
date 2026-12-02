import type { PortalSettings } from '../types';

export interface TeacherPinTableRow {
  fullName: string;
  unitName: string;
  hasLogin: boolean;
  pinCode: string | null;
}

export interface RenderPinTableOptions {
  settings: PortalSettings;
  scopeLabel: string;
  portalUrl: string;
  rows: TeacherPinTableRow[];
}

export interface RenderedPinTablePng {
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | { tl: number; tr: number; br: number; bl: number },
) {
  const rad =
    typeof r === 'number' ? { tl: r, tr: r, br: r, bl: r } : r;
  ctx.beginPath();
  ctx.moveTo(x + rad.tl, y);
  ctx.lineTo(x + w - rad.tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad.tr);
  ctx.lineTo(x + w, y + h - rad.br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad.br, y + h);
  ctx.lineTo(x + rad.bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad.bl);
  ctx.lineTo(x, y + rad.tl);
  ctx.quadraticCurveTo(x, y, x + rad.tl, y);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function resolveLogoSrc(raw: string): string {
  const clean = (raw || '/school-logo.png').trim();
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    return `${base}${clean}`;
  }
  return clean;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function formatThaiToday(): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export async function renderTeacherPinTablePng(
  options: RenderPinTableOptions,
): Promise<RenderedPinTablePng> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { settings, scopeLabel, portalUrl, rows } = options;
  const FONT = "'Noto Sans Thai', 'Sarabun', -apple-system, BlinkMacSystemFont, sans-serif";
  const MONO = "'Consolas', 'SFMono-Regular', 'Noto Sans Thai', monospace";

  const width = 1120;
  const outerPad = 28;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;

  const headerH = 148;
  const innerPadX = 32;
  const howToTop = cardY + headerH + 20;
  const howToH = 56;
  const tableTop = howToTop + howToH + 18;
  const tableHeadH = 52;
  const rowH = 62;
  const effectiveRows = Math.max(rows.length, 1);
  const tableH = tableHeadH + effectiveRows * rowH;
  const footerH = 64;
  const cardH = (tableTop - cardY) + tableH + footerH;
  const height = cardH + outerPad * 2;

  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการสร้างภาพ Canvas');
  ctx.scale(dpr, dpr);

  // Outer canvas background
  ctx.fillStyle = '#edf3fb';
  ctx.fillRect(0, 0, width, height);

  // Card shadow + white container
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header Banner Gradient (#0099ff -> #0058e0)
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, headerH, { tl: 22, tr: 22, br: 0, bl: 0 });
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, '#0099ff');
  grad.addColorStop(1, '#0058e0');
  ctx.fillStyle = grad;
  ctx.fill();

  // Decorative subtle circles in header
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(cardX + cardW - 60, cardY + 18, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW - 190, cardY + headerH + 20, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gold accent hairline under header
  ctx.fillStyle = '#f5c43d';
  ctx.fillRect(cardX, cardY + headerH - 4, cardW, 4);

  // School Crest Badge
  const crestX = cardX + innerPadX;
  const crestY = cardY + (headerH - 86) / 2;
  const crestSize = 86;
  ctx.save();
  ctx.beginPath();
  ctx.arc(crestX + crestSize / 2, crestY + crestSize / 2, crestSize / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.restore();

  const logoImg = await loadImageSafe(resolveLogoSrc(settings.logoUrl));
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(crestX + crestSize / 2, crestY + crestSize / 2, crestSize / 2 - 4, 0, Math.PI * 2);
    ctx.clip();
    const pad = 6;
    const scale = Math.min(
      (crestSize - pad * 2) / logoImg.width,
      (crestSize - pad * 2) / logoImg.height,
    );
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(
      logoImg,
      crestX + (crestSize - dw) / 2,
      crestY + (crestSize - dh) / 2,
      dw,
      dh,
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#0058e0';
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(settings.schoolShortName || 'ว.ค.อ.', crestX + crestSize / 2, crestY + crestSize / 2);
  }

  // Header Title & Subtitle
  const titleX = crestX + crestSize + 22;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText('ตารางรหัสเข้าสู่ระบบสำหรับครู', titleX, cardY + 26);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.font = `500 17px ${FONT}`;
  const schoolLine = `${settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} ${settings.schoolName || 'โรงเรียนวรคุณอุปถัมภ์'}`;
  ctx.fillText(fitText(ctx, schoolLine, 600), titleX, cardY + 67);

  // Scope pill inside header
  const scopeText = `${scopeLabel} • ${rows.length} คน`;
  ctx.font = `600 14px ${FONT}`;
  const scopeW = Math.min(ctx.measureText(scopeText).width + 28, 520);
  drawRoundedRect(ctx, titleX, cardY + 100, scopeW, 28, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, scopeText, scopeW - 20), titleX + 14, cardY + 114);

  // Date pill on top-right
  const dateText = `อัปเดต ${formatThaiToday()}`;
  ctx.font = `600 14.5px ${FONT}`;
  const dateW = ctx.measureText(dateText).width + 28;
  const dateX = cardX + cardW - innerPadX - dateW;
  drawRoundedRect(ctx, dateX, cardY + 30, dateW, 34, 17);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dateText, dateX + dateW / 2, cardY + 47);

  // Quick How-To Strip
  const contentX = cardX + innerPadX;
  const contentW = cardW - innerPadX * 2;
  drawRoundedRect(ctx, contentX, howToTop, contentW, howToH, 12);
  ctx.fillStyle = '#eff6ff';
  ctx.fill();
  ctx.strokeStyle = '#bfdbfe';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = `600 15.5px ${FONT}`;
  const howToLine = `วิธีเข้าใช้งาน:  ${portalUrl}   →   กด “เข้าสู่ระบบ”   →   แท็บ “สำหรับครู”   →   เลือกชื่อ   →   กรอกรหัสผ่าน`;
  ctx.fillText(fitText(ctx, howToLine, contentW - 32), contentX + 16, howToTop + howToH / 2);

  // Table Container
  ctx.save();
  drawRoundedRect(ctx, contentX, tableTop, contentW, tableH, 14);
  ctx.clip();

  // Table Column X Positions (relative to contentX, total contentW = 1000)
  const col1W = 84;   // ลำดับ
  const col2W = 396;  // ชื่อ-สกุล
  const col3W = 280;  // สังกัด / กลุ่มงาน
  const col4W = contentW - col1W - col2W - col3W; // รหัสเข้าสู่ระบบ (240)

  const col1X = contentX;
  const col2X = col1X + col1W;
  const col3X = col2X + col2W;
  const col4X = col3X + col3W;

  // Table Header Bar
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(contentX, tableTop, contentW, tableHeadH);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 16.5px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('ลำดับ', col1X + col1W / 2, tableTop + tableHeadH / 2);
  ctx.textAlign = 'left';
  ctx.fillText('ชื่อ – สกุล', col2X + 18, tableTop + tableHeadH / 2);
  ctx.fillText('สังกัด / กลุ่มงาน', col3X + 16, tableTop + tableHeadH / 2);
  ctx.textAlign = 'center';
  ctx.fillText('รหัสเข้าสู่ระบบ (PIN)', col4X + col4W / 2, tableTop + tableHeadH / 2);

  // Data Rows
  if (rows.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(contentX, tableTop + tableHeadH, contentW, rowH);
    ctx.fillStyle = '#64748b';
    ctx.font = `500 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ยังไม่มีรายชื่อครูในตัวเลือกนี้', contentX + contentW / 2, tableTop + tableHeadH + rowH / 2);
  } else {
    rows.forEach((row, idx) => {
      const y = tableTop + tableHeadH + idx * rowH;
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(contentX, y, contentW, rowH);

      // Horizontal row divider
      if (idx > 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(contentX, y);
        ctx.lineTo(contentX + contentW, y);
        ctx.stroke();
      }

      // Vertical subtle dividers
      ctx.strokeStyle = '#eef2f7';
      ctx.lineWidth = 1;
      for (const vx of [col2X, col3X, col4X]) {
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + rowH);
        ctx.stroke();
      }

      const midY = y + rowH / 2;

      // Col 1: Index
      ctx.fillStyle = '#475569';
      ctx.font = `700 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), col1X + col1W / 2, midY);

      // Col 2: Full Name
      ctx.fillStyle = '#0f172a';
      ctx.font = `600 18.5px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, row.fullName, col2W - 32), col2X + 18, midY);

      // Col 3: Unit Name
      ctx.fillStyle = '#334155';
      ctx.font = `500 15.5px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, row.unitName, col3W - 28), col3X + 16, midY);

      // Col 4: PIN Badge
      const pillW = col4W - 36;
      const pillH = 38;
      const pillX = col4X + (col4W - pillW) / 2;
      const pillY = midY - pillH / 2;

      if (row.pinCode) {
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
        ctx.fillStyle = '#dbeafe';
        ctx.fill();
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.fillStyle = '#003da5';
        ctx.font = `700 21px ${MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fitText(ctx, row.pinCode, pillW - 18), col4X + col4W / 2, midY + 1);
      } else if (row.hasLogin) {
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
        ctx.fillStyle = '#fef3c7';
        ctx.fill();
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#92400e';
        ctx.font = `600 13.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ตั้งรหัสใหม่เพื่อบันทึก', col4X + col4W / 2, midY);
      } else {
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
        ctx.fillStyle = '#f1f5f9';
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.font = `500 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ยังไม่ตั้งรหัส', col4X + col4W / 2, midY);
      }
    });
  }
  ctx.restore();

  // Table outer crisp border
  drawRoundedRect(ctx, contentX, tableTop, contentW, tableH, 14);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Footer
  const footerY = tableTop + tableH + footerH / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `400 13.5px ${FONT}`;
  ctx.fillText(
    'หมายเหตุ: สำหรับบุคลากรภายในโรงเรียนเท่านั้น — เมื่อเข้าสู่ระบบแล้วสามารถเปลี่ยนรหัสผ่านเองได้ในเมนู “เปลี่ยนรหัสผ่าน”',
    contentX,
    footerY,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText(
    `${settings.schoolName || 'โรงเรียนวรคุณอุปถัมภ์'} (${settings.schoolShortName || 'ว.ค.อ.'})`,
    contentX + contentW,
    footerY,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('ไม่สามารถสร้างไฟล์ PNG ได้'))),
      'image/png',
    );
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    blob,
    width: canvas.width,
    height: canvas.height,
  };
}
