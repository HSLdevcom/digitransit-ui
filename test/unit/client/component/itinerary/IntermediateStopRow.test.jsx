import Link from 'found/Link';
import { renderWithProviders } from '../../../helpers/mock-providers';
import IntermediateStopRow from '../../../../../src/client/component/itinerary/IntermediateStopRow';

const emptyProps = {
  arrival: { scheduledTime: '2024-04-05T14:48:00.000Z' },
  name: '',
  mode: '',
  stopCode: '',
  focusFunction: () => {},
};

describe('<IntermediateStopRow />', () => {
  it.each(['.', '..'])('renders an intermediate stop without a link for id %s', id => {
    const link = vi.spyOn(Link, 'render');
    const { getByText } = renderWithProviders(
      <IntermediateStopRow {...emptyProps} name="Stop" mode="BUS" gtfsId={id} />,
      { config: { CONFIG: 'default', feedIds: [], colors: { primary: '#007ac9' } } },
    );

    expect(getByText(/Stop/)).not.toBeNull();
    expect(link).not.toHaveBeenCalled();
  });

  it('should tell screen readers when the arrival time is real-time', () => {
    const config = { CONFIG: 'default', feedIds: ['foo'], colors: { primary: '#007ac9' } };
    const render = realTime =>
      renderWithProviders(<IntermediateStopRow {...emptyProps} realTime={realTime} />, { config })
        .container;
    expect(
      render(true).querySelectorAll('.itinerary-intermediate-stop-name .sr-only'),
    ).toHaveLength(1);
    expect(
      render(false).querySelectorAll('.itinerary-intermediate-stop-name .sr-only'),
    ).toHaveLength(0);
  });

  it('should apply class zone-dual for dual zones', () => {
    const props = {
      ...emptyProps,
      currentZoneId: 'foo',
      nextZoneId: 'bar',
      showZoneLimits: true,
      gtfsId: 'foo:1',
    };
    const { container } = renderWithProviders(<IntermediateStopRow {...props} />, {
      config: { CONFIG: 'default', feedIds: ['foo'], colors: { primary: '#007ac9' } },
    });
    expect(container.querySelectorAll('.zone-dual')).toHaveLength(1);
    expect(container.querySelectorAll('.time-column-zone-icons-container .circle')).toHaveLength(2);
  });

  it('should apply class zone-triple for triple zones', () => {
    const props = {
      ...emptyProps,
      currentZoneId: 'foo',
      nextZoneId: 'bar',
      previousZoneId: 'baz',
      showZoneLimits: true,
      gtfsId: 'foo:1',
    };
    const { container } = renderWithProviders(<IntermediateStopRow {...props} />, {
      config: { CONFIG: 'default', feedIds: ['foo'], colors: { primary: '#007ac9' } },
    });
    expect(container.querySelectorAll('.zone-triple')).toHaveLength(1);
    expect(container.querySelectorAll('.time-column-zone-icons-container .circle')).toHaveLength(3);
  });

  it('should not apply class zone-dual for triple zones', () => {
    const props = {
      ...emptyProps,
      currentZoneId: 'foo',
      nextZoneId: 'bar',
      previousZoneId: 'baz',
      showZoneLimits: true,
      gtfsId: 'foo:1',
    };
    const { container } = renderWithProviders(<IntermediateStopRow {...props} />, {
      config: { CONFIG: 'default', feedIds: ['foo'], colors: { primary: '#007ac9' } },
    });
    expect(container.querySelectorAll('.zone-dual')).toHaveLength(0);
  });

  it('should apply class zone-previous when there is a current zone and a previous zone', () => {
    const props = {
      ...emptyProps,
      currentZoneId: 'foo',
      previousZoneId: 'baz',
      showZoneLimits: true,
      gtfsId: 'foo:1',
    };
    const { container } = renderWithProviders(<IntermediateStopRow {...props} />, {
      config: { CONFIG: 'default', feedIds: ['foo'], colors: { primary: '#007ac9' } },
    });
    expect(container.querySelectorAll('.zone-previous')).toHaveLength(1);
    expect(container.querySelectorAll('.time-column-zone-icons-container .circle')).toHaveLength(2);
  });

  it('should not show any zone limit information if disabled', () => {
    const props = {
      ...emptyProps,
      currentZoneId: 'foo',
      nextZoneId: 'bar',
      previousZoneId: 'baz',
      showZoneLimits: false,
    };
    const { container } = renderWithProviders(<IntermediateStopRow {...props} />, {
      config: { CONFIG: 'default', colors: { primary: '#007ac9' } },
    });
    expect(container.querySelectorAll('.zone-dual')).toHaveLength(0);
    expect(container.querySelectorAll('.zone-triple')).toHaveLength(0);
    expect(container.querySelectorAll('.zone-previous')).toHaveLength(0);
    expect(container.querySelectorAll('.time-column-zone-icons-container')).toHaveLength(0);
  });
});
