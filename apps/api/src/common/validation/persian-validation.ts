import { BadRequestException, type ValidationError } from '@nestjs/common';

const PERSIAN_PATTERN = /[\u0600-\u06FF]/;

function faNumber(value: string | number): string {
  return Number(value).toLocaleString('fa-IR');
}

const FIELD_LABELS: Record<string, string> = {
  name: 'نام',
  title: 'عنوان',
  slug: 'نشانی',
  description: 'توضیحات',
  headline: 'تیتر',
  about: 'درباره',
  phone: 'شماره تماس',
  whatsapp: 'واتس‌اپ',
  website: 'وب‌سایت',
  address: 'نشانی',
  citySlug: 'شهر',
  categorySlug: 'دسته‌بندی',
  socialLinks: 'شبکه‌های اجتماعی',
  links: 'لینک‌ها',
  label: 'برچسب',
  url: 'نشانی اینترنتی',
  type: 'نوع',
  identifier: 'شناسه ورود',
  challengeId: 'شناسه تأیید',
  code: 'کد',
  deviceName: 'نام دستگاه',
  planId: 'طرح',
  interval: 'دوره زمانی',
  feature: 'قابلیت',
  enabled: 'وضعیت فعال‌سازی',
  limit: 'محدودیت',
  limits: 'محدودیت‌ها',
  features: 'قابلیت‌ها',
  allowedLinkTypes: 'انواع لینک مجاز',
  monthlyPriceToman: 'قیمت ماهانه',
  quarterlyDiscount: 'تخفیف سه‌ماهه',
  semiAnnualDiscount: 'تخفیف شش‌ماهه',
  yearlyDiscount: 'تخفیف سالانه',
  payPerUseMarkup: 'درصد پرداخت به‌ازای مصرف',
  priceToman: 'قیمت',
  isActive: 'وضعیت فعال بودن',
  kind: 'نوع رسانه',
  mimeType: 'نوع فایل',
  sizeBytes: 'حجم فایل',
  objectKey: 'شناسه فایل',
  width: 'عرض',
  height: 'ارتفاع',
  body: 'متن پیام',
  subject: 'موضوع',
  message: 'پیام',
  priority: 'اولویت',
  status: 'وضعیت',
  assignedToId: 'مسئول',
  rating: 'امتیاز',
  authorName: 'نام نویسنده',
  comment: 'نظر',
  value: 'مقدار',
  province: 'استان',
  page: 'شماره صفحه',
  pageSize: 'تعداد در هر صفحه',
  q: 'عبارت جست‌وجو',
  search: 'عبارت جست‌وجو',
  sort: 'ترتیب',
};

function labelOf(property: string, parentLabel?: string): string {
  if (/^\d+$/.test(property)) return parentLabel ?? 'مقدار';
  return FIELD_LABELS[property] ?? property;
}

