import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import isEqual from 'lodash/isEqual';
import { unixTime } from '../utils/timeUtils';
import { startMqttClient, changeTopics, topicMatches } from '../utils/mqttClient';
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

  const [actions] = useState(() => {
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
      current.vehicles = {};
      publish();
    };
    const isCurrentTopic = topic =>
      !current.topics || current.topics.some(pattern => topicMatches(pattern, topic));
    // topic tells which subscription delivered the message; late ones from replaced topics are dropped
    const handleMessage = (message, topic) => {
      if (!message || !current.active || !isCurrentTopic(topic)) {
        return;
      }
      const receivedAt = unixTime();
      const messages = Array.isArray(message) ? message : [message];
      messages.forEach(msg => {
        current.vehicles[msg.id] = { ...msg, receivedAt, topic };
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
    const setTopics = topics => {
      current.topics = topics;
      current.vehicles = Object.fromEntries(
        Object.entries(current.vehicles).filter(([, vehicle]) => isCurrentTopic(vehicle.topic)),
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
      const data = await startMqttClient(settings, (message, topic) => {
        if (generation === current.generation) {
          handleMessage(message, topic);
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
    current.sweep = () => {
      if (current.active && dropStale()) {
        publish();
      }
    };
    return {
      select,
      release,
      isSelected: owner => current.owner === owner,
      // pass undefined to show all vehicles
      setFilter: newFilter => setFilter(prev => (isEqual(prev, newFilter) ? prev : newFilter)),
    };
  });

  useEffect(() => {
    state.current.active = true;
    return () => {
      state.current.active = false;
      state.current.stop();
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => state.current.sweep(), SWEEP_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  // vehicles selected by the map's filter, or all of them when no map has set one
  const vehicles = useMemo(
    () => filterVehicles(Object.values(allVehicles), filter, config),
    [allVehicles, filter],
  );
  const value = useMemo(() => ({ vehicles }), [vehicles]);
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
