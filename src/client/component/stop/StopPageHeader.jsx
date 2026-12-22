import { useEffect, useRef } from 'react';
import { useRouter } from 'found';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { fragmentRefShape } from '../../utils/shapes';
import StopCardHeader from './StopCardHeader';

export default function StopPageHeader({ stop }) {
  const breakpoint = useBreakpoint();
  const { match } = useRouter();
  const { stopId, terminalId } = match.params;
  const headingRef = useRef(null);

  // Without this, focus is lost when the previous page unmounts and a screen reader
  // only says "web content". Does not take focus from an element the user is on.
  useEffect(() => {
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) {
      headingRef.current?.focus();
    }
  }, [stopId, terminalId]);

  return (
    stop && (
      <StopCardHeader
        stop={stop}
        className="stop-page header"
        headingStyle="h3"
        icons={[]}
        breakpoint={breakpoint}
        headingRef={headingRef}
      />
    )
  );
}

StopPageHeader.propTypes = { stop: fragmentRefShape };
