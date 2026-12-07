import { getConfiguration } from '../configs/config.js';
import { pathSegments } from '../../shared/utils/normalizePath.js';
import { addQueryParams, EMBEDDED_SEARCH_PATH, getSearchParams } from '../../shared/utils/path.js';
import { getLanguageFromPath } from '../../shared/utils/languageUtils.js';

/** Reittiopas-era link prefixes, stripped when `config.redirectReittiopasParams` is set. */
const LEGACY_LANGUAGE_PATH_SEGMENTS = Object.freeze(['fi', 'en', 'sv', 'ru', 'slangi']);

/**
 * Serves non-default languages under a persistent `/{lang}/` prefix and the
 * default language unprefixed. Sets the page language in `res.locals.language`.
 */
export default function languageMiddleware(req, res, next) {
  const config = getConfiguration(req);
  const [firstSegment, ...rest] = pathSegments(req.path);

  const unprefixedPath = `/${rest.join('/')}`;
  const unprefixedUrl = () => addQueryParams(unprefixedPath, getSearchParams(req.originalUrl));

  // The embedded search takes its language from `?lang=`, not from the path.
  // This redirect only avoids odd results when someone opens e.g. /en/haku, which should not happen.
  // This case does not support any legacy paths and could be removed if no longer wanted.
  if (
    unprefixedPath === EMBEDDED_SEARCH_PATH &&
    firstSegment !== config.defaultLanguage &&
    config.availableLanguages.includes(firstSegment)
  ) {
    const params = getSearchParams(req.originalUrl);
    if (!params.has('lang')) {
      params.set('lang', firstSegment);
    }
    res.redirect(301, addQueryParams(EMBEDDED_SEARCH_PATH, params));
    return;
  }

  // The default language has no prefix.
  if (firstSegment === config.defaultLanguage) {
    res.redirect(301, unprefixedUrl());
    return;
  }

  // Legacy reittiopas prefixes are temporarily redirected.
  const isLegacy =
    config.redirectReittiopasParams &&
    !config.availableLanguages.includes(firstSegment) &&
    LEGACY_LANGUAGE_PATH_SEGMENTS.includes(firstSegment);
  if (isLegacy) {
    res.redirect(302, unprefixedUrl());
    return;
  }

  res.locals.language = getLanguageFromPath(config, req.path);
  next();
}
