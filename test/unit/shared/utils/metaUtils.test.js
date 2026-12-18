import getMetadata from '../../../../src/shared/utils/metaUtils';

function createMockConfig(overrides = {}) {
  return {
    title: 'Test app',
    iconPath: 'icons',
    URL: { ASSET_URL: '' },
    meta: { description: 'A test app', keywords: 'test' },
    socialMedia: {
      title: 'Test app',
      description: 'A test app',
      locale: 'en_US',
      image: { url: 'img/social.png', width: 1200, height: 630 },
      twitter: { card: 'summary_large_image', site: '@test' },
    },
    ...overrides,
  };
}

describe('getMetadata', () => {
  it('builds the base meta tags from config', () => {
    const { meta } = getMetadata('fi', 'example.com', 'https://example.com/', createMockConfig());

    const byName = key => meta.find(m => m.name === key || m.property === key).content;

    expect(byName('description')).toBe('A test app');
    expect(byName('og:title')).toBe('Test app');
    expect(byName('twitter:card')).toBe('summary_large_image');
  });

  it('concatenates config.metaData onto the base meta and link arrays', () => {
    const config = createMockConfig({
      metaData: {
        meta: [{ name: 'theme-color', content: '#fff' }],
        link: [{ rel: 'apple-touch-icon', href: '/icon.png' }],
      },
    });

    const { meta, link } = getMetadata('fi', 'example.com', 'https://example.com/', config);

    expect(meta.some(m => m.name === 'theme-color')).toBe(true);
    expect(link.some(l => l.rel === 'apple-touch-icon')).toBe(true);
  });

  it('omits the share identifier and enforces private metadata on share pages', () => {
    const config = createMockConfig({
      metaData: {
        meta: [
          { name: 'referrer', content: 'origin' },
          { name: 'robots', content: 'index' },
        ],
        link: [],
      },
    });
    const { meta } = getMetadata(
      'fi',
      'example.com',
      'https://example.com/share/?journey=secret#fragment',
      config,
    );

    expect(meta.filter(m => m.property === 'og:url')).toEqual([
      { property: 'og:url', content: 'https://example.com/share' },
    ]);
    expect(meta.filter(m => m.name === 'referrer')).toEqual([
      { name: 'referrer', content: 'no-referrer' },
    ]);
    expect(meta.filter(m => m.name === 'robots')).toEqual([
      { name: 'robots', content: 'noindex,nofollow' },
    ]);
    expect(JSON.stringify(meta)).not.toContain('secret');
  });

  it('retains the URL and referrer policy for other pages', () => {
    const url = 'https://example.com/share/other?journey=secret';
    const { meta } = getMetadata('fi', 'example.com', url, createMockConfig());

    expect(meta.find(m => m.property === 'og:url').content).toBe(url);
    expect(meta.find(m => m.name === 'referrer').content).toBe('origin');
    expect(meta.some(m => m.name === 'robots')).toBe(false);
  });

  it('protects language-prefixed share URLs', () => {
    const config = createMockConfig({ availableLanguages: ['fi', 'en', 'sv'] });
    const { meta } = getMetadata(
      'en',
      'example.com',
      'https://example.com/en/share?journey=secret',
      config,
    );

    expect(meta.find(m => m.property === 'og:url').content).toBe('https://example.com/share');
    expect(meta.find(m => m.name === 'referrer').content).toBe('no-referrer');
    expect(meta.find(m => m.name === 'robots').content).toBe('noindex,nofollow');
  });
});
