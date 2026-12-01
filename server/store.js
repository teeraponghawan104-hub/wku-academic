import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'portal-data.json');

function buildSeedData() {
  const { hash, salt } = hashPassword('wko2520');
  const now = new Date().toISOString();

  return {
    settings: {
      schoolName: 'โรงเรียนวรคุณอุปถัมภ์',
      schoolShortName: 'ว.ค.อ.',
      departmentName: 'กลุ่มบริหารงานวิชาการ',
      departmentEn: 'ACADEMIC AFFAIRS DIVISION',
      affiliation: 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร',
      address: 'เลขที่ 9 หมู่ที่ 10 ตำบลหนองใหญ่ อำเภอเมืองจันทร์ จังหวัดศรีสะเกษ 33120',
      foundedYear: 'พ.ศ. 2520',
      academicYear: 'ภาคเรียนที่ 2 / ปีการศึกษา 2569',
      heroTitle: 'รวมลิงก์งานกลุ่มบริหารวิชาการ',
      heroSubtitle:
        'โฟลเดอร์ Google Drive สำหรับส่งงานและดาวน์โหลดเอกสารของครู',
      announcementEnabled: true,
      announcementLabel: 'ประกาศ',
      announcementText:
        'ส่งแผนการสอนและ ปพ.5 ภาคเรียนที่ 2/2569 ได้ที่โฟลเดอร์งานด้านล่าง',
      logoUrl: '/school-logo.png',
    },
    categories: [
      {
        id: 'cat-curriculum',
        code: '01',
        name: 'หลักสูตรและการจัดการเรียนรู้',
        description: 'หลักสูตรสถานศึกษา แผนการสอน และตารางเรียน',
        order: 1,
      },
      {
        id: 'cat-assessment',
        code: '02',
        name: 'การวัดและประเมินผล',
        description: 'ปพ.5 ปพ.6 ข้อสอบ และงานแก้ 0 ร มส',
        order: 2,
      },
      {
        id: 'cat-supervision',
        code: '03',
        name: 'นิเทศ วิจัย และนวัตกรรม',
        description: 'นิเทศการสอน วิจัยในชั้นเรียน และ PLC',
        order: 3,
      },
      {
        id: 'cat-registration',
        code: '04',
        name: 'ทะเบียนนักเรียนและแนะแนว',
        description: 'ทะเบียนนักเรียน ปพ.1–7 และงานแนะแนว',
        order: 4,
      },
      {
        id: 'cat-quality',
        code: '05',
        name: 'ประกันคุณภาพและแหล่งเรียนรู้',
        description: 'รายงาน SAR ห้องสมุด และทักษะวิชาการ',
        order: 5,
      },
    ],
    items: [
      {
        id: 'item-01',
        code: 'AC-01',
        title: 'หลักสูตรสถานศึกษา',
        description:
          'เล่มหลักสูตรสถานศึกษา คำอธิบายรายวิชา โครงสร้างเวลาเรียน ม.1–ม.6 และเอกสารปรับปรุงหลักสูตรทุกกลุ่มสาระ',
        categoryId: 'cat-curriculum',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานหลักสูตรสถานศึกษา',
        icon: 'book-open',
        featured: true,
        badge: '2569',
        isPublished: true,
        isSample: true,
        clicks: 42,
        order: 1,
        updatedAt: now,
      },
      {
        id: 'item-02',
        code: 'AC-02',
        title: 'ส่งแผนการจัดการเรียนรู้',
        description:
          'โฟลเดอร์จัดส่งและรวบรวมแผนการจัดการเรียนรู้ แบบบันทึกหลังสอน และบันทึกข้อความขออนุมัติใช้แผน',
        categoryId: 'cat-curriculum',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'คณะครูทุกกลุ่มสาระการเรียนรู้',
        icon: 'file-text',
        featured: true,
        badge: 'ส่งด่วน',
        isPublished: true,
        isSample: true,
        clicks: 89,
        order: 2,
        updatedAt: now,
      },
      {
        id: 'item-03',
        code: 'AC-03',
        title: 'ตารางเรียน / ตารางสอน',
        description:
          'ตารางสอนรายบุคคล ตารางเรียนรายห้องเรียน ม.1–ม.6 และตารางกำกับห้องสอบกลางภาค–ปลายภาค',
        categoryId: 'cat-curriculum',
        driveUrl: 'https://docs.google.com/spreadsheets/',
        responsible: 'งานจัดตารางสอน กลุ่มวิชาการ',
        icon: 'calendar-days',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 64,
        order: 3,
        updatedAt: now,
      },
      {
        id: 'item-04',
        code: 'AC-04',
        title: 'งานวัดผล (ปพ.5 / ปพ.6)',
        description:
          'ไฟล์แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน ปพ.5 สรุปผลสัมฤทธิ์ทางการเรียน และคลังข้อสอบวัดผล',
        categoryId: 'cat-assessment',
        driveUrl: 'https://docs.google.com/spreadsheets/',
        responsible: 'งานวัดและประเมินผล',
        icon: 'clipboard-check',
        featured: true,
        badge: 'สำคัญ',
        isPublished: true,
        isSample: true,
        clicks: 112,
        order: 4,
        updatedAt: now,
      },
      {
        id: 'item-05',
        code: 'AC-05',
        title: 'แก้ผลการเรียน 0, ร, มส',
        description:
          'แบบคำร้องขอแก้ผลการเรียน บัญชีรายชื่อนักเรียนติด 0 ร มส และเอกสารเทียบโอนผลการเรียน',
        categoryId: 'cat-assessment',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานวัดและประเมินผล',
        icon: 'folder-check',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 51,
        order: 5,
        updatedAt: now,
      },
      {
        id: 'item-06',
        code: 'AC-06',
        title: 'ผลสอบ O-NET / NT',
        description:
          'รายงานวิเคราะห์ผลสัมฤทธิ์ทางการเรียนระดับชาติ เปรียบเทียบย้อนหลัง และแผนยกระดับคุณภาพผู้เรียน',
        categoryId: 'cat-assessment',
        driveUrl: 'https://docs.google.com/presentation/',
        responsible: 'งานพัฒนาผลสัมฤทธิ์ทางการเรียน',
        icon: 'bar-chart-3',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 28,
        order: 6,
        updatedAt: now,
      },
      {
        id: 'item-07',
        code: 'AC-07',
        title: 'นิเทศภายใน และ PLC',
        description:
          'แบบบันทึกการนิเทศการจัดการเรียนรู้ ปฏิทินการนิเทศ และรายงานกลุ่มชุมชนแห่งการเรียนรู้ทางวิชาชีพ',
        categoryId: 'cat-supervision',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'คณะกรรมการนิเทศภายใน',
        icon: 'compass',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 37,
        order: 7,
        updatedAt: now,
      },
      {
        id: 'item-08',
        code: 'AC-08',
        title: 'วิจัยในชั้นเรียน',
        description:
          'คลังรายงานวิจัยในชั้นเรียน 5 บท สื่อและนวัตกรรมการเรียนรู้ Active Learning ของคณะครู ว.ค.อ.',
        categoryId: 'cat-supervision',
        driveUrl: 'https://docs.google.com/document/',
        responsible: 'งานวิจัยและพัฒนาสื่อฯ',
        icon: 'microscope',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 33,
        order: 8,
        updatedAt: now,
      },
      {
        id: 'item-09',
        code: 'AC-09',
        title: 'งานทะเบียนนักเรียน',
        description:
          'ทะเบียนรายชื่อนักเรียนรายห้อง เอกสาร ปพ.1–ปพ.7 ข้อมูลย้ายเข้า–ออก และสถิตินักเรียนประจำปี',
        categoryId: 'cat-registration',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานทะเบียนนักเรียน',
        icon: 'users',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 58,
        order: 9,
        updatedAt: now,
      },
      {
        id: 'item-10',
        code: 'AC-10',
        title: 'งานแนะแนวและศึกษาต่อ',
        description:
          'ฐานข้อมูลสถิติการศึกษาต่อ แฟ้มสะสมงาน (Portfolio) ทุนการศึกษา และกิจกรรมพัฒนาผู้เรียน',
        categoryId: 'cat-registration',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานแนะแนวการศึกษา',
        icon: 'graduation-cap',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 44,
        order: 10,
        updatedAt: now,
      },
      {
        id: 'item-11',
        code: 'AC-11',
        title: 'ประกันคุณภาพ (SAR)',
        description:
          'รายงานการประเมินตนเองของสถานศึกษา (SAR) ร่องรอยหลักฐานตามมาตรฐานการศึกษา และแผนพัฒนาคุณภาพ',
        categoryId: 'cat-quality',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานประกันคุณภาพการศึกษา',
        icon: 'shield-check',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 49,
        order: 11,
        updatedAt: now,
      },
      {
        id: 'item-12',
        code: 'AC-12',
        title: 'ห้องสมุดและทักษะวิชาการ',
        description:
          'ทะเบียนหนังสือ แหล่งเรียนรู้สวนป่า ว.ค.อ. และเกียรติบัตรการแข่งขันทักษะวิชาการระดับเขตพื้นที่',
        categoryId: 'cat-quality',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        responsible: 'งานแหล่งเรียนรู้และส่งเสริมความเป็นเลิศ',
        icon: 'award',
        featured: false,
        badge: '',
        isPublished: true,
        isSample: true,
        clicks: 31,
        order: 12,
        updatedAt: now,
      },
    ],
    auth: {
      username: 'admin',
      passwordHash: hash,
      passwordSalt: salt,
      isDefaultPassword: true,
    },
    updatedAt: now,
  };
}

export function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = buildSeedData();
    writeDataAtomic(seed);
    return seed;
  }
  return readData();
}

export function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    return ensureDataFile();
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

export function writeDataAtomic(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const next = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  const tempPath = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tempPath, DATA_FILE);
  return next;
}

export function sanitizePublicPayload(data) {
  return {
    settings: data.settings,
    categories: [...data.categories].sort((a, b) => a.order - b.order),
    items: [...data.items]
      .filter((item) => item.isPublished)
      .sort((a, b) => a.order - b.order),
    updatedAt: data.updatedAt,
  };
}

export function sanitizeAdminPayload(data) {
  return {
    settings: data.settings,
    categories: [...data.categories].sort((a, b) => a.order - b.order),
    items: [...data.items].sort((a, b) => a.order - b.order),
    authInfo: {
      username: data.auth.username,
      isDefaultPassword: Boolean(data.auth.isDefaultPassword),
    },
    updatedAt: data.updatedAt,
  };
}
