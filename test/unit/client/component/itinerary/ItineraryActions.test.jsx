import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import ItineraryActions from '../../../../../src/client/component/itinerary/ItineraryActions';
import ShareItineraryButton from '../../../../../src/client/component/itinerary/ShareItineraryButton';
import styles from '../../../../../src/client/component/itinerary/ItineraryActions.module.scss';
import * as analyticsUtils from '../../../../../src/shared/utils/analyticsUtils';

describe('<ItineraryActions />', () => {
  it('shows only Print when no share action is provided', () => {
    renderWithProviders(<ItineraryActions />);

    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['Print']);
  });

  it('places the share action before Print', () => {
    renderWithProviders(
      <ItineraryActions renderShareAction={() => <button type="button">Share journey</button>} />,
    );

    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual([
      'Share journey',
      'Print',
    ]);
  });

  it('places a manual-copy link outside the button row and focuses it', async () => {
    const url = 'https://example.com/share?journey=123';
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('permission denied')) },
    });
    const { container } = renderWithProviders(
      <ItineraryActions
        renderShareAction={onManualCopyLinkChange => (
          <ShareItineraryButton shareUrl={url} onManualCopyLinkChange={onManualCopyLinkChange} />
        )}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    const input = await screen.findByRole('textbox', { name: 'Shared itinerary link' });
    const row = container.querySelector(`.${styles.actions}`);
    expect(row.contains(input)).toBe(false);
    expect(row.parentElement.contains(input)).toBe(true);
    expect(input.value).toBe(url);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(url.length);
  });

  it('clears the manual-copy link on selection change and when sharing is removed', async () => {
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('permission denied')) },
    });
    const renderActions = url => (
      <ItineraryActions
        renderShareAction={onManualCopyLinkChange => (
          <ShareItineraryButton shareUrl={url} onManualCopyLinkChange={onManualCopyLinkChange} />
        )}
      />
    );
    const { rerender } = renderWithProviders(renderActions('https://example.com/first'));

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    expect((await screen.findByRole('textbox')).value).toBe('https://example.com/first');
    rerender(renderActions('https://example.com/second'));
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    expect((await screen.findByRole('textbox')).value).toBe('https://example.com/second');
    rerender(<ItineraryActions />);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('removes the manual-copy link after a successful retry', async () => {
    vi.stubGlobal('ClipboardItem', undefined);
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error('permission denied'))
      .mockResolvedValue();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderWithProviders(
      <ItineraryActions
        renderShareAction={onManualCopyLinkChange => (
          <ShareItineraryButton
            shareUrl="https://example.com/share"
            onManualCopyLinkChange={onManualCopyLinkChange}
          />
        )}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await screen.findByRole('textbox');
    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await screen.findByRole('button', { name: 'Link copied' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(writeText).toHaveBeenCalledTimes(2);
  });

  it('prints the itinerary and records the analytics event', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const trackEvent = vi.spyOn(analyticsUtils, 'addAnalyticsEvent').mockImplementation(() => {});
    renderWithProviders(<ItineraryActions />);

    fireEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledOnce();
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'Print',
      name: null,
    });
  });
});
