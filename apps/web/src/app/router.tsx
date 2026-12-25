import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router';
import { useShakeToSos } from '../features/shake';
import { useTripGuard } from '../features/trip';
import { useTripSync } from '../features/tripMode';
import { isOnboarded } from '../stores/onboarding';
import HomeScreen from '../screens/home/HomeScreen';
import SosScreen from '../screens/sos/SosScreen';
import AppErrorScreen from '../screens/AppErrorScreen';
import { InstallPrompt } from '../components/InstallPrompt';
import { AppUpdate } from '../components/AppUpdate';
import { useKaachLite } from '../components/kaach';
import { useKaachPhotosCached } from '../features/kaach';
import { useKaachStore } from '../stores/kaach';
import { useTheme } from '../stores/theme';

// SOS and Home are eager (must open instantly, also offline); the rest load on demand.
import { KaachLoading } from '../views/kaach/KaachState';
const SplashScreen = lazy(() => import('../screens/onboarding/SplashScreen'));
const IntroScreen = lazy(() => import('../screens/onboarding/IntroScreen'));
const PermissionsScreen = lazy(() => import('../screens/onboarding/PermissionsScreen'));
const LoginScreen = lazy(() => import('../screens/account/LoginScreen'));
const SignUpScreen = lazy(() => import('../screens/account/SignUpScreen'));
const OtpScreen = lazy(() => import('../screens/account/OtpScreen'));
const PhoneNameScreen = lazy(() => import('../screens/account/PhoneNameScreen'));
const OnboardScreen = lazy(() => import('../screens/account/OnboardScreen'));
const ForgotPasswordScreen = lazy(() => import('../screens/account/ForgotPasswordScreen'));
const ResetPasswordScreen = lazy(() => import('../screens/account/ResetPasswordScreen'));
const ExploreScreen = lazy(() => import('../screens/explore/ExploreScreen'));
const FiltersScreen = lazy(() => import('../screens/explore/FiltersScreen'));
const MapScreen = lazy(() => import('../screens/map/MapScreen'));
const NavigationScreen = lazy(() => import('../screens/map/NavigationScreen'));
const PlanScreen = lazy(() => import('../screens/plan/PlanScreen'));
const PlaceScreen = lazy(() => import('../screens/place/PlaceScreen'));
const ProfileTabScreen = lazy(() => import('../screens/settings/ProfileTabScreen'));
const SettingsScreen = lazy(() => import('../screens/settings/SettingsScreen'));
const VisitedScreen = lazy(() => import('../screens/settings/VisitedScreen'));
const SavedScreen = lazy(() => import('../screens/settings/SavedScreen'));
const TripsScreen = lazy(() => import('../screens/settings/TripsScreen'));
const TripDetailScreen = lazy(() => import('../screens/settings/TripDetailScreen'));
const TripScreen = lazy(() => import('../screens/trip/TripScreen'));
const SpotScreen = lazy(() => import('../screens/place/SpotScreen'));
const EditProfileScreen = lazy(() => import('../screens/settings/EditProfileScreen'));
const ContactsScreen = lazy(() => import('../screens/settings/ContactsScreen'));
const ContactEditScreen = lazy(() => import('../screens/settings/ContactEditScreen'));
const MedicalScreen = lazy(() => import('../screens/settings/MedicalScreen'));
const OfflineScreen = lazy(() => import('../screens/settings/OfflineScreen'));
const LanguageScreen = lazy(() => import('../screens/settings/LanguageScreen'));
const ThemeScreen = lazy(() => import('../screens/settings/ThemeScreen'));
const SignOutScreen = lazy(() => import('../screens/settings/SignOutScreen'));
const TrackScreen = lazy(() => import('../screens/sos/TrackScreen'));
const LegalScreen = lazy(() => import('../screens/legal/LegalScreen'));
const DeleteAccountScreen = lazy(() => import('../screens/settings/DeleteAccountScreen'));

let launched = false;

/** App frame + first-launch redirect (Splash → Intro on first launch). */
function RootLayout() {
  const location = useLocation();
  useShakeToSos();
  useTripGuard();
  useTripSync();
  const kaach = useTheme() === 'kaach';
  useKaachLite(kaach, useKaachStore((s) => s.lighterGlass));
  useKaachPhotosCached(kaach);
  const firstHit = !launched;
  launched = true;
  if (firstHit && location.pathname === '/' && !isOnboarded()) {
    return <Navigate to="/welcome" replace />;
  }
  return (
    <div className="app-frame">
      <Suspense fallback={kaach ? <KaachLoading /> : <div className="scr" style={{ height: '100%', background: 'var(--bg)' }} />}>
        <Outlet />
      </Suspense>
      <InstallPrompt />
      <AppUpdate />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <AppErrorScreen />,
    children: [
      { path: '/', element: <HomeScreen /> },
      { path: '/welcome', element: <SplashScreen /> },
      { path: '/intro', element: <IntroScreen /> },
      { path: '/permissions', element: <PermissionsScreen /> },
      { path: '/login', element: <LoginScreen /> },
      { path: '/signup', element: <SignUpScreen /> },
      { path: '/otp', element: <OtpScreen /> },
      { path: '/almost-there', element: <PhoneNameScreen /> },
      { path: '/first-contact', element: <OnboardScreen /> },
      { path: '/forgot', element: <ForgotPasswordScreen /> },
      { path: '/reset', element: <ResetPasswordScreen /> },
      { path: '/explore', element: <ExploreScreen /> },
      { path: '/explore/filters', element: <FiltersScreen /> },
      { path: '/map', element: <MapScreen /> },
      { path: '/directions/:stopId?', element: <NavigationScreen /> },
      { path: '/plan', element: <PlanScreen /> },
      { path: '/trip', element: <TripScreen /> },
      { path: '/place/:id?', element: <PlaceScreen /> },
      { path: '/sos', element: <SosScreen /> },
      { path: '/track/:sessionId', element: <TrackScreen /> },
      { path: '/profile', element: <ProfileTabScreen /> },
      { path: '/profile/visited', element: <VisitedScreen /> },
      { path: '/profile/saved', element: <SavedScreen /> },
      { path: '/profile/trips', element: <TripsScreen /> },
      { path: '/profile/trips/:id', element: <TripDetailScreen /> },
      { path: '/spot/:googleId', element: <SpotScreen /> },
      { path: '/settings', element: <SettingsScreen /> },
      { path: '/settings/profile', element: <EditProfileScreen /> },
      { path: '/settings/contacts', element: <ContactsScreen /> },
      { path: '/settings/contacts/new', element: <ContactEditScreen mode="add" /> },
      { path: '/settings/contacts/:id', element: <ContactEditScreen mode="edit" /> },
      { path: '/settings/medical', element: <MedicalScreen /> },
      { path: '/settings/offline', element: <OfflineScreen /> },
      { path: '/settings/language', element: <LanguageScreen /> },
      { path: '/settings/theme', element: <ThemeScreen /> },
      { path: '/settings/sign-out', element: <SignOutScreen /> },
      { path: '/settings/delete-account', element: <DeleteAccountScreen /> },
      { path: '/terms', element: <LegalScreen doc="terms" /> },
      { path: '/privacy', element: <LegalScreen doc="privacy" /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
