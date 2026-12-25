import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Themed } from '../../components/Themed';
import { useOffline } from '../../features/offline';
import { savePrefs } from '../../features/preferences';
import { useProfileSummary } from '../../features/profile';
import { toggleColors, usePalette } from '../../lib/palette';
import { useQuery } from '@tanstack/react-query';
import { medicalApi } from '../../api/medical';
import { useAuthStore } from '../../stores/auth';
import { useSettingsStore } from '../../stores/settings';
import ProfileView from '../../views/classic/Profile.view';
import DeccanSettingsView from '../../views/deccan/DeccanSettings.view';
import KaachSettingsView from '../../views/kaach/KaachSettings.view';

/** Settings list: Classic "Profile" tab, Deccan "Settings" (reached from the passport). */
export default function SettingsScreen() {
  const p = usePalette();
  const { shakeToSos, tripReminders } = useSettingsStore();
  const s = useProfileSummary();
  const { t } = useTranslation();
  const offline = useOffline();
  const medicalQ = useQuery({ queryKey: ['medical'], queryFn: medicalApi.get, enabled: s.loggedIn, staleTime: 10 * 60_000 });
  const shake = toggleColors(p, shakeToSos);
  const notify = toggleColors(p, tripReminders);
  // Reminders go by email: accounts without one (phone sign-ups) are told how to get them
  const noEmail = useAuthStore((st) => !!st.user && !st.user.email);

  useEffect(() => {
    if (!offline.loaded) void offline.load();
  }, [offline]);

  // Safety profile is complete with at least one contact and medical info saved
  const complete = s.contactsCount > 0 && !!medicalQ.data?.saved;
  const med = medicalQ.data;

  const v = {
    name: s.name,
    since: s.since,
    initials: s.initials,
    avatarUrl: s.avatarUrl,
    editHref: s.loggedIn ? '/settings/profile' : '/login?next=%2Fprofile',
    editLabel: t(s.loggedIn ? 'profile.editProfile' : 'profile.logIn'),
    levelKicker: t('profile.levelKicker', { n: s.level }),
    levelName: s.levelName,
    xpText: s.xpText,
    levelPct: s.levelPct,
    statsText: s.statsText,
    toNextText: s.toNextText,
    visitedText: s.stamps ? t(s.stamps.collected ? 'profile.stampsOf' : 'profile.stampsNone', { n: s.stamps.collected, total: s.stamps.total }) : t(s.loggedIn ? 'common.loading' : 'profile.visitedLogin'),
    visitedHref: s.loggedIn ? '/profile/visited' : '/login?next=%2Fprofile%2Fvisited',
    savedText: s.savedText,
    savedHref: s.savedHref,
    tripsText: s.tripsText,
    tripsHref: s.tripsHref,
    androidHref: s.androidHref,
    safetyStatus: t(complete ? 'profile.complete' : 'profile.needsSetup'),
    safetyComplete: complete,
    loggedIn: s.loggedIn,
    shakeOn: shakeToSos,
    notifyOn: tripReminders,
    safetyDot: complete ? '#2FA58A' : '#C27A1E',
    contactsText: s.contactsText,
    medicalText: med?.saved ? (med.bloodGroup ? t('profile.bloodGroup', { g: med.bloodGroup.replace('-', '−') }) : t('profile.medicalShared')) : t(s.loggedIn ? 'profile.notAdded' : 'profile.loginToAdd'),
    offlineText: s.offlineText,
    languageText: s.languageText,
    themeText: s.themeText,
    signLabel: t(s.loggedIn ? 'profile.signOut' : 'profile.logIn'),
    signHref: s.loggedIn ? '/settings/sign-out' : '/login?next=%2Fprofile',
    shakeText: t(shakeToSos ? 'profile.shakeOn' : 'profile.shakeOff'),
    shakePressed: shake.pressed,
    shakeTrack: shake.track,
    shakeKnob: shake.knob,
    toggleShake: () => void savePrefs({ shakeToSos: !shakeToSos }).catch(() => undefined),
    notifyPressed: notify.pressed,
    notifyTrack: notify.track,
    notifyKnob: notify.knob,
    notifyNote: t(noEmail ? 'profile.notifyNoEmail' : 'profile.notifyNote'),
    notifyAddEmail: noEmail,
    addEmailHref: '/settings/profile',
    toggleNotify: () => void savePrefs({ tripReminders: !tripReminders }).catch(() => undefined),
  };
  return <Themed classic={ProfileView} deccan={DeccanSettingsView} kaach={KaachSettingsView} v={v} />;
}