function translateConstraint(key: string, label: string, fallback: string, value: unknown): string {
  const text = typeof value === 'string' ? value : '';
  if (PERSIAN_PATTERN.test(fallback)) return fallback;

  switch (key) {
    case 'whitelistValidation':
      return `فیلد «${label}» مجاز نیست.`;
    case 'isDefined':
      return `«${label}» الزامی است.`;
    case 'isNotEmpty':
      return `«${label}» نمی‌تواند خالی باشد.`;
    case 'isString':
      return `«${label}» باید متن باشد.`;
    case 'isNumber':
      return `«${label}» باید عدد باشد.`;
    case 'isInt':
      return `«${label}» باید عدد صحیح باشد.`;
    case 'isPositive':
      return `«${label}» باید عددی مثبت باشد.`;
    case 'isBoolean':
      return `«${label}» باید درست یا نادرست باشد.`;
    case 'isArray':
      return `«${label}» باید فهرست باشد.`;
    case 'isObject':
      return `«${label}» باید شیء باشد.`;
    case 'isUUID':
      return `«${label}» باید شناسه معتبر باشد.`;
    case 'isEmail':
      return `«${label}» باید ایمیل معتبر باشد.`;
    case 'isUrl':
      return `«${label}» باید نشانی اینترنتی معتبر باشد.`;
    case 'isDateString':
      return `«${label}» باید تاریخ معتبر باشد.`;
    case 'isEnum':
    case 'isIn': {
      const options = text.match(/following values: (.+)$/)?.[1];
      return options
        ? `«${label}» باید یکی از مقادیر مجاز باشد: ${options}`
        : `مقدار «${label}» مجاز نیست.`;
    }
    case 'minLength': {
      const min = text.match(/longer than or equal to (\d+)/)?.[1];
      return min
        ? `«${label}» باید حداقل ${faNumber(min)} کاراکتر باشد.`
        : `«${label}» کوتاه‌تر از حد مجاز است.`;
    }
    case 'maxLength': {
      const max = text.match(/shorter than or equal to (\d+)/)?.[1];
      return max
        ? `«${label}» باید حداکثر ${faNumber(max)} کاراکتر باشد.`
        : `«${label}» بلندتر از حد مجاز است.`;
    }
    case 'length': {
      const length = text.match(/exactly (\d+)/)?.[1];
      return length
        ? `«${label}» باید دقیقاً ${faNumber(length)} کاراکتر باشد.`
        : `طول «${label}» مجاز نیست.`;
    }
    case 'isLength': {
      const range = text.match(/longer than or equal to (\d+) and shorter than or equal to (\d+)/);
      if (range) {
        return `«${label}» باید بین ${faNumber(range[1])} و ${faNumber(range[2])} کاراکتر باشد.`;
      }
      const max = text.match(/shorter than or equal to (\d+)/)?.[1];
      if (max) return `«${label}» باید حداکثر ${faNumber(max)} کاراکتر باشد.`;
      const min = text.match(/longer than or equal to (\d+)/)?.[1];
      return min
        ? `«${label}» باید حداقل ${faNumber(min)} کاراکتر باشد.`
        : `طول «${label}» مجاز نیست.`;
    }
    case 'min': {
      const min = text.match(/not be less than (\d+)/)?.[1];
      return min
        ? `«${label}» نباید کمتر از ${faNumber(min)} باشد.`
        : `مقدار «${label}» کمتر از حد مجاز است.`;
    }
    case 'max': {
      const max = text.match(/not be greater than (\d+)/)?.[1];
      return max
        ? `«${label}» نباید بیشتر از ${faNumber(max)} باشد.`
        : `مقدار «${label}» بیشتر از حد مجاز است.`;
    }
    case 'arrayMinSize': {
      const min = text.match(/fewer than (\d+)/)?.[1];
      return min
        ? `«${label}» باید حداقل ${faNumber(min)} مورد داشته باشد.`
        : `تعداد «${label}» کمتر از حد مجاز است.`;
    }
    case 'arrayMaxSize': {
      const max = text.match(/more than (\d+)/)?.[1];
      return max
        ? `«${label}» باید حداکثر ${faNumber(max)} مورد داشته باشد.`
        : `تعداد «${label}» بیشتر از حد مجاز است.`;
    }
    case 'matches':
      return `قالب «${label}» درست نیست.`;
    default:
      return PERSIAN_PATTERN.test(fallback) ? fallback : `مقدار «${label}» معتبر نیست.`;
  }
}

function collectMessages(error: ValidationError, parentLabel?: string): string[] {
  const label = labelOf(error.property, parentLabel);
  const messages: string[] = [];

  if (error.constraints) {
    for (const [key, value] of Object.entries(error.constraints)) {
      messages.push(translateConstraint(key, label, value, value));
    }
  }

  for (const child of error.children ?? []) {
    messages.push(...collectMessages(child, label));
  }

  return messages;
}

export function validationExceptionFactory(errors: ValidationError[]): BadRequestException {
  const message = errors.flatMap((error) => collectMessages(error));
  return new BadRequestException({
    code: 'VALIDATION_ERROR',
    message: message.length > 0 ? message : ['داده‌های ارسالی معتبر نیست.'],
  });
}
