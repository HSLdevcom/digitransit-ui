import defaultConfig from '../../../../src/server/configs/default';
import * as utils from '../../../../src/client/utils/planParamUtil';
import { setCustomizedSettings } from '../../../../src/client/utils/localStorage';

const from = 'Kera, Espoo::60.217992,24.75494';
const to = 'Leppävaara, Espoo::60.219235,24.81329';
const defaultProps = { params: { from, to }, location: { query: {} } };

const config = {
  modeToOTP: { bus: 'BUS', walk: 'WALK', citybike: 'BICYCLE_RENT' },
  transportModes: {
    bus: { availableForSelection: true, defaultValue: true },
    citybike: { availableForSelection: true, defaultValue: false },
  },
  vehicleRental: {
    networks: {
      smoove: {
        icon: 'citybike',
        name: { fi: 'Helsinki ja Espoo', sv: 'Helsingfors och Esbo', en: 'Helsinki and Espoo' },
        type: 'citybike',
      },
    },
  },
  defaultSettings: { walkSpeed: 1.2, bikeSpeed: 5.55 },
  defaultOptions: {
    walkSpeed: [0.69, 0.97, 1.2, 1.67, 2.22],
    bikeSpeed: [2.77, 4.15, 5.55, 6.94, 8.33],
  },
  modesWithNoBike: [],
};

