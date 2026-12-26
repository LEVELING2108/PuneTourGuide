import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { medicalApi } from '../../api/medical';
import i18n, { loadLanguage } from '../../i18n';
import MedicalScreen from '../../screens/settings/MedicalScreen';
import { useAuthStore } from '../../stores/auth';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore, type ThemeName } from '../../stores/theme';
import KaachContactEditView from './KaachContactEdit.view';
import KaachContactsView from './KaachContacts.view';
import KaachMedicalView from './KaachMedical.view';
import KaachOfflineView from './KaachOffline.view';
import { sentence } from './text';

async function show(el: ReactElement, { lang = 'en', theme = 'kaach' as ThemeName } = {}) {
  await Promise.all([loadLanguage(lang), loadLanguage('mr')]);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/settings/x'] });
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
const marathi = (root: HTMLElement) => root.querySelectorAll('[lang="mr"]').length;

beforeEach(() => useKaachStore.setState({ marathiNames: true, lighterGlass: 'auto' }));
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  useAuthStore.setState({ user: null } as never);
  return i18n.changeLanguage('en');
});

describe('Kaach Emergency contacts', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    contacts: [
      { key: 1, name: 'Asha', initial: 'A', isPrimary: true, meta: 'Sibling · +91 ••••• •0010', tel: 'tel:+919800000010', callLabel: 'Call Asha', editHref: '/settings/contacts/1', editLabel: 'Edit Asha' },
      { key: 2, name: 'Ravi', initial: 'R', isPrimary: false, meta: 'Friend · +91 ••••• •0020', tel: 'tel:+919800000020', callLabel: 'Call Ravi', editHref: '/settings/contacts/2', editLabel: 'Edit Ravi' },
    ],
    empty: false,
    canAdd: true,
    countText: '2 of 5',
    smsText: 'After the 112 call, SOS opens a text to all of them',
    smsPressed: 'true',
    toggleSms: vi.fn(),
    testLabel: 'Send',
    testBusy: false,
    sendTest: vi.fn(),
    showToast: false,
    toastKey: 0,
    toastText: '',
    ...over,
  });

  it('each contact keeps Call and Edit with the number masked; add, test alert and the text switch work', async () => {
    const v = values();
    const { container } = await show(<KaachContactsView v={v} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Emergency contacts');
    expect(screen.getByText('आपत्कालीन संपर्क')).toHaveAttribute('lang', 'mr');
    expect(screen.getByRole('link', { name: 'Call Asha' })).toHaveAttribute('href', 'tel:+919800000010');
    expect(screen.getByRole('link', { name: 'Edit Ravi' })).toHaveAttribute('href', '/settings/contacts/2');
    expect(screen.getByText('+91 ••••• •0010')).toHaveAttribute('dir', 'ltr');
    expect(container.textContent).not.toContain('9800000010');
    expect(screen.getAllByText('Primary')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Add a contact' })).toHaveAttribute('href', '/settings/contacts/new');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(v.sendTest).toHaveBeenCalledOnce();
    const sw = screen.getByRole('switch', { name: 'Text contacts from my phone' });
    expect(sw).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(sw);
    expect(v.toggleSms).toHaveBeenCalledOnce();
    expect(sos(container)).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it('empty: says so and the test alert waits; full: no Add; the result shows as a toast', async () => {
    const a = await show(<KaachContactsView v={values({ contacts: [], empty: true, testBusy: true })} />);
    expect(screen.getByText(/No contacts yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    a.unmount();
    await show(<KaachContactsView v={values({ canAdd: false, showToast: true, toastText: 'Test alert sent to Asha' })} />);
    expect(screen.queryByRole('link', { name: 'Add a contact' })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Test alert sent to Asha');
  });
});

describe('Kaach Add / Edit contact', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    title: 'Edit contact',
    rels: ['Parent', 'Friend'].map((k) => ({ key: k, label: k, checked: k === 'Friend' ? 'true' : 'false', pick: vi.fn() })),
    canPick: false,
    pickLabel: 'Pick from phone contacts',
    pickContact: vi.fn(),
    name: 'Asha',
    phone: '98000 00010',
    onName: vi.fn(),
    onPhone: vi.fn(),
    primaryPressed: 'false',
    togglePrimary: vi.fn(),
    error: '',
    saving: false,
    saveDisabled: false,
    ctaLabel: 'Save changes',
    save: vi.fn(),
    canRemove: true,
    confirming: false,
    notConfirming: true,
    askRemove: vi.fn(),
    cancelRemove: vi.fn(),
    remove: vi.fn(),
    ...over,
  });

  it('name, relation, number, primary and Save; removing asks first; no Marathi line', async () => {
    const v = values();
    const { container } = await show(<KaachContactEditView v={v} />);
    expect(screen.getByLabelText('Name')).toHaveValue('Asha');
    expect(screen.getByLabelText('Mobile number')).toHaveValue('98000 00010');
    expect(screen.getByRole('radio', { name: 'Friend' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'Parent' }));
    expect(v.rels[0].pick).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('switch', { name: 'Primary contact' }));
    expect(v.togglePrimary).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(v.save).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Remove contact' }));
    expect(v.askRemove).toHaveBeenCalledOnce();
    expect(v.remove).not.toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(marathi(container)).toBe(0);
    expect(sos(container)).not.toBeNull();
    expect(nested(container)).toEqual([]);
  });

  it('confirming: says what is lost, Keep and Remove', async () => {
    const v = values({ confirming: true, notConfirming: false });
    await show(<KaachContactEditView v={v} />);
    expect(screen.getByRole('group', { name: "Remove Asha? They won't get SOS alerts." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(v.cancelRemove).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(v.remove).toHaveBeenCalledOnce();
  });

  it('adding: phone contacts when the phone offers them, no Remove, errors announced', async () => {
    const v = values({ title: 'Add contact', canPick: true, canRemove: false, error: 'Enter a name', saveDisabled: true });
    await show(<KaachContactEditView v={v} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pick from phone contacts' }));
    expect(v.pickContact).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Remove contact' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name');
  });

  it('a button waiting for the form still takes taps, so the screen can say what is missing', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/kaach-app.css'), 'utf8');
    expect(css).toMatch(/\.k-app \.k-btn\[aria-disabled='true'\] \{\s*pointer-events: auto;/);
  });
});

describe('Kaach Medical info', () => {
  it('saves the form and reports it; never claims the details stay on the phone', async () => {
    const saved = { saved: true, bloodGroup: 'B+', allergies: 'Peanuts', medicines: '', notes: '', showOnLockScreen: true, updatedAt: null } as never;
    vi.spyOn(medicalApi, 'get').mockResolvedValue(saved);
    const put = vi.spyOn(medicalApi, 'put').mockResolvedValue(saved);
    useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha', email: 'a@b.in', phone: null, interests: [] } } as never);
    const { container } = await show(<MedicalScreen />);
    expect(container.querySelector('.scr-kaach-Medical')).not.toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'B+' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.queryByText(/Stays on this phone/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'O−' }));
    fireEvent.change(screen.getByLabelText('Allergies'), { target: { value: 'Penicillin' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Share details in an SOS' }));
    expect(screen.getByText('Only your blood group goes to contacts in an SOS')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][0]).toMatchObject({ bloodGroup: 'O-', allergies: 'Penicillin', showOnLockScreen: false });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved · encrypted, shared only during an SOS');
    expect(screen.getByRole('status')).toHaveClass('k-safe__ok');
    expect(mains(container)).toBe(1);
    expect(marathi(container)).toBe(0);
    expect(sos(container)).not.toBeNull();
  });

  it('a failed save is shown as an error', async () => {
    const v = { groups: [], allergies: '', medicines: '', notes: '', onAllergies: vi.fn(), onMedicines: vi.fn(), onNotes: vi.fn(), lockPressed: 'true', lockText: '', toggleLock: vi.fn(), status: 'You are offline', statusOk: false, saving: false, saveLabel: 'Save', save: vi.fn() };
    await show(<KaachMedicalView v={v} />);
    expect(screen.getByRole('status')).toHaveClass('k-safe__error');
  });
});

describe('Kaach Offline packs', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    usedText: '38 MB used',
    quotaText: 'of 2 GB',
    usedPct: '2.0%',
    saved: [
      { key: 'old-pune', kept: true, warn: false, name: 'Old Pune peths', meta: '38 MB · 5 hospitals · saved today', removeLabel: 'Delete Old Pune peths pack', remove: vi.fn(), undo: vi.fn(), goneText: '' },
      { key: 'rajgad', kept: false, warn: true, name: 'Rajgad Fort', meta: '', removeLabel: '', remove: vi.fn(), undo: vi.fn(), goneText: "Rajgad Fort removed · it's in your plan and has weak signal" },
    ],
    noneSaved: false,
    groups: [
      {
        key: 'suggested',
        title: 'SUGGESTED FOR YOUR TRIPS',
        items: [
          { key: 'sinhagad', name: 'Sinhagad Fort', status: '1.2 MB · in your Day 1 plan', busy: false, prog: '0%', downloadLabel: 'Download Sinhagad Fort', download: vi.fn() },
          { key: 'torna', name: 'Torna Fort', status: 'Downloading… hospitals, numbers', busy: true, prog: '64%', downloadLabel: 'Download Torna Fort', download: vi.fn() },
        ],
      },
    ],
    autoPressed: 'true',
    autoText: 'On Wi-Fi only',
    toggleAuto: vi.fn(),
    ...over,
  });

  it('saved packs with Delete and Undo, downloads with progress, the storage used and auto-download', async () => {
    const v = values();
    const { container } = await show(<KaachOfflineView v={v} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Offline packs');
    expect(screen.getByText('ऑफलाइन नकाशे')).toHaveAttribute('lang', 'mr');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Old Pune peths pack' }));
    expect(v.saved[0].remove).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveClass('k-warn');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(v.saved[1].undo).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Suggested for your trips' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download Sinhagad Fort' }));
    expect(v.groups[0].items[0].download).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Download Torna Fort' })).toBeDisabled();
    expect(screen.getByText('64%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Auto-download' }));
    expect(v.toggleAuto).toHaveBeenCalledOnce();
    expect(sos(container)).not.toBeNull();
    expect(nested(container)).toEqual([]);
  });

  it('offline and failed downloads are said in words, not as empty lists', async () => {
    const v = values({ saved: [], noneSaved: true, groups: [{ key: 'offline', title: "YOU'RE OFFLINE · SAVED PACKS STILL WORK", items: [] }, { key: 'err', title: 'DOWNLOAD FAILED', items: [] }] });
    await show(<KaachOfflineView v={v} />);
    expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent("You're offline · saved packs still work");
    expect(screen.getByRole('alert')).toHaveTextContent('Download failed');
  });

  it('sentence case keeps Pune a name', () => {
    expect(sentence('AREAS AROUND PUNE')).toBe('Areas around Pune');
    expect(sentence('XP TODAY')).toBe('XP today');
  });
});
