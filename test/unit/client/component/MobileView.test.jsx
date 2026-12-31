import PropTypes from 'prop-types';
import { createRef } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import MobileView from '../../../../src/client/component/MobileView';
import MapContainer from '../../../../src/client/component/map/MapContainer';
import * as MapModule from '../../../../src/client/component/map/Map';
import { renderWithProviders } from '../../helpers/mock-providers';
import { mockContext } from '../../helpers/mock-context';

function MapPadding({ bottomPadding }) {
  return (
    <div role="region" aria-label="Map">
      <span data-testid="map-padding">{bottomPadding}</span>
    </div>
  );
}

MapPadding.propTypes = { bottomPadding: PropTypes.number };

describe('<MobileView />', () => {
  let scrollIntoViewDescriptor;
  let mapBottom;
  let sheetTop;
  let observers;

  beforeEach(() => {
    mapBottom = 800;
    sheetTop = 700;
    observers = [];
    vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapPadding);
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function ResizeObserverStub(notify) {
        const observer = { notify, observe: vi.fn(), disconnect: vi.fn() };
        observers.push(observer);
        return observer;
      }),
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds() {
      const rect = {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 320,
        bottom: 0,
        width: 320,
        height: 0,
        toJSON: () => ({}),
      };
      if (this.classList.contains('map')) {
        return { ...rect, y: 64, top: 64, bottom: mapBottom, height: mapBottom - 64 };
      }
      if (this.id === 'content-container') {
        return {
          ...rect,
          y: sheetTop,
          top: sheetTop,
          bottom: mapBottom,
          height: mapBottom - sheetTop,
        };
      }
      return rect;
    });
    scrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    if (scrollIntoViewDescriptor) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', scrollIntoViewDescriptor);
    } else {
      delete Element.prototype.scrollIntoView;
    }
  });

  it('resets the scrollable sheet on content changes', () => {
    const mobileRef = createRef();
    const map = <MapContainer />;
    const view = renderWithProviders(
      <MobileView ref={mobileRef} map={map} content={<span>Current leg</span>} />,
      { breakpoint: 'small' },
    );
    const drawer = screen.getByRole('main');

    act(() => mobileRef.current.setBottomSheet('bottom'));
    expect(drawer.scrollTop).toBe(20);

    view.rerender(<MobileView ref={mobileRef} map={map} content={<span>Next leg</span>} />);

    expect(drawer.scrollTop).toBe(Math.floor((window.innerHeight - 64) * 0.45));
  });

  it('keeps the shared itinerary sheet position on content changes', () => {
    const mobileRef = createRef();
    const map = <MapContainer />;
    const match = {
      ...mockContext.match,
      location: { ...mockContext.match.location, pathname: '/share' },
    };
    const view = renderWithProviders(
      <MobileView ref={mobileRef} map={map} content={<span>Current leg</span>} />,
      { breakpoint: 'small', match },
    );
    const drawer = screen.getByRole('main');

    act(() => mobileRef.current.setBottomSheet('bottom'));
    expect(drawer.scrollTop).toBe(20);

    view.rerender(<MobileView ref={mobileRef} map={map} content={<span>Next leg</span>} />);

    expect(drawer.scrollTop).toBe(20);
  });

  it.each([true, false])(
    'measures map overlap after viewport and sheet resizing, scrolling enabled=%s',
    enableBottomScroll => {
      renderWithProviders(
        <MobileView
          map={<MapContainer />}
          content={<span>Current leg</span>}
          enableBottomScroll={enableBottomScroll}
        />,
        { breakpoint: 'small' },
      );
      const padding = screen.getByTestId('map-padding');
      const map = padding.closest('.map');

      expect(padding.textContent).toBe('100');
      expect(map.style.getPropertyValue('--bottom-sheet-overlap')).toBe('100px');

      [
        { bottom: 1200, top: 1100, overlap: 100 },
        { bottom: 500, top: 400, overlap: 100 },
        { bottom: 500, top: 340, overlap: 160 },
        { bottom: 500, top: 540, overlap: 0 },
      ].forEach(({ bottom, top, overlap }) => {
        act(() => {
          mapBottom = bottom;
          sheetTop = top;
          observers.at(-1).notify();
        });

        expect(padding.textContent).toBe(String(overlap));
        expect(map.style.getPropertyValue('--bottom-sheet-overlap')).toBe(`${overlap}px`);
      });
    },
  );

  it('tracks the visible sheet boundary on drawer scroll, not nested content scroll', () => {
    renderWithProviders(<MobileView map={<MapContainer />} content={<span>Current leg</span>} />, {
      breakpoint: 'small',
    });

    sheetTop = 450;
    fireEvent.scroll(screen.getByRole('main'), { target: { scrollTop: 150 } });
    expect(screen.getByTestId('map-padding').textContent).toBe('350');

    sheetTop = 400;
    fireEvent.scroll(screen.getByText('Current leg'));
    expect(screen.getByTestId('map-padding').textContent).toBe('350');
  });

  it('keeps navigation stationary without snap-back and restores scrolling on exit', () => {
    const mobileRef = createRef();
    const map = <MapContainer />;
    const view = renderWithProviders(
      <MobileView ref={mobileRef} map={map} content={<span>Current leg</span>} />,
      { breakpoint: 'small' },
    );
    const drawer = screen.getByRole('main');

    act(() => mobileRef.current.setBottomSheet('bottom'));
    view.rerender(
      <MobileView
        ref={mobileRef}
        map={map}
        content={<span>Navigation active</span>}
        enableBottomScroll={false}
      />,
    );
    expect(drawer.classList.contains('drawer-container--stationary')).toBe(true);
    expect(drawer.querySelector('.drawer-padding')).toBeNull();
    expect(drawer.scrollTop).toBe(0);

    act(() => mobileRef.current.setBottomSheet('middle'));
    expect(drawer.scrollTop).toBe(0);
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();

    sheetTop = 640;
    fireEvent(window, new Event('resize'));
    expect(screen.getByTestId('map-padding').textContent).toBe('160');

    view.rerender(<MobileView ref={mobileRef} map={map} content={<span>Itinerary</span>} />);
    expect(drawer.classList.contains('drawer-container--stationary')).toBe(false);
    expect(drawer.querySelector('.drawer-padding')).not.toBeNull();
    expect(drawer.scrollTop).toBe(Math.floor((window.innerHeight - 64) * 0.45));

    view.unmount();
    observers.forEach(observer => expect(observer.disconnect).toHaveBeenCalledOnce());
  });
});
