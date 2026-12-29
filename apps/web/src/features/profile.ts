import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { dateLocale, ltrUnits } from '../i18n';
import { usersApi } from '../api/auth';
import { useContacts } from './contacts';
import { namesText } from './live';
import { useOffline } from './offline';
import { useIsLoggedIn, useUser } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import { useTheme } from '../stores/theme';
import { initials } from '../lib/text';
import { nativeName } from '../i18n/names';
import { isAndroidBrowser } from './appUpdate';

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
    /** The level's key in levels.* (for the Marathi line in Kaach) */
    levelKey: user?.levelName ?? 'Newcomer',
    xp: user?.xp ?? 0,
    xpText: ltrUnits(`${(user?.xp ?? 0).toLocaleString(dateLocale())} XP`),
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
    tripsText: t(loggedIn ? 'profile.tripsText' : 'profile.tripsLogin'),
    tripsHref: loggedIn ? '/profile/trips' : '/login?next=%2Fprofile%2Ftrips',
    // Android phone browsers only: the app (served by the API at /android, never by the service worker)
    androidHref: isAndroidBrowser() ? '/android' : undefined,
    contactsText: contacts.length ? namesText(contacts.map((c) => c.name)) : t(loggedIn ? 'profile.contactsAdd' : 'profile.contactsLogin'),
    contactsCount: contacts.length,
    offlineText: saved.length ? t('profile.offlineSaved', { n: saved.length, names: namesText(saved.map((p) => p.name.replace(/ (Fort|peths)$/, ''))) }) : t('profile.offlineNone'),
    languageText: nativeName(language),
    themeText: t(`profile.${theme}`),
    stamps: stampsQ.data,
  };
}
