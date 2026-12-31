import PropTypes from 'prop-types';
import { act, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';
import { usePositionActions } from '../../../../../src/client/hooks/PositionContext';
import {
  default as MapWithTracking,
  getForcedLayersFromMapLayerOptions,
} from '../../../../../src/client/component/map/MapWithTracking';
import Map from '../../../../../src/client/component/map/Map';
import * as VectorTileLayerModule from '../../../../../src/client/component/map/tile-layer/VectorTileLayerContainer';

const defaultProps = {
  lat: 60,
  lon: 25,
  zoom: 12,
  leafletObjs: [],
  mapLayers: { stop: {}, terminal: {} },
  lang: 'fi',
};

function DenyLocationButton({ children }) {
  const { showGeolocationDeniedMessage } = usePositionActions();
  return (
    <>
      <button type="button" onClick={showGeolocationDeniedMessage}>
        deny location
      </button>
      {children}
    </>
  );
}
DenyLocationButton.propTypes = { children: PropTypes.node };

describe('<MapWithTracking />', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;

  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = () => ({});
  });

  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it('should render', () => {
    const { container } = renderWithProviders(<MapWithTracking {...defaultProps} />, {
      config: {
        ...mockContext.config,
        realTime: {},
        vehicles: false,
        feedIds: [],
        map: { ...mockContext.config.map, showZoomControl: true },
        stopsMinZoom: 12,
      },
    });
    expect(container.innerHTML).not.toBe('');
  });

  it('should return selected values for locked map layers', () => {
    expect(
      getForcedLayersFromMapLayerOptions({
        vehicles: { isLocked: true, isSelected: false },
        stop: {
          bus: { isLocked: true, isSelected: true },
          tram: { isLocked: false, isSelected: false },
        },
      }),
    ).toEqual({ vehicles: false, stop: { bus: true } });
  });

  it('should show that tracking is off by default', () => {
    const { getByRole } = renderWithProviders(
      <MapWithTracking {...defaultProps} mapTracking={false} />,
      {
        config: {
          ...mockContext.config,
          map: { ...mockContext.config.map, showLayerSelector: false },
        },
      },
    );

    expect(getByRole('button', { name: 'tracking off' })).not.to.equal(null);
  });

  it('should show that tracking is on when enabled', () => {
    const { getByRole } = renderWithProviders(<MapWithTracking {...defaultProps} mapTracking />, {
      config: {
        ...mockContext.config,
        map: { ...mockContext.config.map, showLayerSelector: false },
      },
    });

    expect(getByRole('button', { name: 'tracking on' })).not.to.equal(null);
  });

  it('should show a failed location label when locationing fails', async () => {
    const { getByRole, findByRole } = renderWithProviders(
      <DenyLocationButton>
        <MapWithTracking {...defaultProps} />
      </DenyLocationButton>,
      {
        config: {
          ...mockContext.config,
          map: { ...mockContext.config.map, showLayerSelector: false },
        },
      },
    );

    fireEvent.click(getByRole('button', { name: 'deny location' }));
    expect(await findByRole('button', { name: 'tracking failed' })).not.to.equal(null);
  });

  describe('bottom-sheet map resizing', () => {
    let height;
    let notifyResize;
    let disconnect;
    let leafletMap;

    beforeEach(() => {
      height = 1200;
      disconnect = vi.fn();
      vi.spyOn(VectorTileLayerModule, 'default', 'get').mockReturnValue(() => null);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function width() {
        return this.classList.contains('leaflet-container') ? 400 : 0;
      });
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function size() {
        return this.classList.contains('leaflet-container') ? height : 0;
      });
      vi.stubGlobal(
        'ResizeObserver',
        vi.fn(function ResizeObserverStub(notify) {
          notifyResize = notify;
          return { observe: vi.fn(), disconnect };
        }),
      );
    });

    const setMapRef = ref => {
      if (ref) {
        leafletMap = ref.leafletElement;
      }
    };

    it.each([
      {
        name: 'itinerary bounds',
        focus: {
          bounds: [
            [60.17, 24.94],
            [60.2, 25],
          ],
        },
        points: [
          [60.17, 24.94],
          [60.2, 25],
        ],
      },
      {
        name: 'point focus',
        focus: { lat: 60.17, lon: 24.94, zoom: 17 },
        points: [[60.17, 24.94]],
      },
    ])('keeps $name visible when the map shrinks and grows', ({ focus, points }) => {
      const onResize = vi.fn();
      const view = renderWithProviders(
        <Map
          {...defaultProps}
          {...focus}
          breakpoint="small"
          bottomPadding={80}
          leafletMapRef={setMapRef}
          leafletEvents={{ onResize }}
          showPositionMarker={false}
          animate={false}
        />,
        { breakpoint: 'small' },
      );

      [400, 1200].forEach(nextHeight => {
        act(() => {
          height = nextHeight;
          notifyResize();
        });

        points.forEach(point => {
          const pixel = leafletMap.latLngToContainerPoint(point);
          expect(pixel.x).toBeGreaterThanOrEqual(0);
          expect(pixel.x).toBeLessThanOrEqual(400);
          expect(pixel.y).toBeGreaterThanOrEqual(100);
          expect(pixel.y).toBeLessThanOrEqual(height - 80);
        });
      });
      expect(onResize).toHaveBeenCalledTimes(2);

      view.unmount();
      expect(disconnect).toHaveBeenCalledOnce();
    });

    it('preserves the view on sheet scroll and uses the latest overlap on focus and resize', () => {
      height = 600;
      const mapProps = {
        ...defaultProps,
        lat: 60.17,
        lon: 24.94,
        zoom: 17,
        breakpoint: 'small',
        leafletMapRef: setMapRef,
        showPositionMarker: false,
        animate: false,
      };
      const view = renderWithProviders(<Map {...mapProps} bottomPadding={80} />, {
        breakpoint: 'small',
      });
      act(() => leafletMap.panBy([30, 30], { animate: false }));
      const before = leafletMap.getCenter();
      const beforeZoom = leafletMap.getZoom();

      view.rerender(<Map {...mapProps} bottomPadding={240} />);

      expect(leafletMap.getCenter().equals(before)).toBe(true);
      expect(leafletMap.getZoom()).toBe(beforeZoom);

      view.rerender(<Map {...mapProps} lat={60.18} lon={24.95} bottomPadding={240} />);

      const focused = leafletMap.latLngToContainerPoint([60.18, 24.95]);
      expect(focused.y).toBeGreaterThanOrEqual(179);
      expect(focused.y).toBeLessThanOrEqual(181);

      act(() => {
        height = 400;
        notifyResize();
      });

      const resized = leafletMap.latLngToContainerPoint([60.18, 24.95]);
      expect(resized.y).toBeGreaterThanOrEqual(129);
      expect(resized.y).toBeLessThanOrEqual(131);
    });
  });
});
