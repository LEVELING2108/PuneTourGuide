import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../api/auth';
import i18n, { loadLanguage } from '../../i18n';
import LoginScreen from '../../screens/account/LoginScreen';
import ResetPasswordScreen from '../../screens/account/ResetPasswordScreen';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore, type ThemeName } from '../../stores/theme';
import KaachForgotPasswordView from './KaachForgotPassword.view';
import KaachLoginView from './KaachLogin.view';
import KaachOtpView from './KaachOtp.view';
import KaachResetPasswordView from './KaachResetPassword.view';
import KaachSignUpView from './KaachSignUp.view';

async function show(el: ReactElement, { lang = 'en', theme = 'kaach' as ThemeName, at = '/login' } = {}) {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: [at] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));
const mains = (root: HTMLElement) => root.querySelectorAll('.k-main').length;
const sos = (root: HTMLElement) => root.querySelector('a.k-app__sos');
/** SPEC §3: sign-in screens never show a Marathi line, even with "Show Marathi names" on. */
const marathi = (root: HTMLElement) => root.querySelectorAll('[lang="mr"]').length;

beforeEach(() => useKaachStore.setState({ marathiNames: true, lighterGlass: 'auto' }));
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

const login = (over: Record<string, unknown> = {}) => ({
  phoneLogin: false,
  isEmail: true,
  isPhone: false,
  pickEmail: vi.fn(),
  pickPhone: vi.fn(),
  pwType: 'password',
  shown: false,
  showLabel: 'Show password',
  toggleShow: vi.fn(),
  email: '',
  password: '',
  phone: '',
  onEmail: vi.fn(),
  onPassword: vi.fn(),
  onPhone: vi.fn(),
  onEnter: vi.fn(),
  submitEmail: vi.fn(),
  sendCode: vi.fn(),
  busy: 'false',
  loginLabel: 'Log in',
  sendLabel: 'Send code',
  error: '',
  googleToken: vi.fn(),
  googleUnavailable: vi.fn(),
  ...over,
});

describe('Kaach Log in', () => {
  it('Google, email and password with Forgot and an eye, Log in, Create account; SOS; no Marathi line', async () => {
    const v = login();
    const { container } = await show(<KaachLoginView v={v} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome back');
    expect(screen.getByText('Continue with Google')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Log in with' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Forgot?' })).toHaveAttribute('href', '/forgot');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(v.toggleShow).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(v.submitEmail).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/signup');
    expect(sos(container)).not.toBeNull();
    expect(mains(container)).toBe(1);
    expect(nested(container)).toEqual([]);
    expect(marathi(container)).toBe(0);
  });

  it('with phone login on: Email / Mobile switch, +91 field and Send code', async () => {
    const v = login({ phoneLogin: true, isEmail: false, isPhone: true });
    await show(<KaachLoginView v={v} />);
    const group = screen.getByRole('group', { name: 'Log in with' });
    expect(group.querySelector('[aria-pressed="true"]')).toHaveTextContent('Mobile number');
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    expect(v.pickEmail).toHaveBeenCalled();
    expect(screen.getByText('+91')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(v.sendCode).toHaveBeenCalled();
  });

  it('error is announced', async () => {
    await show(<KaachLoginView v={login({ error: 'Enter your email and password.' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email and password.');
  });

  it('LoginScreen shows the Kaach view in Kaach and keeps Classic in Classic', async () => {
    const a = await show(<LoginScreen />);
    expect(a.container.querySelector('.scr-kaach-Login')).not.toBeNull();
    a.unmount();
    const b = await show(<LoginScreen />, { theme: 'classic' });
    expect(b.container.querySelector('.scr-kaach-Login')).toBeNull();
    expect(b.container.querySelector('.scr-classic-Login')).not.toBeNull();
  });
});

describe('Kaach Sign up', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    ...login(),
    name: '',
    pw: '',
    onName: vi.fn(),
    onPw: vi.fn(),
    score: 0,
    strengthLabel: '',
    agreeChecked: 'false',
    toggleAgree: vi.fn(),
    agreeTextClick: vi.fn(),
    ctaLabel: 'Create account',
    ctaDisabled: 'true',
    submit: vi.fn(),
    ...over,
  });

  it('name, email, password with strength bars, Terms tick box, Create account, Log in link', async () => {
    const v = values({ pw: 'abc12345', score: 2, strengthLabel: 'Okay' });
    const { container } = await show(<KaachSignUpView v={v} />, { at: '/signup' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Create your account');
    expect(screen.getByText('Sign up with Google')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Your name')).toBeInTheDocument();
    expect(container.querySelector('.k-auth__strength')).toHaveAttribute('data-score', '2');
    expect(container.querySelectorAll('.k-auth__bars i.on')).toHaveLength(2);
    expect(screen.getByText('Okay')).toBeInTheDocument();
    const box = screen.getByRole('checkbox');
    expect(box).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(box);
    expect(v.toggleAgree).toHaveBeenCalled();
    const cta = screen.getByRole('button', { name: 'Create account' });
    expect(cta).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(cta);
    expect(v.submit).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Already have an account\? Log in/ })).toHaveAttribute('href', '/login');
    expect(sos(container)).not.toBeNull();
    expect(mains(container)).toBe(1);
    expect(nested(container)).toEqual([]);
    expect(marathi(container)).toBe(0);
  });

  it('no strength bars before typing a password', async () => {
    const { container } = await show(<KaachSignUpView v={values()} />, { at: '/signup' });
    expect(container.querySelector('.k-auth__strength')).toBeNull();
  });
});

describe('Kaach Check your messages', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    phoneMasked: '+91 90000 00210',
    code: '48',
    cells: [0, 1, 2, 3, 4, 5].map((i) => ({ d: '48'[i] ?? '', filled: i < 2, caret: i === 2 })),
    secs: '24',
    waiting: true,
    canResend: false,
    resendSms: vi.fn(),
    callMe: vi.fn(),
    onCode: vi.fn(),
    verify: vi.fn(),
    ctaDisabled: 'true',
    error: '',
    devCode: undefined,
    ...over,
  });

  it('six boxes over one code input, the number, a countdown, Verify; back to log in; SOS', async () => {
    const v = values();
    const { container } = await show(<KaachOtpView v={v} />, { at: '/otp' });
    expect(screen.getByText(/\+91 90000 00210/)).toBeInTheDocument();
    expect(container.querySelectorAll('.k-otp__cell')).toHaveLength(6);
    expect(container.querySelectorAll('.k-otp__cell.is-filled')).toHaveLength(2);
    expect(container.querySelector('.k-otp__cell.is-next')).not.toBeNull();
    const input = screen.getByLabelText('6-digit code');
    expect(input).toHaveAttribute('autocomplete', 'one-time-code');
    fireEvent.change(input, { target: { value: '482' } });
    expect(v.onCode).toHaveBeenCalled();
    expect(screen.getByText('0:24')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resend SMS' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Verify' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/login');
    expect(sos(container)).not.toBeNull();
    expect(mains(container)).toBe(1);
    expect(nested(container)).toEqual([]);
    expect(marathi(container)).toBe(0);
  });

  it('after the countdown: Resend SMS and Call me', async () => {
    const v = values({ waiting: false, canResend: true });
    await show(<KaachOtpView v={v} />, { at: '/otp' });
    fireEvent.click(screen.getByRole('button', { name: 'Resend SMS' }));
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    expect(v.resendSms).toHaveBeenCalled();
    expect(v.callMe).toHaveBeenCalled();
  });
});

