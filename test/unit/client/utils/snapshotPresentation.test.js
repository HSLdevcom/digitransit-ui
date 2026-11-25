import createSnapshot from '../../helpers/sharedItineraryFixture';
import getSnapshotPresentationItinerary from '../../../../src/client/utils/snapshotPresentation';

describe('getSnapshotPresentationItinerary', () => {
  it('uses saved endpoint names when optional leg names are absent', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    delete leg.from.name;
    delete leg.to.name;

    const presentation = getSnapshotPresentationItinerary(
      snapshot.itinerary,
      snapshot.from,
      snapshot.to,
    );

    expect(presentation.legs[0].from.name).toBe('Origin');
    expect(presentation.legs[0].to.name).toBe('Destination');
    expect(leg.from.name).toBeUndefined();
    expect(leg.to.name).toBeUndefined();
  });

  it('removes current-only data recursively without changing the saved itinerary', () => {
    const { itinerary } = createSnapshot();
    const leg = itinerary.legs[0];
    // eslint-disable-next-line no-script-url
    const unsafeUrl = 'javascript:alert(1)';
    leg.realTime = true;
    leg.realtimeState = 'UPDATED';
    leg.start.estimated = { time: '2026-01-01T10:05:00+02:00' };
    leg.from.stop = { alerts: [{ alertDescriptionText: 'Stale stop alert' }] };
    leg.from.vehicleRentalStation = {
      availableVehicles: { total: 4 },
      availableSpaces: { total: 2 },
      url: unsafeUrl,
    };
    leg.trip = { occupancy: { occupancyStatus: 'FULL' } };
    leg.route = { agency: { fareUrl: unsafeUrl } };
    leg.stopCalls = [
      {
        realTime: { arrival: { time: '2026-01-01T10:05:00+02:00' } },
        stopLocation: { alerts: [{ alertDescriptionText: 'Stale stop-call alert' }] },
      },
    ];

    const presentationItinerary = getSnapshotPresentationItinerary(itinerary);
    const presentationLeg = presentationItinerary.legs[0];

    expect(presentationLeg.realTime).toBeUndefined();
    expect(presentationLeg.realtimeState).toBeUndefined();
    expect(presentationLeg.start).toEqual({ scheduledTime: leg.start.scheduledTime });
    expect(presentationLeg.from.stop.alerts).toBeUndefined();
    expect(presentationLeg.from.vehicleRentalStation.availableVehicles).toBeUndefined();
    expect(presentationLeg.from.vehicleRentalStation.availableSpaces).toBeUndefined();
    expect(presentationLeg.from.vehicleRentalStation.url).toBeUndefined();
    expect(presentationLeg.trip.occupancy).toBeUndefined();
    expect(presentationLeg.route.agency.fareUrl).toBeUndefined();
    expect(presentationLeg.stopCalls[0].realTime).toBeUndefined();
    expect(presentationLeg.stopCalls[0].stopLocation.alerts).toBeUndefined();
    expect(leg.realTime).toBe(true);
    expect(leg.start.estimated.time).toBe('2026-01-01T10:05:00+02:00');
  });
});
