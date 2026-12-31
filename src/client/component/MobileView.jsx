import PropTypes from 'prop-types';
import cx from 'classnames';
import {
  useRef,
  useLayoutEffect,
  useState,
  forwardRef,
  useImperativeHandle,
  useCallback,
  useMemo,
} from 'react';
import { useMatch } from 'found';
import MapBottomsheetContext from './map/MapBottomsheetContext';
import MobileFooter from './MobileFooter';

import {
  PREFIX_ROUTES,
  PREFIX_NEARYOU,
  PREFIX_ITINERARY_SUMMARY,
  PREFIX_BIKESTATIONS,
  PREFIX_BIKEPARK,
  PREFIX_CARPARK,
  PREFIX_STOPS,
  PREFIX_TERMINALS,
  SHARED_ITINERARY_PATH,
} from '../../shared/utils/path';

const noBottomSheetResetAtContentChange = [
  PREFIX_ROUTES,
  PREFIX_NEARYOU,
  PREFIX_ITINERARY_SUMMARY,
  PREFIX_STOPS,
  PREFIX_TERMINALS,
  SHARED_ITINERARY_PATH.slice(1),
];

// short content: sheet height fits the content instead of the default minimum
const fitContentPages = [PREFIX_BIKESTATIONS, PREFIX_BIKEPARK, PREFIX_CARPARK];

const BOTTOM_SHEET_OFFSET = 20;
const topBarHeight = 64;

function getMiddlePosition() {
  return Math.floor((window.innerHeight - topBarHeight) * 0.45);
}

function slowlyScrollTo(el, to, done) {
  const element = el;
  const duration = 500;
  const start = element.scrollTop;
  const change = to - start;
  const increment = 20;
  let currentTime = 0;

  const animateScroll = () => {
    currentTime += increment;

    const val = Math.easeInOutQuad(currentTime, start, change, duration);

    element.scrollTop = val;

    if (currentTime < duration) {
      setTimeout(animateScroll, increment);
    } else {
      done();
    }
  };

  animateScroll();
}

Math.easeInOutQuad = function easeInOutQuad(a, b, c, d) {
  let t = a;
  t /= d / 2;
  if (t < 1) {
    return (c / 2) * t * t + b;
  }
  t -= 1;
  return (-c / 2) * (t * (t - 2) - 1) + b;
};

const MobileView = forwardRef(
  ({ header, map, content, searchBox, enableBottomScroll = true }, ref) => {
    const contentRef = useRef();
    const scrollRef = useRef();
    const [mapElement, setMapElement] = useState(null);
    const match = useMatch();
    const pathParts = match.location.pathname.split('/');
    const pagePrefix = pathParts?.length > 1 ? pathParts[1] : undefined;

    const [bottomPadding, setBottomPadding] = useState(0);
    const mapBottomsheet = useMemo(() => ({ bottomPadding, setMapElement }), [bottomPadding]);

    const updateBottomPadding = useCallback(() => {
      if (mapElement && contentRef.current) {
        setBottomPadding(
          Math.max(
            0,
            mapElement.getBoundingClientRect().bottom -
              contentRef.current.getBoundingClientRect().top,
          ),
        );
      }
    }, [mapElement]);

    const onScroll = e => {
      if (enableBottomScroll && e.target === e.currentTarget) {
        updateBottomPadding();
      }
    };

    const changeBottomSheetPosition = (position, slowly) => {
      if (!enableBottomScroll || !scrollRef.current) {
        return;
      }
      if (slowly) {
        slowlyScrollTo(scrollRef.current, position, updateBottomPadding);
      } else {
        scrollRef.current.scrollTop = position;
        updateBottomPadding();
      }
    };

    useImperativeHandle(ref, () => ({
      setBottomSheet: (pos, slowly) => {
        const pad = pos === 'middle' ? getMiddlePosition() : BOTTOM_SHEET_OFFSET;
        changeBottomSheetPosition(pad, slowly);
      },
    }));

    /* UI does not have a consistent way to render the map into mobile view.
       Most views don't get a map reference. Itinerary page has the ref and knows
       how to control bottom sheet whenever needed.

       In most page transitions, we can only try to guess from props which view is
       in question and what should happen when props change.
    */

    // effect below triggers when itinerary detail view opens
    useLayoutEffect(() => {
      if (pagePrefix === PREFIX_ITINERARY_SUMMARY) {
        changeBottomSheetPosition(getMiddlePosition());
      }
    }, [header]);

    // Restore the scrollable sheet when the map appears or navigation ends.
    const hasMap = !!map;
    useLayoutEffect(() => {
      if (hasMap) {
        if (enableBottomScroll) {
          changeBottomSheetPosition(getMiddlePosition());
        } else {
          scrollRef.current.scrollTop = 0;
        }
      }
    }, [hasMap, enableBottomScroll]);

    // set bottom sheet for most views at content change
    useLayoutEffect(() => {
      if (map && enableBottomScroll && !noBottomSheetResetAtContentChange.includes(pagePrefix)) {
        changeBottomSheetPosition(getMiddlePosition());
      }
    }, [content, enableBottomScroll]);

    useLayoutEffect(() => {
      if (!mapElement || !contentRef.current || !scrollRef.current) {
        return undefined;
      }
      updateBottomPadding();
      const observer =
        typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateBottomPadding);
      observer?.observe(mapElement);
      observer?.observe(contentRef.current);
      observer?.observe(scrollRef.current);
      window.addEventListener('resize', updateBottomPadding);
      return () => {
        observer?.disconnect();
        window.removeEventListener('resize', updateBottomPadding);
      };
    }, [mapElement, enableBottomScroll, updateBottomPadding]);

    return (
      <div className="mobile">
        {searchBox}
        {map ? (
          <>
            <MapBottomsheetContext.Provider value={mapBottomsheet}>
              {map}
            </MapBottomsheetContext.Provider>
            <div
              className={cx('drawer-container', {
                'drawer-container--stationary': !enableBottomScroll,
              })}
              onScroll={onScroll}
              ref={scrollRef}
              role="main"
            >
              {enableBottomScroll && <div className="drawer-padding" />}
              <div
                className={cx('drawer-content', {
                  'fit-content': !enableBottomScroll || fitContentPages.includes(pagePrefix),
                })}
              >
                <div className="content-container" id="content-container" ref={contentRef}>
                  {enableBottomScroll && (
                    <div
                      className={cx('drawer-handle', {
                        'drawer-handle--bordered':
                          match.location.pathname === SHARED_ITINERARY_PATH,
                      })}
                    >
                      <div className="drag-line" />
                    </div>
                  )}
                  {header}
                  {content}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div role="main" className="mobile-main-container">
            <div className="mobile-main-content-container">
              {header}
              {content}
            </div>

            <MobileFooter />
          </div>
        )}
      </div>
    );
  },
);

MobileView.propTypes = {
  header: PropTypes.node,
  map: PropTypes.node,
  content: PropTypes.node,
  searchBox: PropTypes.node,
  enableBottomScroll: PropTypes.bool,
};

export default MobileView;
