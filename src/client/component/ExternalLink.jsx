import PropTypes from 'prop-types';
import Icon from './Icon';

export function isSafeExternalUrl(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return false;
  }
  try {
    const { protocol } = new URL(href, 'https://digitransit.invalid');
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ExternalLink({
  name,
  children,
  href,
  className = '',
  onClick,
  withArrow = false,
}) {
  const content = name || children;
  const safeHref = isSafeExternalUrl(href);

  return (
    (name || children !== undefined) && (
      <span className={className}>
        <span className="external-link-container">
          {safeHref ? (
            <a
              onClick={e => {
                e.stopPropagation();
                if (onClick) {
                  onClick(e);
                }
              }}
              className="external-link"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {content}
            </a>
          ) : (
            content
          )}
          {safeHref && withArrow && <Icon className="arrow" img="icon_arrow-collapse--right" />}
        </span>
      </span>
    )
  );
}

ExternalLink.propTypes = {
  name: PropTypes.string,
  children: PropTypes.node,
  href: PropTypes.string,
  className: PropTypes.string,
  onClick: PropTypes.func,
  withArrow: PropTypes.bool,
};
