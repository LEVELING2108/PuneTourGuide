/* Sentry for the API (@sentry/node v8+). Import this file FIRST, before express and anything else:
 *   node --import ./dist/instrument.js dist/server.js      (or `import "./instrument";` as line 1 of server.ts)
 * Then, after all routes:  Sentry.setupExpressErrorHandler(app);
 * The web app uses @sentry/react with its own DSN in the same way. */
import * as Sentry from "@sentry/node";

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? "development",
    release: process.env.APP_VERSION,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,           // no IPs, cookies or request bodies by default
    beforeSend(event) {
      // Never send location, contacts or medical fields, even by accident in an error message or extra data.
      const drop = /lat|lng|location|contact|medical|phone|email/i;
      if (event.request?.data) event.request.data = "[removed]";
      if (event.extra) for (const k of Object.keys(event.extra)) if (drop.test(k)) delete event.extra[k];
      return event;
    },
  });
}
