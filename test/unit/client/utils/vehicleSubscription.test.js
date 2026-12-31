import { describe, it, expect } from 'vitest';
import { getVehicleSubscription } from '../../../../src/client/utils/vehicleSubscription';

const resolverA = () => 'a';
const resolverB = () => 'b';
const config = {
  feedIds: ['A', 'B', 'C'],
  vehiclePositions: {
    A: { active: true, mqtt: 'broker', mqttTopicResolver: resolverA },
    B: { active: true, mqtt: 'broker', mqttTopicResolver: resolverB },
    C: { active: false, mqtt: 'broker' },
  },
};

describe('getVehicleSubscription', () => {
  it('follows every active feed when no entries are given', () => {
    const result = getVehicleSubscription(config);
    expect(result.feedId).toBe('A');
    expect(result.mqtt).toBe('broker');
    expect(result.options).toEqual([{ feedId: 'A' }, { feedId: 'B' }]);
    expect(result.resolvers).toEqual({ A: resolverA, B: resolverB });
  });

  it('keeps the entries of active feeds and drops the others', () => {
    const entries = [
      { feedId: 'C', route: '1' },
      { feedId: 'B', route: '2' },
      { feedId: 'X', route: '3' },
      { feedId: 'A', route: '4' },
    ];
    const result = getVehicleSubscription(config, entries);
    expect(result.feedId).toBe('B');
    expect(result.options).toEqual([entries[1], entries[3]]);
  });

  it('returns null when no entry has a feed with active real-time data', () => {
    expect(getVehicleSubscription(config, [{ feedId: 'C' }, { feedId: 'X' }])).toBeNull();
  });
});
