import { act, render } from '@testing-library/react';
import {
  VehiclePositionsProvider,
  useVehiclePositionActions,
  useVehiclePositions,
} from '../../../../src/client/hooks/VehiclePositionsContext';
import { ConfigProvider } from '../../../../src/client/hooks/ConfigContext';
import { mockContext } from '../../helpers/mock-context';
import * as mqttClient from '../../../../src/client/utils/mqttClient';

const config = { ...mockContext.config, vehiclePositions: { HSL: {} } };
function wrapper({ children }) {
  return (
    <ConfigProvider value={config}>
      <VehiclePositionsProvider>{children}</VehiclePositionsProvider>
    </ConfigProvider>
  );
}

function useProvider() {
  return { ...useVehiclePositions(), actions: useVehiclePositionActions() };
}

function renderHook(hook, { wrapper: Wrapper }) {
  const result = {};
  function Consumer() {
    result.current = hook();
    return null;
  }
  return {
    result,
    ...render(
      <Wrapper>
        <Consumer />
      </Wrapper>,
    ),
  };
}

describe('VehiclePositionsProvider', () => {
  let startMqttClient;
  // delivers a message through the latest subscription
  const emit = message => startMqttClient.mock.lastCall[1](message);
  let changeTopics;

  beforeEach(() => {
    vi.useFakeTimers();
    startMqttClient = vi
      .spyOn(mqttClient, 'startMqttClient')
      .mockResolvedValue({ client: { end: vi.fn() }, topics: [] });
    changeTopics = vi.spyOn(mqttClient, 'changeTopics').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('publishes the first message immediately and buffers subsequent messages', async () => {
    const { result } = renderHook(useProvider, { wrapper });
    await act(() => result.current.actions.select({ mqtt: 'url' }, Symbol('owner')));
    act(() => emit({ id: 'one', lat: 1 }));
    const firstSnapshot = result.current.vehicles;
    expect(firstSnapshot[0].receivedAt).toBe(Math.floor(Date.now() / 1000));
    act(() => emit([{ id: 'one', lat: 2 }, { id: 'two' }]));
    expect(result.current.vehicles).toBe(firstSnapshot);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.vehicles[0].lat).toBe(2);
    expect(result.current.vehicles[1].id).toBe('two');
    expect(firstSnapshot[0].lat).toBe(1);
  });

  it('prunes vehicles on selection changes and rejects messages from old routes', async () => {
    const client = { end: vi.fn() };
    startMqttClient.mockResolvedValue({ client, topics: ['all'] });
    changeTopics.mockImplementation((settings, onTopicsChanged) =>
      onTopicsChanged({ topics: ['route/1'], topicsByRoute: { 1: 'route/1' } }),
    );
    const { result } = renderHook(useProvider, { wrapper });
    const { actions } = result.current;
    const owner = Symbol('owner');
    await act(() => actions.select({ mqtt: 'url' }, owner));
    act(() =>
      emit([
        { id: 'one', route: 'HSL:1' },
        { id: 'two', route: 'HSL:2' },
      ]),
    );
    act(() => actions.select({ mqtt: 'url', options: [{ route: '1' }] }, owner));
    expect(result.current.vehicles.map(v => v.id)).toEqual(['one']);
    act(() => emit({ id: 'two', route: 'HSL:2' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.vehicles.map(v => v.id)).toEqual(['one']);
  });

  it('exposes the vehicles selected by the filter', async () => {
    const { result } = renderHook(useProvider, { wrapper });
    const { actions } = result.current;
    await act(() => actions.select({ mqtt: 'url' }, Symbol('owner')));
    act(() =>
      emit([
        { id: 'one', route: 'HSL:1', direction: 0, lat: 60, long: 24 },
        { id: 'two', route: 'HSL:1', direction: 1, lat: 60, long: 24 },
      ]),
    );
    expect(result.current.vehicles).toHaveLength(2);

    act(() => actions.setFilter({ direction: 1 }));
    expect(result.current.vehicles.map(v => v.id)).toEqual(['two']);

    act(() => actions.setFilter(undefined));
    expect(result.current.vehicles).toHaveLength(2);
  });

  it('drops vehicles that have not been updated for 3 minutes', async () => {
    const { result } = renderHook(useProvider, { wrapper });
    await act(() => result.current.actions.select({ mqtt: 'url' }, Symbol('owner')));
    act(() => emit({ id: 'old', route: 'HSL:1', lat: 60, long: 24 }));
    act(() => {
      vi.advanceTimersByTime(100000);
    });
    act(() => emit({ id: 'fresh', route: 'HSL:1', lat: 60, long: 24 }));
    act(() => {
      vi.advanceTimersByTime(100000);
    });
    expect(result.current.vehicles.map(v => v.id)).toEqual(['fresh']);
  });

  it('ends the client and its timers when the provider unmounts', async () => {
    const client = { end: vi.fn() };
    startMqttClient.mockResolvedValue({ client, topics: ['old'] });
    const { result, unmount } = renderHook(useProvider, { wrapper });
    const { actions } = result.current;
    await act(() => actions.select({ mqtt: 'url' }, Symbol('owner')));
    act(() => emit({ id: 'one' }));
    act(() => emit({ id: 'two' }));
    unmount();
    expect(client.end).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('retargets the subscription on select and ignores a release by a previous owner', async () => {
    const client = { end: vi.fn() };
    startMqttClient.mockResolvedValue({ client, topics: ['a'] });
    const { result } = renderHook(useProvider, { wrapper });
    const { actions } = result.current;
    const first = Symbol('first');
    const second = Symbol('second');

    await act(() => actions.select({ mqtt: 'url', options: [{ route: '1' }] }, first));
    expect(startMqttClient).toHaveBeenCalledTimes(1);
    act(() => emit({ id: 'other', route: 'HSL:2' }));
    expect(result.current.vehicles).toEqual([]);

    act(() => actions.select({ mqtt: 'url', options: [{ route: '3' }] }, second));
    expect(changeTopics).toHaveBeenCalledWith(
      expect.objectContaining({ client, oldTopics: ['a'] }),
      expect.any(Function),
    );
    expect(actions.isSelected(second)).toBe(true);
    expect(actions.isSelected(first)).toBe(false);

    act(() => actions.release(first));
    expect(client.end).not.toHaveBeenCalled();
    act(() => actions.release(second));
    expect(client.end).toHaveBeenCalledTimes(1);
  });

  it('discards connections and messages that resolve after stopping', async () => {
    let resolve;
    const client = { end: vi.fn() };
    startMqttClient.mockImplementation(
      () =>
        new Promise(done => {
          resolve = done;
        }),
    );
    const { result } = renderHook(useProvider, { wrapper });
    const owner = Symbol('owner');
    let started;
    act(() => {
      started = result.current.actions.select({}, owner);
    });
    const onMessage = startMqttClient.mock.calls[0][1];
    act(() => result.current.actions.release(owner));
    await act(async () => {
      resolve({ client, topics: [] });
      await started;
    });
    act(() => onMessage({ id: 'stale' }));
    expect(client.end).toHaveBeenCalledTimes(1);
    expect(result.current.vehicles).toEqual([]);
  });

  it('keeps the newest connection when starts resolve out of order', async () => {
    const resolvers = [];
    startMqttClient.mockImplementation(
      () =>
        new Promise(resolve => {
          resolvers.push(resolve);
        }),
    );
    const { result } = renderHook(useProvider, { wrapper });
    const { actions } = result.current;
    const owner = Symbol('owner');
    const oldClient = { end: vi.fn() };
    const newClient = { end: vi.fn() };
    let first;
    let second;
    act(() => {
      first = actions.select({ mqtt: 'old' }, owner);
      second = actions.select({ mqtt: 'new' }, owner);
    });
    await act(async () => {
      resolvers[1]({ client: newClient, topics: ['new'] });
      await second;
      resolvers[0]({ client: oldClient, topics: ['old'] });
      await first;
    });
    expect(oldClient.end).toHaveBeenCalledTimes(1);
    expect(newClient.end).not.toHaveBeenCalled();
    act(() => startMqttClient.mock.calls[0][1]({ id: 'old' }));
    expect(result.current.vehicles).toEqual([]);
  });
});
