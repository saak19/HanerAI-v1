import nodemailer from 'nodemailer';

export interface WeeklyReportData {
  name:            string;
  email:           string;
  username:        string;
  weekLabel:       string;   // e.g. "Apr 28, 2025 – May 4, 2025"
  visits:          number;
  clicks:          number;
  conversion:      number;   // percentage
  bookings:        number;
  visitsDelta:     number;   // week-over-week % change (can be negative)
  clicksDelta:     number;
  conversionDelta: number;
  bookingsDelta:   number;
  topBookingDay:   string | null;
}

export interface BookingEmailData {
  visitorName:   string;
  visitorEmail:  string;
  ownerName:     string;
  ownerEmail:    string;
  ownerUsername: string;
  date:          string;
  time:          string;
}

function fmt12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function fmtDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

const FROM = process.env.EMAIL_FROM ?? 'HanerAI <hello@hanerai.com>';

const transporter =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host:   process.env.SMTP_HOST,
        port:   Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      })
    : null;

// ── shared styles ──────────────────────────────────────────────────────────────
const EMAIL_BASE = `
  max-width:520px;margin:40px auto;background:#0d1b2e;border-radius:18px;
  overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif
`;
const HEADER_GRADIENT = `background:linear-gradient(135deg,#0f2545 0%,#0a1628 100%);padding:32px 28px 26px`;
const DETAIL_BOX     = `background:#122035;border:1px solid #1e3a5f;border-radius:12px;padding:20px;margin-bottom:20px`;
const LABEL_STYLE    = `color:#4a6fa5;font-size:11px;text-transform:uppercase;letter-spacing:.08em;font-weight:600;margin:0 0 10px`;
const TD_LABEL       = `color:#4a90d9;font-size:13px;padding:6px 0;width:70px;font-weight:500`;
const TD_VALUE       = `color:#e2e8f0;font-size:13px;font-weight:600`;
const FOOTER         = `margin:0;color:#334155;font-size:12px;text-align:center`;

