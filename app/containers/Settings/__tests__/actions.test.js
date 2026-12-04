import { actionTypes, setCommonSettings } from '../actions';
import { initialState } from '../reducers';
import { DEVICE_TYPE } from '../../../enums';

// @electron/remote cannot be loaded outside of Electron
jest.mock('../../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => null,
}));

// loads the native Kalam MTP library, which setCommonSettings does not use
jest.mock(
  '../../../data/file-explorer/controllers/FileExplorerController',
  () => ({})
);

jest.mock('../../../services/analytics', () => ({
  analyticsService: { sendEvent: jest.fn() },
}));

jest.mock('../../../helpers/storageHelper', () => ({
  settingsStorage: { setAll: jest.fn() },
}));

describe('setCommonSettings', () => {
  it('throws an Error when the settings key is unknown', () => {
    const fn = () =>
      setCommonSettings(
        { key: 'unknownKey', value: true },
        DEVICE_TYPE.local,
        () => ({ Settings: initialState })
      );

    // exact message and Error type: toThrow(new Error(m)) alone also accepts a thrown string
    expect(fn).toThrow(Error);
    expect(fn).toThrow(new Error('invalid settings key: unknownKey'));
  });

  it('returns a thunk that dispatches the setting for a known key', async () => {
    const dispatch = jest.fn();
    const thunk = setCommonSettings(
      { key: 'hideHiddenFiles', value: initialState.hideHiddenFiles },
      DEVICE_TYPE.local,
      () => ({ Settings: initialState })
    );

    await thunk(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      type: actionTypes.COMMON_SETTINGS,
      deviceType: DEVICE_TYPE.local,
      payload: {
        key: 'hideHiddenFiles',
        value: initialState.hideHiddenFiles,
      },
    });
  });
});
