import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import EmbeddedSearchGenerator from '../../../../../src/client/component/embedded/EmbeddedSearchGenerator';

const { origin } = window.location;

const getEmbed = container => ({
  src: container.querySelector('.embedded-search-container iframe').src,
  code: container.querySelector('#code').value,
});

describe('EmbeddedSearchGenerator', () => {
  it('uses one query-language URL for the preview and copied embed code', () => {
    const { container } = renderWithProviders(<EmbeddedSearchGenerator />, { locale: 'sv' });
    expect(getEmbed(container).src).toBe(`${origin}/haku?lang=sv`);

    fireEvent.click(container.querySelector('#lang-en'));
    fireEvent.click(container.querySelector('#mode-bike'));
    const { src, code } = getEmbed(container);
    expect(src).toBe(`${origin}/haku?lang=en&bikeOnly=1`);
    expect(code).toContain(`src="${origin}/haku?lang=en&amp;bikeOnly=1"`);

    fireEvent.click(container.querySelector('#lang-fi'));
    expect(getEmbed(container).src).toBe(`${origin}/haku?lang=fi&bikeOnly=1`);
  });

  it('lets the width be cleared while typing and clamps it on blur', () => {
    const { container } = renderWithProviders(<EmbeddedSearchGenerator />);
    const width = container.querySelector('#embedded-search-width');

    fireEvent.change(width, { target: { value: '' } });
    expect(width.value).toBe('');
    expect(getEmbed(container).code).toContain('width="360"');

    fireEvent.change(width, { target: { value: '9999' } });
    fireEvent.blur(width);
    expect(width.value).toBe('640');
    expect(getEmbed(container).code).toContain('width="640"');
  });
});
