import crypto from 'crypto';
import { env } from '../../config/env';
import type { Email } from '../../clients/email';
import type { DueDay } from './reminders.repository';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** HMAC of the user id: the "Stop trip reminders" link works without logging in, only for that person. */
export const unsubscribeToken = (userId: number) =>
  crypto.createHmac('sha256', env.JWT_SECRET).update(`trip-reminders:${userId}`).digest('base64url');

export function validUnsubscribe(userId: number, token: string) {
  const want = Buffer.from(unsubscribeToken(userId));
  const got = Buffer.from(token);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

export const unsubscribeUrl = (userId: number) => `${env.APP_URL}/api/v1/notify/unsubscribe?u=${userId}&t=${unsubscribeToken(userId)}`;

type Stop = DueDay['stops'][number];
const stopName = (s: Stop) => s.place?.name ?? s.name;

function helpLine(s: Stop) {
  const p = s.place;
  if (!p) return '';
  const km = p.nearestHospitalKm === null ? null : `${p.nearestHospitalKm.toFixed(1)} km`;
  return [p.weakSignal ? 'Weak signal' : null, p.nearestHospitalName, km].filter(Boolean).join(' · ');
}

function weakText(stops: Stop[]) {
  const weak = stops.filter((s) => s.place?.weakSignal);
  if (!weak.length) return null;
  if (weak.length === 1) return `Signal is weak at ${stopName(weak[0])}.`;
  if (weak.length === stops.length) return `Signal is weak at ${weak.length === 2 ? 'both' : 'all'} stops.`;
  return `Signal is weak at ${weak.length} stops.`;
}

/** The 8 AM email for one plan day: the stops still to do, nearest help, and a way to stop these emails. */
export function tripReminderEmail(day: DueDay): Email {
  const stops = day.stops.filter((s) => !s.done);
  const names = stops.map(stopName);
  const subject = `Today: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3} more` : ''}`;
  const first = day.user.name.trim().split(/\s+/)[0] || 'there';
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(day.date!).toUpperCase();
  const count = `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}`;
  const weak = weakText(stops);
  const planUrl = `${env.APP_URL}/plan`;
  const stopUrl = unsubscribeUrl(day.user.id);

  const text = [
    `Your day: ${count}`,
    `Good morning, ${first}. Here's today's plan.`,
    '',
    ...stops.map((s) => `${s.time}  ${stopName(s)}${helpLine(s) ? `\n         ${helpLine(s)}` : ''}`),
    '',
    ...(weak ? [`${weak} Save offline help before you leave: nearest hospitals and police, your stops, and 112, with no signal.`, ''] : []),
    `Open your plan: ${planUrl}`,
    '',
    "In an emergency, call 112. The app's SOS works without logging in and without signal.",
    '',
    'You get this because Trip reminders is on, on days with stops in your plan.',
    `Stop trip reminders: ${stopUrl}`,
  ].join('\n');

  const font = 'font-family:Arial,Helvetica,sans-serif;';
  const rows = stops
    .map(
      (s) => `<tr>
<td valign="top" style="width:72px;padding:12px 0;border-top:1px solid #e4e6e2;${font}font-size:14px;font-weight:bold;color:#0f4c42;">${esc(s.time)}</td>
<td valign="top" style="padding:12px 0;border-top:1px solid #e4e6e2;${font}">
<div style="font-size:16px;font-weight:bold;color:#111614;">${esc(stopName(s))}</div>
${helpLine(s) ? `<div style="font-size:13px;color:#5e6763;margin-top:2px;">${esc(helpLine(s))}</div>` : ''}
</td></tr>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f6f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f3;"><tr><td align="center" style="padding:20px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e4e6e2;border-radius:16px;">
<tr><td style="padding:24px 24px 8px;${font}color:#111614;">
<div style="font-size:12px;letter-spacing:.04em;color:#5e6763;">PUNE EXPLORER · ${esc(date)}</div>
<h1 style="margin:6px 0 4px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.15;color:#111614;">Your day: ${count}</h1>
<div style="font-size:14px;color:#5e6763;">Good morning, ${esc(first)}. Here's today's plan.</div>
</td></tr>
<tr><td style="padding:12px 24px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${rows}
</table></td></tr>
${
  weak
    ? `<tr><td style="padding:8px 24px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf6ea;border:1px solid #ecdcb4;border-radius:12px;${font}">
<tr><td style="padding:12px 14px;font-size:14px;color:#111614;"><b>${esc(weak)}</b><br>
<span style="color:#5e6763;font-size:13px;">Save offline help before you leave: nearest hospitals and police, your stops, and 112, with no signal.</span></td></tr></table></td></tr>`
    : ''
}
<tr><td align="left" style="padding:18px 24px 6px;">
<a href="${esc(planUrl)}" style="display:inline-block;background:#0f4c42;color:#ffffff;${font}font-size:15px;font-weight:bold;text-decoration:none;padding:14px 22px;border-radius:26px;">Open your plan</a>
</td></tr>
<tr><td style="padding:14px 24px 22px;${font}font-size:13px;color:#5e6763;">
In an emergency, call <a href="tel:112" style="color:#C8321C;font-weight:bold;text-decoration:none;">112</a>. The app's SOS works without logging in and without signal.
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;"><tr>
<td style="padding:14px 24px;${font}font-size:12px;line-height:1.5;color:#5e6763;text-align:center;">
You get this because Trip reminders is on, on days with stops in your plan.<br>
<a href="${esc(stopUrl)}" style="color:#5e6763;">Stop trip reminders</a>
</td></tr></table>
</td></tr></table>
</body></html>`;

  return {
    to: day.user.email!,
    subject,
    text,
    html,
    // One-click unsubscribe in Gmail / Outlook (RFC 8058): they POST to this URL
    headers: { 'List-Unsubscribe': `<${stopUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}
