import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { dateLocale } from '../i18n';
import { usersApi } from '../api/auth';
import { useContacts } from './contacts';
import { namesText } from './live';
import { useOffline } from './offline';
import { useIsLoggedIn, useUser } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import { useTheme } from '../stores/theme';
import { initials } from '../lib/text';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English', mr: 'मराठी', hi: 'हिन्दी', gu: 'ગુજરાતી', as: 'Assamese', bn: 'Bengali', brx: 'Bodo', doi: 'Dogri', kn: 'Kannada',
  ks: 'Kashmiri', kok: 'Konkani', mai: 'Maithili', ml: 'Malayalam', mni: 'Manipuri', ne: 'Nepali', or: 'Odia', pa: 'Punjabi',
  sa: 'Sanskrit', sat: 'Santali', sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu',
};
export const languageName = (code: string) => LANGUAGE_NAMES[code] ?? code;

/** Everything the profile / settings / passport screens show about you, from real data. */
export function useProfileSummary() {
  const user = useUser();
  const loggedIn = useIsLoggedIn();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const level = (name: string) => (i18n.exists(`levels.${name}`) ? t(`levels.${name}`) : name);
  const language = useSettingsStore((s) => s.language);
  const contactsQ = useContacts();
  const statsQ = useQuery({ queryKey: ['stats'], queryFn: usersApi.stats, enabled: loggedIn, staleTime: 60_000 });
  const stampsQ = useQuery({ queryKey: ['stamps'], queryFn: usersApi.stamps, enabled: loggedIn, staleTime: 60_000 });
  const saved = useOffline((s) => s.saved);

  const contacts = contactsQ.data ?? [];
  const stats = statsQ.data;
  const forts = stampsQ.data?.forts ?? 0;
  const since = user ? new Date(user.createdAt).getFullYear() : null;

  return {
    user,
    loggedIn,
    name: user?.name ?? t('profile.guest'),
    initials: user ? initials(user.name) : 'G',
    avatarUrl: user?.avatarUrl ?? null,
    since: user ? t('profile.since', { year: since }) : t('profile.loginToKeep'),
    level: user?.level ?? 1,
    levelName: level(user?.levelName ?? 'Newcomer'),
    xp: user?.xp ?? 0,
    xpText: `${(user?.xp ?? 0).toLocaleString(dateLocale())} XP`,
    levelPct: `${Math.round((user?.progress ?? 0) * 100)}%`,
    toNextText: user?.nextLevelName ? t('profile.toNext', { xp: user.xpToNext, name: level(user.nextLevelName) }) : t(user ? 'profile.topLevel' : 'profile.collectToLevel'),
    statsText: stats
      ? [t('profile.places', { count: stats.placesVisited }), t('profile.forts', { count: forts }), t('profile.savedN', { n: stats.savedPlaces })].join(' · ')
      : t('profile.tickToCollect'),
    savedText: stats
      ? stats.savedPlaces
        ? t('profile.savedBookmarked', { n: stats.savedPlaces })
        : t('profile.savedNone')
      : loggedIn
        ? t('common.loading')
        : t('profile.savedLogin'),
    savedHref: loggedIn ? '/profile/saved' : '/login?next=%2Fprofile%2Fsaved',
    contactsText: contacts.length ? namesText(contacts.map((c) => c.name)) : t(loggedIn ? 'profile.contactsAdd' : 'profile.contactsLogin'),
    contactsCount: contacts.length,
    offlineText: saved.length ? t('profile.offlineSaved', { n: saved.length, names: namesText(saved.map((p) => p.name.replace(/ (Fort|peths)$/, ''))) }) : t('profile.offlineNone'),
    languageText: languageName(language),
    themeText: t(theme === 'deccan' ? 'profile.deccan' : 'profile.classic'),
    stamps: stampsQ.data,
  };
}
