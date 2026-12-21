import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { ReactRelayContext } from 'react-relay';
import ShareItineraryButton from '../../../../../src/client/component/itinerary/ShareItineraryButton';
import ItineraryActions from '../../../../../src/client/component/itinerary/ItineraryActions';
import * as sharedReader from '../../../../../src/client/component/itinerary/readSharedItinerary';
import * as sharedItineraryApi from '../../../../../src/client/data/sharedItineraryApi';
import * as sharedItinerary from '../../../../../src/shared/utils/sharedItinerary';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockMatch, mockRouter } from '../../../helpers/mock-router';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const itineraryRef = { __id: 'selected-itinerary', __fragments: {} };
const relayEnvironment = { lookup: vi.fn() };
const id = '123e4567-e89b-42d3-a456-426614174000';
const match = {
  ...mockMatch,
  params: { from: 'Origin::60.17,24.94', to: 'Destination::60.18,24.95' },
  location: {
    ...mockMatch.location,
    search: '?time=1767254400',
    query: {
      time: '1767254400',
      arriveBy: 'true',
      intermediatePlaces: ['Stop**HSL:1234::60.175,24.945'],
    },
  },
};

function renderButton(customMatch = match, breakpoint = 'large') {
  return renderWithProviders(
    <ReactRelayContext.Provider value={{ environment: relayEnvironment, variables: {} }}>
      <ItineraryActions
        renderShareAction={onManualCopyLinkChange => (
          <ShareItineraryButton
            itineraryRef={itineraryRef}
            plan={{ searchDateTime: '2026-01-01T10:00:00+02:00' }}
            onManualCopyLinkChange={onManualCopyLinkChange}
          />
        )}
      />
    </ReactRelayContext.Provider>,
    { match: customMatch, router: { ...mockRouter, createHref: () => '/en/share' }, breakpoint },
  );
}

function stubClipboardWrite(write = vi.fn().mockResolvedValue()) {
  class TestClipboardItem {
    constructor(items) {
      this.items = items;
    }
  }
  vi.stubGlobal('ClipboardItem', TestClipboardItem);
  vi.stubGlobal('navigator', { clipboard: { write } });
  return write;
}

function stubMobileShare(share) {
  vi.stubGlobal('navigator', { share, canShare: vi.fn().mockReturnValue(true) });
  return share;
}

