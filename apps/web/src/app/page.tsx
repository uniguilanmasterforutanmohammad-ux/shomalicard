import Link from 'next/link';
import { ArrowLeft, BadgeCheck, CreditCard, LayoutPanelTop, Link2 } from 'lucide-react';
import { HeroSearch } from '@/components/home/hero-search';
import { LatestBusinesses } from '@/components/home/latest-businesses';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { faqJsonLd, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { getBusinessCards, getDirectoryFilters } from '@/lib/server-api';
import { faNumber } from '@/lib/utils';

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

export default async function HomePage() {
  const [latest, filters] = await Promise.all([
    getBusinessCards({ sort: 'newest', limit: '8' }),
    getDirectoryFilters(),
  ]);
  const latestItems = latest?.items ?? [];
  const cities = filters?.cities ?? [];
  const categories = filters?.categories ?? [];
  const facts = [
    `${faNumber(latest?.meta.total ?? latestItems.length)} کسب‌وکار فعال`,
    `${faNumber(cities.length)} شهر`,
    `${faNumber(categories.length)} دسته‌بندی`,
  ];

  return (
    <>
      <JsonLd data={[organizationJsonLd, websiteJsonLd, faqJsonLd(faqs)]} />
      <SiteHeader />
      <main>
        <HeroSearch
          title={
            <>
              کسب‌وکارت را در <span className="text-brand">یک کارت، یک لینک، یک صفحه</span> معرفی
              کن.
            </>
          }
          description="شمالی‌کارد به هر کسب‌وکار یک کارت ویزیت دیجیتال، یک بیولینک و یک صفحه اختصاصی می‌دهد؛ با نظرات واقعی مشتریان، امتیاز ستاره‌ای و گالری تصاویر."
          cities={cities}
          categories={categories}
          popular={categories.slice(0, 6)}
          facts={facts}
        />

        <LatestBusinesses items={latestItems} />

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
