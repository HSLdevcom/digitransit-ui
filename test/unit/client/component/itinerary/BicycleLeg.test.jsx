import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import BicycleLeg from '../../../../../src/client/component/itinerary/BicycleLeg';
import VehicleRentalLeg from '../../../../../src/client/component/itinerary/VehicleRentalLeg';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { RentalNetworkType } from '../../../../../src/shared/utils/vehicleRentalUtils';

const baseConfig = createTestConfig({
  defaultSettings: { walkSpeed: 1, bikeSpeed: 1 },
  defaultOptions: { walkSpeed: 1, bikeSpeed: 1 },
});

describe('<BicycleLeg />', () => {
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
});
