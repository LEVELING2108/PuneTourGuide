import { Router, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { handle } from '../../lib/http';
import { unsubscribeLimit } from '../../middleware/limits';
import { input, validate } from '../../middleware/validate';
import { validUnsubscribe } from './reminders.email';
import { remindersService } from './reminders.service';

const router = Router();

const unsubscribeQuery = z.object({ u: z.coerce.number().int().positive(), t: z.string().min(10).max(100) });
type Q = z.infer<typeof unsubscribeQuery>;

/** A small plain page (the link opens from an email, outside the app). */
function page(res: Response, status: number, title: string, body: string) {
  res
    .status(status)
    .type('html')
    .set('Cache-Control', 'no-store')
    .send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Pune Explorer</title></head>
<body style="margin:0;background:#f6f6f3;font-family:Arial,Helvetica,sans-serif;color:#111614">
<main style="max-width:440px;margin:48px auto;padding:28px 24px;background:#fff;border:1px solid #e4e6e2;border-radius:16px">
<h1 style="margin:0 0 8px;font-family:Georgia,serif;font-weight:normal;font-size:28px">${title}</h1>${body}
<p style="margin:20px 0 0;font-size:14px"><a href="${env.APP_URL}/settings" style="color:#0f4c42;font-weight:bold">Open Settings</a></p>
</main></body></html>`);
}

const invalid = (res: Response) =>
  page(res, 400, "This link doesn't work", '<p style="color:#5e6763">It may be cut short. You can turn Trip reminders off in Settings.</p>');

/**
 * "Stop trip reminders" from the email. Opening the link only shows a button (mail scanners open
 * links on their own); the button, or the mail app's one-click unsubscribe, sends the POST.
 */
router.get(
  '/unsubscribe',
  unsubscribeLimit,
  validate({ query: unsubscribeQuery }),
  handle(async (_req, res) => {
    const { u, t } = input<unknown, Q>(res).query;
    if (!validUnsubscribe(u, t)) return invalid(res);
    page(
      res,
      200,
      'Stop trip reminders?',
      `<p style="color:#5e6763">You won't get the 8 AM email on days with stops in your plan.</p>
<form method="post" action="?u=${u}&amp;t=${encodeURIComponent(t)}"><button style="height:52px;padding:0 24px;border:none;border-radius:26px;background:#0f4c42;color:#fff;font-size:15px;font-weight:bold;cursor:pointer">Stop trip reminders</button></form>`
    );
  })
);

router.post(
  '/unsubscribe',
  unsubscribeLimit,
  validate({ query: unsubscribeQuery }),
  handle(async (_req, res) => {
    const { u, t } = input<unknown, Q>(res).query;
    if (!validUnsubscribe(u, t)) return invalid(res);
    await remindersService.turnOff(u);
    page(res, 200, 'Trip reminders are off', '<p style="color:#5e6763">You can turn them back on any time in Settings.</p>');
  })
);

export default router;
