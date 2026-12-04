import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import BicycleLeg from '../../../../../src/client/component/itinerary/BicycleLeg';
import { RentalNetworkType } from '../../../../../src/shared/utils/vehicleRentalUtils';

const baseConfig = createTestConfig({
  defaultSettings: { walkSpeed: 1, bikeSpeed: 1 },
  defaultOptions: { walkSpeed: 1, bikeSpeed: 1 },
});

describe('<BicycleLeg />', () => {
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
