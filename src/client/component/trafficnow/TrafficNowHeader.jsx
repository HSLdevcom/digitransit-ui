import { useEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import Link from 'found/Link';
import cx from 'classnames';
import { Text } from '@hsl-fi/layout-primitives';
import { Icon, ArrowRightS } from '@hsl-fi/icons';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useConfigContext } from '../../hooks/ConfigContext';
import getAssetUrl from '../../assets/assetUrl';

const AdditionalDescription = () => {
  const intl = useIntl();
  const {
    URL: { HOLIDAYS_AND_EXCEPTIONS, MAJOR_CHANGES },
  } = useConfigContext();
  const { locale } = intl;

  const links = [
    {
      key: 'link1',
      href: HOLIDAYS_AND_EXCEPTIONS[locale],
      message: {
        id: 'traffic-now_description_see-also--link1',
        defaultMessage: 'holidays and exceptions',
      },
    },
    ...(MAJOR_CHANGES && MAJOR_CHANGES[locale]
      ? [
          {
            key: 'link2',
            href: MAJOR_CHANGES[locale],
            message: {
              id: 'traffic-now_description_see-also--link2',
              defaultMessage: 'major changes',
            },
          },
        ]
      : []),
  ];

  return (
    <FormattedMessage
      id="traffic-now_description_see-also"
      defaultMessage="See also {link1} as well as {link2}, which you will find in detail on their own pages"
      values={links.reduce(
        (acc, link) => ({
          ...acc,
          [link.key]: <a href={link.href}>{intl.formatMessage(link.message)}</a>,
        }),
        { amount: links.length },
      )}
    />
  );
};

export default function TrafficNowHeader() {
  const breakpoint = useBreakpoint();
  const {
    CONFIG,
    trafficNowHeaderGraphic,
    trafficNowRootPath,
    URL: { ROOTLINK },
  } = useConfigContext();
  const { formatMessage, locale } = useIntl();
  const headingRef = useRef(null);

  // Focus is lost to the body on navigation, so screen readers would announce only "web content"
  useEffect(() => {
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) {
      headingRef.current?.focus();
    }
  }, []);

  const logo = getAssetUrl(trafficNowHeaderGraphic);
  const desktop = breakpoint === 'large';
  const localizedRootPath = trafficNowRootPath && trafficNowRootPath[locale];
  const breadcrumbHref = localizedRootPath ? `${ROOTLINK}${localizedRootPath}` : undefined;
  const breadcrumbLabel = <Text>{formatMessage({ id: 'traffic-now_bread' })}</Text>;
  return (
    <header className={cx('traffic-now__header', { 'traffic-now__header--mobile': !desktop })}>
      <span className="traffic-now__header-breadcrumb">
        {breadcrumbHref ? (
          <a href={breadcrumbHref}>{breadcrumbLabel}</a>
        ) : (
          <Link to="/">{breadcrumbLabel}</Link>
        )}
        <Icon icon={ArrowRightS} size="s" />
        <Text>{formatMessage({ id: 'traffic-now' })}</Text>
      </span>
      <div className="traffic-now__header-text-area">
        <Text variant="heading-l" as="h2" ref={headingRef} tabIndex={-1}>
          {formatMessage({ id: 'traffic-now' })}
        </Text>

        <Text variant="text-l" as="p">
          <span>{formatMessage({ id: 'traffic-now_description' })}</span>
          {CONFIG === 'hsl' && <AdditionalDescription />}
        </Text>
        {logo && desktop && <img src={logo} alt="" className="traffic-now__header-image" />}
      </div>
    </header>
  );
}

TrafficNowHeader.propTypes = {};
