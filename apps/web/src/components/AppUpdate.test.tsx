import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppUpdate } from './AppUpdate';

const url = 'https://example.test/pune-explorer.apk';
const at = (path: string, initial: Parameters<typeof AppUpdate>[0]['initial']) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppUpdate initial={initial} />
    </MemoryRouter>
  );

describe('AppUpdate', () => {
  it('shows nothing on the website or when up to date', () => {
    at('/', { kind: 'none' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers a newer version, with Later', () => {
    at('/', { kind: 'available', code: 1005, name: '1.0.5', sizeMb: 13, url });
    expect(screen.getByText('Update available')).toBeTruthy();
    expect(screen.getByText(/Version 1\.0\.5 \(13 MB\)/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Later' })).toBeTruthy();
  });

  it('asks to update when too old, and keeps SOS one tap away', () => {
    at('/', { kind: 'required', name: '1.0.5', url });
    expect(screen.getByText('Please update the app')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open SOS' }).getAttribute('href')).toBe('/sos');
  });

  it('never covers the SOS screen', () => {
    at('/sos', { kind: 'required', name: '1.0.5', url });
    expect(screen.queryByText('Please update the app')).toBeNull();
  });
});
