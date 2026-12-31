import { describe, it, expect } from 'vitest';
import { getCanvasFont } from '../../../../src/client/utils/mapIconUtils';

describe('getCanvasFont', () => {
  it('uses the narrow font stack of the config', () => {
    const config = { fonts: { narrow: "'Roboto Condensed', arial, serif" } };
    expect(getCanvasFont(10.8, config)).toBe("10.8px 'Roboto Condensed', arial, serif");
  });
});
