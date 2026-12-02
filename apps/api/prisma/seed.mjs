import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const cities = [
  { slug: 'sari', name: 'ساری', province: 'مازندران' },
  { slug: 'babol', name: 'بابل', province: 'مازندران' },
  { slug: 'amol', name: 'آمل', province: 'مازندران' },
  { slug: 'nowshahr', name: 'نوشهر', province: 'مازندران' },
  { slug: 'chalus', name: 'چالوس', province: 'مازندران' },
  { slug: 'ramsar', name: 'رامسر', province: 'مازندران' },
  { slug: 'gorgan', name: 'گرگان', province: 'گلستان' },
  { slug: 'rasht', name: 'رشت', province: 'گیلان' },
];

const categories = [
  { slug: 'restaurant', name: 'رستوران' },
  { slug: 'cafe', name: 'کافه' },
  { slug: 'shop', name: 'فروشگاه' },
  { slug: 'services', name: 'خدمات' },
  { slug: 'medical', name: 'پزشکی' },
  { slug: 'beauty', name: 'زیبایی' },
  { slug: 'tourism', name: 'گردشگری' },
  { slug: 'education', name: 'آموزش' },
];

const coreFeatures = {
  BUSINESS_CARD: true,
  BIOLINK: true,
  PROFILE_PAGE: true,
};

const singleEntityLimits = {
  BUSINESS_CARD: 1,
  BIOLINK: 1,
  PROFILE_PAGE: 1,
};

// Each business always owns exactly one card, one biolink and one page.
// Plans differ by the number of businesses an owner may create and whether
// contact methods are shown publicly.
const plans = [
  {
    code: 'free',
    name: 'رایگان',
    description: 'ساخت یک کسب‌وکار با نمایش محدود اطلاعات',
    features: { ...coreFeatures, CONTACT_INFO: false },
    limits: { BUSINESS: 1, ...singleEntityLimits },
  },
  {
    code: 'eco',
    name: 'اکو',
    description: 'ساخت یک کسب‌وکار با نمایش کامل اطلاعات و راه‌های تماس',
    features: { ...coreFeatures, CONTACT_INFO: true },
    limits: { BUSINESS: 1, ...singleEntityLimits },
  },
  {
    code: 'plus',
    name: 'پلاس',
    description: 'ساخت سه کسب‌وکار با نمایش کامل اطلاعات و راه‌های تماس',
    features: { ...coreFeatures, CONTACT_INFO: true },
    limits: { BUSINESS: 3, ...singleEntityLimits },
  },
];

async function main() {
  for (const city of cities) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      create: city,
      update: { name: city.name, province: city.province, isActive: true },
    });
  }

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: { name: category.name, isActive: true },
    });
  }

  let freePlanId = null;
  for (const plan of plans) {
    const saved = await prisma.plan.upsert({
      where: { code: plan.code },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        interval: 'MONTHLY',
        priceToman: 0,
        monthlyPriceToman: 0,
        isActive: true,
      },
      update: { name: plan.name, description: plan.description, isActive: true },
    });
    if (plan.code === 'free') freePlanId = saved.id;

    for (const [feature, enabled] of Object.entries(plan.features)) {
      await prisma.planFeature.upsert({
        where: { planId_feature: { planId: saved.id, feature } },
        create: { planId: saved.id, feature, enabled },
        update: { enabled },
      });
    }

    for (const [feature, limit] of Object.entries(plan.limits)) {
      await prisma.planLimit.upsert({
        where: { planId_feature: { planId: saved.id, feature } },
        create: { planId: saved.id, feature, limit },
        update: { limit },
      });
    }
  }

  if (freePlanId) {
    const current = await prisma.adminSetting.findUnique({ where: { key: 'defaultPlanId' } });
    if (!current || typeof current.value !== 'string' || current.value.length === 0) {
      await prisma.adminSetting.upsert({
        where: { key: 'defaultPlanId' },
        create: { key: 'defaultPlanId', value: freePlanId },
        update: { value: freePlanId },
      });
    }
  }

  const adminPhone = process.env.ADMIN_PHONE?.trim();
  if (adminPhone) {
    const phone = normalizePhone(adminPhone);
    await prisma.user.upsert({
      where: { phone },
      create: { phone, role: 'ADMIN', phoneVerifiedAt: new Date() },
      update: { role: 'ADMIN' },
    });
    console.log(`Promoted ${phone} to ADMIN.`);
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      create: { email: adminEmail, role: 'ADMIN', emailVerifiedAt: new Date() },
      update: { role: 'ADMIN' },
    });
    console.log(`Promoted ${adminEmail} to ADMIN.`);
  }

  console.log(
    `Seeded ${cities.length} cities, ${categories.length} categories and ${plans.length} plans.`,
  );
}

function normalizePhone(raw) {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+98')) return digits;
  if (digits.startsWith('0098')) return `+98${digits.slice(4)}`;
  if (digits.startsWith('98') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0')) return `+98${digits.slice(1)}`;
  return digits;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
