import { fireEvent } from '@testing-library/react';
import Link from 'found/Link';
import { ReactRelayContext } from 'react-relay';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import { mockRelayEnvironment, relayMock } from '../../../helpers/mock-relay';
import BicycleLeg from '../../../../../src/client/component/itinerary/BicycleLeg';
import VehicleRentalLeg from '../../../../../src/client/component/itinerary/VehicleRentalLeg';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { RentalNetworkType } from '../../../../../src/shared/utils/vehicleRentalUtils';

const baseConfig = createTestConfig({
  defaultSettings: { walkSpeed: 1, bikeSpeed: 1 },
  defaultOptions: { walkSpeed: 1, bikeSpeed: 1 },
});

describe('<BicycleLeg />', () => {
  it('encodes rental station identifiers in link paths', () => {
    const link = vi.spyOn(Link, 'render');
    const station = { stationId: '../other?query=1', rentalNetwork: { networkId: 'foobar' } };
    const config = {
      ...baseConfig,
      vehicleRental: { networks: { foobar: { type: RentalNetworkType.CityBike } } },
    };
    renderWithProviders(
      <ItineraryLiveDataProvider live={false}>
        <VehicleRentalLeg stationName="Station" vehicleRentalStation={station} />
      </ItineraryLiveDataProvider>,
      { config },
    );

    expect(link.mock.calls.map(([props]) => props.to)).toEqual([
      '/pyoraasemat/..%2Fother%3Fquery%3D1',
      '/pyoraasemat/..%2Fother%3Fquery%3D1',
    ]);
  });

  it.each(['.', '..'])('renders a rental station without links for id %s', id => {
    const link = vi.spyOn(Link, 'render');
    const station = { stationId: id, rentalNetwork: { networkId: 'foobar' } };
    const config = {
      ...baseConfig,
      vehicleRental: { networks: { foobar: { type: RentalNetworkType.CityBike } } },
    };
    const { getByText } = renderWithProviders(
      <ItineraryLiveDataProvider live={false}>
        <VehicleRentalLeg stationName="Station" vehicleRentalStation={station} />
      </ItineraryLiveDataProvider>,
      { config },
    );

    expect(getByText('Station')).not.toBeNull();
    expect(link).not.toHaveBeenCalled();
  });

  it.each([
    [true, null],
    [false, null],
    [false, { environment: mockRelayEnvironment }],
  ])('does not query nearby scooters with live=%s and Relay context %s', (live, relayContext) => {
    const config = {
      ...baseConfig,
      vehicleRental: {
        networks: { scooter: { type: RentalNetworkType.Scooter, name: { en: 'Scooter' } } },
      },
    };
    const leg = {
      mode: 'SCOOTER',
      rentedBike: true,
      distance: 100,
      duration: 60,
      start: { scheduledTime: '2026-01-01T10:00:00+02:00' },
      from: {
        name: 'Origin',
        lat: 60.17,
        lon: 24.94,
        rentalVehicle: { rentalNetwork: { networkId: 'scooter' } },
      },
      to: { name: 'Destination' },
    };

    renderWithProviders(
      <ReactRelayContext.Provider value={relayContext}>
        <ItineraryLiveDataProvider live={live}>
          <BicycleLeg
            leg={leg}
            index={0}
            focusAction={() => {}}
            focusToLeg={() => {}}
            openSettings={() => {}}
          />
        </ItineraryLiveDataProvider>
      </ReactRelayContext.Provider>,
      { config },
    );

    expect(relayMock.fetchCalls).toHaveLength(0);
  });

  it('hides scooter actions when live data is disabled', () => {
    const vehicle = {
      vehicleId: '1',
      rentalNetwork: { networkId: 'scooter', url: 'https://scooter.example.com' },
    };
    const nearestScooters = [{ node: { place: vehicle } }];
    const config = {
      ...baseConfig,
      vehicleRental: {
        networks: { scooter: { type: RentalNetworkType.Scooter, name: { en: 'Scooter' } } },
      },
    };
    const { container, rerender } = renderWithProviders(
      <ItineraryLiveDataProvider live>
        <VehicleRentalLeg isScooter rentalVehicle={vehicle} nearestScooters={nearestScooters} />
      </ItineraryLiveDataProvider>,
      { config },
    );
    expect(container.querySelectorAll('.rental-vehicle-link')).toHaveLength(4);

    rerender(
      <ItineraryLiveDataProvider live={false}>
        <VehicleRentalLeg isScooter rentalVehicle={vehicle} nearestScooters={nearestScooters} />
      </ItineraryLiveDataProvider>,
    );
    expect(container.querySelectorAll('.rental-vehicle-link')).toHaveLength(0);
  });

  it('shows station availability only when the caller provides it', () => {
    const station = {
      stationId: 'network:123',
      rentalNetwork: { networkId: 'foobar' },
      availableVehicles: { total: 4 },
    };
    const config = {
      ...baseConfig,
      vehicleRental: {
        networks: { foobar: { type: RentalNetworkType.CityBike } },
        capacity: 'Bikes on station',
        fewAvailableCount: 2,
      },
    };
    const { container, rerender } = renderWithProviders(
      <ItineraryLiveDataProvider live={false}>
        <VehicleRentalLeg stationName="Station" vehicleRentalStation={station} />
      </ItineraryLiveDataProvider>,
      { config },
    );
    expect(container.querySelector('.badge-text')?.textContent).toBe('4');

    rerender(
      <ItineraryLiveDataProvider live={false}>
        <VehicleRentalLeg
          stationName="Station"
          vehicleRentalStation={{ ...station, availableVehicles: undefined }}
        />
      </ItineraryLiveDataProvider>,
    );
    expect(container.querySelector('.badge-text')).toBeNull();
  });

  it('should guide the user to rent a citybike', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'BICYCLE',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.CityBike } } },
      },
    });
    expect(container.textContent).toContain('Fetch a city bike:');
    expect(container.textContent).toContain('Hertanmäenkatu');
  });

  it('should guide the user to rent a scooter', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'BICYCLE',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.Scooter } } },
      },
    });
    expect(container.textContent).toContain('Use an app to unlock the electric scooter');
  });

  it('should guide the user to ride a bike', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'BICYCLE',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.CityBike } } },
      },
    });
    expect(container.textContent).toContain('Cycle');
  });

  it('should guide the user to ride a scooter', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'BICYCLE',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.Scooter } } },
      },
    });
    expect(container.textContent).toContain('Travel by scooter');
  });

  it('should guide the user to walk a bike', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'WALK',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.CityBike } } },
      },
    });
    expect(container.textContent).toContain('Walk your bike');
  });

  it('should guide the user to walk a scooter', () => {
    const props = {
      focusAction: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 0,
        duration: 0,
        mode: 'WALK',
        rentedBike: true,
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: {
          name: 'Hertanmäenkatu',
          vehicleRentalStation: {
            vehiclesAvailable: 0,
            availableVehicles: { total: 0 },
            rentalNetwork: { networkId: 'foobar' },
          },
        },
        to: { name: 'Testipaikka' },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, {
      config: {
        ...baseConfig,
        vehicleRental: { networks: { foobar: { type: RentalNetworkType.Scooter } } },
      },
    });
    expect(container.textContent).toContain('Walk your kick scooter');
  });

  it('should focus the end of the leg from the note about walking the bike to transit', () => {
    const focusAction = vi.fn();
    const focusEnd = vi.fn();
    const props = {
      focusAction,
      focusEnd,
      focusToLeg: () => {},
      openSettings: () => {},
      index: 1,
      leg: {
        distance: 1000,
        duration: 300,
        mode: 'BICYCLE',
        start: { scheduledTime: new Date().toISOString() },
        end: { scheduledTime: new Date().toISOString() },
        from: { name: 'Lähtö' },
        to: { name: 'Asema', stop: { vehicleMode: 'RAIL' } },
      },
      bicycleWalkLeg: {
        boarding: true,
        duration: 0,
        mode: 'BICYCLE_WALK',
        from: { name: 'Lähtö' },
        to: { name: 'Asema', stop: { vehicleMode: 'RAIL' } },
      },
    };
    const { container } = renderWithProviders(<BicycleLeg {...props} />, { config: baseConfig });
    const buttons = container.querySelectorAll('.itinerary-map-action');
    fireEvent.click(buttons[buttons.length - 1]);
    expect(focusEnd).toHaveBeenCalledTimes(1);
    expect(focusAction).not.toHaveBeenCalled();
  });
});
