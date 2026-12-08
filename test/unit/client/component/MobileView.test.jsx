import { createRef, useContext } from 'react';
import { act, screen } from '@testing-library/react';
import MobileView from '../../../../src/client/component/MobileView';
import MapBottomsheetContext from '../../../../src/client/component/map/MapBottomsheetContext';
import { renderWithProviders } from '../../helpers/mock-providers';

function MapPadding() {
  const padding = useContext(MapBottomsheetContext);
  return <span data-testid="map-padding">{padding}</span>;
}

describe('<MobileView />', () => {
  let scrollIntoViewDescriptor;

  beforeEach(() => {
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

  it.each([true, false])(
    'resets the sheet on content changes only when bottom scrolling is enabled=%s',
    enableBottomScroll => {
      const mobileRef = createRef();
      const map = <MapPadding />;
      const renderResult = renderWithProviders(
        <MobileView
          ref={mobileRef}
          map={map}
          content={<span>Current leg</span>}
          enableBottomScroll={enableBottomScroll}
        />,
        { breakpoint: 'small' },
      );

      act(() => mobileRef.current.setBottomSheet('bottom'));
      expect(screen.getByTestId('map-padding').textContent).toBe('20');

      renderResult.rerender(
        <MobileView
          ref={mobileRef}
          map={map}
          content={<span>Next leg</span>}
          enableBottomScroll={enableBottomScroll}
        />,
      );

      expect(screen.getByTestId('map-padding').textContent).toBe(
        String(enableBottomScroll ? Math.floor((window.innerHeight - 64) * 0.45) : 20),
      );
    },
  );
});
