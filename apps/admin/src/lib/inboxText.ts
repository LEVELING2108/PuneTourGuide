import type { IconName } from '../components/Icons';
import { duration, JOBS, pct, SMS_KINDS } from './format';
import { peopleText, REPORT_WORDS } from './places';
import type { InboxItem } from './types';

const contacts = (n: number) => `${n} contact${n === 1 ? '' : 's'} texted`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One row of the bell in words: title, one detail line, icon and colour. */
export function inboxText(i: InboxItem): {
  title: string;
  detail: string;
  icon: IconName;
  tone: 'sos' | 'warn' | 'blue' | 'mute' | 'ok';
} {
  switch (i.type) {
    case 'sos':
      return i.markedSafeAt
        ? {
            title: `SOS sent by ${i.user}`,
            detail: `Marked safe after ${duration((i.minutesToSafe ?? 0) * 60)}, ${contacts(i.contactsTexted)}`,
            icon: 'shield',
            tone: 'ok',
          }
        : {
            title: `SOS sent by ${i.user}`,
            detail: `Not marked safe yet, ${contacts(i.contactsTexted)}`,
            icon: 'shield',
            tone: 'sos',
          };
    case 'texts':
      return {
        title: `${i.count} text${i.count === 1 ? '' : 's'} not delivered`,
        detail: `${SMS_KINDS[i.kind] ?? i.kind}. See Safety for the details.`,
        icon: 'mail',
        tone: 'warn',
      };
    case 'job':
      return {
        title: `${i.status === 'FAILED' ? 'Job failed' : 'Job partly worked'}: ${i.job}`,
        detail: i.note ?? JOBS[i.job] ?? 'See the run log',
        icon: 'refresh',
        tone: 'warn',
      };
    case 'service':
      return i.service === 'safety'
        ? {
            title: 'SOS service not answering',
            detail: 'Live share links may not open. The phone still dials 112 and texts contacts by itself.',
            icon: 'server',
            tone: 'sos',
          }
        : {
            title: 'Redis not connected',
            detail: 'Rate limits and caches fall back to each server; traffic counting is paused.',
            icon: 'server',
            tone: 'warn',
          };
    case 'google':
      return {
        title: `Google ${i.kind} budget ${pct(i.used / i.cap, 0)} used`,
        detail: `${i.used} of ${i.cap} today. Past the cap the app shows places without Google data.`,
        icon: 'info',
        tone: 'warn',
      };
    case 'report':
      return {
        title: `New report: ${i.place}`,
        detail: `${capital(REPORT_WORDS[i.kind])}, ${peopleText(i.people)}`,
        icon: 'flag',
        tone: 'blue',
      };
    case 'marathi':
      return {
        title: `${i.count} place${i.count === 1 ? '' : 's'} missing Marathi names`,
        detail: 'They show the Marathi category label instead.',
        icon: 'flag',
        tone: 'mute',
      };
  }
}
