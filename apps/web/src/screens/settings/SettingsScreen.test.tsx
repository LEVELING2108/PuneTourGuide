import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import SettingsScreen from './SettingsScreen';

vi.mock('../../api/medical', () => ({ medicalApi: { get: async () => ({ saved: false }) } }));

function show(theme: 'classic' | 'deccan', email: string | null) {
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: { id: 1, name: 'Sourav', email, phone: email ? null : '+919800000010' } as never });
  const router = createMemoryRouter([{ path: '/settings', element: <SettingsScreen /> }], { initialEntries: ['/settings'] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

describe.each(['classic', 'deccan'] as const)('Trip reminders note (%s)', (theme) => {
  it('says when the email comes', async () => {
    show(theme, 'sourav@example.com');
    const toggle = await screen.findByRole('button', { name: 'Trip reminders' });
    expect(toggle).toHaveAccessibleDescription('An email at 8 AM on days with stops in your plan');
    expect(screen.queryByRole('link', { name: 'Add email' })).toBeNull();
  });

  it('asks accounts without an email to add one', async () => {
    show(theme, null);
    const toggle = await screen.findByRole('button', { name: 'Trip reminders' });
    expect(toggle).toHaveAccessibleDescription(/^Add an email to your account to get these/);
    expect(screen.getByRole('link', { name: 'Add email' })).toHaveAttribute('href', '/settings/profile');
  });
});
