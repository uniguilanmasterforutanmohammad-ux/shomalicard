/**
 * Seed demo businesses with images on a running API instance.
 *
 * Run inside the API container so the presigned MinIO URLs resolve:
 *   docker compose -f docker-compose.prod.yml exec -T api node /tmp/seed-demo.mjs
 *
 * Environment:
 *   SEED_API_URL   default http://127.0.0.1:3001/api/v1
 *   SEED_IMAGES    default /tmp/demo-images
 *   JWT_SECRET     required, read from the container environment
 *
 * Idempotent: businesses whose slug already exists are skipped.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const API = process.env.SEED_API_URL ?? 'http://127.0.0.1:3001/api/v1';
const IMAGES = process.env.SEED_IMAGES ?? '/tmp/demo-images';
const SECRET = process.env.JWT_SECRET;
const prisma = new PrismaClient();

if (!SECRET) {
  console.error('JWT_SECRET is required');
  process.exit(1);
}

const DEMOS = [
  {
    owner: { email: 'demo.cafe@shomalicard.ir', displayName: 'کافه ساحلی چالوس' },
    business: {
      name: 'کافه ساحلی چالوس',
      slug: 'cafe-saheli-chalus',
      tagline: 'قهوه تازه با منظره دریا',
      description:
        'کافه‌ای دنج در کنار ساحل چالوس با قهوهٔ دمی، کیک خانگی و فضای باز روبه‌دریا. مناسب برای صبحانه، عصرانه و دورهمی‌های کوچک.',
      citySlug: 'chalus',
      categorySlug: 'cafe',
      card: {
        headline: 'قهوه تازه و فضای دنج',
        about:
          'منوی ما شامل قهوهٔ دمی، اسپرسو، کیک خانگی و نوشیدنی‌های سرد است. میزهای فضای باز رو به دریا را می‌توانید تلفنی رزرو کنید.',
        phone: '09111234567',
        whatsapp: '09111234567',
        website: 'https://example.com/cafe-saheli',
        address: 'چالوس، بلوار ساحلی، پلاک ۱۲',
        socialLinks: [
          { type: 'instagram', label: 'اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'telegram', label: 'تلگرام', url: 'https://t.me/example' },
        ],
      },
      bioLink: {
        title: 'کافه ساحلی چالوس',
        bio: 'منوی امروز، رزرو میز و آدرس ما',
        links: [
          { type: 'instagram', label: 'اینستاگرام کافه', url: 'https://instagram.com/example' },
          { type: 'telegram', label: 'کانال تلگرام', url: 'https://t.me/example' },
          { type: 'website', label: 'وب‌سایت', url: 'https://example.com/cafe-saheli' },
        ],
      },
      profile: {
        headline: 'قهوه تازه با منظره دریا',
        about: 'کافهٔ ساحلی چالوس؛ فضای باز، قهوهٔ تازه و کیک خانگی.',
      },
    },
  },
  {
    owner: { email: 'demo.restaurant@shomalicard.ir', displayName: 'رستوران آفتاب ساری' },
    business: {
      name: 'رستوران آفتاب ساری',
      slug: 'restaurant-aftab-sari',
      tagline: 'غذای محلی مازندران',
      description:
        'رستوران سنتی با غذاهای محلی شمالی، تراس خانوادگی و صبحانهٔ محلی. همهٔ غذاها با مواد تازهٔ روز پخته می‌شوند.',
      citySlug: 'sari',
      categorySlug: 'restaurant',
      card: {
        headline: 'غذای محلی با طعم خانگی',
        about:
          'باقلاپلو با ماهیچه، کباب ترش، مرغ شکم‌پر و صبحانهٔ محلی از جمله غذاهای محبوب ما هستند. رزرو تلفنی برای گروه‌ها فعال است.',
        phone: '09121234567',
        whatsapp: '09121234567',
        address: 'ساری، خیابان فرهنگ، نبش کوچه ۸',
        socialLinks: [
          { type: 'instagram', label: 'اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'phone', label: 'تماس تلفنی', url: 'tel:09121234567' },
        ],
      },
      bioLink: {
        title: 'رستوران آفتاب ساری',
        bio: 'منوی روز، رزرو میز و مسیر دسترسی',
        links: [
          { type: 'instagram', label: 'اینستاگرام رستوران', url: 'https://instagram.com/example' },
          { type: 'whatsapp', label: 'رزرو در واتساپ', url: 'https://wa.me/989121234567' },
        ],
      },
      profile: {
        headline: 'غذای محلی مازندران',
        about: 'رستوران آفتاب ساری؛ غذاهای محلی، تراس خانوادگی و صبحانهٔ شمالی.',
      },
    },
  },
  {
    owner: { email: 'demo.saloon@shomalicard.ir', displayName: 'سالن زیبایی نیلا' },
    business: {
      name: 'سالن زیبایی نیلا',
      slug: 'saloon-nila-babol',
      tagline: 'زیبایی و آرایش حرفه‌ای',
      description:
        'سالن تخصصی زیبایی و آرایش با خدمات میکاپ عروس، مراقبت از پوست، کراتین و ناخن. محیطی آرام و بهداشتی با نوبت‌دهی آنلاین.',
      citySlug: 'babol',
      categorySlug: 'beauty',
      card: {
        headline: 'میکاپ عروس و مراقبت از پوست',
        about:
          'خدمات ما شامل میکاپ عروس، اصلاح و رنگ مو، کراتین، پاکسازی پوست و طراحی ناخن است. برای مشاورهٔ رایگان تماس بگیرید.',
        phone: '09131234567',
        whatsapp: '09131234567',
        website: 'https://example.com/saloon-nila',
        address: 'بابل، خیابان مدرس، ساختمان نیلا، طبقهٔ ۲',
        socialLinks: [
          { type: 'instagram', label: 'اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'whatsapp', label: 'واتساپ', url: 'https://wa.me/989131234567' },
        ],
      },
      bioLink: {
        title: 'سالن زیبایی نیلا',
        bio: 'نوبت‌دهی، نمونه‌کارها و لیست خدمات',
        links: [
          { type: 'instagram', label: 'نمونه‌کارها در اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'whatsapp', label: 'رزرو نوبت', url: 'https://wa.me/989131234567' },
        ],
      },
      profile: {
        headline: 'زیبایی و آرایش حرفه‌ای',
        about: 'سالن زیبایی نیلا در بابل؛ میکاپ عروس، مراقبت پوست و ناخن.',
      },
    },
  },
  {
    owner: { email: 'demo.handicraft@shomalicard.ir', displayName: 'فروشگاه صنایع دستی رامسر' },
    business: {
      name: 'فروشگاه صنایع دستی رامسر',
      slug: 'handicraft-ramsar',
      tagline: 'هنر دست شمالی‌ها',
      description:
        'فروشگاه صنایع دستی با حصیربافی، چادرشب، سفال و سوغات دست‌ساز شمال. سفارش عمده برای فروشگاه‌ها نیز پذیرفته می‌شود.',
      citySlug: 'ramsar',
      categorySlug: 'shop',
      card: {
        headline: 'سوغات دست‌ساز شمال',
        about:
          'محصولات ما مستقیماً از هنرمندان محلی تهیه می‌شوند: حصیربافی، چادرشب، سفال، عروسک‌های پارچه‌ای و سوغات خوراکی.',
        phone: '09141234567',
        whatsapp: '09141234567',
        address: 'رامسر، خیابان امام، بازار قدیم، پلاک ۵',
        socialLinks: [
          { type: 'instagram', label: 'اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'telegram', label: 'تلگرام', url: 'https://t.me/example' },
        ],
      },
      bioLink: {
        title: 'صنایع دستی رامسر',
        bio: 'محصولات دست‌ساز، سفارش عمده و ارسال به سراسر کشور',
        links: [
          { type: 'instagram', label: 'فروشگاه اینستاگرام', url: 'https://instagram.com/example' },
          { type: 'telegram', label: 'سفارش در تلگرام', url: 'https://t.me/example' },
        ],
      },
      profile: {
        headline: 'هنر دست شمالی‌ها',
        about: 'فروشگاه صنایع دستی رامسر؛ حصیربافی، چادرشب، سفال و سوغات.',
      },
    },
  },
];

function signToken(user) {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({ sub: user.id, role: user.role, sid: 'demo-seed', iat, exp: iat + 3600 });
  const signature = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

async function request(token, method, route, body) {
  const response = await fetch(`${API}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(`${method} ${route} -> ${response.status}: ${text.slice(0, 400)}`);
  }
  return data;
}

async function ensureUser(owner) {
  const user = await prisma.user.upsert({
    where: { email: owner.email },
    update: { displayName: owner.displayName, isActive: true },
    create: {
      email: owner.email,
      displayName: owner.displayName,
      emailVerifiedAt: new Date(),
      role: 'USER',
    },
  });
  return { ...user, token: signToken(user) };
}

async function ensureSubscription(adminToken, user, planId) {
  const active = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
      status: { in: ['ACTIVE', 'TRIALING'] },
      currentPeriodEnd: { gt: new Date() },
    },
    select: { id: true },
  });
  if (active) return false;
  await request(adminToken, 'POST', `/admin/subscriptions/${user.id}/subscription`, { planId });
  return true;
}

function pngSize(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.length < 24 || buffer.readUInt32BE(0) !== 0x89504e47) return {};
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function uploadImage(token, businessId, kind, file) {
  const buffer = fs.readFileSync(file);
  const { width, height } = pngSize(file);
  const presign = await request(token, 'POST', `/businesses/${businessId}/media/presign`, {
    kind,
    mimeType: 'image/png',
    sizeBytes: buffer.length,
  });

  const upload = await fetch(presign.uploadUrl, {
    method: presign.method,
    headers: presign.headers,
    body: buffer,
  });
  if (!upload.ok) {
    throw new Error(`upload ${file} -> ${upload.status}: ${await upload.text()}`);
  }

  return request(token, 'POST', `/businesses/${businessId}/media`, {
    kind,
    mimeType: 'image/png',
    sizeBytes: buffer.length,
    objectKey: presign.objectKey,
    width,
    height,
  });
}

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', isActive: true } });
  if (!admin) throw new Error('no active admin user found');
  const adminToken = signToken(admin);
  const ecoPlan = await prisma.plan.findUnique({ where: { code: 'eco' }, select: { id: true } });
  if (!ecoPlan) throw new Error('eco plan not found');

  let created = 0;
  let skipped = 0;

  for (const demo of DEMOS) {
    const slug = demo.business.slug;
    const owner = await ensureUser(demo.owner);
    if (await ensureSubscription(adminToken, owner, ecoPlan.id)) {
      console.log(`subscribed ${demo.owner.email} to eco`);
    }

    const existing = await prisma.business.findUnique({ where: { slug }, select: { id: true, status: true } });
    if (existing) {
      console.log(`skip ${slug} (exists, status=${existing.status})`);
      skipped += 1;
      continue;
    }

    const business = await request(owner.token, 'POST', '/businesses', demo.business);
    console.log(`created ${slug} (${business.id})`);

    const folder = path.join(IMAGES, slug);
    await uploadImage(owner.token, business.id, 'LOGO', path.join(folder, 'logo.png'));
    await uploadImage(owner.token, business.id, 'COVER', path.join(folder, 'cover.png'));
    for (const file of fs.readdirSync(folder).filter((name) => name.startsWith('gallery-'))) {
      await uploadImage(owner.token, business.id, 'GALLERY', path.join(folder, file));
    }

    await request(owner.token, 'POST', `/businesses/${business.id}/publish`);
    await request(adminToken, 'POST', `/admin/businesses/${business.id}/approve`);
    console.log(`published ${slug}`);
    created += 1;
  }

  console.log(`done: created=${created} skipped=${skipped}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
