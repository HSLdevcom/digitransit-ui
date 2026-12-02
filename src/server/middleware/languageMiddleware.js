import { getConfiguration } from '../configs/config.js';
import { pathSegments } from '../../shared/utils/normalizePath.js';
import { addQueryParams, getSearchParams } from '../../shared/utils/path.js';
import {
  getLanguageFromPath,
  LEGACY_LANGUAGE_PATH_SEGMENTS,
} from '../../shared/utils/languageUtils.js';

/**
 * Serves non-default languages under a persistent `/{lang}/` prefix and the
 * default language unprefixed. A `/{defaultLanguage}/...` path gets a
 * permanent redirect to the same path without the prefix, and a legacy
 * reittiopas prefix a temporary one. Sets the page language in
 * `res.locals.language`.
 */
export default function languageMiddleware(req, res, next) {
  const config = getConfiguration(req);
  const [firstSegment, ...rest] = pathSegments(req.path);

  const unprefixedUrl = () =>
    addQueryParams(`/${rest.join('/')}`, getSearchParams(req.originalUrl));

  if (firstSegment === config.defaultLanguage) {
    res.redirect(301, unprefixedUrl());
    return;
  }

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
