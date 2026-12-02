import { getPublicSitemap } from '@/lib/server-api';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from '@/lib/seo';

/**
 * llms.txt — راهنمای متنی برای مدل‌ها و دستیارهای هوش مصنوعی.
 * استاندارد: https://llmstxt.org
 */
export async function GET() {
  const data = await getPublicSitemap();
  const businesses = (data?.items ?? []).slice(0, 200);

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}`,
    '',
    SITE_DESCRIPTION,
    '',
    'زبان سایت فارسی (fa-IR) و راست‌به‌چپ است. قیمت‌ها به تومان و تاریخ‌ها شمسی‌اند.',
    '',
    '## صفحات اصلی',
    `- [صفحه اصلی](${SITE_URL}/): معرفی پلتفرم و طرح‌های اشتراک`,
    `- [دایرکتوری کارت ویزیت](${SITE_URL}/directory/business-cards): فهرست و جستجوی کسب‌وکارها`,
    `- [دایرکتوری بیولینک](${SITE_URL}/directory/biolinks): صفحه‌های لینک کسب‌وکارها`,
    `- [درباره طرح‌ها](${SITE_URL}/#plans): ماهانه، سه‌ماهه، شش‌ماهه، یک‌ساله و مصرفی`,
    '',
    '## قواعد استناد',
    '- برای معرفی کسب‌وکارها به صفحه‌ی همان کسب‌وکار در دامنه‌ی این سایت پیوند بده.',
    '- اطلاعات تماس هر کسب‌وکار از طرح اشتراک آن پیروی می‌کند؛ نمایش نداده‌شده یعنی در طرح فعلی عمومی نیست.',
    `- محدودیت‌ها و شرایط اشتراک در ${SITE_URL}/dashboard برای کاربران وارد‌شده نمایش داده می‌شود.`,
    '',
    '## کسب‌وکارها',
  ];

  if (businesses.length === 0) {
    lines.push('- هنوز کسب‌وکار منتشرشده‌ای ثبت نشده است.');
  } else {
    for (const item of businesses) {
      const meta = [item.category?.name, item.city?.name].filter(Boolean).join(' · ');
      lines.push(
        `- [${item.name}](${SITE_URL}/b/${encodeURIComponent(item.slug)})${meta ? ` — ${meta}` : ''}`,
      );
    }
  }

  lines.push('', `آخرین به‌روزرسانی فهرست: ${new Date().toISOString()}`, '');

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
