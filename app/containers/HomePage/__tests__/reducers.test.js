import reducer, { initialState } from '../reducers';
import { actionTypes } from '../actions';
import { DEVICE_TYPE } from '../../../enums';
import { DEVICES_DEFAULT_PATH } from '../../../constants';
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

describe('Home reducer', () => {
  let state;

  beforeEach(() => {
    state = deepFreeze(reducer(undefined, { type: '@@INIT' }));
  });

  describe('initial state', () => {
    it('is the exported initial state', () => {
      expect(state).toBe(initialState);
    });

    it('focusses the local file explorer', () => {
      expect(state.focussedFileExplorerDeviceType).toEqual({
        accelerator: DEVICE_TYPE.local,
        onClick: DEVICE_TYPE.local,
        value: DEVICE_TYPE.local,
      });
    });

    it.each([DEVICE_TYPE.local, DEVICE_TYPE.mtp])(
      'has an empty, unloaded, name-sorted listing for %s',
      (deviceType) => {
        expect(state.directoryLists[deviceType]).toEqual({
          order: 'asc',
          orderBy: 'name',
          queue: { selected: [] },
          nodes: [],
          isLoaded: false,
        });
      }
    );

    it('browses the default path of each device', () => {
      expect(state.currentBrowsePath).toEqual({
        [DEVICE_TYPE.local]: DEVICES_DEFAULT_PATH.local,
        [DEVICE_TYPE.mtp]: DEVICES_DEFAULT_PATH.mtp,
      });
    });

    it('has no MTP device, storage, transfer or drag in progress', () => {
      expect(state.mtpDevice).toEqual({
        isAvailable: false,
        error: null,
        isLoading: false,
        info: {},
      });
      expect(state.mtpStoragesList).toEqual({});
      expect(state.fileTransfer).toEqual({
        clipboard: { queue: [], source: null },
        progress: {
          toggle: false,
          titleText: null,
          bottomText: null,
          values: [],
        },
      });
      expect(state.filesDrag).toEqual({
        sourceDeviceType: null,
        destinationDeviceType: null,
        enter: false,
        lock: false,
        sameSourceDestinationLock: false,
      });
    });

    it('lists the toolbar and context menu entries of each device', () => {
      expect(Object.keys(state.toolbarList[DEVICE_TYPE.local])).toEqual([
        'up',
        'refresh',
        'listingType',
        'delete',
        'gitHub',
        'settings',
        'faqs',
      ]);
      expect(Object.keys(state.toolbarList[DEVICE_TYPE.mtp])).toEqual([
        'up',
        'refresh',
        'listingType',
        'delete',
        'storage',
        'mtpMode',
        'paypal',
        'buyMeACoffee',
        'settings',
      ]);
      expect(Object.keys(state.contextMenuList[DEVICE_TYPE.local])).toEqual([
        'rename',
        'copy',
        'copyToQueue',
        'paste',
        'newFolder',
        'showInEnclosingFolder',
      ]);
      expect(Object.keys(state.contextMenuList[DEVICE_TYPE.mtp])).toEqual([
        'rename',
        'copy',
        'copyToQueue',
        'paste',
        'newFolder',
      ]);
    });

    it('lists the sidebar favourites', () => {
      expect(state.sidebarFavouriteList.top.map(({ label }) => label)).toEqual([
        'Home',
        'Desktop',
        'Downloads',
        'Removable Disks',
        'Root',
      ]);
      expect(state.sidebarFavouriteList.bottom).toEqual([]);
    });
  });

  it('returns the same state for an unknown action', () => {
    expect(reducer(state, { type: 'UNKNOWN' })).toBe(state);
  });

  it('returns the same state for SET_MTP_ERRORS, which it does not handle', () => {
    expect(
      reducer(state, { type: actionTypes.SET_MTP_ERRORS, payload: {} })
    ).toBe(state);
  });

  it('merges the payload on SET_FOCUSSED_FILE_EXPLORER_DEVICE_TYPE', () => {
    expect(
      reducer(state, {
        type: actionTypes.SET_FOCUSSED_FILE_EXPLORER_DEVICE_TYPE,
        payload: { value: DEVICE_TYPE.mtp },
      }).focussedFileExplorerDeviceType
    ).toEqual({
      accelerator: DEVICE_TYPE.local,
      onClick: DEVICE_TYPE.local,
      value: DEVICE_TYPE.mtp,
    });
  });

  it('merges the sorting of the given device only on SET_SORTING_DIR_LISTS', () => {
    const nextState = reducer(state, {
      type: actionTypes.SET_SORTING_DIR_LISTS,
      deviceType: DEVICE_TYPE.mtp,
      payload: { order: 'desc', orderBy: 'size' },
    });

    expect(nextState.directoryLists[DEVICE_TYPE.mtp]).toEqual({
      ...state.directoryLists[DEVICE_TYPE.mtp],
      order: 'desc',
      orderBy: 'size',
    });
    expect(nextState.directoryLists[DEVICE_TYPE.local]).toBe(
      state.directoryLists[DEVICE_TYPE.local]
    );
  });

  it('replaces the selection of the given device on SET_SELECTED_DIR_LISTS', () => {
    const selected = ['/a', '/b'];
    const nextState = reducer(state, {
      type: actionTypes.SET_SELECTED_DIR_LISTS,
      deviceType: DEVICE_TYPE.local,
      payload: { selected },
    });

    expect(nextState.directoryLists[DEVICE_TYPE.local].queue).toEqual({
      selected,
    });
    expect(nextState.directoryLists[DEVICE_TYPE.mtp]).toBe(
      state.directoryLists[DEVICE_TYPE.mtp]
    );
  });

  it('sets the path of the given device on SET_CURRENT_BROWSE_PATH', () => {
    expect(
      reducer(state, {
        type: actionTypes.SET_CURRENT_BROWSE_PATH,
        deviceType: DEVICE_TYPE.mtp,
        payload: '/DCIM',
      }).currentBrowsePath
    ).toEqual({
      [DEVICE_TYPE.local]: DEVICES_DEFAULT_PATH.local,
      [DEVICE_TYPE.mtp]: '/DCIM',
    });
  });

  it('merges the payload into mtpDevice on SET_MTP_STATUS', () => {
    expect(
      reducer(state, {
        type: actionTypes.SET_MTP_STATUS,
        payload: { isAvailable: true },
      }).mtpDevice
    ).toEqual({ ...state.mtpDevice, isAvailable: true });
  });

  it('stores a copy of the nodes of the given device on LIST_DIRECTORY', () => {
    const nodes = [{ name: 'file.txt' }];
    const listing = reducer(state, {
      type: actionTypes.LIST_DIRECTORY,
      deviceType: DEVICE_TYPE.local,
      payload: { nodes, isLoaded: true },
    }).directoryLists[DEVICE_TYPE.local];

    expect(listing.nodes).toEqual(nodes);
    expect(listing.nodes).not.toBe(nodes);
    expect(listing.isLoaded).toBe(true);
    expect(listing.order).toBe('asc');
  });

  it('replaces the storage list on CHANGE_MTP_STORAGE', () => {
    const withStorage = deepFreeze({
      ...state,
      mtpStoragesList: { 1: { name: 'Old', selected: true } },
    });

    expect(
      reducer(withStorage, {
        type: actionTypes.CHANGE_MTP_STORAGE,
        payload: { 2: { name: 'New', selected: true } },
      }).mtpStoragesList
    ).toEqual({ 2: { name: 'New', selected: true } });
  });

  it('replaces the clipboard on SET_FILE_TRANSFER_CLIPBOARD', () => {
    const nextState = reducer(state, {
      type: actionTypes.SET_FILE_TRANSFER_CLIPBOARD,
      payload: { queue: ['/a'], source: DEVICE_TYPE.local },
    });

    expect(nextState.fileTransfer.clipboard).toEqual({
      queue: ['/a'],
      source: DEVICE_TYPE.local,
    });
    expect(nextState.fileTransfer.progress).toBe(state.fileTransfer.progress);
  });

  it('replaces the progress on SET_FILE_TRANSFER_PROGRESS', () => {
    const nextState = reducer(state, {
      type: actionTypes.SET_FILE_TRANSFER_PROGRESS,
      payload: { toggle: true, titleText: 'Copying' },
    });

    expect(nextState.fileTransfer.progress).toEqual({
      toggle: true,
      titleText: 'Copying',
    });
    expect(nextState.fileTransfer.clipboard).toBe(state.fileTransfer.clipboard);
  });

  it('resets the file transfer on CLEAR_FILE_TRANSFER', () => {
    const transferring = deepFreeze({
      ...state,
      fileTransfer: {
        clipboard: { queue: ['/a'], source: DEVICE_TYPE.local },
        progress: { toggle: true },
      },
    });

    expect(
      reducer(transferring, { type: actionTypes.CLEAR_FILE_TRANSFER })
        .fileTransfer
    ).toEqual(initialState.fileTransfer);
  });

  it('merges the payload into filesDrag on SET_FILES_DRAG', () => {
    expect(
      reducer(state, {
        type: actionTypes.SET_FILES_DRAG,
        payload: { sourceDeviceType: DEVICE_TYPE.local, enter: true },
      }).filesDrag
    ).toEqual({
      ...state.filesDrag,
      sourceDeviceType: DEVICE_TYPE.local,
      enter: true,
    });
  });

  it('resets filesDrag on CLEAR_FILES_DRAG', () => {
    const dragging = deepFreeze({
      ...state,
      filesDrag: { ...state.filesDrag, enter: true, lock: true },
    });

    expect(
      reducer(dragging, { type: actionTypes.CLEAR_FILES_DRAG }).filesDrag
    ).toEqual(initialState.filesDrag);
  });
});
