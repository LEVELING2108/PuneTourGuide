import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { usersApi } from '../../api/auth';
import { Themed } from '../../components/Themed';
import { useAccountRequired } from '../../features/account';
import { photoForCropping, shrinkPhoto } from '../../lib/image';
import { initials } from '../../lib/text';
import { chipColors, usePalette } from '../../lib/palette';
import { useAuthStore, useUser } from '../../stores/auth';
import EditProfileView from '../../views/classic/EditProfile.view';
import DeccanEditProfileView from '../../views/deccan/DeccanEditProfile.view';
import KaachEditProfileView from '../../views/kaach/KaachEditProfile.view';

// Loaded only when a photo is chosen, so the crop library stays out of the rest of the app
const PhotoCropper = lazy(() => import('./PhotoCropper'));

/** The selfie camera, for a profile photo. */
const FRONT_CAMERA = 'user' as const;
const TASTES = ['Heritage', 'Treks', 'Temples', 'Food', 'Museums', 'Nature'] as const;

export default function EditProfileScreen() {
  const p = usePalette();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useUser();
  const setUser = useAuthStore((s) => s.setUser);
  const [form, setForm] = useState({ name: '', email: '', interests: [] as string[] });
  const [photoOpen, setPhotoOpen] = useState(false);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useAccountRequired();

  const loaded = useRef(false);
  useEffect(() => {
    if (user && !loaded.current) {
      loaded.current = true;
      setForm({ name: user.name, email: user.email ?? '', interests: user.interests ?? [] });
    }
  }, [user]);

  const send = async (photo: Blob) => {
    setBusy('photo');
    setStatus(null);
    try {
      setUser(await usersApi.uploadAvatar(photo));
      setStatus({ text: t('editProfile.photoUpdated'), ok: true });
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : t('editProfile.uploadFailed'), ok: false });
    } finally {
      setBusy(null);
    }
  };

  // A chosen photo opens "Adjust photo" first; formats the browser can't show (some HEIC) go up as before
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setStatus(null);
    try {
      const src = await photoForCropping(file);
      if (src) setCropSrc(src);
      else await send(await shrinkPhoto(file));
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : t('editProfile.readFailed'), ok: false });
    }
  };

  const closeCrop = () => {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  };

  const hasPhoto = !!user?.avatarUrl;
  const fileInput = (ref: React.RefObject<HTMLInputElement | null>, capture: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(capture ? { capture: FRONT_CAMERA } : {})}
      hidden
      onChange={(e) => {
        void pick(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  const v = {
    name: form.name,
    email: form.email,
    phone: user?.phone ? user.phone.replace(/^\+91(\d{5})(\d{5})$/, '$1 $2') : '',
    onName: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, name: e.target.value }),
    onEmail: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, email: e.target.value }),
    tastes: TASTES.map((label) => {
      const sel = form.interests.includes(label);
      return {
        label: t(`taste.${label}`),
        key: label,
        selected: sel,
        ...chipColors(p, sel),
        pick: () => setForm({ ...form, interests: sel ? form.interests.filter((x) => x !== label) : [...form.interests, label] }),
      };
    }),
    photoOpen,
    avatarUrl: user?.avatarUrl ?? null,
    avatarBg: hasPhoto ? p.avatarPhoto : p.primary,
    avatarText: hasPhoto ? '' : busy === 'photo' ? '…' : initials(form.name || user?.name),
    avatarSize: '38px',
    avatarTrack: '0',
    openPhoto: () => setPhotoOpen(true),
    closePhoto: () => setPhotoOpen(false),
    takePhoto: () => {
      setPhotoOpen(false);
      camera.current?.click();
    },
    pickGallery: () => {
      setPhotoOpen(false);
      gallery.current?.click();
    },
    removePhoto: async () => {
      setPhotoOpen(false);
      try {
        setUser(await usersApi.removeAvatar());
      } catch (err) {
        setStatus({ text: err instanceof Error ? err.message : t('editProfile.removeFailed'), ok: false });
      }
    },
    fileInputs: (
      <>
        {fileInput(camera, true)}
        {fileInput(gallery, false)}
      </>
    ),
    status: status?.text ?? '',
    statusColor: status?.ok ? p.primary : '#A3281A',
    statusOk: !!status?.ok,
    saving: busy !== null,
    saveLabel: t(busy === 'save' ? 'common.saving' : 'common.saveChanges'),
    save: async () => {
      const name = form.name.trim();
      const email = form.email.trim();
      if (!name) return setStatus({ text: t('editProfile.enterName'), ok: false });
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setStatus({ text: t('editProfile.validEmail'), ok: false });
      setBusy('save');
      try {
        setUser(await usersApi.update({ name, email: email || null, interests: form.interests as (typeof TASTES)[number][] }));
        navigate('/profile');
      } catch (err) {
        setStatus({ text: err instanceof Error ? err.message : t('editProfile.saveFailed'), ok: false });
      } finally {
        setBusy(null);
      }
    },
  };
  return (
    <>
      <Themed classic={EditProfileView} deccan={DeccanEditProfileView} kaach={KaachEditProfileView} v={v} />
      {cropSrc && (
        <Suspense fallback={null}>
          <PhotoCropper
            src={cropSrc}
            onCancel={closeCrop}
            onDone={(photo) => {
              closeCrop();
              void send(photo);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
