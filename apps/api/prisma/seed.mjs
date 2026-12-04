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

const field = (key, label, type = 'text', required = true, extra = {}) => ({
  key,
  label,
  type,
  required,
  ...extra,
});

const nationalCode = field('nationalCode', 'کد ملی', 'nationalId');
const mobile = field('mobile', 'شماره موبایل', 'mobile');
const birthDate = field('birthDate', 'تاریخ تولد', 'date');
const cardNumber = field('cardNumber', 'شماره کارت', 'card');
const iban = field('iban', 'شماره شبا', 'iban');
const isCompany = field('isCompany', 'شخص حقوقی است؟', 'boolean');

// Zohal expects snake_case payload keys.
const zohalNationalCode = field('national_code', 'کد ملی', 'nationalId');
const zohalBirthDate = field('birth_date', 'تاریخ تولد', 'date');
const zohalCardNumber = field('card_number', 'شماره کارت', 'card');
const zohalIban = field('IBAN', 'شماره شبا', 'iban');

const inquiries = [
  // API.ir (s.api.ir)
  {
    provider: 'API_IR',
    code: 'Shahkar',
    title: 'استعلام شاهکار',
    fields: [nationalCode, mobile, isCompany],
  },
  {
    provider: 'API_IR',
    code: 'ShahkarLite',
    title: 'استعلام شاهکار (ساده)',
    fields: [nationalCode, mobile],
  },
  {
    provider: 'API_IR',
    code: 'ShahkarPro',
    title: 'استعلام شاهکار (پیشرفته)',
    fields: [nationalCode, mobile, isCompany],
  },
  {
    provider: 'API_IR',
    code: 'PersonInfo',
    title: 'اطلاعات هویتی',
    fields: [nationalCode, birthDate],
  },
  {
    provider: 'API_IR',
    code: 'PersonData',
    title: 'اطلاعات شخصی',
    fields: [nationalCode, birthDate],
  },
  {
    provider: 'API_IR',
    code: 'CardMatch',
    title: 'تطبیق کارت بانکی با هویت',
    fields: [nationalCode, birthDate, cardNumber],
  },
  {
    provider: 'API_IR',
    code: 'CardMobileMatch',
    title: 'تطبیق کارت بانکی با موبایل',
    fields: [mobile, cardNumber],
  },
  {
    provider: 'API_IR',
    code: 'IbanMatch',
    title: 'تطبیق شبا با هویت',
    fields: [nationalCode, birthDate, iban],
  },
  {
    provider: 'API_IR',
    code: 'IbanMatchPro',
    title: 'تطبیق شبا با کد ملی',
    fields: [nationalCode, iban],
  },
  { provider: 'API_IR', code: 'Sana', title: 'استعلام ثنا', fields: [nationalCode, isCompany] },
  { provider: 'API_IR', code: 'UnpaidCheque', title: 'استعلام چک برگشتی', fields: [nationalCode] },
  {
    provider: 'API_IR',
    code: 'UnpaidChequeLite',
    title: 'استعلام چک برگشتی (ساده)',
    fields: [nationalCode],
  },
  {
    provider: 'API_IR',
    code: 'UnpaidChequePro',
    title: 'استعلام چک برگشتی (پیشرفته)',
    fields: [nationalCode],
  },
  {
    provider: 'API_IR',
    code: 'ChequeColor',
    title: 'استعلام رنگ چک',
    fields: [nationalCode, isCompany],
  },
  {
    provider: 'API_IR',
    code: 'ChequeInfo',
    title: 'اطلاعات چک',
    fields: [field('chequeID', 'شناسه چک')],
  },
  {
    provider: 'API_IR',
    code: 'Enamad',
    title: 'استعلام اینماد',
    fields: [field('domain', 'دامنه', 'text')],
  },
  {
    provider: 'API_IR',
    code: 'EducationalExemption',
    title: 'معافیت تحصیلی',
    fields: [nationalCode],
  },
  {
    provider: 'API_IR',
    code: 'VehicleInfoOtp',
    title: 'استعلام خودرو (دریافت کد)',
    fields: [nationalCode, cardNumber, field('documentNumber', 'شماره سند')],
  },
  {
    provider: 'API_IR',
    code: 'VehicleInfo',
    title: 'استعلام خودرو',
    fields: [nationalCode, field('otpCode', 'کد تأیید')],
  },
  {
    provider: 'API_IR',
    code: 'CheckEmail',
    title: 'اعتبارسنجی ایمیل',
    fields: [field('email', 'ایمیل', 'email')],
  },
  {
    provider: 'API_IR',
    code: 'BankAccountInfo',
    title: 'اطلاعات حساب بانکی',
    fields: [field('accountNumber', 'شماره حساب'), field('bankCode', 'کد بانک', 'text', false)],
  },
  { provider: 'API_IR', code: 'BankCardInfo', title: 'اطلاعات کارت بانکی', fields: [cardNumber] },
  { provider: 'API_IR', code: 'CardInfo', title: 'اطلاعات کارت', fields: [cardNumber] },
  { provider: 'API_IR', code: 'CardToIban', title: 'تبدیل کارت به شبا', fields: [cardNumber] },
  { provider: 'API_IR', code: 'IbanInfo', title: 'اطلاعات شبا', fields: [iban] },
  {
    provider: 'API_IR',
    code: 'CompanyInfo',
    title: 'اطلاعات شرکت',
    fields: [field('nationalID', 'شناسه ملی شرکت')],
  },
  {
    provider: 'API_IR',
    code: 'CompanyMembers',
    title: 'اعضای شرکت',
    fields: [field('nationalID', 'شناسه ملی شرکت')],
  },
  {
    provider: 'API_IR',
    code: 'CompanyNewspapers',
    title: 'روزنامه رسمی شرکت',
    fields: [field('nationalID', 'شناسه ملی شرکت')],
  },
  {
    provider: 'API_IR',
    code: 'CompanySignatories',
    title: 'صاحبان امضای شرکت',
    fields: [field('nationalID', 'شناسه ملی شرکت')],
  },
  {
    provider: 'API_IR',
    code: 'TaxRecords',
    title: 'سوابق مالیاتی',
    fields: [field('inquiryCode', 'کد استعلام')],
  },
  {
    provider: 'API_IR',
    code: 'PostalCodeInfo',
    title: 'اطلاعات کد پستی',
    fields: [field('postalCode', 'کد پستی', 'number')],
  },
  {
    provider: 'API_IR',
    code: 'PostalCodePro',
    title: 'اطلاعات کد پستی (پیشرفته)',
    fields: [field('postalCode', 'کد پستی', 'number')],
  },
  {
    provider: 'API_IR',
    code: 'PostalCodeLocation',
    title: 'موقعیت کد پستی',
    fields: [field('postalCode', 'کد پستی', 'number')],
  },
  {
    provider: 'API_IR',
    code: 'PostalTracking',
    title: 'رهگیری مرسوله پستی',
    fields: [field('trackingCode', 'کد رهگیری')],
  },
  {
    provider: 'API_IR',
    code: 'License',
    title: 'استعلام پروانه',
    fields: [field('trackingCode', 'کد رهگیری')],
  },
  {
    provider: 'API_IR',
    code: 'MedicalLicense',
    title: 'استعلام پروانه پزشکی',
    fields: [field('medicalCode', 'کد نظام پزشکی')],
  },
  {
    provider: 'API_IR',
    code: 'ActiveLoans',
    title: 'استعلام وام‌های فعال',
    fields: [nationalCode],
  },
  {
    provider: 'API_IR',
    code: 'PassportStatus',
    title: 'وضعیت گذرنامه',
    fields: [nationalCode, mobile],
  },
  {
    provider: 'API_IR',
    code: 'DrivingLicense',
    title: 'استعلام گواهینامه',
    fields: [nationalCode, mobile],
  },
  {
    provider: 'API_IR',
    code: 'DrivingScore',
    title: 'نمره منفی گواهینامه',
    fields: [nationalCode, mobile, field('licenseNumber', 'شماره گواهینامه')],
  },
  {
    provider: 'API_IR',
    code: 'MilitaryStatus',
    title: 'وضعیت نظام وظیفه',
    fields: [nationalCode, birthDate],
  },
  {
    provider: 'API_IR',
    code: 'ActivePlatesPro',
    title: 'پلاک‌های فعال (پیشرفته)',
    fields: [nationalCode],
  },
  {
    provider: 'API_IR',
    code: 'ActivePlates',
    title: 'پلاک‌های فعال',
    fields: [nationalCode, mobile],
  },
  {
    provider: 'API_IR',
    code: 'PlateHistory',
    title: 'سوابق پلاک',
    fields: [nationalCode, field('plateNumber', 'شماره پلاک')],
  },
  {
    provider: 'API_IR',
    code: 'VehicleDocument',
    title: 'سند خودرو',
    fields: [nationalCode, field('plateNumber', 'شماره پلاک')],
  },
  {
    provider: 'API_IR',
    code: 'TechnicalInspection',
    title: 'معاینه فنی',
    fields: [field('plateNumber', 'شماره پلاک')],
  },
  {
    provider: 'API_IR',
    code: 'VehicleViolation',
    title: 'تخلفات خودرو',
    fields: [nationalCode, mobile, field('plateNumber', 'شماره پلاک')],
  },
  {
    provider: 'API_IR',
    code: 'VehicleViolationSummary',
    title: 'خلاصه تخلفات خودرو',
    fields: [nationalCode, mobile, field('plateNumber', 'شماره پلاک')],
  },
  {
    provider: 'API_IR',
    code: 'NationalityStatus',
    title: 'وضعیت تابعیت',
    fields: [
      field('code', 'کد'),
      field('codeType', 'نوع کد', 'select', true, {
        options: [
          { value: 'nationalCode', label: 'کد ملی' },
          { value: 'passport', label: 'شماره گذرنامه' },
        ],
      }),
    ],
  },
  {
    provider: 'API_IR',
    code: 'WatterBill',
    title: 'استعلام قبض آب',
    fields: [field('billID', 'شناسه قبض')],
  },
  {
    provider: 'API_IR',
    code: 'WatterBillInfo',
    title: 'اطلاعات قبض آب',
    fields: [field('billID', 'شناسه قبض')],
  },
  {
    provider: 'API_IR',
    code: 'GasBill',
    title: 'استعلام قبض گاز',
    fields: [field('billID', 'شناسه قبض')],
  },
  {
    provider: 'API_IR',
    code: 'GasBillInfo',
    title: 'اطلاعات قبض گاز',
    fields: [field('billID', 'شناسه قبض')],
  },
  {
    provider: 'API_IR',
    code: 'PowerBill',
    title: 'استعلام قبض برق',
    fields: [field('billID', 'شناسه قبض')],
  },
  {
    provider: 'API_IR',
    code: 'PowerBillInfo',
    title: 'اطلاعات قبض برق',
    fields: [field('billID', 'شناسه قبض')],
  },
  { provider: 'API_IR', code: 'MobileBill', title: 'استعلام قبض موبایل', fields: [mobile] },
  {
    provider: 'API_IR',
    code: 'TelBill',
    title: 'استعلام قبض تلفن',
    fields: [field('tel', 'شماره تلفن', 'phone')],
  },
  {
    provider: 'API_IR',
    code: 'CallOTP',
    title: 'ارسال OTP صوتی',
    fields: [field('code', 'کد'), field('number', 'شماره', 'phone')],
  },
  {
    provider: 'API_IR',
    code: 'CallOTPalt',
    title: 'ارسال OTP صوتی (جایگزین)',
    fields: [field('code', 'کد'), field('number', 'شماره', 'phone')],
  },
  {
    provider: 'API_IR',
    code: 'SmsOTP',
    title: 'ارسال OTP پیامکی',
    fields: [field('code', 'کد'), mobile, field('template', 'قالب', 'text', false)],
  },
  {
    provider: 'API_IR',
    code: 'SendSms',
    title: 'ارسال پیامک',
    fields: [field('message', 'متن پیام'), field('mobiles', 'شماره‌ها')],
  },
  {
    provider: 'API_IR',
    code: 'IsHoliday',
    title: 'بررسی تعطیلات',
    fields: [field('weekend', 'آخر هفته', 'text', false)],
  },
  { provider: 'API_IR', code: 'IPLocation', title: 'موقعیت IP', fields: [field('ip', 'آی‌پی')] },
  { provider: 'API_IR', code: 'IPIsIran', title: 'بررسی IP ایران', fields: [field('ip', 'آی‌پی')] },
  { provider: 'API_IR', code: 'MyIP', title: 'IP من', fields: [] },
  { provider: 'API_IR', code: 'Wallpaper', title: 'تصویر پس‌زمینه', fields: [] },

  // Zohal
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/shahkar',
    title: 'استعلام شاهکار (زحل)',
    fields: [zohalNationalCode, mobile],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/national_identity_inquiry',
    title: 'استعلام کد ملی (زحل)',
    fields: [
      zohalNationalCode,
      zohalBirthDate,
      {
        key: 'gender',
        label: 'جنسیت',
        type: 'select',
        required: true,
        options: [
          { value: 'male', label: 'مرد', providerValue: true },
          { value: 'female', label: 'زن', providerValue: false },
        ],
      },
    ],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/company_inquiry',
    title: 'استعلام شرکت (زحل)',
    fields: [field('national_id', 'شناسه ملی شرکت')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/company_inquiry/board_members',
    title: 'اعضای هیئت مدیره (زحل)',
    fields: [field('national_id', 'شناسه ملی شرکت')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_iban_with_national_code',
    title: 'تطبیق شبا و کد ملی (زحل)',
    fields: [zohalNationalCode, zohalBirthDate, zohalIban],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_card_with_national_code',
    title: 'تطبیق کارت و کد ملی (زحل)',
    fields: [zohalNationalCode, zohalBirthDate, zohalCardNumber],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/card_inquiry',
    title: 'استعلام کارت بانکی (زحل)',
    fields: [zohalCardNumber],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/iban',
    title: 'استعلام شبا (زحل)',
    fields: [
      field('iban', 'شماره شبا', 'iban'),
      field('separated', 'نمایش تفکیک‌شده', 'boolean', false),
    ],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_iban_with_name',
    title: 'تطبیق شبا و نام (زحل)',
    fields: [field('name', 'نام و نام خانوادگی'), zohalIban],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_card_with_name',
    title: 'تطبیق نام و کارت (زحل)',
    fields: [zohalCardNumber, field('name', 'نام و نام خانوادگی')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/card_to_iban',
    title: 'تبدیل کارت به شبا (زحل)',
    fields: [zohalCardNumber],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/card_to_account',
    title: 'تبدیل کارت به حساب (زحل)',
    fields: [zohalCardNumber],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_sayad_inquiry/submitted',
    title: 'استعلام چک ثبت‌شده (زحل)',
    fields: [field('sayad_id', 'شناسه صیادی'), zohalNationalCode],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/bounced_cheque',
    title: 'استعلام چک برگشتی (زحل)',
    fields: [zohalNationalCode, field('nationality_type', 'نوع شخصیت', 'number', false)],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_sayad_inquiry',
    title: 'استعلام صیاد (زحل)',
    fields: [field('sayad_id', 'شناسه صیادی')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/check_sayad_inquiry/chain',
    title: 'زنجیره انتقال صیاد (زحل)',
    fields: [
      field('sayad_id', 'شناسه صیادی'),
      field('cheque_type', 'نوع چک', 'text', false),
      zohalNationalCode,
    ],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/enamad_inquiry',
    title: 'استعلام اینماد (زحل)',
    fields: [field('website', 'دامنه')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/postal_code_inquiry',
    title: 'استعلام کد پستی (زحل)',
    fields: [field('postal_code', 'کد پستی')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/bill/electricity',
    title: 'استعلام قبض برق (زحل)',
    fields: [field('bill_id', 'شناسه قبض')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/vehicle_inquiry/total_violations',
    title: 'استعلام خودرو (زحل)',
    fields: [
      zohalNationalCode,
      mobile,
      field('region_code', 'کد منطقه'),
      field('plate_number', 'شماره پلاک'),
    ],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/voice_otp',
    title: 'OTP صوتی (زحل)',
    fields: [mobile, field('code', 'کد تأیید')],
  },
  {
    provider: 'ZOHAL',
    code: '/api/v0/services/inquiry/persian_to_finglish',
    title: 'تبدیل نام فارسی به انگلیسی (زحل)',
    fields: [field('persian_text', 'نام فارسی')],
  },
];

const verificationDefaults = [
  {
    type: 'WHITE_TICK',
    title: 'احراز هویت تیک سفید',
    description: 'تأیید هویت پایه برای دریافت نشان تیک سفید',
    steps: [
      { provider: 'API_IR', code: 'Shahkar' },
      { provider: 'API_IR', code: 'PersonInfo' },
    ],
  },
  {
    type: 'BLUE_TICK',
    title: 'احراز هویت تیک آبی',
    description: 'احراز هویت کامل‌تر برای دریافت نشان تیک آبی',
    steps: [
      { provider: 'API_IR', code: 'Shahkar' },
      { provider: 'API_IR', code: 'PersonInfo' },
      { provider: 'API_IR', code: 'CardMatch' },
      { provider: 'API_IR', code: 'IbanMatch' },
    ],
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

  let inquiryIndex = 0;
  const serviceIds = new Map();
  for (const item of inquiries) {
    const saved = await prisma.inquiryService.upsert({
      where: { provider_code: { provider: item.provider, code: item.code } },
      create: {
        provider: item.provider,
        code: item.code,
        title: item.title,
        fields: item.fields,
        sortOrder: inquiryIndex,
      },
      update: { title: item.title, fields: item.fields, sortOrder: inquiryIndex },
    });
    serviceIds.set(`${item.provider}:${item.code}`, saved.id);
    inquiryIndex += 1;
  }

  for (const config of verificationDefaults) {
    const saved = await prisma.verificationConfig.upsert({
      where: { type: config.type },
      create: { type: config.type, title: config.title, description: config.description },
      update: { title: config.title, description: config.description },
    });
    const existingSteps = await prisma.verificationConfigStep.count({
      where: { configId: saved.id },
    });
    if (existingSteps === 0) {
      let order = 0;
      for (const step of config.steps) {
        const inquiryServiceId = serviceIds.get(`${step.provider}:${step.code}`);
        if (!inquiryServiceId) continue;
        await prisma.verificationConfigStep.create({
          data: { configId: saved.id, inquiryServiceId, sortOrder: order },
        });
        order += 1;
      }
    }
  }

  console.log(
    `Seeded ${cities.length} cities, ${categories.length} categories, ${plans.length} plans and ${inquiries.length} inquiries.`,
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
