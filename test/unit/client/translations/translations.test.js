import fi from '../../../../src/client/translations/fi';
import sv from '../../../../src/client/translations/sv';
import en from '../../../../src/client/translations/en';

const packageBundles = import.meta.glob(
  '../../../../packages/digitransit-component/*/src/{helpers,utils}/translations.js',
  { eager: true, import: 'default' },
);

describe('translations', () => {
  it('English translations should have all the Finnish terms', () => {
    const missing = {};
    Object.keys(fi.fi)
      .filter(key => en.en[key] === undefined)
      .forEach(key => {
        missing[key] = fi.fi[key];
      });
    expect(missing).toEqual({});
  });

  it('Swedish translations should have all the Finnish terms', () => {
    const missing = {};
    Object.keys(fi.fi)
      .filter(key => sv.sv[key] === undefined)
      .forEach(key => {
        missing[key] = fi.fi[key];
      });
    expect(missing).toEqual({});
  });
});

describe('component package translations', () => {
  it.each(Object.entries(packageBundles))(
    '%s has the same fi, sv and en keys',
    (file, translations) => {
      const locales = ['fi', 'sv', 'en'];
      const allKeys = new Set(locales.flatMap(locale => Object.keys(translations[locale] ?? {})));
      const missing = {};
      locales.forEach(locale => {
        const absent = [...allKeys].filter(key => translations[locale]?.[key] === undefined);
        if (absent.length > 0) {
          missing[locale] = absent;
        }
      });
      expect(missing).toEqual({});
    },
  );
});
