import { getItineraryScreenReaderText } from '../../../../../src/client/component/itinerary/itineraryUtils';

describe('getItineraryScreenReaderText', () => {
  const intl = { formatMessage: ({ id }, values = {}) => `[${id} ${JSON.stringify(values)}]` };
  const params = { actionHint: 'open', hasCallAgencyLeg: true, vehicleNames: [], stopNames: [] };

  it('joins the description, co2 and action hint into one text', () => {
    expect(getItineraryScreenReaderText(intl, { ...params, co2value: 120 })).toBe(
      '[itinerary-list-row.call-agency-description {}]. ' +
        '[itinerary-co2.description-simple {"co2value":120}]. ' +
        '[itinerary-list-row.hint-open {}]',
    );
  });

  it('leaves out co2 when it is not shown', () => {
    expect(getItineraryScreenReaderText(intl, { ...params, co2value: null })).not.toContain('co2');
    expect(getItineraryScreenReaderText(intl, params)).not.toContain('co2');
  });

  it.each(['open', 'select', 'selected'])('ends with the %s hint', hint => {
    expect(getItineraryScreenReaderText(intl, { ...params, actionHint: hint })).toMatch(
      new RegExp(`\\[itinerary-list-row.hint-${hint} \\{\\}\\]$`),
    );
  });

  it('announces the park and ride stop before the first departure', () => {
    const text = getItineraryScreenReaderText(intl, {
      ...params,
      hasCallAgencyLeg: false,
      startTime: 0,
      endTime: 0,
      refTime: 0,
      duration: 60000,
      parking: { type: 'car', name: 'P Itäkeskus' },
    });
    expect(text).toContain(
      JSON.stringify('[itinerary-list-row.park-and-ride-car-named {"name":"P Itäkeskus"}].').slice(
        1,
        -1,
      ),
    );
  });
});
