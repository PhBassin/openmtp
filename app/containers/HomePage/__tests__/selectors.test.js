import * as selectors from '../selectors';
import { initialState } from '../reducers';
import { DEVICE_TYPE } from '../../../enums';

// @electron/remote cannot be loaded outside of Electron
jest.mock('../../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => null,
}));

// loads the native Kalam MTP library, which the selectors do not use
jest.mock(
  '../../../data/file-explorer/controllers/FileExplorerController',
  () => ({})
);

const customHome = {
  focussedFileExplorerDeviceType: {
    accelerator: DEVICE_TYPE.mtp,
    onClick: DEVICE_TYPE.mtp,
    value: DEVICE_TYPE.mtp,
  },
  toolbarList: { [DEVICE_TYPE.local]: {}, [DEVICE_TYPE.mtp]: {} },
  sidebarFavouriteList: { top: [], bottom: [] },
  currentBrowsePath: { [DEVICE_TYPE.local]: '/tmp', [DEVICE_TYPE.mtp]: '/' },
  directoryLists: { [DEVICE_TYPE.local]: {}, [DEVICE_TYPE.mtp]: {} },
  mtpDevice: { isAvailable: true, error: null, isLoading: false, info: {} },
  contextMenuList: { [DEVICE_TYPE.local]: {}, [DEVICE_TYPE.mtp]: {} },
  mtpStoragesList: {
    65537: { name: 'Internal storage', selected: false },
    131073: { name: 'SD card', selected: true },
  },
  fileTransfer: {
    clipboard: { queue: ['/a'], source: DEVICE_TYPE.local },
    progress: { toggle: true, values: [] },
  },
  filesDrag: { enter: true },
};

const stateWith = (home) => ({ Home: home });

describe('Home selectors', () => {
  describe.each([
    ['makeFocussedFileExplorerDeviceType', 'focussedFileExplorerDeviceType'],
    ['makeToolbarList', 'toolbarList'],
    ['makeSidebarFavouriteList', 'sidebarFavouriteList'],
    ['makeCurrentBrowsePath', 'currentBrowsePath'],
    ['makeDirectoryLists', 'directoryLists'],
    ['makeMtpDevice', 'mtpDevice'],
    ['makeContextMenuList', 'contextMenuList'],
    ['makeMtpStoragesList', 'mtpStoragesList'],
    ['makeFilesDrag', 'filesDrag'],
  ])('%s', (selectorName, key) => {
    const selector = selectors[selectorName];

    it(`returns Home.${key}`, () => {
      expect(selector(stateWith(customHome))).toBe(customHome[key]);
    });

    it('falls back to the initial state when Home is missing', () => {
      expect(selector({})).toBe(initialState[key]);
    });
  });

  describe.each([
    ['makeFileTransferClipboard', 'clipboard'],
    ['makeFileTransferProgess', 'progress'],
  ])('%s', (selectorName, key) => {
    const selector = selectors[selectorName];

    it(`returns Home.fileTransfer.${key}`, () => {
      expect(selector(stateWith(customHome))).toBe(
        customHome.fileTransfer[key]
      );
    });

    it('falls back to the initial state when Home is missing', () => {
      expect(selector({})).toBe(initialState.fileTransfer[key]);
    });
  });

  describe('makeStorageId', () => {
    it('returns the id of the selected storage as a number', () => {
      expect(selectors.makeStorageId(stateWith(customHome))).toBe(131073);
    });

    it('returns null when no storage is selected', () => {
      expect(
        selectors.makeStorageId(
          stateWith({
            ...customHome,
            mtpStoragesList: { 65537: { name: 'Internal', selected: false } },
          })
        )
      ).toBeNull();
    });

    it('returns null when there is no storage', () => {
      expect(
        selectors.makeStorageId(
          stateWith({ ...customHome, mtpStoragesList: {} })
        )
      ).toBeNull();
    });

    it('returns an empty object when Home is missing', () => {
      expect(selectors.makeStorageId({})).toEqual({});
    });
  });
});
