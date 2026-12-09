import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import DTAutosuggest from './src/index';

// searchContext's sources/targets being empty means "search all sources",
// which includes a real geocoding lookup via axios - mock it so tests that
// type into the input don't fire an actual network request against the
// fake URL_PELIAS host below.
vi.mock('axios', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: { features: [] } })) },
}));

// Minimal but complete searchContext stub - see
// digitransit-search-util-execute-search-immediate/test.js for the equivalent
// note on why every field needs to be something callable/iterable.
const searchContext = {
  getPositions: () => ({}),
  getFavouriteLocations: () => [],
  getOldSearches: () => [],
  getFavouriteStops: () => [],
  parkingAreaSources: [],
  getLanguage: () => 'en',
  getStopAndStationsQuery: () => Promise.resolve([]),
  getFavouriteVehicleRentalStationsQuery: () => Promise.resolve([]),
  getFavouriteVehicleRentalStations: () => [],
  getFavouriteRoutesQuery: () => Promise.resolve([]),
  getFavouriteRoutes: () => [],
  getRoutesQuery: () => Promise.resolve([]),
  context: {},
  isPeliasLocationAware: false,
  minimalRegexp: undefined,
  lineRegexp: undefined,
  URL_PELIAS: 'https://example.invalid/geocoding',
  URL_PELIAS_PLACE: 'https://example.invalid/place',
  feedIDs: [],
  geocodingSearchParams: {},
  geocodingSources: [],
  getFutureRoutes: () => [],
  cityBikeNetworks: [],
};

function renderAutosuggest(props) {
  return render(
    <DTAutosuggest
      appElement="#app"
      id="origin"
      placeholder="give-origin"
      onSelect={() => {}}
      value=""
      lang="en"
      searchContext={searchContext}
      sources={[]}
      targets={[]}
      {...props}
    />,
  );
}

describe('Testing @digitransit-component/digitransit-component-autosuggest module', () => {
  it('renders a combobox input with the translated placeholder', () => {
    renderAutosuggest();
    const input = screen.getByRole('combobox');
    expect(input.placeholder).toBe('Enter your origin.');
  });

  it('renders the given initial value in the input', () => {
    renderAutosuggest({ value: 'Pasila' });
    expect(screen.getByRole('combobox').value).toBe('Pasila');
  });

  it('updates the translated placeholder when the language changes', () => {
    const view = renderAutosuggest();
    view.rerender(
      <DTAutosuggest
        appElement="#app"
        id="origin"
        placeholder="give-origin"
        onSelect={() => {}}
        value=""
        lang="sv"
        searchContext={searchContext}
        sources={[]}
        targets={[]}
      />,
    );
    expect(screen.getByRole('combobox').placeholder).toBe('Skriv in din avfärdsplats');
  });

  it('updates the input value as the user types', async () => {
    renderAutosuggest();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Pasi' } });
    expect(input.value).toBe('Pasi');
    // Let the mocked geocoding search resolve and its resulting dispatch
    // land before the test ends and unmounts the component.
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    // No suggestions are shown, so no item may be referenced as active.
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('gives the combobox and listbox a name without dangling label references', () => {
    const { container } = renderAutosuggest();
    const input = screen.getByRole('combobox');
    const listbox = container.querySelector('[role="listbox"]');
    expect(input.getAttribute('aria-label')).toBeTruthy();
    expect(input.hasAttribute('aria-labelledby')).toBe(false);
    expect(listbox.getAttribute('aria-label')).toBe(input.getAttribute('aria-label'));
    expect(listbox.hasAttribute('aria-labelledby')).toBe(false);
    const describedBy = input.getAttribute('aria-describedby');
    expect(container.querySelector(`#${describedBy}`)).not.toBeNull();
  });

  it('keeps a name that contains the placeholder while the value changes', () => {
    renderAutosuggest();
    const input = screen.getByRole('combobox');
    const name = input.getAttribute('aria-label');
    expect(name).toContain(input.placeholder);
    fireEvent.change(input, { target: { value: 'Pasi' } });
    expect(input.getAttribute('aria-label')).toBe(name);
  });

  it('adds the extra description to the input description', () => {
    const { container } = renderAutosuggest({ extraDescription: 'Search starts automatically.' });
    const input = screen.getByRole('combobox');
    const description = container.querySelector(`#${input.getAttribute('aria-describedby')}`);
    expect(description.textContent).toContain('Search starts automatically.');
  });

  it('only says that focus moves to the destination when told so', () => {
    const { container } = renderAutosuggest({ id: 'origin', movesFocusOnSelect: false });
    const input = screen.getByRole('combobox');
    const description = container.querySelector(`#${input.getAttribute('aria-describedby')}`);
    expect(description.textContent).not.toContain('destination field');
  });

  it('renders the clear history button outside the listbox', () => {
    renderAutosuggest({ isMobile: true });
    fireEvent.click(screen.getByRole('combobox'));

    const dialog = screen.getByRole('dialog');
    const button = within(dialog).getByRole('button', { name: 'Clear search history' });
    expect(within(dialog).getByRole('listbox').contains(button)).toBe(false);
  });

  it('is named by an external label instead of aria-label', () => {
    renderAutosuggest({ externalLabelId: 'ext-label' });
    render(
      <label id="ext-label" htmlFor="origin">
        Visible label
      </label>,
    );
    const input = screen.getByRole('combobox');
    expect(input.hasAttribute('aria-label')).toBe(false);
    expect(input.hasAttribute('aria-labelledby')).toBe(false);
    expect(screen.getByRole('listbox', { hidden: true }).getAttribute('aria-labelledby')).toBe(
      'ext-label',
    );
  });
});
