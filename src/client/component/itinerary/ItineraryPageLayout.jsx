import PropTypes from 'prop-types';
import { forwardRef } from 'react';
import DesktopView from '../DesktopView';
import MobileView from '../MobileView';

const ItineraryPageLayout = forwardRef(function ItineraryPageLayout(
  {
    breakpoint,
    title,
    header,
    content,
    map,
    settingsDrawer,
    bckBtnVisible = true,
    bckBtnFallback,
    enableBottomScroll = true,
  },
  mobileRef,
) {
  const desktop = breakpoint === 'large';

  if (!desktop && settingsDrawer) {
    return <div className="mobile">{settingsDrawer}</div>;
  }

  return desktop ? (
    <DesktopView
      title={title}
      header={header}
      content={content}
      settingsDrawer={settingsDrawer}
      map={map}
      scrollable
      bckBtnVisible={bckBtnVisible}
      bckBtnFallback={bckBtnFallback}
    />
  ) : (
    <MobileView
      ref={mobileRef}
      header={header}
      content={content}
      map={map}
      enableBottomScroll={enableBottomScroll}
    />
  );
});

ItineraryPageLayout.propTypes = {
  breakpoint: PropTypes.oneOf(['small', 'medium', 'large']).isRequired,
  title: PropTypes.node,
  header: PropTypes.node,
  content: PropTypes.node,
  map: PropTypes.node,
  settingsDrawer: PropTypes.node,
  bckBtnVisible: PropTypes.bool,
  bckBtnFallback: PropTypes.string,
  enableBottomScroll: PropTypes.bool,
};

export default ItineraryPageLayout;
