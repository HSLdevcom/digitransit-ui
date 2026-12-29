import { act, render } from '@testing-library/react';
import {
  RealTimeInformationProvider,
  useRealTimeInformation,
} from '../../../../src/client/hooks/RealTimeInformationContext';
import { ConfigProvider } from '../../../../src/client/hooks/ConfigContext';
import { mockContext } from '../../helpers/mock-context';
import * as mqttClient from '../../../../src/client/utils/mqttClient';

const config = { ...mockContext.config, realTime: { HSL: {} } };
function wrapper({ children }) {
  return (
    <ConfigProvider value={config}>
      <RealTimeInformationProvider>{children}</RealTimeInformationProvider>
    </ConfigProvider>
  );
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

describe('RealTimeInformationProvider', () => {
  let startMqttClient;
  let changeTopics;

  beforeEach(() => {
    vi.useFakeTimers();
    startMqttClient = vi.spyOn(mqttClient, 'startMqttClient');
    changeTopics = vi.spyOn(mqttClient, 'changeTopics').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('publishes the first message immediately and buffers subsequent messages', () => {
    const { result } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    act(() => actions.handleMessage({ id: 'one', lat: 1 }));
    const firstSnapshot = result.current.vehicles;
    expect(firstSnapshot[0].receivedAt).toBe(Math.floor(Date.now() / 1000));
    act(() => actions.handleMessage([{ id: 'one', lat: 2 }, { id: 'two' }]));
    expect(result.current.vehicles).toBe(firstSnapshot);
    expect(actions.getVehicle('one').lat).toBe(2);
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
    const { result } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    const owner = Symbol('owner');
    await act(() => actions.select({ mqtt: 'url' }, owner));
    act(() =>
      actions.handleMessage([
        { id: 'one', route: 'HSL:1' },
        { id: 'two', route: 'HSL:2' },
      ]),
    );
    act(() => actions.select({ mqtt: 'url', options: [{ route: '1' }] }, owner));
    expect(result.current.vehicles.map(v => v.id)).toEqual(['one']);
    act(() => actions.handleMessage({ id: 'two', route: 'HSL:2' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.vehicles.map(v => v.id)).toEqual(['one']);
  });

  it('exposes the vehicles selected by the filter', () => {
    const { result } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    act(() =>
      actions.handleMessage([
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

  it('drops vehicles that have not been updated for 3 minutes', () => {
    const { result } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    act(() => actions.handleMessage({ id: 'old', route: 'HSL:1', lat: 60, long: 24 }));
    act(() => {
      vi.advanceTimersByTime(100000);
    });
    act(() => actions.handleMessage({ id: 'fresh', route: 'HSL:1', lat: 60, long: 24 }));
    act(() => {
      vi.advanceTimersByTime(100000);
    });
    expect(result.current.vehicles.map(v => v.id)).toEqual(['fresh']);
  });

  it('ends the client and its timers when the provider unmounts', async () => {
    const client = { end: vi.fn() };
    startMqttClient.mockResolvedValue({ client, topics: ['old'] });
    const { result, unmount } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    await act(() => actions.select({ mqtt: 'url' }, Symbol('owner')));
    act(() => actions.handleMessage({ id: 'one' }));
    act(() => actions.handleMessage({ id: 'two' }));
    unmount();
    expect(client.end).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('retargets the subscription on select and ignores a release by a previous owner', async () => {
    const client = { end: vi.fn() };
    startMqttClient.mockResolvedValue({ client, topics: ['a'] });
    const { result } = renderHook(useRealTimeInformation, { wrapper });
    const { actions } = result.current;
    const first = Symbol('first');
    const second = Symbol('second');

    await act(() => actions.select({ mqtt: 'url', options: [{ route: '1' }] }, first));
    expect(startMqttClient).toHaveBeenCalledTimes(1);
    act(() => actions.handleMessage({ id: 'other', route: 'HSL:2' }));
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
    const { result } = renderHook(useRealTimeInformation, { wrapper });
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
    const { result } = renderHook(useRealTimeInformation, { wrapper });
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
