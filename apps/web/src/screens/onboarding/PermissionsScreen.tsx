import { useTranslation } from 'react-i18next';
import { Themed } from '../../components/Themed';
import { usePalette } from '../../lib/palette';
import { requestLocation, requestMotion } from '../../features/permissions';
import { markOnboarded } from '../../stores/onboarding';
import { usePermissionStore } from '../../stores/permissions';
import PermissionsView from '../../views/classic/Permissions.view';
import DeccanPermissionsView from '../../views/deccan/DeccanPermissions.view';
import KaachPermissionsView from '../../views/kaach/KaachPermissions.view';

const DEFS = [
  { key: 'loc', title: 'perm.locTitle', why: 'perm.locWhy', delay: 'd2' },
  { key: 'motion', title: 'perm.motionTitle', why: 'perm.motionWhy', delay: 'd3' },
] as const;

export default function PermissionsScreen() {
  const p = usePalette();
  const { t } = useTranslation();
  const { location, motion, setLocation, setMotion } = usePermissionStore();
  const state = { loc: location, motion };

  const perms = DEFS.map((d) => {
    const on = state[d.key];
    return {
      ...d,
      title: t(d.title),
      why: t(d.why),
      key: d.key,
      isLoc: d.key === 'loc',
      isMotion: d.key === 'motion',
      isNotify: false,
      pending: !on,
      granted: on,
      bd: on ? p.softBd : p.line,
      bg: on ? p.permOnBg : p.surface,
      // Must run inside the tap handler: iOS only shows the prompt for a user gesture
      allow: async () => {
        if (d.key === 'loc') setLocation(await requestLocation());
        else setMotion(await requestMotion());
      },
    };
  });
  const count = [location, motion].filter(Boolean).length;

  return (
    <Themed
      classic={PermissionsView}
      deccan={DeccanPermissionsView}
      kaach={KaachPermissionsView}
      v={{ perms, ctaLabel: t(count === 2 ? 'perm.allSet' : 'perm.continue'), done: markOnboarded }}
    />
  );
}
