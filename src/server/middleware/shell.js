import fs from 'fs';
import path from 'path';
import escapeHtml from 'lodash/escape.js';
import serialize from 'serialize-javascript';
import getMetadata from '../../shared/utils/metaUtils.js';
import { getConfiguration } from '../configs/config.js';
import { createLanguageHref } from '../../shared/utils/languageUtils.js';
import { pathSegments } from '../../shared/utils/normalizePath.js';
import { getAnalyticsInitCode } from '../../shared/utils/analyticsUtils.js';
import { isSharedItineraryPath } from '../../shared/utils/path.js';

function getThemeAssets(config, manifest) {
  const themeEntry = manifest.entrypoints[`${config.CONFIG}_theme`];
  if (!themeEntry) {
    throw new Error(
      `No ${config.CONFIG}_theme entry in the build. Build with a CONFIG that includes it.`,
    );
  }
  return themeEntry.assets;
}

/**
 * Links to this page in every available language for search engines.
 */
function buildLanguageLinks(config, req, language) {
  const segments = pathSegments(req.path);
  if (language !== config.defaultLanguage) {
    segments.shift(); // the `/{language}` prefix
  }
  // The query is left out because its parameters (time, arriveBy, utm_*, ...) don't change which page it is.
  const location = { pathname: segments.join('/'), search: '' };

  const url = lang =>
    escapeHtml(`https://${req.hostname}${createLanguageHref(config, lang, location)}`);

  return [
    ...config.availableLanguages.map(
      lang => `<link rel="alternate" hreflang="${lang}" href="${url(lang)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${url(config.defaultLanguage)}" />`,
    `<link rel="canonical" href="${url(language)}" />`,
  ].map(tag => `${tag}\n`);
}

function buildHead(config, req, language, { manifest, mainAssets }) {
  const metadata = getMetadata(
    language,
    req.hostname,
    `https://${req.hostname}${req.originalUrl}`,
    config,
  ).meta.filter(a => a !== '');

  const html = ['<head>\n'];

  metadata.forEach(m => {
    const attrs = Object.entries(m)
      .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
      .join(' ');
    html.push(`<meta ${attrs} data-react-helmet="true" />\n`);
  });
  html.push(...buildLanguageLinks(config, req, language));

  // Write preload hints before doing anything else
  const ASSET_URL = process.env.ASSET_URL || '';
  // The theme comes first because it declares the cascade layer order.
  const assets = [...getThemeAssets(config, manifest).css, ...mainAssets];
  const preloads = [
    { as: 'style', href: config.URL.FONT },
    ...assets.map(asset => ({
      as: asset.endsWith('.css') ? 'style' : 'script',
      href: `${ASSET_URL}/${asset}`,
      crossorigin: true,
    })),
  ];
  const preconnects = [config.URL.API_URL, config.URL.MAP_URL];
  if (config.staticMessagesUrl) {
    preconnects.push(config.staticMessagesUrl);
  }

  if (process.env.NODE_ENV !== 'development') {
    html.push(getAnalyticsInitCode(config, req, language));
  }
  preloads.forEach(({ as, href, crossorigin }) =>
    html.push(
      `<link rel="preload" as="${as}" ${crossorigin ? 'crossorigin' : ''} href="${href}">\n`,
    ),
  );
  preconnects.forEach(href => html.push(`<link rel="preconnect" crossorigin href="${href}">\n`));
  assets
    .filter(asset => asset.endsWith('.css'))
    .forEach(asset =>
      html.push(
        `<link rel="stylesheet" type="text/css" crossorigin href="${ASSET_URL}/${asset}"/>\n`,
      ),
    );

  html.push(`<link rel="stylesheet" type="text/css" href="${config.URL.FONT}"/>\n`);
  html.push(`<script>\nwindow.config=${serialize(config)};\n</script>\n`);

  html.push('</head>\n');
  return html.join('');
}

function buildBody(config, { manifest, mainAssets, manifestScript }) {
  const ASSET_URL = process.env.ASSET_URL || '';
  const html = ['<body>\n'];

  if (process.env.NODE_ENV === 'development') {
    html.push('<div>\n');
    // Read per request, so `yarn sprites --watch` changes show on reload.
    html.push(fs.readFileSync(path.join(process.cwd(), '_static', config.sprites), 'utf8'));
    html.push('</div>\n');
  } else {
    html.push('<script>\n');
    html.push(`fetch('${ASSET_URL}/${manifest[config.sprites]}')
        .then(function(response) {return response.text();}).then(function(blob) {
          var div = document.createElement('div');
          div.innerHTML = blob;
          document.body.insertBefore(div, document.body.childNodes[0]);
        });`);
    html.push('</script>\n');
  }
  html.push('<div id="app" />');
  if (manifestScript) {
    html.push('<script>');
    html.push(manifestScript.replace(/\/\/# sourceMappingURL=/g, `$&${ASSET_URL}/js/`));
    html.push('\n</script>\n');
  }
  html.push(`<script>window.ASSET_URL="${ASSET_URL}/"</script>\n`);
  // In development the theme's script lets hot updates apply theme.scss edits;
  // in production it does nothing. Its runtime is the shared, inlined one.
  const themeScripts =
    process.env.NODE_ENV === 'development'
      ? getThemeAssets(config, manifest).js.filter(
          asset => !manifest.entrypoints.main.assets.js.includes(asset),
        )
      : [];
  [...themeScripts, ...mainAssets.filter(asset => !asset.endsWith('.css'))].forEach(asset =>
    html.push(`<script src="${ASSET_URL}/${asset}" crossorigin defer></script>\n`),
  );

  html.push('</body>\n');
  return html.join('');
}

export default async function shell(req, res, next) {
  try {
    const config = getConfiguration(req);
    const { language, assets } = res.locals;
    const isSharedItinerary = isSharedItineraryPath(req.path, config);

    // Build the full HTML document as a string before writing anything to
    // `res`. If something above (or below) throws, `next(err)` still runs
    // with no bytes sent yet, so Express's error handler can actually
    // respond - unlike the previous interleaved res.write() version, where
    // an error after the first write left headers already sent.
    const html = [
      '<!doctype html>\n',
      `<html lang="${language}">\n`,
      buildHead(config, req, language, assets),
      buildBody(config, assets),
      '</html>\n',
    ];

    if (isSharedItinerary) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    res.setHeader('content-type', 'text/html; charset=utf-8');
    // Per-user (cookieConsent decides the analytics scripts): never stored by shared caches.
    res.setHeader('Cache-Control', isSharedItinerary ? 'no-store' : 'private, no-cache');
    return res.send(html.join(''));
  } catch (err) {
    return next(err);
  }
}
