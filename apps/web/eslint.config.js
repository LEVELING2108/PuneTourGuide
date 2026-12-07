import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import i18next from 'eslint-plugin-i18next';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'public/sw.js'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx,js,jsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  // Translated screens: on-screen text and labels come from the i18n files, never typed in.
  // Add each screen here as it is translated (TECH_DESIGN #4).
  {
    files: [
      'src/views/classic/Main.view.tsx',
      'src/views/deccan/DeccanHome.view.tsx',
      'src/screens/home/HomeParts.tsx',
      'src/screens/sos/SosScreen.tsx',
      'src/views/classic/Explore.view.tsx',
      'src/views/deccan/DeccanExplore.view.tsx',
      'src/views/classic/Filters.view.tsx',
      'src/views/deccan/DeccanFilters.view.tsx',
      'src/views/classic/Place.view.tsx',
      'src/views/deccan/DeccanPlace.view.tsx',
      'src/screens/place/SpotScreen.tsx',
      'src/components/DayPicker.tsx',
      'src/components/NearbyPlaces.tsx',
      'src/components/Sheet.tsx',
      'src/components/DayPacksLine.tsx',
      'src/views/classic/Plan.view.tsx',
      'src/views/deccan/DeccanPlan.view.tsx',
      'src/views/classic/Map.view.tsx',
      'src/views/deccan/DeccanMap.view.tsx',
      'src/screens/trip/TripScreen.tsx',
      'src/screens/map/NavigationScreen.tsx',
      'src/views/classic/Navigation.view.tsx',
      'src/views/deccan/DeccanNavigation.view.tsx',
      'src/components/TripArrival.tsx',
      'src/screens/settings/DeleteAccountScreen.tsx',
      'src/screens/settings/ContactEditScreen.tsx',
      'src/screens/settings/ContactsScreen.tsx',
      'src/screens/settings/EditProfileScreen.tsx',
      'src/screens/settings/MedicalScreen.tsx',
      'src/screens/settings/OfflineScreen.tsx',
      'src/screens/settings/PhotoCropper.tsx',
      'src/views/classic/ContactAdd.view.tsx',
      'src/views/classic/ContactEdit.view.tsx',
      'src/views/classic/Contacts.view.tsx',
      'src/views/classic/Medical.view.tsx',
      'src/views/classic/Offline.view.tsx',
      'src/views/classic/EditProfile.view.tsx',
      'src/views/deccan/DeccanContactAdd.view.tsx',
      'src/views/deccan/DeccanContactEdit.view.tsx',
      'src/views/deccan/DeccanContacts.view.tsx',
      'src/views/deccan/DeccanMedical.view.tsx',
      'src/views/deccan/DeccanOffline.view.tsx',
      'src/views/deccan/DeccanEditProfile.view.tsx',
      'src/screens/settings/LanguageScreen.tsx',
      'src/screens/settings/ProfileTabScreen.tsx',
      'src/screens/settings/SavedScreen.tsx',
      'src/screens/settings/SettingsScreen.tsx',
      'src/screens/settings/SignOutScreen.tsx',
      'src/screens/settings/ThemeScreen.tsx',
      'src/screens/settings/VisitedScreen.tsx',
      'src/views/classic/Language.view.tsx',
      'src/views/classic/Profile.view.tsx',
      'src/views/classic/SignOut.view.tsx',
      'src/views/classic/Theme.view.tsx',
      'src/views/deccan/DeccanLanguage.view.tsx',
      'src/views/deccan/DeccanProfile.view.tsx',
      'src/views/deccan/DeccanSettings.view.tsx',
      'src/views/deccan/DeccanSignOut.view.tsx',
      'src/views/deccan/DeccanTheme.view.tsx',
    ],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': { include: ['aria-label', 'placeholder', 'title', 'alt'] },
          // Same in every language
          words: { exclude: ['SOS', 'XP', 'Google Maps', 'Shaniwar Wada', '98XXX XXXXX', 'you@example.com', '[0-9 .,:+%·…–−-]+', 'अ'] },
        },
      ],
    },
  }
);
