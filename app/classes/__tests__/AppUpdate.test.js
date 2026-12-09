import { ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import { appUpdateAvailableWindow } from '../../helpers/createWindows';
import { UPDATER_STATUS } from '../../enums/appUpdater';
import AppUpdate from '../AppUpdate';

jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  dialog: { showMessageBox: jest.fn() },
  ipcMain: { once: jest.fn() },
}));
jest.mock('electron-updater', () => ({ autoUpdater: { on: jest.fn() } }));
jest.mock('../../utils/isOnline', () => ({ isConnected: jest.fn() }));
jest.mock('../../utils/log', () => ({
  log: { error: jest.fn(), doLog: jest.fn() },
}));
jest.mock('../../utils/isPackaged', () => ({ isPackaged: true }));
jest.mock('../../constants/paths', () => ({ PATHS: {} }));
jest.mock('../../helpers/windowHelper', () => ({
  getMainWindowMainProcess: jest.fn(),
  getWindowBackgroundColor: jest.fn(),
}));
jest.mock('../../helpers/createWindows', () => ({
  appUpdateAvailableWindow: jest.fn(),
}));
jest.mock('../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => ({ initialize: jest.fn(), enable: jest.fn() }),
}));

const updaterHandlers = {};

const makeFakeWindow = () => {
  const listeners = {};
  const webListeners = {};

  return {
    on: jest.fn((event, cb) => {
      listeners[event] = cb;
    }),
    webContents: {
      once: jest.fn((event, cb) => {
        webListeners[event] = cb;
      }),
      send: jest.fn(),
    },
    emit: (event) => listeners[event](),
    emitWeb: (event) => webListeners[event](),
  };
};

let appUpdate;

beforeEach(() => {
  jest.clearAllMocks();
  autoUpdater.on.mockImplementation((event, handler) => {
    updaterHandlers[event] = handler;
  });
  appUpdate = new AppUpdate({
    autoUpdateCheck: false,
    autoDownload: false,
    allowPrerelease: false,
  });
  appUpdate.init();
  jest.spyOn(appUpdate, 'closeActiveUpdates').mockImplementation(() => {});
});

describe('AppUpdate update-available', () => {
  const info = { version: '9.9.9' };

  it('sends the update info to the update available window once its DOM is ready', () => {
    const win = makeFakeWindow();

    appUpdateAvailableWindow.mockReturnValue(win);
    updaterHandlers['update-available'](info);
    win.emitWeb('dom-ready');

    expect(win.webContents.send).toHaveBeenCalledWith(
      'appUpdatesUpdateAvailableCommunication',
      info
    );
    expect(ipcMain.once).toHaveBeenCalledWith(
      'appUpdatesUpdateAvailableReply',
      expect.any(Function)
    );
  });

  it('closes the active updates when the update available window is closed', () => {
    const win = makeFakeWindow();

    appUpdateAvailableWindow.mockReturnValue(win);
    updaterHandlers['update-available'](info);
    win.emit('close');

    expect(appUpdate.closeActiveUpdates).toHaveBeenCalledTimes(1);
  });

  it('closes the active updates without throwing when the window cannot be created', () => {
    appUpdateAvailableWindow.mockReturnValue(undefined);
    appUpdate.updateStatus = UPDATER_STATUS.checkInProgress;

    expect(() => updaterHandlers['update-available'](info)).not.toThrow();
    expect(appUpdate.closeActiveUpdates).toHaveBeenCalledTimes(1);
    expect(appUpdate.closeActiveUpdates).toHaveBeenCalledWith();
    expect(ipcMain.once).not.toHaveBeenCalled();
  });
});
