import Link from 'next/link';
import {
  ArrowLeft,
  BadgeCheck,
  CreditCard,
  LayoutPanelTop,
  Link2,
  Sparkles,
  Star,
} from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { faqJsonLd, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { faDecimal } from '@/lib/utils';

const features = [
  {
    icon: CreditCard,
    title: 'کارت ویزیت دیجیتال',
    description: 'لوگو، معرفی، راه‌های تماس و شبکه‌های اجتماعی؛ همیشه همراه کسب‌وکار شما.',
  },
  {
    icon: Link2,
    title: 'بیولینک',
    description: 'همه لینک‌ها و مقصدهای مهم کسب‌وکار در یک صفحه سبک و موبایل‌پسند.',
  },
  {
    icon: LayoutPanelTop,
    title: 'صفحه اختصاصی',
    description: 'نظرات کاربران، امتیاز یک تا پنج ستاره و گالری تصاویر در یک صفحه حرفه‌ای.',
  },
];

const plans = [
  { title: 'ماهانه', note: 'شروع سریع' },
  { title: 'سه‌ماهه', note: 'صرفه‌جویی بیشتر' },
  { title: 'شش‌ماهه', note: 'مناسب رشد' },
  { title: 'یک‌ساله', note: 'بهترین ارزش' },
  { title: 'مصرفی', note: 'پرداخت به‌ازای استفاده' },
];

const stats = [
  { value: '۳', label: 'نوع صفحه برای هر کسب‌وکار' },
  { value: '۱–۵', label: 'امتیاز ستاره‌ای' },
  { value: '۲۴/۷', label: 'نمایش آنلاین' },
];

const faqs = [
  {
    question: 'شمالی‌کارد چه چیزی به کسب‌وکار من می‌دهد؟',
    answer:
      'برای هر کسب‌وکار به‌صورت خودکار یک کارت ویزیت دیجیتال، یک بیولینک و یک صفحه اختصاصی ساخته می‌شود که شامل معرفی، راه‌های تماس، گالری تصاویر، نظرات و امتیاز ستاره‌ای است.',
  },
  {
    question: 'ساخت کسب‌وکار رایگان است؟',
    answer:
      'بله. طرح رایگان اجازه‌ی ساخت یک کسب‌وکار با نمایش محدود اطلاعات را می‌دهد. برای نمایش کامل راه‌های تماس می‌توانید به طرح اکو یا پلاس ارتقا دهید.',
  },
  {
    question: 'تفاوت طرح‌های اکو و پلاس چیست؟',
    answer:
      'طرح اکو یک کسب‌وکار با نمایش کامل اطلاعات و راه‌های تماس می‌دهد و طرح پلاس امکان ساخت سه کسب‌وکار با نمایش کامل راه‌های تماس را فراهم می‌کند.',
  },
  {
    question: 'افزایش بازدید چیست و چه تاثیری دارد؟',
    answer:
      'با خرید نردبان، کسب‌وکار شما در بالای فهرست جدیدترین‌ها نمایش داده می‌شود و با خرید صدر جایگاه، هنگام فیلتر شهر و دسته‌بندی همان کسب‌وکار در بالای نتایج قرار می‌گیرد.',
  },
];

export default function HomePage() {
  return (
    <>
      <JsonLd data={[organizationJsonLd, websiteJsonLd, faqJsonLd(faqs)]} />
      <SiteHeader />
      <main>
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-10 pt-12 sm:pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-6">
            <Badge
              variant="brand"
              className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1"
            >
              <Sparkles className="me-1 size-3.5" aria-hidden />
              پلتفرم معرفی و تبلیغ کسب‌وکار
            </Badge>
            <h1 className="text-3xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.25]">
              کسب‌وکارت را در <span className="text-brand">یک کارت، یک لینک، یک صفحه</span> معرفی
              کن.
            </h1>
            <p className="max-w-xl text-base leading-8 text-muted-foreground">
              شمالی‌کارد به هر کسب‌وکار یک کارت ویزیت دیجیتال، یک بیولینک و یک صفحه اختصاصی می‌دهد؛
              با نظرات واقعی مشتریان، امتیاز ستاره‌ای و گالری تصاویر.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth" className={buttonClasses('default', 'lg')}>
                ساخت کسب‌وکار رایگان
                <ArrowLeft className="size-4" aria-hidden />
              </Link>
              <Link href="/directory/business-cards" className={buttonClasses('outline', 'lg')}>
                مشاهده دایرکتوری
              </Link>
            </div>
            <dl className="grid max-w-lg grid-cols-3 gap-3 pt-2 text-center">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-surface bg-secondary px-2 py-3">
                  <dt className="text-xl font-bold text-brand">{stat.value}</dt>
                  <dd className="mt-1 text-xs leading-5 text-muted-foreground">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <Card className="mx-auto w-full max-w-sm space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="grid size-14 place-items-center rounded-control bg-brand text-2xl font-bold text-brand-foreground">
                ش
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold">کافه شمالی</p>
                <p className="text-xs text-muted-foreground">کافه · ساری</p>
              </div>
              <Badge
                variant="warning"
                className="ms-auto gap-1 rounded-full bg-warning/10 px-2 py-1"
              >
                <Star className="size-3 fill-current" aria-hidden />
                {faDecimal(4.8)}
              </Badge>
            </div>
            <p className="text-sm leading-7 text-muted-foreground">
              قهوه تازه، فضای دنج و میزهای کار. اینجا یک نمونه از صفحه اختصاصی کسب‌وکار است.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {['کارت ویزیت', 'بیولینک', 'صفحه اختصاصی'].map((label) => (
                <div
                  key={label}
                  className="rounded-control bg-secondary px-2 py-3 text-center text-xs font-semibold"
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="h-20 rounded-control bg-secondary" />
              <div className="h-20 rounded-control bg-secondary" />
            </div>
          </Card>
        </section>

        <section id="plans" className="mx-auto w-full max-w-6xl px-4 py-12">
          <div className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="space-y-3 p-6">
                  <span className="grid size-11 place-items-center rounded-control bg-brand/10 text-brand">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h2 className="text-lg font-bold">{feature.title}</h2>
                  <p className="text-sm leading-7 text-muted-foreground">{feature.description}</p>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-12">
          <Card className="overflow-hidden">
            <div className="border-b border-border px-6 py-5">
              <h2 className="text-xl font-bold">اشتراک، به انتخاب تو</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                ماهانه، سه‌ماهه، شش‌ماهه، یک‌ساله یا مصرفی. محدودیت هر طرح را ادمین تعیین می‌کند.
              </p>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
              {plans.map((plan) => (
                <div key={plan.title} className="rounded-control bg-secondary p-4">
                  <p className="font-semibold">{plan.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{plan.note}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-12 sm:grid-cols-2">
          <Link
            href="/directory/business-cards"
            className="group flex items-center justify-between gap-4 rounded-surface border-line border-border bg-card p-6 shadow-surface transition-colors duration-(--motion) ease-motion hover:border-brand/40"
          >
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <CreditCard className="size-5 text-brand" aria-hidden />
                دایرکتوری کارت ویزیت‌ها
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">جستجو بر اساس شهر و نوع کسب‌وکار</p>
            </div>
            <ArrowLeft
              className="size-5 text-brand transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
              aria-hidden
            />
          </Link>
          <Link
            href="/directory/biolinks"
            className="group flex items-center justify-between gap-4 rounded-surface border-line border-border bg-card p-6 shadow-surface transition-colors duration-(--motion) ease-motion hover:border-brand/40"
          >
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Link2 className="size-5 text-brand" aria-hidden />
                دایرکتوری بیولینک‌ها
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                صفحه‌های سبک و موبایل‌پسند کسب‌وکارها
              </p>
            </div>
            <ArrowLeft
              className="size-5 text-brand transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
              aria-hidden
            />
          </Link>
        </section>

        <section id="faq" className="mx-auto w-full max-w-6xl px-4 py-12">
          <div className="mb-4 space-y-1">
            <h2 className="text-xl font-bold">پرسش‌های پرتکرار</h2>
            <p className="text-sm text-muted-foreground">
              هر آنچه پیش از ساخت کسب‌وکار باید بدانید.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {faqs.map((faq) => (
              <Card key={faq.question} className="space-y-2 p-5">
                <h3 className="font-semibold">{faq.question}</h3>
                <p className="text-sm leading-7 text-muted-foreground">{faq.answer}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 pb-4">
          <Card className="flex flex-col items-center gap-3 p-8 text-center">
            <BadgeCheck className="size-8 text-brand" aria-hidden />
            <h2 className="text-xl font-bold">آماده‌ای کسب‌وکارت را ثبت کنی؟</h2>
            <p className="max-w-lg text-sm text-muted-foreground">
              ثبت کسب‌وکار رایگان است و کارت ویزیت، بیولینک و صفحه اختصاصی به‌صورت خودکار ساخته
              می‌شود.
            </p>
            <Link href="/auth" className={buttonClasses('default', 'md', 'mt-2')}>
              شروع کن
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
          </Card>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
