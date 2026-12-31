import { Skeleton } from '@hsl-fi/loading-indicators';
import styles from './StreetModeSelectorSkeleton.module.scss';

const PLACEHOLDER_KEYS = [0, 1, 2];

/** Placeholder for the weather and street mode buttons while the alternatives load. */
export default function StreetModeSelectorSkeleton() {
  return (
    <div className="street-mode-button-row" aria-hidden="true" data-testid="street-mode-skeleton">
      <Skeleton
        variant="circle"
        color="white"
        width="40px"
        height="40px"
        className={styles.weather}
      />
      {PLACEHOLDER_KEYS.map(key => (
        <Skeleton
          key={key}
          color="white"
          radius="rounded"
          width="121px"
          height="52px"
          className={styles.button}
        />
      ))}
    </div>
  );
}
