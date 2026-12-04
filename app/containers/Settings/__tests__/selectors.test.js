import { nativeTheme } from 'electron';
import * as selectors from '../selectors';
import { initialState } from '../reducers';
import { isPrereleaseVersion } from '../../../utils/funcs';
import {
  APP_THEME_MODE_TYPE,
  DEVICE_TYPE,
  FILE_EXPLORER_VIEW_TYPE,
  FILE_TRANSFER_DIRECTION,
  MTP_MODE,
} from '../../../enums';

// @electron/remote cannot be loaded outside of Electron
jest.mock('../../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => null,
}));

// loads the native Kalam MTP library, which the reducers do not use
jest.mock(
  '../../../data/file-explorer/controllers/FileExplorerController',
  () => ({})
);

// used by getAppThemeMode to resolve the 'auto' theme
jest.mock('electron', () => ({
  nativeTheme: { shouldUseDarkColors: false },
}));

jest.mock('../../../utils/funcs', () => ({
  ...jest.requireActual('../../../utils/funcs'),
  isPrereleaseVersion: jest.fn(() => false),
}));

const customSettings = {
  freshInstall: 1,
  onboarding: { lastFiredVersion: '3.3.0' },
  toggleSettings: true,
  enableAutoUpdateCheck: false,
  enableBackgroundAutoUpdate: false,
  enablePrereleaseUpdates: true,
  enableAnalytics: false,
  enableStatusBar: false,
  enableUsbHotplug: true,
  hideHiddenFiles: {
    [DEVICE_TYPE.local]: false,
    [DEVICE_TYPE.mtp]: true,
  },
  fileExplorerListingType: {
    [DEVICE_TYPE.local]: FILE_EXPLORER_VIEW_TYPE.list,
    [DEVICE_TYPE.mtp]: FILE_EXPLORER_VIEW_TYPE.grid,
  },
  appThemeMode: APP_THEME_MODE_TYPE.dark,
  showLocalPane: false,
  showLocalPaneOnLeftSide: false,
  showDirectoriesFirst: false,
  mtpMode: MTP_MODE.legacy,
  wasForcedToToggleMtpModeForMinOsRequirement: true,
  filesPreprocessingBeforeTransfer: {
    [FILE_TRANSFER_DIRECTION.upload]: false,
    [FILE_TRANSFER_DIRECTION.download]: true,
  },
};

const stateWith = (settings) => ({ Settings: settings });

describe('Settings selectors', () => {
  afterEach(() => {
    isPrereleaseVersion.mockReturnValue(false);
    nativeTheme.shouldUseDarkColors = false;
  });

  describe.each([
    ['makeFreshInstall', 'freshInstall'],
    ['makeOnboarding', 'onboarding'],
    ['makeToggleSettings', 'toggleSettings'],
    ['makeHideHiddenFiles', 'hideHiddenFiles'],
    ['makeFileExplorerListingType', 'fileExplorerListingType'],
    ['makeEnableAutoUpdateCheck', 'enableAutoUpdateCheck'],
    ['makeEnableBackgroundAutoUpdate', 'enableBackgroundAutoUpdate'],
    ['makeEnablePrereleaseUpdates', 'enablePrereleaseUpdates'],
    ['makeEnableAnalytics', 'enableAnalytics'],
    ['makeEnableStatusBar', 'enableStatusBar'],
    ['makeAppThemeModeSettings', 'appThemeMode'],
    ['makeMtpMode', 'mtpMode'],
    ['makeEnableUsbHotplug', 'enableUsbHotplug'],
    [
      'makeFilesPreprocessingBeforeTransfer',
      'filesPreprocessingBeforeTransfer',
    ],
    ['makeShowLocalPane', 'showLocalPane'],
    ['makeShowLocalPaneOnLeftSide', 'showLocalPaneOnLeftSide'],
    ['makeShowDirectoriesFirst', 'showDirectoriesFirst'],
  ])('%s', (selectorName, key) => {
    const selector = selectors[selectorName];

    it(`returns Settings.${key}`, () => {
      expect(selector(stateWith(customSettings))).toBe(customSettings[key]);
    });

    it('falls back to the initial state when Settings is missing', () => {
      expect(selector({})).toBe(initialState[key]);
    });
  });

  describe('makeEnablePrereleaseUpdates', () => {
    it('is always true when the app is a prerelease', () => {
      isPrereleaseVersion.mockReturnValue(true);

      expect(
        selectors.makeEnablePrereleaseUpdates(
          stateWith({ ...customSettings, enablePrereleaseUpdates: false })
        )
      ).toBe(true);
    });
  });

  describe('makeAppThemeMode', () => {
    it.each([APP_THEME_MODE_TYPE.dark, APP_THEME_MODE_TYPE.light])(
      'returns %s when it is the setting',
      (mode) => {
        expect(
          selectors.makeAppThemeMode(
            stateWith({ ...customSettings, appThemeMode: mode })
          )
        ).toBe(mode);
      }
    );

    it.each([
      [true, APP_THEME_MODE_TYPE.dark],
      [false, APP_THEME_MODE_TYPE.light],
    ])(
      'follows the system theme in auto mode (dark system: %s)',
      (shouldUseDarkColors, expected) => {
        nativeTheme.shouldUseDarkColors = shouldUseDarkColors;

        expect(
          selectors.makeAppThemeMode(
            stateWith({
              ...customSettings,
              appThemeMode: APP_THEME_MODE_TYPE.auto,
            })
          )
        ).toBe(expected);
      }
    );

    it('uses the initial setting (auto) when Settings is missing', () => {
      nativeTheme.shouldUseDarkColors = true;

      expect(selectors.makeAppThemeMode({})).toBe(APP_THEME_MODE_TYPE.dark);
    });
  });

  describe('makeCommonSettings', () => {
    it('returns the initial state when Settings is missing', () => {
      expect(selectors.makeCommonSettings({})).toEqual(initialState);
    });

    it('returns the stored values for every known key', () => {
      expect(selectors.makeCommonSettings(stateWith(customSettings))).toEqual(
        customSettings
      );
    });

    it('drops unknown keys and fills missing keys with defaults', () => {
      expect(
        selectors.makeCommonSettings(
          stateWith({ enableAnalytics: false, unknownKey: 'value' })
        )
      ).toEqual({ ...initialState, enableAnalytics: false });
    });
  });
});
