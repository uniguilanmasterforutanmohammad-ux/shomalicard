/**
 * Seed 20 complete demo businesses (card + biolink + profile + media + reviews).
 *
 * Run from the repository root with the local environment loaded:
 *   node --env-file=.env scripts/seed-demo.mjs
 *
 * The script writes to the local Postgres/MinIO from `.env`. It refuses to
 * delete existing businesses unless SEED_RESET=1 is explicitly set.
 *
 * Environment:
 *   SEED_RESET=1       delete existing businesses and demo owners first
 *   SEED_IMAGES        image directory, default /tmp/demo-images
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const requireApi = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { PrismaClient } = requireApi('@prisma/client');
const { S3Client, PutObjectCommand, HeadBucketCommand, CreateBucketCommand } =
  requireApi('@aws-sdk/client-s3');

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DEMOS = JSON.parse(fs.readFileSync(path.join(ROOT, 'demo-businesses.json'), 'utf8'));
const IMAGES = process.env.SEED_IMAGES ?? '/tmp/demo-images';
const RESET = process.env.SEED_RESET === '1';

const prisma = new PrismaClient();
const bucket = process.env.S3_BUCKET ?? 'shomalicard';
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? 'minioadmin',
    secretAccessKey: process.env.S3_SECRET_KEY ?? 'minioadmin',
  },
});

const REVIEW_AUTHORS = [
  'مریم رضایی',
  'علی محمدی',
  'سحر احمدی',
  'رضا کاظمی',
  'نگار موسوی',
  'امیر حسینی',
  'فاطمه نوری',
  'حسین شریفی',
];

const REVIEW_COMMENTS = [
  'برخورد بسیار خوب و فضای تمیزی داشت.',
  'کیفیت خدمات عالی بود، حتماً دوباره مراجعه می‌کنم.',
  'قیمت منصفانه و پاسخ‌گویی سریع بود.',
  'محیط آرام و پرسنل حرفه‌ای داشت.',
  'تجربهٔ خوبی بود؛ به دوستانم هم پیشنهاد می‌کنم.',
  'همه‌چیز طبق انتظار پیش رفت و راضی بودم.',
];

function phoneFor(index) {
  const suffix = String(1_000_000 + index * 7919).slice(-7);
  return `0912${suffix}`;
}

function pngSize(buffer) {
  if (buffer.length < 24 || buffer.readUInt32BE(0) !== 0x89504e47) return {};
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function ensureBucket() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

async function uploadImage(businessId, kind, file) {
  const buffer = fs.readFileSync(file);
  const { width, height } = pngSize(buffer);
  const objectKey = `businesses/${businessId}/${kind.toLowerCase()}/${crypto.randomUUID()}.png`;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: buffer,
      ContentType: 'image/png',
    }),
  );

  return prisma.media.create({
    data: {
      businessId,
      kind,
      objectKey,
      mimeType: 'image/png',
      sizeBytes: buffer.length,
      width,
      height,
    },
  });
}

function socialLinks(spec, index) {
  const phone = phoneFor(index);
  const wa = `https://wa.me/98${phone.slice(1)}`;
  const website = `https://example.com/${spec.slug}`;
  return {
    phone,
    wa,
    website,
    cardLinks: [
      { type: 'instagram', label: 'اینستاگرام', url: `https://instagram.com/${spec.slug}` },
      { type: 'telegram', label: 'تلگرام', url: `https://t.me/${spec.slug}` },
      { type: 'whatsapp', label: 'واتساپ', url: wa },
      { type: 'website', label: 'وب‌سایت', url: website },
    ],
    bioLinks: [
      { type: 'instagram', label: 'اینستاگرام', url: `https://instagram.com/${spec.slug}` },
      { type: 'telegram', label: 'تلگرام', url: `https://t.me/${spec.slug}` },
      { type: 'whatsapp', label: 'رزرو در واتساپ', url: wa },
      { type: 'website', label: 'وب‌سایت', url: website },
      { type: 'phone', label: 'تماس تلفنی', url: `tel:${phone}` },
    ],
  };
}

function reviewsFor(index) {
  return Array.from({ length: 4 }, (_, offset) => ({
    authorName: REVIEW_AUTHORS[(index + offset) % REVIEW_AUTHORS.length],
    rating: 4 + ((index + offset) % 2),
    comment: REVIEW_COMMENTS[(index * 2 + offset) % REVIEW_COMMENTS.length],
    status: 'PUBLISHED',
  }));
}

async function resetExisting() {
  const existing = await prisma.business.count();
  if (existing === 0) return;
  if (!RESET) {
    throw new Error(
      `${existing} businesses already exist. Re-run with SEED_RESET=1 to replace them.`,
    );
  }

  console.log(`deleting ${existing} existing businesses…`);
  await prisma.business.deleteMany({});

  const demoUsers = await prisma.user.findMany({
    where: { email: { startsWith: 'demo.' } },
    select: { id: true, _count: { select: { invoices: true } } },
  });
  const removable = demoUsers.filter((user) => user._count.invoices === 0).map((user) => user.id);
  if (removable.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: removable } } });
  }
}

async function main() {
  await ensureBucket();
  await resetExisting();

  const [cities, categories, ecoPlan] = await Promise.all([
    prisma.city.findMany({ select: { id: true, slug: true } }),
    prisma.category.findMany({ select: { id: true, slug: true } }),
    prisma.plan.findUnique({ where: { code: 'eco' }, select: { id: true } }),
  ]);
  if (!ecoPlan) {
    throw new Error('eco plan not found. Run `pnpm db:seed` first.');
  }

  const cityIds = new Map(cities.map((city) => [city.slug, city.id]));
  const categoryIds = new Map(categories.map((category) => [category.slug, category.id]));

  let created = 0;
  for (const [index, spec] of DEMOS.entries()) {
    const cityId = cityIds.get(spec.citySlug);
    const categoryId = categoryIds.get(spec.categorySlug);
    if (!cityId) throw new Error(`city not found: ${spec.citySlug}`);
    if (!categoryId) throw new Error(`category not found: ${spec.categorySlug}`);

    const email = `demo.${spec.slug}@shomalicard.ir`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { displayName: spec.name, isActive: true, emailVerifiedAt: new Date() },
      create: {
        email,
        displayName: spec.name,
        emailVerifiedAt: new Date(),
        role: 'USER',
      },
    });

    await prisma.subscription.deleteMany({ where: { userId: user.id } });
    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime() + 365 * 86_400_000);
    await prisma.subscription.create({
      data: {
        userId: user.id,
        planId: ecoPlan.id,
        status: 'ACTIVE',
        interval: 'MONTHLY',
        priceToman: 0,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });

    const links = socialLinks(spec, index);
    const publishedAt = new Date(Date.now() - index * 86_400_000);
    const business = await prisma.business.create({
      data: {
        ownerId: user.id,
        categoryId,
        cityId,
        slug: spec.slug,
        name: spec.name,
        tagline: spec.tagline,
        description: spec.description,
        status: 'PUBLISHED',
        publishedAt,
        reviewedAt: new Date(),
        card: {
          create: {
            headline: spec.card.headline,
            about: spec.card.about,
            phone: links.phone,
            whatsapp: links.phone,
            website: links.website,
            address: spec.card.address,
            socialLinks: links.cardLinks,
          },
        },
        bioLink: {
          create: {
            title: spec.bioLink.title,
            bio: spec.bioLink.bio,
            theme: spec.bioLink.theme,
            links: links.bioLinks,
          },
        },
        profile: {
          create: {
            headline: spec.profile.headline,
            about: spec.profile.about,
            galleryEnabled: true,
            reviewsEnabled: true,
            ratingEnabled: true,
          },
        },
      },
    });

    const folder = path.join(IMAGES, spec.slug);
    const required = [
      'logo.png',
      'cover.png',
      'avatar.png',
      'gallery-1.png',
      'gallery-2.png',
      'gallery-3.png',
    ];
    for (const file of required) {
      if (!fs.existsSync(path.join(folder, file))) {
        throw new Error(
          `missing image ${path.join(folder, file)}. Run scripts/demo-images.py first.`,
        );
      }
    }

    await uploadImage(business.id, 'LOGO', path.join(folder, 'logo.png'));
    await uploadImage(business.id, 'COVER', path.join(folder, 'cover.png'));
    await uploadImage(business.id, 'AVATAR', path.join(folder, 'avatar.png'));
    for (const file of ['gallery-1.png', 'gallery-2.png', 'gallery-3.png']) {
      await uploadImage(business.id, 'GALLERY', path.join(folder, file));
    }

    await prisma.review.createMany({
      data: reviewsFor(index).map((review) => ({ ...review, businessId: business.id })),
    });

    if (spec.boost) {
      await prisma.businessBoost.create({
        data: {
          businessId: business.id,
          type: spec.boost,
          cityId,
          categoryId,
          days: 30,
          priceToman: 0,
          startsAt: new Date(Date.now() - index * 3_600_000),
          endsAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });
    }

    created += 1;
    console.log(`created ${spec.slug} (${business.id})`);
  }

  console.log(`done: ${created} businesses seeded`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
