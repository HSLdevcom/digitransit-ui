import { createContext, useContext } from 'react';
import PropTypes from 'prop-types';

const ItineraryLiveDataContext = createContext(true);

export function ItineraryLiveDataProvider({ live = false, children }) {
  return (
    <ItineraryLiveDataContext.Provider value={live}>{children}</ItineraryLiveDataContext.Provider>
  );
}

ItineraryLiveDataProvider.propTypes = { live: PropTypes.bool, children: PropTypes.node };

export function useItineraryLiveData() {
  return useContext(ItineraryLiveDataContext);
}