function detailTable(rows: [string, string, boolean?][]): string {
  return rows.map(([label, value, accent]) =>
    `<tr>
      <td style="${TD_LABEL}">${label}</td>
      <td style="${accent ? `color:#4a90d9;font-size:13px;font-weight:600` : TD_VALUE}">${value}</td>
    </tr>`,
  ).join('');
}

// ── Visitor confirmation ───────────────────────────────────────────────────────
function visitorHtml(data: BookingEmailData): string {
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#060e1a">
<div style="${EMAIL_BASE}">
  <div style="${HEADER_GRADIENT}">
    <div style="width:44px;height:44px;background:#22c55e;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">
      <span style="color:#fff;font-size:20px;font-weight:700">✓</span>
    </div>
    <h1 style="margin:0 0 6px;color:#fff;font-size:22px;font-weight:700">Booking Confirmed!</h1>
    <p style="margin:0;color:#7aa3cc;font-size:14px">Hi ${data.visitorName}, your meeting has been scheduled.</p>
  </div>
  <div style="padding:24px 28px">
    <div style="${DETAIL_BOX}">
      <p style="${LABEL_STYLE}">Meeting Details</p>
      <table style="width:100%;border-collapse:collapse">
        ${detailTable([
          ['Date', fmtDate(data.date)],
          ['Time', fmt12(data.time), true],
          ['With',  data.ownerName],
        ])}
      </table>
    </div>
    <div style="background:#0a1628;border:1px solid #1a2f4a;border-radius:10px;padding:14px 16px;margin-bottom:20px">
      <p style="margin:0;color:#4a6fa5;font-size:12px;line-height:1.5">
        A calendar invite (.ics) is available on your booking confirmation page at
        <a href="https://hanerai.app/@${data.ownerUsername}/book" style="color:#4a90d9">hanerai.app/@${data.ownerUsername}</a>.
      </p>
    </div>
    <p style="${FOOTER}">Powered by <strong style="color:#4a90d9">HanerAI</strong></p>
  </div>
</div>
</body></html>`;
}

// ── Owner notification ─────────────────────────────────────────────────────────
function ownerHtml(data: BookingEmailData): string {
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#060e1a">
<div style="${EMAIL_BASE}">
  <div style="${HEADER_GRADIENT}">
    <div style="width:44px;height:44px;background:#1d4ed8;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">
      <span style="color:#fff;font-size:20px">📅</span>
    </div>
    <h1 style="margin:0 0 6px;color:#fff;font-size:22px;font-weight:700">New Booking!</h1>
    <p style="margin:0;color:#7aa3cc;font-size:14px">Hi ${data.ownerName}, someone just booked a meeting with you.</p>
  </div>
  <div style="padding:24px 28px">
    <div style="${DETAIL_BOX}">
      <p style="${LABEL_STYLE}">Booking Details</p>
      <table style="width:100%;border-collapse:collapse">
        ${detailTable([
          ['Visitor', data.visitorName],
          ['Email',   data.visitorEmail],
          ['Date',    fmtDate(data.date)],
          ['Time',    fmt12(data.time), true],
        ])}
      </table>
    </div>
    <a href="${process.env.CORS_ORIGIN ?? 'http://localhost:3000'}/dashboard"
       style="display:block;text-align:center;background:#1d4ed8;color:#fff;font-size:14px;font-weight:600;padding:13px;border-radius:10px;text-decoration:none;margin-bottom:20px">
      View in Dashboard →
    </a>
    <p style="${FOOTER}">Powered by <strong style="color:#4a90d9">HanerAI</strong></p>
  </div>
</div>
</body></html>`;
}

// ── OTP verification email ─────────────────────────────────────────────────────
function otpHtml(name: string, otp: string): string {
  const digits = otp.split('').map(d =>
    `<span style="display:inline-block;width:44px;height:54px;line-height:54px;` +
    `background:#0f2545;border:2px solid #1e3a5f;border-radius:10px;` +
    `font-size:28px;font-weight:700;color:#fff;text-align:center;margin:0 3px">${d}</span>`,
  ).join('');

  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#060e1a">
<div style="${EMAIL_BASE}">
  <div style="${HEADER_GRADIENT}">
    <div style="width:44px;height:44px;background:#1d4ed8;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">
      <span style="color:#fff;font-size:22px">✉</span>
    </div>
    <h1 style="margin:0 0 6px;color:#fff;font-size:22px;font-weight:700">Verify your account</h1>
    <p style="margin:0;color:#7aa3cc;font-size:14px">Hi ${name}, enter the code below to confirm your email.</p>
  </div>
  <div style="padding:28px;text-align:center">
    <p style="margin:0 0 20px;color:#7aa3cc;font-size:14px">Your 6-digit verification code</p>
    <div style="margin-bottom:24px;letter-spacing:0">${digits}</div>
    <div style="background:#0a1628;border:1px solid #1a2f4a;border-radius:10px;padding:14px 16px;margin-bottom:20px;text-align:left">
      <p style="margin:0;color:#4a6fa5;font-size:12px;line-height:1.6">
        This code expires in <strong style="color:#e2e8f0">15 minutes</strong>.
        If you didn&apos;t create a HanerAI account you can safely ignore this email.
      </p>
    </div>
    <p style="${FOOTER}">Powered by <strong style="color:#4a90d9">HanerAI</strong></p>
  </div>
</div>
</body></html>`;
}

// ── Password-reset email ───────────────────────────────────────────────────────
function passwordResetHtml(name: string, otp: string): string {
  const digits = otp.split('').map(d =>
    `<span style="display:inline-block;width:44px;height:54px;line-height:54px;` +
    `background:#0f2545;border:2px solid #1e3a5f;border-radius:10px;` +
    `font-size:28px;font-weight:700;color:#fff;text-align:center;margin:0 3px">${d}</span>`,
  ).join('');

  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#060e1a">
