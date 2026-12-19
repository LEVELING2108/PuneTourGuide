import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportSheet } from './ReportSheet';

describe('ReportSheet', () => {
  it('sends the chosen kind, and "Something else" needs a note', () => {
    const onSend = vi.fn();
    const ui = render(<ReportSheet placeName="Shaniwar Wada" busy={false} error={null} onSend={onSend} onClose={() => {}} />);
    const send = ui.getByRole('button', { name: 'Send report' });
    expect(ui.getByRole('dialog', { name: "What's wrong here?" })).toBeInTheDocument();
    expect(send).toBeDisabled();

    fireEvent.click(ui.getByRole('radio', { name: 'Something else' }));
    expect(ui.getByText("Tell us what's wrong")).toBeInTheDocument();
    expect(send).toBeDisabled();
    fireEvent.change(ui.getByRole('textbox'), { target: { value: 'Gate 2 is shut for repairs' } });
    expect(send).toBeEnabled();

    fireEvent.click(ui.getByRole('radio', { name: 'Entry fee is wrong' }));
    fireEvent.change(ui.getByRole('textbox'), { target: { value: '' } });
    expect(ui.getByRole('radio', { name: 'Entry fee is wrong' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(send);
    expect(onSend).toHaveBeenCalledWith('fee', '');
  });

  it('shows the server error and a busy button', () => {
    const ui = render(<ReportSheet placeName="Shaniwar Wada" busy error="You have sent a lot of reports today." onSend={() => {}} onClose={() => {}} />);
    expect(ui.getByRole('alert')).toHaveTextContent('You have sent a lot of reports today.');
    expect(ui.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  });
});
