import { getPublicSitemap } from '@/lib/server-api';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/seo';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const data = await getPublicSitemap();
  const items = (data?.items ?? []).slice(0, 50);
  const lastBuild = items[0]?.updatedAt ?? new Date().toISOString();

  const entries = items
    .map((item) => {
      const url = `${SITE_URL}/b/${encodeURIComponent(item.slug)}`;
      const meta = [item.category?.name, item.city?.name].filter(Boolean).join(' · ');
      return [
        '    <item>',
        `      <title>${escapeXml(item.name)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${new Date(item.updatedAt).toUTCString()}</pubDate>`,
        `      <description>${escapeXml(item.tagline ?? meta ?? `${item.name} در ${SITE_NAME}`)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(SITE_NAME)}</title>`,
    `    <link>${SITE_URL}/</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    '    <language>fa-IR</language>',
    `    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />`,
    entries,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