describe('itinerary sharing controls', () => {
  let reader;
  let createShare;

  beforeEach(() => {
    reader = vi.spyOn(sharedReader, 'default');
    createShare = vi.spyOn(sharedItineraryApi, 'createSharedItinerary');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('copies an existing shared URL without Relay or creating another record', async () => {
    const validate = vi.spyOn(sharedItinerary, 'validateSharedItinerarySnapshot');
    const shareUrl = new URL(`/en/share?journey=${id}`, window.location.origin).href;
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderWithProviders(
      <ReactRelayContext.Provider value={null}>
        <ItineraryActions
          renderShareAction={onManualCopyLinkChange => (
            <ShareItineraryButton
              shareUrl={shareUrl}
              onManualCopyLinkChange={onManualCopyLinkChange}
            />
          )}
        />
      </ReactRelayContext.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await screen.findByRole('button', { name: 'Link copied' });

    expect(writeText).toHaveBeenCalledExactlyOnceWith(shareUrl);
    expect(reader).not.toHaveBeenCalled();
    expect(createShare).not.toHaveBeenCalled();
    expect(validate).not.toHaveBeenCalled();
  });

  it('opens the mobile share sheet synchronously for an existing shared URL', async () => {
    const shareUrl = new URL(`/en/share?journey=${id}`, window.location.origin).href;
    let resolveShare;
    const share = stubMobileShare(
      vi.fn(
        () =>
          new Promise(resolve => {
            resolveShare = resolve;
          }),
      ),
    );
    renderWithProviders(
      <ReactRelayContext.Provider value={null}>
        <ItineraryActions
          renderShareAction={onManualCopyLinkChange => (
            <ShareItineraryButton
              shareUrl={shareUrl}
              onManualCopyLinkChange={onManualCopyLinkChange}
            />
          )}
        />
      </ReactRelayContext.Provider>,
      { breakpoint: 'small' },
    );

    const button = screen.getByRole('button', { name: 'Share journey' });
    const status = screen.getByRole('status');
    button.focus();
    fireEvent.click(button);
    expect(share).toHaveBeenCalledExactlyOnceWith({ url: shareUrl });
    expect(status.textContent).toBe('');
    await act(async () => resolveShare());
    expect(screen.getByRole('button', { name: 'Journey shared' })).toBe(button);
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Journey shared');
    expect(status.className).toBe('sr-only');
    expect(document.activeElement).toBe(button);

    expect(reader).not.toHaveBeenCalled();
    expect(createShare).not.toHaveBeenCalled();
  });

  it('creates a link and announces native sharing on mobile', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    const share = stubMobileShare(vi.fn().mockResolvedValue());
    renderButton(match, 'small');

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await screen.findByRole('button', { name: 'Journey shared' });
    expect(screen.getByRole('status').textContent).toBe('Journey shared');
    expect(share).toHaveBeenCalledExactlyOnceWith({
      url: new URL(`/en/share?journey=${id}`, window.location.origin).href,
    });
    expect(createShare).toHaveBeenCalledOnce();
  });

  it.each(['unsupported', 'cannot share', 'canShare throws'])(
    'announces clipboard delivery on mobile when native sharing is %s',
    async scenario => {
      reader.mockReturnValue({ ok: true, value: createSnapshot() });
      createShare.mockResolvedValue({ id });
      const share = vi.fn();
      const canShare = vi.fn(() => {
        if (scenario === 'canShare throws') {
          throw new Error('unsupported');
        }
        return false;
      });
      const writeText = vi.fn().mockResolvedValue();
      vi.stubGlobal('ClipboardItem', undefined);
      vi.stubGlobal('navigator', {
        ...(scenario === 'unsupported' ? {} : { share, canShare }),
        clipboard: { writeText },
      });
      renderButton(match, 'small');

      fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
      await screen.findByRole('button', { name: 'Link copied' });
      expect(screen.getByRole('status').textContent).toBe('Link copied');
      expect(writeText).toHaveBeenCalledOnce();
      expect(share).not.toHaveBeenCalled();
      expect(createShare).toHaveBeenCalledOnce();
    },
  );

  it('does not announce native sharing after the selected URL changes', async () => {
    let resolveShare;
    stubMobileShare(
      vi.fn(
        () =>
          new Promise(resolve => {
            resolveShare = resolve;
          }),
      ),
    );
    const renderActions = url => (
      <ItineraryActions
        renderShareAction={onManualCopyLinkChange => (
          <ShareItineraryButton shareUrl={url} onManualCopyLinkChange={onManualCopyLinkChange} />
        )}
      />
    );
    const { rerender } = renderWithProviders(renderActions('https://example.com/first'), {
      breakpoint: 'small',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    rerender(renderActions('https://example.com/second'));
    await act(async () => resolveShare());

    expect(screen.getByRole('button', { name: 'Share journey' })).not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
    expect(screen.queryByRole('button', { name: 'Journey shared' })).toBeNull();
  });

  it('creates once, starts clipboard delivery before creation resolves, and reuses the URL', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    let resolveShare;
    createShare.mockReturnValue(
      new Promise(resolve => {
        resolveShare = resolve;
      }),
    );
    const write = stubClipboardWrite();
    renderButton();
    const button = screen.getByRole('button', { name: 'Share journey' });

    button.focus();
    fireEvent.click(button);
    expect(write).toHaveBeenCalledOnce();
    expect(createShare).toHaveBeenCalledExactlyOnceWith(
      expect.any(Object),
      expect.objectContaining({ timeZone: 'Europe/Helsinki', signal: expect.any(AbortSignal) }),
    );
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(button);

    await act(async () => resolveShare({ id }));
    const [clipboardItem] = write.mock.calls[0][0];
    const clipboardBlob = await clipboardItem.items['text/plain'];
    const clipboardText = await new Promise((resolve, reject) => {
      const fileReader = new FileReader();
      fileReader.onload = () => resolve(fileReader.result);
      fileReader.onerror = () => reject(fileReader.error);
      fileReader.readAsText(clipboardBlob);
    });
    expect(clipboardText).toBe(new URL(`/en/share?journey=${id}`, window.location.origin).href);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Link copied'));
    expect(screen.getByRole('button', { name: 'Link copied' })).toBe(button);
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    expect(createShare).toHaveBeenCalledOnce();
  });

  it('falls back to writeText when ClipboardItem is unavailable', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0][0]).toContain(id);
    expect(screen.getByRole('status').textContent).toBe('Link copied');
  });

  it('shares on mobile and treats cancellation as idle', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    const abortError = new Error('share cancelled');
    abortError.name = 'AbortError';
    const share = stubMobileShare(vi.fn().mockRejectedValue(abortError));
    renderButton(match, 'small');
    const button = screen.getByRole('button', { name: 'Share journey' });

    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledWith({ url: expect.stringContaining(id) }));
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(screen.getByRole('status').textContent).toBe('');
    expect(screen.queryByRole('button', { name: 'Link copied' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Journey shared' })).toBeNull();
  });

  it('reuses the URL after activation expires and retries the share sheet on the next tap', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    const activationError = new Error('activation expired');
    activationError.name = 'NotAllowedError';
    const share = stubMobileShare(
      vi.fn().mockRejectedValueOnce(activationError).mockResolvedValue(),
    );
    renderButton(match, 'medium');
    const button = screen.getByRole('button', { name: 'Share journey' });

    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Link ready. Select Share journey again.',
      ),
    );
    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
    await screen.findByRole('button', { name: 'Journey shared' });
    expect(screen.getByRole('status').textContent).toBe('Journey shared');
    expect(share.mock.calls[0][0]).toEqual(share.mock.calls[1][0]);
    expect(createShare).toHaveBeenCalledOnce();
  });

  it('ignores repeated clicks while creating', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    let resolveShare;
    createShare.mockReturnValue(
      new Promise(resolve => {
        resolveShare = resolve;
      }),
    );
    stubClipboardWrite();
    renderButton();
    const button = screen.getByRole('button', { name: 'Share journey' });

    fireEvent.click(button);
    fireEvent.click(button);
    expect(createShare).toHaveBeenCalledOnce();
    await act(async () => resolveShare({ id }));
  });

  it('blocks another click until clipboard delivery finishes', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    let finishWrite;
    const writeText = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishWrite = resolve;
          }),
      )
      .mockResolvedValue();
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderButton();
    const button = screen.getByRole('button', { name: 'Share journey' });

    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledOnce();
    expect(createShare).toHaveBeenCalledOnce();
    await act(async () => finishWrite());
    await screen.findByRole('button', { name: 'Link copied' });
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(createShare).toHaveBeenCalledOnce();
  });

  it.each(['finish', 'unmount'])(
    'ignores an old response and lets the new request %s',
    async outcome => {
      reader.mockReturnValue({ ok: true, value: createSnapshot() });
      const resolveShares = [];
      createShare.mockImplementation(
        () =>
          new Promise(resolve => {
            resolveShares.push(resolve);
          }),
      );
      const writeText = vi.fn().mockResolvedValue();
      vi.stubGlobal('ClipboardItem', undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      const nextRef = { __id: 'next-itinerary', __fragments: {} };
      const renderSelection = ref => (
        <ReactRelayContext.Provider value={{ environment: relayEnvironment, variables: {} }}>
          <ItineraryActions
            renderShareAction={onManualCopyLinkChange => (
              <ShareItineraryButton
                itineraryRef={ref}
                plan={{ searchDateTime: '2026-01-01T10:00:00+02:00' }}
                onManualCopyLinkChange={onManualCopyLinkChange}
              />
            )}
          />
        </ReactRelayContext.Provider>
      );
      const { rerender, unmount } = renderWithProviders(renderSelection(itineraryRef), {
        match,
        router: { ...mockRouter, createHref: () => '/en/share' },
        breakpoint: 'large',
      });

      fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
      const firstSignal = createShare.mock.calls[0][1].signal;
      rerender(renderSelection(nextRef));
      expect(firstSignal.aborted).toBe(true);

      const nextButton = screen.getByRole('button', { name: 'Share journey' });
      fireEvent.click(nextButton);
      expect(createShare).toHaveBeenCalledTimes(2);
      const secondSignal = createShare.mock.calls[1][1].signal;
      expect(reader).toHaveBeenLastCalledWith(relayEnvironment, nextRef, expect.any(Object));
      await act(async () => resolveShares[0]({ id }));
      expect(screen.getByRole('status').textContent).toBe('');
      expect(nextButton.getAttribute('aria-disabled')).toBe('true');
      expect(writeText).not.toHaveBeenCalled();

      const nextId = '123e4567-e89b-42d3-a456-426614174001';
      if (outcome === 'unmount') {
        expect(secondSignal.aborted).toBe(false);
        unmount();
        expect(secondSignal.aborted).toBe(true);
        await act(async () => resolveShares[1]({ id: nextId }));
        expect(writeText).not.toHaveBeenCalled();
        return;
      }
      await act(async () => resolveShares[1]({ id: nextId }));
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Link copied'));
      expect(writeText).toHaveBeenCalledExactlyOnceWith(
        new URL(`/en/share?journey=${nextId}`, window.location.origin).href,
      );
    },
  );

  it('keeps a manually selectable link and moves focus to it when delivery fails', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    stubClipboardWrite(vi.fn().mockRejectedValue(new Error('permission denied')));
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    const input = await screen.findByRole('textbox', { name: 'Shared itinerary link' });
    expect(input.value).toContain(id);
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole('status').textContent).toBe('Copy the link manually.');
  });

  it('handles clipboard rejection while creation is still pending', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    let resolveShare;
    createShare.mockReturnValue(
      new Promise(resolve => {
        resolveShare = resolve;
      }),
    );
    stubClipboardWrite(vi.fn().mockRejectedValue(new Error('permission denied')));
    renderButton();
    const button = screen.getByRole('button', { name: 'Share journey' });

    await act(async () => {
      fireEvent.click(button);
    });
    expect(button.getAttribute('aria-disabled')).toBe('true');

    await act(async () => resolveShare({ id }));
    expect(screen.getByRole('textbox', { name: 'Shared itinerary link' }).value).toContain(id);
    expect(screen.getByRole('status').textContent).toBe('Copy the link manually.');
  });

  it('keeps the status region and button mounted as their state changes', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    stubClipboardWrite();
    renderButton();
    const status = screen.getByRole('status');
    const button = screen.getByRole('button', { name: 'Share journey' });
    expect(status.textContent).toBe('');

    fireEvent.click(button);
    expect(screen.getByRole('status')).toBe(status);
    await waitFor(() => expect(status.textContent).toBe('Link copied'));
    expect(screen.getByRole('button', { name: 'Link copied' })).toBe(button);
    expect(status.className).toBe('sr-only');
  });

  it('aborts pending creation on unmount', () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockReturnValue(new Promise(() => {}));
    stubClipboardWrite();
    const { unmount } = renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    const { signal } = createShare.mock.calls[0][1];
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('uses the plan time and reports invalid snapshots', async () => {
    reader.mockReturnValue({ ok: false, error: 'invalid_snapshot' });
    stubClipboardWrite();
    renderButton({ ...match, location: { ...match.location, query: {} } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    });
    expect(reader).toHaveBeenCalledWith(
      relayEnvironment,
      itineraryRef,
      expect.objectContaining({
        dateTime: '2026-01-01T10:00:00.000+02:00',
        arriveBy: false,
        via: [],
      }),
    );
    expect(screen.getByRole('status').textContent).toBe('This itinerary cannot be shared.');
    expect(createShare).not.toHaveBeenCalled();
  });

  it.each([
    ['invalid_snapshot', 'This itinerary cannot be shared.'],
    ['payload_too_large', 'This itinerary is too large to share.'],
  ])('reports local %s errors without offering manual copy', async (code, message) => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockRejectedValue(new sharedItineraryApi.SharedItineraryApiError(code));
    stubClipboardWrite(vi.fn(items => items[0].items['text/plain'].then(() => {})));
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(message));
    expect(screen.queryByText('Copy the link manually.')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Shared itinerary link' })).toBeNull();
  });

  it('reports service failures without retrying automatically', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockRejectedValue({ status: 503 });
    stubClipboardWrite(vi.fn(items => items[0].items['text/plain'].then(() => {})));
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Share journey' }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'The shared itinerary service is temporarily unavailable.',
      ),
    );
    expect(createShare).toHaveBeenCalledOnce();
  });

  it.each([
    ['service failure', 'The shared itinerary service is temporarily unavailable.'],
    ['invalid snapshot', 'This itinerary cannot be shared.'],
  ])('retries explicitly after %s', async (scenario, message) => {
    if (scenario === 'invalid snapshot') {
      reader
        .mockReturnValueOnce({ ok: false, error: 'invalid_snapshot' })
        .mockReturnValueOnce({ ok: true, value: createSnapshot() });
      createShare.mockResolvedValue({ id });
    } else {
      reader.mockReturnValue({ ok: true, value: createSnapshot() });
      createShare.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ id });
    }
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderButton();
    const button = screen.getByRole('button', { name: 'Share journey' });

    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(message));
    expect(createShare).toHaveBeenCalledTimes(scenario === 'invalid snapshot' ? 0 : 1);
    expect(writeText).not.toHaveBeenCalled();
    fireEvent.click(button);
    await screen.findByRole('button', { name: 'Link copied' });
    expect(reader).toHaveBeenCalledTimes(2);
    expect(createShare).toHaveBeenCalledTimes(scenario === 'invalid snapshot' ? 1 : 2);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      new URL(`/en/share?journey=${id}`, window.location.origin).href,
    );
  });
});
