import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import isEqual from 'lodash/isEqual';
import { unixTime } from '../utils/timeUtils';
import { splitGtfsId } from '../../shared/utils/gtfs';
import { startMqttClient, changeTopics } from '../utils/mqttClient';
import { filterVehicles } from '../utils/vehiclePositionUtils';
import { useConfigContext } from './ConfigContext';

const VehiclePositionsContext = createContext();
const VehiclePositionActionsContext = createContext();

// vehicles without an update for this long are dropped
const STALE_AFTER_SECONDS = 180;
const SWEEP_INTERVAL_MS = 30000;

export function VehiclePositionsProvider({ children }) {
  const config = useConfigContext();
  const [allVehicles, setAllVehicles] = useState({});
  const [filter, setFilter] = useState();
  const state = useRef({ vehicles: {}, generation: 0, active: true });

  const actions = useMemo(() => {
    const { current } = state;
    const dropStale = () => {
      const limit = unixTime() - STALE_AFTER_SECONDS;
      let dropped = false;
      Object.entries(current.vehicles).forEach(([key, vehicle]) => {
        if (vehicle.receivedAt <= limit) {
          delete current.vehicles[key];
          dropped = true;
        }
      });
      return dropped;
    };
    const publish = () => {
      dropStale();
      if (current.active) {
        setAllVehicles({ ...current.vehicles });
      }
    };
    const clear = () => {
      clearTimeout(current.timer);
      current.timer = undefined;
      current.pending = false;
      current.topics = undefined;
      current.topicsByRoute = undefined;
      current.vehicles = {};
      publish();
    };
    const handleMessage = message => {
      if (!message || !current.active) {
        return;
      }
      const receivedAt = unixTime();
      const messages = Array.isArray(message) ? message : [message];
      messages.forEach(msg => {
        if (!current.topicsByRoute || current.topicsByRoute[splitGtfsId(msg.route).entityId]) {
          current.vehicles[msg.id] = { ...msg, receivedAt };
        }
      });
      if (current.timer === undefined) {
        publish();
        current.timer = setTimeout(() => {
          current.timer = undefined;
          if (current.pending) {
            current.pending = false;
            publish();
          }
        }, 1000);
      } else {
        current.pending = true;
      }
    };
    const setTopics = ({ topics, topicsByRoute }) => {
      current.topics = topics;
      current.topicsByRoute = topicsByRoute;
      current.vehicles = Object.fromEntries(
        Object.entries(current.vehicles).filter(([, vehicle]) => {
          const { entityId: routeId } = splitGtfsId(vehicle.route);
          if (topicsByRoute && Object.keys(topicsByRoute).length > 0) {
            return routeId && topicsByRoute[routeId];
          }
          if (Array.isArray(topics) && topics.length > 0) {
            const { entityId: tripId } = splitGtfsId(vehicle.tripId);
            const id = tripId || routeId;
            return id && topics.some(topic => topic.includes(id));
          }
          return true;
        }),
      );
      publish();
    };
    const stop = () => {
      current.generation += 1;
      current.client?.end();
      current.client = undefined;
      clear();
    };
    const start = async settings => {
      current.generation += 1;
      const { generation } = current;
      clear();
      // the first messages are limited to the selected routes, as after changeTopics
      const routes = settings.options?.filter(option => option.route);
      if (routes?.length) {
        current.topicsByRoute = Object.fromEntries(routes.map(option => [option.route, true]));
      }
      const data = await startMqttClient(settings, message => {
        if (generation === current.generation) {
          handleMessage(message);
        }
      });
      if (!current.active || generation !== current.generation) {
        data.client.end();
        return;
      }
      current.client?.end();
      current.client = data.client;
      current.topics = data.topics;
    };
    const release = owner => {
      if (current.owner === owner) {
        current.owner = undefined;
        stop();
      }
    };
    // owner identifies the view; a late release by a previous owner does nothing
    const select = (settings, owner) => {
      if (!settings) {
        release(owner);
        return undefined;
      }
      current.owner = owner;
      if (current.client) {
        return changeTopics(
          { ...settings, client: current.client, oldTopics: current.topics },
          setTopics,
        );
      }
      return start(settings);
    };
    current.stop = stop;
    return {
      select,
      release,
      isSelected: owner => current.owner === owner,
      getVehicle: id => current.vehicles[id],
      handleMessage,
      reset: clear,
      sweep: () => {
        if (current.active && dropStale()) {
          publish();
        }
      },
      // pass undefined to show all vehicles
      setFilter: newFilter => setFilter(prev => (isEqual(prev, newFilter) ? prev : newFilter)),
    };
  }, []);

  useEffect(() => {
    state.current.active = true;
    return () => {
      state.current.active = false;
      state.current.stop();
    };
  }, [actions]);

  useEffect(() => {
    const timer = setInterval(actions.sweep, SWEEP_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [actions]);

  // vehicles selected by the map's filter, or all of them when no map has set one
  const vehicles = useMemo(
    () => filterVehicles(Object.values(allVehicles), filter, config),
    [allVehicles, filter],
  );
  const value = useMemo(() => ({ vehicles, actions }), [vehicles, actions]);
  return (
    <VehiclePositionActionsContext.Provider value={actions}>
      <VehiclePositionsContext.Provider value={value}>{children}</VehiclePositionsContext.Provider>
    </VehiclePositionActionsContext.Provider>
  );
}

VehiclePositionsProvider.propTypes = { children: PropTypes.node.isRequired };

export function useVehiclePositions() {
  const value = useContext(VehiclePositionsContext);
  if (value === undefined) {
    throw new Error('useVehiclePositions must be used within a VehiclePositionsProvider');
  }
  return value;
}

export function useVehiclePositionActions() {
  const actions = useContext(VehiclePositionActionsContext);
  if (actions === undefined) {
    throw new Error('useVehiclePositionActions must be used within a VehiclePositionsProvider');
  }
  return actions;
}

/**
 * Selects the vehicles of a view: `select(settings)` starts or retargets the subscription,
 * `select(null)` and `release()` end it. Only the latest selecting view can end it.
 */
export function useVehiclePositionSelection() {
  const actions = useVehiclePositionActions();
  const owner = useRef(Symbol('vehiclePositionOwner'));
  return useMemo(
    () => ({
      select: settings => actions.select(settings, owner.current),
      release: () => actions.release(owner.current),
      // whether this view's selection is the live one
      isSelected: () => actions.isSelected(owner.current),
    }),
    [actions],
  );
}
