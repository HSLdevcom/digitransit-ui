import PropTypes from 'prop-types';
import { useRouter } from 'found';
import { FormattedMessage } from 'react-intl';
import { useBreakpoint } from '../hooks/BreakpointContext';
import { useFavourites } from '../hooks/FavouriteContext';
import AppBar from './AppBar';
import AppBarHsl from './AppBarHsl';
import CrisisBannerHsl from './CrisisBannerHsl';
import MessageBar from './MessageBar';

export default function AppBarContainer({ homeUrl, logo, style, ...args }) {
  const breakpoint = useBreakpoint();
  const { match, router } = useRouter();
  const favourites = useFavourites();
  return (
    <>
      <a href="#mainContent" id="skip-to-content-link" style={{ display: 'block sr-only' }}>
        <FormattedMessage id="skip-to-content" defaultMessage="Skip to content" />
      </a>
      {style === 'hsl' ? (
        <div className="hsl-header-container">
          <CrisisBannerHsl />
          <AppBarHsl favourites={favourites} />
          <MessageBar breakpoint={breakpoint} />
        </div>
      ) : (
        <AppBar
          {...args}
          showLogo
          logo={logo}
          homeUrl={homeUrl}
          breakpoint={breakpoint}
          titleClicked={() => {
            // Via points belong to the itinerary search and must not carry over to the front page
            const { intermediatePlaces, ...query } = match.location.query || {};
            router.push({
              ...match.location,
              query,
              pathname: homeUrl,
              state: {
                ...match.location.state,
                errorBoundaryKey:
                  match.location.state && match.location.state.errorBoundaryKey
                    ? match.location.state.errorBoundaryKey + 1
                    : 1,
              },
            });
          }}
        />
      )}
    </>
  );
}

AppBarContainer.propTypes = {
  homeUrl: PropTypes.string.isRequired,
  logo: PropTypes.string,
  style: PropTypes.string.isRequired,
};
