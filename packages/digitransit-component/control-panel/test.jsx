import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CtrlPanel from './src/index';

describe('Testing @digitransit-component/digitransit-component-control-panel module', () => {
  it('exports SeparatorLine and NearStopsAndRoutes as static members', () => {
    expect(CtrlPanel.SeparatorLine).toBeTypeOf('function');
    expect(CtrlPanel.NearStopsAndRoutes).toBeTypeOf('function');
  });

  it('renders children inside a positioned container', () => {
    render(
      <CtrlPanel position="left">
        <div>panel-child</div>
      </CtrlPanel>,
    );
    expect(screen.getByText('panel-child')).toBeTruthy();
  });

  describe('NearStopsAndRoutes', () => {
    it('renders a near-you button for each requested, valid mode', () => {
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus', 'tram', 'not-a-real-mode']}
            language="en"
            origin={{}}
            onClick={() => {}}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      expect(screen.getAllByRole('link')).toHaveLength(2);
    });

    it('navigates to the mode-specific URL, including origin coordinates, on click', () => {
      const clicks = [];
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus']}
            language="en"
            origin={{ address: 'Pasila', lat: 60.2, lon: 24.9 }}
            onClick={url => clicks.push(url)}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      fireEvent.click(screen.getByRole('link'));
      expect(clicks).toEqual(['/en/nearyou/BUS/POS/Pasila::60.2,24.9']);
    });

    it('updates translated content and navigation locale when the language changes', () => {
      const clicks = [];
      const view = render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus']}
            language="en"
            origin={{}}
            onClick={url => clicks.push(url)}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      expect(screen.getByRole('heading', { name: 'Near you' })).toBeTruthy();

      view.rerender(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus']}
            language="sv"
            origin={{}}
            onClick={url => clicks.push(url)}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      expect(screen.getByRole('heading', { name: 'Nära dig' })).toBeTruthy();
      fireEvent.click(screen.getByRole('link'));
      expect(clicks).toEqual(['/sv/nearyou/BUS/POS']);
    });

    it('works without an origin', () => {
      const clicks = [];
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus']}
            language="en"
            onClick={url => clicks.push(url)}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      fireEvent.click(screen.getByRole('link'));
      expect(clicks).toEqual(['/en/nearyou/BUS/POS']);
    });

    it('activates a mode link with the Enter key but ignores other keys, including Space', () => {
      const clicks = [];
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={['bus']}
            language="en"
            origin={{}}
            onClick={url => clicks.push(url)}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      const link = screen.getByRole('link');
      fireEvent.keyDown(link, { key: 'a' });
      fireEvent.keyDown(link, { key: ' ' });
      expect(clicks).toEqual([]);
      fireEvent.keyDown(link, { key: 'Enter' });
      expect(clicks).toEqual(['/en/nearyou/BUS/POS']);
    });

    it('collapses extra modes into a "more" button that opens the all-modes dialog', () => {
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={[
              'favorite',
              'bus',
              'tram',
              'rail',
              'subway',
              'ferry',
              'citybike',
              'carpark',
            ]}
            language="en"
            origin={{}}
            onClick={() => {}}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      expect(screen.getAllByRole('link')).toHaveLength(7);
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(screen.getAllByRole('link')[6]);
      expect(screen.getByRole('dialog')).toBeTruthy();
      expect(screen.getAllByRole('link').length).toBeGreaterThan(7);
    });

    it('returns focus to the "more" link when the dialog is closed', async () => {
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={[
              'favorite',
              'bus',
              'tram',
              'rail',
              'subway',
              'ferry',
              'citybike',
              'carpark',
            ]}
            language="en"
            origin={{}}
            onClick={() => {}}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      const more = screen.getAllByRole('link')[6];
      fireEvent.click(more);
      fireEvent.click(screen.getAllByRole('button', { name: /close/i })[0]);
      await waitFor(() => expect(document.activeElement).toBe(more));
    });

    it('shows the all-modes description in the dialog', () => {
      render(
        <CtrlPanel position="left">
          <CtrlPanel.NearStopsAndRoutes
            modeArray={[
              'favorite',
              'bus',
              'tram',
              'rail',
              'subway',
              'ferry',
              'citybike',
              'carpark',
            ]}
            language="en"
            origin={{}}
            onClick={() => {}}
            urlPrefix="/nearyou"
          />
        </CtrlPanel>,
      );
      fireEvent.click(screen.getAllByRole('link')[6]);
      expect(screen.getByText(/shows all stops and routes/i)).toBeTruthy();
    });
  });
});
