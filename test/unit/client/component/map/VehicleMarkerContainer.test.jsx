import { useLayoutEffect } from 'react';
import { render } from '@testing-library/react';

import { LeafletProvider } from 'react-leaflet/es/context';

import { renderWithProviders } from '../../../helpers/mock-providers';
import VehicleMarkerContainer, {
  getVehicleIcon,
} from '../../../../../src/client/component/map/VehicleMarkerContainer';
import { mockContext } from '../../../helpers/mock-context';
import { useRealTimeInformation } from '../../../../../src/client/hooks/RealTimeInformationContext';

const defaultProps = {
  direction: 0,
  pattern: 'tampere:2:0:02',
  headsign: 'Pyynikintori',
  tripStart: undefined,
  mode: undefined,
};

let visibleProbe;
function VisibleProbe() {
  visibleProbe = useRealTimeInformation().vehicles;
  return null;
}

const vehicles = {
  tampereBus: {
    direction: 0,
    heading: 180,
    headsign: 'Pyynikintori',
    id: 'tampereBus',
    lat: 61.50639,
    long: 23.77416,
    mode: 'bus',
    next_stop: undefined,
    operationDay: '20190322',
    route: 'tampere:2',
    timestamp: 1553260781,
    tripStartTime: '1514',
  },
};

describe('<VehicleMarkerContainer />', () => {
  describe('VehicleMarkerContainer', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should render', () => {
      const addLayer = vi.fn();
      renderWithProviders(
        <LeafletProvider value={{ layerContainer: { addLayer, removeLayer: () => {} } }}>
          <VehicleMarkerContainer {...defaultProps} />
        </LeafletProvider>,
        { config: { ...mockContext.config, realTime: { tampere: {} } }, vehicles },
      );
      expect(addLayer.mock.calls.length).toBe(1);
    });

    it.each([
      [0, 1],
      [1, 0],
      [undefined, 0],
      [undefined, 1],
    ])(
      'filters vehicles for direction prop %s and topic direction %i',
      (direction, topicDirection) => {
        const addLayer = vi.fn();
        renderWithProviders(
          <LeafletProvider value={{ layerContainer: { addLayer, removeLayer: () => {} } }}>
            <VisibleProbe />
            <VehicleMarkerContainer
              {...defaultProps}
              direction={direction}
              topics={[{ route: '2', direction: topicDirection }]}
            />
          </LeafletProvider>,
          {
            config: { ...mockContext.config, realTime: { tampere: {} } },
            vehicles: {
              ...vehicles,
              reverseBus: { ...vehicles.tampereBus, id: 'reverseBus', direction: 1 },
            },
          },
        );

        expect(addLayer).toHaveBeenCalledTimes(1);
        expect(visibleProbe).toEqual([
          expect.objectContaining({
            id: (direction ?? topicDirection) === 0 ? 'tampereBus' : 'reverseBus',
          }),
        ]);
      },
    );
    it('shows only the vehicle of the topic trip when the route has several trips', () => {
      const addLayer = vi.fn();
      renderWithProviders(
        <LeafletProvider value={{ layerContainer: { addLayer, removeLayer: () => {} } }}>
          <VisibleProbe />
          <VehicleMarkerContainer
            direction={undefined}
            topics={[{ route: '2', direction: 0, tripStartTime: '15:14' }]}
          />
        </LeafletProvider>,
        {
          config: { ...mockContext.config, realTime: { tampere: {} } },
          vehicles: {
            ...vehicles,
            otherTrip: { ...vehicles.tampereBus, id: 'otherTrip', tripStartTime: '1544' },
          },
        },
      );

      expect(addLayer).toHaveBeenCalledTimes(1);
      expect(visibleProbe).toEqual([expect.objectContaining({ id: 'tampereBus' })]);
    });

    it('keeps the filter set by the view when it has no filter props', () => {
      function ViewFilter() {
        const { actions } = useRealTimeInformation();
        useLayoutEffect(() => {
          actions.setFilter({ direction: 1 });
        }, []);
        return null;
      }
      renderWithProviders(
        <LeafletProvider value={{ layerContainer: { addLayer: vi.fn(), removeLayer: () => {} } }}>
          <ViewFilter />
          <VisibleProbe />
          <VehicleMarkerContainer />
        </LeafletProvider>,
        {
          config: { ...mockContext.config, realTime: { tampere: {} } },
          vehicles: {
            ...vehicles,
            reverseBus: { ...vehicles.tampereBus, id: 'reverseBus', direction: 1 },
          },
        },
      );

      expect(visibleProbe).toEqual([expect.objectContaining({ id: 'reverseBus' })]);
    });
  });

  describe('getVehicleIcon', () => {
    describe('modeless icon', () => {
      it('should use a small icon when useLargeIcon is false', () => {
        const icon = getVehicleIcon(null, 180, '32', undefined, false);
        const { container } = render(icon.element);
        expect(container.querySelector('use').getAttribute('xlink:href')).toBe(
          '#icon_all-vehicles-small',
        );
        expect(icon.className).toContain('bus');
      });

      it('should use a large icon when useLargeIcon is true', () => {
        const icon = getVehicleIcon('bus', 180, '32', undefined, true);
        const { container } = render(icon.element);
        expect(container.querySelector('use').getAttribute('xlink:href')).toBe(
          '#icon_vehicle-live-marker',
        );
        expect(icon.className).toContain('bus');
      });
    });
  });
});