<div style="${EMAIL_BASE}">
  <div style="${HEADER_GRADIENT}">
    <div style="width:44px;height:44px;background:#7c3aed;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">
      <span style="color:#fff;font-size:20px">🔑</span>
    </div>
    <h1 style="margin:0 0 6px;color:#fff;font-size:22px;font-weight:700">Reset your password</h1>
    <p style="margin:0;color:#7aa3cc;font-size:14px">Hi ${name}, use the code below to reset your password.</p>
  </div>
  <div style="padding:28px;text-align:center">
    <p style="margin:0 0 20px;color:#7aa3cc;font-size:14px">Your 6-digit reset code</p>
    <div style="margin-bottom:24px;letter-spacing:0">${digits}</div>
    <div style="background:#0a1628;border:1px solid #1a2f4a;border-radius:10px;padding:14px 16px;margin-bottom:20px;text-align:left">
      <p style="margin:0;color:#4a6fa5;font-size:12px;line-height:1.6">
        This code expires in <strong style="color:#e2e8f0">15 minutes</strong>.
        If you didn&apos;t request a password reset you can safely ignore this email — your password won&apos;t change.
      </p>
    </div>
    <p style="${FOOTER}">Powered by <strong style="color:#4a90d9">HanerAI</strong></p>
  </div>
