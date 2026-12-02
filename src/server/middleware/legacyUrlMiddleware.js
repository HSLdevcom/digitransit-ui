import legacyParamParser from '../utils/legacyParamParser.js';
import { getConfiguration } from '../configs/config.js';
import { getLanguagePrefix } from '../../shared/utils/languageUtils.js';
import { addQueryParams, getSearchParams, isSharedItineraryPath } from '../../shared/utils/path.js';

export function validateParams(req, config) {
  // The raw query, so that repeated keys and encoding survive the redirect.
  const query = getSearchParams(req.originalUrl);
  const timeParam = query.get('time') ?? undefined;
  query.delete('time');
  const timeNow = Date.now() / 1000; // Convert to seconds
  const isStale =
    config.queryMaxAgeDays && timeParam && timeNow - timeParam > config.queryMaxAgeDays * 24 * 3600;
  const isInvalid = timeParam !== undefined && !Number.isFinite(Number(timeParam));

  return isStale || isInvalid ? addQueryParams(req.path, query) : undefined;
}

export default function legacyUrlMiddleware(req, res, next) {
  const config = getConfiguration(req);
  const isSharedItinerary = isSharedItineraryPath(req.path, config);
  const newUrl = validateParams(req, config);
  if (newUrl) {
    res.redirect(newUrl);
  } else if (isSharedItinerary) {
    const params = getSearchParams(req.originalUrl);
    const locale = params.get('locale');
    if (
      res.locals.language === config.defaultLanguage &&
      config.availableLanguages.includes(locale)
    ) {
      params.delete('locale');
      res.redirect(addQueryParams(`${getLanguagePrefix(config, locale)}${req.path}`, params));
    } else {
      next();
    }
  } else if (
    config.redirectReittiopasParams &&
    (req.query.from || req.query.to || req.query.from_in || req.query.to_in)
  ) {
    legacyParamParser(req.query, config)
      .then(url => res.redirect(`${getLanguagePrefix(config, res.locals.language)}${url}`))
      .catch(next);
  } else {
    next();
  }
}
