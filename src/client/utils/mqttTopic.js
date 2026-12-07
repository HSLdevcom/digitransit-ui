/**
 * gtfsrthttp2mqtt replaces '/' in an ID with '%2F', so that the ID stays on one topic level.
 */
export const escapeTopicLevel = value => String(value).replace(/\//g, '%2F');

export const unescapeTopicLevel = value => value.replace(/%2F/g, '/');
