import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import EmbeddedSearch from '../../../../../src/client/component/embedded/EmbeddedSearch';
import { mockContext } from '../../../helpers/mock-context';
import { renderWithProviders } from '../../../helpers/mock-providers';

const getMatch = lang => ({
  ...mockContext.match,
  location: { ...mockContext.match.location, pathname: '/haku', query: { lang } },
});

describe('EmbeddedSearch', () => {
  it('uses the query language for standalone messages', () => {
    renderWithProviders(<EmbeddedSearch />, { match: getMatch('en') });
    expect(screen.getByRole('button', { name: 'Search routes' })).toBeTruthy();
  });

  it('defaults to the configured default language when the query has no language', () => {
    renderWithProviders(<EmbeddedSearch />, {
      config: { ...mockContext.config, defaultLanguage: 'sv' },
      match: getMatch(undefined),
    });
    expect(screen.getByRole('button', { name: 'Söka rutter' })).toBeTruthy();
  });
});