</div>
</body></html>`;
}

export async function sendPasswordResetEmail(to: string, name: string, otp: string): Promise<void> {
  if (!transporter) {
    console.log(`[Email] SMTP not configured — password reset OTP for ${to}: ${otp}`);
    return;
  }
  await transporter.sendMail({
    from:    FROM,
    to,
    subject: 'Reset your HanerAI password',
    html:    passwordResetHtml(name, otp),
  }).then(() => console.log('[Email] Password reset sent to', to))
    .catch(err => console.error('[Email] Password reset email failed:', err));
}

export async function sendOtpEmail(to: string, name: string, otp: string): Promise<void> {
  if (!transporter) {
    console.log(`[Email] SMTP not configured — OTP for ${to}: ${otp}`);
    return;
  }
  await transporter.sendMail({
    from:    FROM,
    to,
    subject: 'Verify your HanerAI account',
    html:    otpHtml(name, otp),
  }).then(() => console.log('[Email] OTP sent to', to))
    .catch(err => console.error('[Email] OTP email failed:', err));
}

// ── Public API ─────────────────────────────────────────────────────────────────
export async function sendBookingConfirmation(data: BookingEmailData): Promise<void> {
  if (!transporter) {
    console.log(
      `[Email] SMTP not configured — would send to ${data.visitorEmail} & ${data.ownerEmail}`,
      `| ${fmtDate(data.date)} ${fmt12(data.time)}`,
    );
    return;
  }

  await Promise.allSettled([
    transporter.sendMail({
      from:    FROM,
      to:      data.visitorEmail,
      subject: `Booking confirmed: ${fmtDate(data.date)} at ${fmt12(data.time)} with ${data.ownerName}`,
      html:    visitorHtml(data),
    }).then(() => console.log('[Email] Visitor confirmation sent to', data.visitorEmail))
      .catch(err => console.error('[Email] Visitor email failed:', err)),

    transporter.sendMail({
      from:    FROM,
      to:      data.ownerEmail,
      subject: `New booking from ${data.visitorName} — ${fmtDate(data.date)} at ${fmt12(data.time)}`,
      html:    ownerHtml(data),
    }).then(() => console.log('[Email] Owner notification sent to', data.ownerEmail))
      .catch(err => console.error('[Email] Owner email failed:', err)),
  ]);
}

// ── Weekly report email ────────────────────────────────────────────────────────

function deltaHtml(pct: number): string {
  if (pct === 0) {
    return `<span style="color:#64748b;font-size:11px;font-weight:600">— same</span>`;
  }
  const up    = pct > 0;
  const color = up ? '#22c55e' : '#ef4444';
  const arrow = up ? '▲' : '▼';
  return `<span style="color:${color};font-size:11px;font-weight:700">${arrow} ${Math.abs(pct)}%</span>`;
}

function metricCard(label: string, value: string, delta: number, icon: string): string {
  return `
  <td style="width:50%;padding:6px">
    <div style="background:#0f2545;border:1px solid #1e3a5f;border-radius:14px;padding:16px 18px">
      <div style="font-size:20px;margin-bottom:8px">${icon}</div>
      <p style="margin:0 0 2px;color:#4a6fa5;font-size:11px;text-transform:uppercase;letter-spacing:.07em;font-weight:600">${label}</p>
      <p style="margin:0 0 6px;color:#fff;font-size:26px;font-weight:800;line-height:1">${value}</p>
      ${deltaHtml(delta)}
    </div>
  </td>`;
}

function weeklyReportHtml(d: WeeklyReportData): string {
  const dashboardUrl = `${process.env.CORS_ORIGIN ?? 'https://hanerai.com'}/dashboard`;

  const topDaySection = d.topBookingDay
    ? `<div style="background:#0f2545;border:1px solid #1e3a5f;border-radius:14px;padding:16px 20px;margin-bottom:20px;display:flex;align-items:center;gap:14px">
        <div style="font-size:28px">📅</div>
        <div>
          <p style="margin:0 0 2px;color:#4a6fa5;font-size:11px;text-transform:uppercase;letter-spacing:.07em;font-weight:600">Top booking day this week</p>
          <p style="margin:0;color:#fff;font-size:18px;font-weight:700">${d.topBookingDay}</p>
        </div>
       </div>`
    : '';

  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#060e1a">
<div style="${EMAIL_BASE}">

  <!-- Header -->
  <div style="${HEADER_GRADIENT}">
    <div style="display:inline-flex;align-items:center;gap:10px;margin-bottom:16px">
      <div style="width:36px;height:36px;background:#4a90d9;border-radius:9px;display:flex;align-items:center;justify-content:center">
        <span style="color:#fff;font-size:18px;font-weight:800">H</span>
      </div>
      <span style="color:#4a90d9;font-size:16px;font-weight:700;letter-spacing:-.3px">HanerAI</span>
    </div>
    <h1 style="margin:0 0 6px;color:#fff;font-size:22px;font-weight:800;line-height:1.2">
      Your Weekly Report
    </h1>
    <p style="margin:0;color:#4a90d9;font-size:13px;font-weight:600">Week of ${d.weekLabel}</p>
    <p style="margin:6px 0 0;color:#7aa3cc;font-size:13px">Hi ${d.name}, here&apos;s how your profile performed last week.</p>
  </div>

  <!-- Metric cards -->
  <div style="padding:24px 24px 0">
    <table style="width:100%;border-collapse:collapse">
      <tr>
        ${metricCard('Card Visits',    String(d.visits),          d.visitsDelta,     '👁️')}
        ${metricCard('Book Clicks',    String(d.clicks),          d.clicksDelta,     '🖱️')}
      </tr>
      <tr>
        ${metricCard('Conversion',     `${d.conversion}%`,        d.conversionDelta, '📈')}
        ${metricCard('Bookings',       String(d.bookings),        d.bookingsDelta,   '✅')}
      </tr>
    </table>
  </div>

  <!-- Top booking day + CTA -->
  <div style="padding:20px 24px 24px">
    ${topDaySection}

    <!-- Delta legend -->
    <div style="background:#0a1628;border:1px solid #1a2f4a;border-radius:10px;padding:12px 14px;margin-bottom:20px">
      <p style="margin:0;color:#4a6fa5;font-size:11px;line-height:1.6">
        <span style="color:#22c55e;font-weight:700">▲</span> green = improvement vs previous week &nbsp;·&nbsp;
        <span style="color:#ef4444;font-weight:700">▼</span> red = decline vs previous week
      </p>
    </div>

    <!-- CTA -->
    <a href="${dashboardUrl}"
       style="display:block;text-align:center;background:#4a90d9;color:#fff;font-size:14px;font-weight:700;padding:14px;border-radius:12px;text-decoration:none;margin-bottom:20px;letter-spacing:.2px">
      View Full Dashboard →
    </a>

    <p style="${FOOTER}">
      You&apos;re receiving this because you have a HanerAI account at
      <a href="https://hanerai.com/@${d.username}" style="color:#4a90d9;text-decoration:none">@${d.username}</a>.
      <br>Powered by <strong style="color:#4a90d9">HanerAI</strong>
    </p>
  </div>

</div>
</body></html>`;
}

export async function sendWeeklyReport(data: WeeklyReportData): Promise<void> {
  if (!transporter) {
    console.log(`[Email] SMTP not configured — weekly report for ${data.email} (${data.weekLabel})`);
    return;
  }
  await transporter.sendMail({
    from:    FROM,
    to:      data.email,
    subject: `Your Weekly Report — ${data.weekLabel} · HanerAI`,
    html:    weeklyReportHtml(data),
  });
}
