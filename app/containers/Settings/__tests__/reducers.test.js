import reducer, { initialState } from '../reducers';
import { actionTypes } from '../actions';
import {
  APP_THEME_MODE_TYPE,
  DEVICE_TYPE,
  FILE_EXPLORER_VIEW_TYPE,
  FILE_TRANSFER_DIRECTION,
  MTP_MODE,
} from '../../../enums';
import { deepFreeze } from '../../../__tests__/helpers/deepFreeze';

// @electron/remote cannot be loaded outside of Electron
jest.mock('../../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => null,
}));

// loads the native Kalam MTP library, which the reducers do not use
jest.mock(
  '../../../data/file-explorer/controllers/FileExplorerController',
  () => ({})
);

jest.mock('../../../utils/funcs', () => ({
  ...jest.requireActual('../../../utils/funcs'),
  isPrereleaseVersion: jest.fn(() => false),
}));

describe('Settings reducer', () => {
  let state;

  beforeEach(() => {
    state = deepFreeze(reducer(undefined, { type: '@@INIT' }));
  });

  describe('initial state', () => {
    it('has the expected defaults', () => {
      expect(state).toEqual({
        freshInstall: 0,
        onboarding: { lastFiredVersion: null },
        toggleSettings: false,
        enableAutoUpdateCheck: true,
        enableBackgroundAutoUpdate: true,
        enablePrereleaseUpdates: false,
        enableAnalytics: true,
        enableStatusBar: true,
        enableUsbHotplug: false,
        hideHiddenFiles: {
          [DEVICE_TYPE.local]: true,
          [DEVICE_TYPE.mtp]: true,
        },
        fileExplorerListingType: {
          [DEVICE_TYPE.local]: FILE_EXPLORER_VIEW_TYPE.grid,
          [DEVICE_TYPE.mtp]: FILE_EXPLORER_VIEW_TYPE.grid,
        },
        appThemeMode: APP_THEME_MODE_TYPE.auto,
        showLocalPane: true,
        showLocalPaneOnLeftSide: true,
        showDirectoriesFirst: true,
        mtpMode: MTP_MODE.kalam,
        wasForcedToToggleMtpModeForMinOsRequirement: false,
        filesPreprocessingBeforeTransfer: {
          [FILE_TRANSFER_DIRECTION.upload]: true,
          [FILE_TRANSFER_DIRECTION.download]: true,
        },
      });
      expect(state).toBe(initialState);
    });

    it('enables prerelease updates when the app is a prerelease', () => {
      jest.isolateModules(() => {
        // eslint-disable-next-line global-require
        require('../../../utils/funcs').isPrereleaseVersion.mockReturnValue(
          true
        );

        // eslint-disable-next-line global-require
        const isolated = require('../reducers');

        expect(isolated.initialState.enablePrereleaseUpdates).toBe(true);
      });
    });
  });

  it('returns the same state for an unknown action', () => {
    expect(reducer(state, { type: 'UNKNOWN' })).toBe(state);
  });

  it('sets freshInstall on FRESH_INSTALL', () => {
    expect(
      reducer(state, { type: actionTypes.FRESH_INSTALL, payload: 1 })
        .freshInstall
    ).toBe(1);
  });

  it('merges the payload into onboarding on SET_ONBOARDING', () => {
    const withOnboarding = deepFreeze({
      ...state,
      onboarding: { lastFiredVersion: '3.0.0', other: true },
    });

    expect(
      reducer(withOnboarding, {
        type: actionTypes.SET_ONBOARDING,
        payload: { lastFiredVersion: '3.3.0' },
      }).onboarding
    ).toEqual({ lastFiredVersion: '3.3.0', other: true });
  });

  it('sets toggleSettings on TOGGLE_SETTINGS', () => {
    expect(
      reducer(state, { type: actionTypes.TOGGLE_SETTINGS, payload: true })
        .toggleSettings
    ).toBe(true);
  });

  it('sets hideHiddenFiles for the given device only on HIDE_HIDDEN_FILES', () => {
    expect(
      reducer(state, {
        type: actionTypes.HIDE_HIDDEN_FILES,
        deviceType: DEVICE_TYPE.mtp,
        payload: false,
      }).hideHiddenFiles
    ).toEqual({
      [DEVICE_TYPE.local]: true,
      [DEVICE_TYPE.mtp]: false,
    });
  });

  it('sets the listing type for the given device only on FILE_EXPLORER_LISTING_TYPE', () => {
    expect(
      reducer(state, {
        type: actionTypes.FILE_EXPLORER_LISTING_TYPE,
        deviceType: DEVICE_TYPE.local,
        payload: FILE_EXPLORER_VIEW_TYPE.list,
      }).fileExplorerListingType
    ).toEqual({
      [DEVICE_TYPE.local]: FILE_EXPLORER_VIEW_TYPE.list,
      [DEVICE_TYPE.mtp]: FILE_EXPLORER_VIEW_TYPE.grid,
    });
  });

  it('sets a single key on COMMON_SETTINGS', () => {
    const nextState = reducer(state, {
      type: actionTypes.COMMON_SETTINGS,
      payload: { key: 'enableStatusBar', value: false },
    });

    expect(nextState).toEqual({ ...state, enableStatusBar: false });
  });

  it('merges the whole payload on COPY_JSON_FILE_TO_SETTINGS', () => {
    const nextState = reducer(state, {
      type: actionTypes.COPY_JSON_FILE_TO_SETTINGS,
      payload: { appThemeMode: APP_THEME_MODE_TYPE.dark, mtpMode: 'legacy' },
    });

    expect(nextState).toEqual({
      ...state,
      appThemeMode: APP_THEME_MODE_TYPE.dark,
      mtpMode: MTP_MODE.legacy,
    });
  });

  describe('SET_FILES_PREPROCESSING_BEFORE_TRANSFER', () => {
    it('sets the value for the given direction only', () => {
      expect(
        reducer(state, {
          type: actionTypes.SET_FILES_PREPROCESSING_BEFORE_TRANSFER,
          payload: {
            direction: FILE_TRANSFER_DIRECTION.download,
            value: false,
          },
        }).filesPreprocessingBeforeTransfer
      ).toEqual({
        [FILE_TRANSFER_DIRECTION.upload]: true,
        [FILE_TRANSFER_DIRECTION.download]: false,
      });
    });

    it('throws on an unknown direction outside production', () => {
      expect(() =>
        reducer(state, {
          type: actionTypes.SET_FILES_PREPROCESSING_BEFORE_TRANSFER,
          payload: { direction: 'sideways', value: false },
        })
      ).toThrow();
    });
  });
});