describe('Kaach Forgot password', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    phoneLogin: false,
    sent: false,
    notSent: true,
    email: '',
    onEmail: vi.fn(),
    onEnter: vi.fn(),
    busy: false,
    error: '',
    devLink: undefined,
    send: vi.fn(),
    again: vi.fn(),
    ...over,
  });

  it('email and Send reset link; Back to log in while phone login is off; SOS', async () => {
    const v = values();
    const { container } = await show(<KaachForgotPasswordView v={v} />, { at: '/forgot' });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(v.send).toHaveBeenCalled();
    expect(screen.queryByText('Log in with a code instead')).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Back to log in' }).length).toBeGreaterThan(0);
    expect(sos(container)).not.toBeNull();
    expect(mains(container)).toBe(1);
    expect(marathi(container)).toBe(0);
  });

  it('offers a code instead only with phone login on', async () => {
    await show(<KaachForgotPasswordView v={values({ phoneLogin: true })} />, { at: '/forgot' });
    expect(screen.getByRole('link', { name: 'Log in with a code instead' })).toHaveAttribute('href', '/login');
  });

  it('after sending: Check your inbox, Open email app and Send again', async () => {
    const v = values({ sent: true, notSent: false });
    const { container } = await show(<KaachForgotPasswordView v={v} />, { at: '/forgot' });
    expect(screen.getByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open email app' })).toHaveAttribute('href', 'mailto:');
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(v.again).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(nested(container)).toEqual([]);
  });
});

describe('Kaach Set a new password', () => {
  it('without a token: asks for a new link', async () => {
    const { container } = await show(<ResetPasswordScreen />, { at: '/reset' });
    expect(container.querySelector('.scr-kaach-ResetPassword')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Send a new link' })).toHaveAttribute('href', '/forgot');
    expect(marathi(container)).toBe(0);
  });

  it('checks the two passwords match before calling the server', async () => {
    const reset = vi.spyOn(authApi, 'reset').mockResolvedValue(undefined as never);
    await show(<ResetPasswordScreen />, { at: '/reset?token=abc' });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Pune2026!' } });
    fireEvent.change(screen.getByLabelText('Type the new password again'), { target: { value: 'Pune2026?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The two passwords do not match.');
    expect(reset).not.toHaveBeenCalled();
  });

  it('show passwords is a tick box; saved goes to Log in', async () => {
    const goLogin = vi.fn();
    const toggleShow = vi.fn();
    const base = { hasToken: true, pw: '', again: '', pwType: 'password', show: false, onPw: vi.fn(), onAgain: vi.fn(), toggleShow, score: 0, strengthLabel: '', error: '', linkBad: false, busy: 'false', submit: vi.fn(), goLogin };
    const a = await show(<KaachResetPasswordView v={{ ...base, done: false }} />, { at: '/reset?token=abc' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show passwords' }));
    expect(toggleShow).toHaveBeenCalled();
    a.unmount();
    await show(<KaachResetPasswordView v={{ ...base, done: true }} />, { at: '/reset?token=abc' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Password changed');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(goLogin).toHaveBeenCalled();
  });

  it('Classic keeps its own reset screen', async () => {
    const { container } = await show(<ResetPasswordScreen />, { at: '/reset', theme: 'classic' });
    expect(container.querySelector('.scr-kaach-ResetPassword')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('New password');
  });
});
