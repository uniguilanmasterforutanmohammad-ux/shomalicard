export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export function otpEmailTemplate(code: string, ttlMinutes: number): RenderedEmail {
  const subject = `کد ورود شما به شمالی‌کارد: ${code}`;
  const text = [
    'شمالی‌کارد',
    '',
    `کد ورود شما: ${code}`,
    `این کد تا ${ttlMinutes} دقیقه معتبر است.`,
    'اگر شما درخواست ورود نداده‌اید، این ایمیل را نادیده بگیرید.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <body style="margin:0;padding:24px;background:#f7f7f8;font-family:Tahoma,Arial,sans-serif;color:#202020;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e6;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;background:#ff6431;color:#ffffff;font-size:18px;font-weight:bold;">شمالی‌کارد</td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 16px;font-size:15px;">کد ورود شما:</p>
          <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#ff6431;text-align:center;padding:12px 0;">${code}</div>
          <p style="margin:16px 0 0;font-size:13px;color:#5c5c5c;">این کد تا ${ttlMinutes} دقیقه معتبر است. اگر شما درخواست ورود نداده‌اید، این ایمیل را نادیده بگیرید.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
