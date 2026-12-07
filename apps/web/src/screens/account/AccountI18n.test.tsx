import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it } from 'vitest';
import en from '../../i18n/locales/en.json';
import gu from '../../i18n/locales/gu.json';
import hi from '../../i18n/locales/hi.json';
import mr from '../../i18n/locales/mr.json';
import i18n, { loadLanguage } from '../../i18n';
import { otpTarget } from '../../features/signin';
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import ForgotPasswordScreen from './ForgotPasswordScreen';
import LoginScreen from './LoginScreen';
import OtpScreen from './OtpScreen';
import PhoneNameScreen from './PhoneNameScreen';
import ResetPasswordScreen from './ResetPasswordScreen';
import SignUpScreen from './SignUpScreen';
import { errorText } from './shared';

const FILES = { en, mr, hi, gu } as const;
type Lang = keyof typeof FILES;
const LANGS: Lang[] = ['en', 'mr', 'hi', 'gu'];
/** The text of a string with <tags> removed, as the screen shows it. */
const plain = (s: string) => s.replace(/<\/?\w+>/g, '');

async function use(lang: Lang, theme: 'classic' | 'deccan', user: object | null = null) {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: user as never });
}

function show(path: string, element: ReactNode) {
  const router = createMemoryRouter([{ path: path.split('?')[0], element }], { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

afterAll(() => i18n.changeLanguage('en'));

describe.each(['classic', 'deccan'] as const)('Sign-in screens in each language (%s)', (theme) => {
  it.each(LANGS)('%s log in', async (lang) => {
    const f = FILES[lang];
    if (lang !== 'en') expect(f.login.intro).not.toBe(en.login.intro);
    await use(lang, theme);
    show('/login', <LoginScreen />);
    expect(await screen.findByText(f.login.intro)).toBeInTheDocument();
    fireEvent.click(screen.getByText(f.auth.logIn));
    expect(await screen.findByRole('alert')).toHaveTextContent(f.login.enterBoth);
  });

  it.each(LANGS)('%s sign up', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/signup', <SignUpScreen />);
    const agree = await screen.findByText((_, el) => el?.id === 'agree-text');
    expect(agree).toHaveTextContent(plain(f.auth.agree));
    const privacy = /<privacy>(.+)<\/privacy>/.exec(f.auth.agree)![1];
    expect(screen.getByRole('link', { name: privacy })).toHaveAttribute('href', '/privacy');
    fireEvent.change(screen.getByLabelText(f.signUp.password), { target: { value: 'abc' } });
    expect(screen.getByText(f.auth.strength1)).toBeInTheDocument();
  });

  it.each(LANGS)('%s code screen', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    otpTarget.set({ phone: '9800004521', next: '/' });
    show('/otp', <OtpScreen />);
    expect(await screen.findByText(f.otp.didntGet)).toBeInTheDocument();
    expect(screen.getByText('+91 98••• ••521')).toBeInTheDocument();
  });

  it.each(LANGS)('%s new mobile account shows the real number', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme, { id: 1, name: '', email: null, phone: '+919800004521' });
    show('/almost-there', <PhoneNameScreen />);
    expect(await screen.findByText(f.phoneName.verified.replace('{{phone}}', '+91 98••• ••521'))).toBeInTheDocument();
  });

  it.each(LANGS)('%s forgot password', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/forgot', <ForgotPasswordScreen />);
    expect(await screen.findByText(f.forgot.intro)).toBeInTheDocument();
  });
});

describe('Reset password and errors in each language', () => {
  it.each(LANGS)('%s', async (lang) => {
    const f = FILES[lang];
    await use(lang, 'classic');
    show('/reset?token=abc', <ResetPasswordScreen />);
    expect(await screen.findByText(f.reset.newPwLabel)).toBeInTheDocument();
    expect(errorText(new Error('x'))).toBe(f.auth.genericError);
  });
});
