const FONT = "Tahoma, 'Segoe UI', Arial, sans-serif";
const esc = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const BRAND = { name: 'شمالی‌کارد', color: '#18181b' };

function shell(options: {
  title: string;
  preheader?: string;
  body: string;
  footer?: string;
}): string {
  return `<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(options.title)}</title></head>
<body dir="rtl" style="margin:0;padding:0;background:#f4f4f5;font-family:${FONT};">
${options.preheader ? `<div style="display:none;max-height:0;overflow:hidden;color:#f4f4f5;">${esc(options.preheader)}</div>` : ''}
<table dir="rtl" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px;">
  <tr><td align="center">
    <table dir="rtl" role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;border:1px solid #e4e4e7;">
      <tr><td dir="rtl" style="padding:24px 28px 0;text-align:right;font-size:18px;font-weight:bold;color:${BRAND.color};">${esc(BRAND.name)}</td></tr>
      <tr><td dir="rtl" style="padding:20px 28px 28px;text-align:right;font-size:15px;line-height:1.9;color:#27272a;">${options.body}</td></tr>
      <tr><td dir="rtl" style="padding:16px 28px;border-top:1px solid #e4e4e7;text-align:right;font-size:12px;line-height:1.8;color:#71717a;">${options.footer ?? 'این ایمیل خودکار است؛ لطفاً به آن پاسخ ندهید.'}</td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function button(label: string, href: string): string {
  return `<table dir="rtl" role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td style="background:${BRAND.color};border-radius:10px;"><a href="${esc(href)}" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;font-family:${FONT};">${esc(label)}</a></td></tr></table>`;
}

export function notificationEmailTemplate(input: {
  title: string;
  body?: string | null;
  link?: string | null;
  name?: string | null;
  webOrigin: string;
}): { subject: string; text: string; html: string } {
  const greeting = input.name ? `سلام ${esc(input.name)}،` : 'سلام،';
  const link = input.link
    ? input.link.startsWith('http')
      ? input.link
      : `${input.webOrigin.replace(/\/+$/, '')}${input.link}`
    : null;
  const body = `<p style="margin:0 0 8px;">${greeting}</p>
<p style="margin:0 0 16px;font-weight:bold;">${esc(input.title)}</p>
${input.body ? `<p style="margin:0 0 16px;">${esc(input.body)}</p>` : ''}
${link ? button('مشاهده در حساب کاربری', link) : ''}
<p style="margin:0;color:#71717a;font-size:13px;">این پیام از طرف ${esc(BRAND.name)} ارسال شده است.</p>`;

  return {
    subject: input.title,
    text: [greeting, input.title, input.body ?? '', link ?? ''].filter(Boolean).join('\n'),
    html: shell({ title: input.title, preheader: input.body ?? input.title, body }),
  };
}