describe('planParamUtil', () => {
  describe('getPlanParams', () => {
    it('should return mode defaults from config if modes are missing from the localStorage', () => {
      const params = utils.getPlanParams(config, defaultProps, utils.PLANTYPE.TRANSIT);
      const modes = params.modes.transit.transit;
      expect(modes).toEqual([{ mode: 'BUS' }]);
    });

    it('should ignore localstorage modes if useDefaultModes is true', () => {
      setCustomizedSettings({ modes: ['BUS', 'SUBWAY'] });
      const params = utils.getPlanParams(config, defaultProps, utils.PLANTYPE.TRANSIT, true);
      const modes = params.modes.transit.transit;
      expect(modes).toEqual([{ mode: 'BUS' }]);
    });

    it('should use bikeSpeed from localStorage to find closest possible option in config', () => {
      setCustomizedSettings({ bikeSpeed: 20 });
      const params = utils.getPlanParams(defaultConfig, defaultProps, utils.PLANTYPE.TRANSIT);
      const { bikeSpeed } = params;
      expect(bikeSpeed).toBe(Math.max(...defaultConfig.defaultOptions.bikeSpeed));
    });

    it('should contain all the default settings', () => {
      const defaultKeys = Object.keys(utils.getDefaultSettings(defaultConfig));
      const paramsKeys = Object.keys(
        utils.getPlanParams(
          defaultConfig,
          { params: { from, to }, location: { query: {} } },
          utils.PLANTYPE.TRANSIT,
        ),
      );
      const missing = defaultKeys.filter(key => !paramsKeys.includes(key));
      expect(missing).toEqual([]);
    });

    it('should not include CITYBIKE in bikepark modes', () => {
      setCustomizedSettings({ modes: ['CITYBIKE', 'BUS'] });
      const params = utils.getPlanParams(
        defaultConfig,
        { params: { from, to }, location: { query: {} } },
        utils.PLANTYPE.TRANSIT,
      );
      const modes = params.modes.transit.transit;
      expect(modes).toEqual([{ mode: 'BUS' }]);
    });
  });

  describe('getDefaultSettings', () => {
    it('should include a modes array', () => {
      const defaultSettings = utils.getDefaultSettings(defaultConfig);
      expect(Array.isArray(defaultSettings.modes)).toBe(true);
    });
  });

  describe('getSettings', () => {
    it('current settings should equal default settings if no user set settings', () => {
      const defaultSettings = utils.getDefaultSettings(defaultConfig);
      const currentSettings = utils.getSettings(defaultConfig);
      expect(defaultSettings).toEqual(currentSettings);
    });

    it('setting custom settings should make default settings differ from current settings', () => {
      setCustomizedSettings({ modes: ['BUS', 'TRAM', 'FERRY', 'SUBWAY', 'RAIL', 'WALK'] });

      const defaultSettings = utils.getDefaultSettings(defaultConfig);
      const currentSettings = utils.getSettings(defaultConfig);
      expect(defaultSettings).not.toEqual(currentSettings);
    });

    it('order of set custom settings should not affect default and current settings comparison', () => {
      const defaultSettings = utils.getDefaultSettings(defaultConfig);
      setCustomizedSettings({ modes: defaultSettings.modes.slice().reverse() });
      const currentSettings = utils.getSettings(defaultConfig);
      expect(defaultSettings).toEqual(currentSettings);
    });

    it('unavailable modes should not exist in current settings', () => {
      setCustomizedSettings({ modes: ['BUS', 'WALK', 'FOO'] });
      const currentSettings = utils.getSettings(defaultConfig);
      expect(currentSettings.modes.length).toBe(1);
      expect(currentSettings.modes).not.toContain('FOO');
    });
  });

  describe('getItineraryDisplayFlags', () => {
    const enabledConfig = { showDisclaimer: true, personalization: true };
    const enabledSettings = { personalization: true };
    const transitLegs = [{ transitLeg: false }, { transitLeg: true }];

    it.each([
      [true, undefined, true],
      [true, '0', true],
      [true, 'walk', false],
      [true, 'bike', false],
      [true, 'bikeAndVehicle', true],
      [true, 'car', true],
      [true, 'carAndVehicle', true],
      [true, 'parkAndRide', true],
      [false, undefined, false],
      [false, 'walk', false],
    ])('sets the disclaimer flag for config %s and hash %s', (showDisclaimer, hash, expected) => {
      expect(
        utils.getItineraryDisplayFlags({
          config: { ...enabledConfig, showDisclaimer },
          legs: transitLegs,
          hash,
          settings: enabledSettings,
        }),
      ).toStrictEqual({ shouldShowDisclaimer: expected, shouldShowFeedback: true });
    });

    it.each([
      [false, false, false, false],
      [false, false, true, false],
      [false, true, false, false],
      [false, true, true, false],
      [true, false, false, false],
      [true, false, true, false],
      [true, true, false, false],
      [true, true, true, true],
    ])(
      'sets the feedback flag for transit %s, config %s and settings %s',
      (hasTransit, personalization, userPersonalization, expected) => {
        expect(
          utils.getItineraryDisplayFlags({
            config: { ...enabledConfig, personalization },
            legs: hasTransit ? transitLegs : [{ transitLeg: false }],
            hash: '0',
            settings: { personalization: userPersonalization },
          }),
        ).toStrictEqual({ shouldShowDisclaimer: true, shouldShowFeedback: expected });
      },
    );

    it('does not show feedback for an empty list of legs', () => {
      expect(
        utils.getItineraryDisplayFlags({
          config: enabledConfig,
          legs: [],
          hash: '0',
          settings: enabledSettings,
        }),
      ).toStrictEqual({ shouldShowDisclaimer: true, shouldShowFeedback: false });
    });

    it('preserves unset configuration flags', () => {
      expect(
        utils.getItineraryDisplayFlags({ config: {}, legs: transitLegs, hash: '0', settings: {} }),
      ).toStrictEqual({ shouldShowDisclaimer: undefined, shouldShowFeedback: undefined });
    });
  });

  describe('hasCustomizedSettings', () => {
    const taxiConfig = {
      ...config,
      defaultSettings: { ...config.defaultSettings, includeTaxiSuggestions: true },
      flex: { external: { enabled: false } },
      taxiZone: { enabled: false },
    };

    afterEach(() => setCustomizedSettings({}));

    it('ignores taxi setting when its switch is not visible', () => {
      setCustomizedSettings({ includeTaxiSuggestions: false });
      expect(utils.hasCustomizedSettings(taxiConfig)).toBe(false);
    });

    it('detects non-default taxi setting when its switch is visible', () => {
      setCustomizedSettings({ includeTaxiSuggestions: false });
      const visible = { ...taxiConfig, flex: { external: { enabled: true } } };
      expect(utils.hasCustomizedSettings(visible)).toBe(true);
    });
  });
});
