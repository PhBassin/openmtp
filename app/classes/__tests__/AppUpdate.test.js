import { BrowserWindow, dialog, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import { appUpdateAvailableWindow } from '../../helpers/createWindows';
import { getMainWindowMainProcess } from '../../helpers/windowHelper';
import { isConnected } from '../../utils/isOnline';
import { UPDATER_STATUS } from '../../enums/appUpdater';
import AppUpdate from '../AppUpdate';

jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  dialog: { showMessageBox: jest.fn() },
  ipcMain: { once: jest.fn(), removeAllListeners: jest.fn() },
}));
jest.mock('electron-updater', () => ({
  autoUpdater: {
    on: jest.fn(),
    checkForUpdates: jest.fn(),
    downloadUpdate: jest.fn(),
  },
}));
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

describe('AppUpdate update status', () => {
  const info = { version: '9.9.9' };
  const replyChannel = 'appUpdatesUpdateAvailableReply';
  const flushPromises = () => new Promise((resolve) => setImmediate(resolve));
  let replyListeners;

  const reply = (args) => {
    const listeners = replyListeners;

    replyListeners = [];
    listeners.forEach((listener) => listener({}, args));
  };

  const openUpdateWindow = () => {
    const win = makeFakeWindow();

    appUpdateAvailableWindow.mockReturnValue(win);
    updaterHandlers['update-available'](info);

    return win;
  };

  beforeEach(() => {
    appUpdate.closeActiveUpdates.mockRestore();
    replyListeners = [];
    ipcMain.once.mockImplementation((channel, listener) => {
      if (channel === replyChannel) {
        replyListeners.push(listener);
      }
    });
    ipcMain.removeAllListeners.mockImplementation((channel) => {
      if (channel === replyChannel) {
        replyListeners = [];
      }
    });
    getMainWindowMainProcess.mockReturnValue({
      setProgressBar: jest.fn(),
      webContents: { send: jest.fn() },
    });
    dialog.showMessageBox.mockResolvedValue({ response: 0 });
    isConnected.mockResolvedValue(false);
  });

  it('is in progress once the update is confirmed, even after the window closes', () => {
    const win = openUpdateWindow();

    reply({ confirm: true });
    win.emit('close');

    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.updateInProgress);
    expect(autoUpdater.downloadUpdate).toHaveBeenCalledTimes(1);
  });

  it('is in progress during a background download', () => {
    appUpdate.autoUpdateCheck = true;
    autoUpdater.autoDownload = true;

    updaterHandlers['update-available'](info);

    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.updateInProgress);
    expect(appUpdateAvailableWindow).not.toHaveBeenCalled();
  });

  it.each(['error', 'update-downloaded'])('is reset on %s', async (event) => {
    autoUpdater.quitAndInstall = jest.fn();
    dialog.showErrorBox = jest.fn();
    openUpdateWindow();
    reply({ confirm: true });

    await updaterHandlers[event](new Error('boom'));

    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.inactive);
  });

  it('stays in progress when the update window cannot be created during a download', () => {
    appUpdate.updateStatus = UPDATER_STATUS.updateInProgress;
    appUpdateAvailableWindow.mockReturnValue(undefined);

    updaterHandlers['update-available'](info);

    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.updateInProgress);
  });

  it('handles a confirmation once after a window was closed without a reply', () => {
    openUpdateWindow().emit('close');
    openUpdateWindow();

    reply({ confirm: true });

    expect(autoUpdater.downloadUpdate).toHaveBeenCalledTimes(1);
  });

  it('still handles a confirmation received after the window close event', () => {
    openUpdateWindow().emit('close');

    reply({ confirm: true });

    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.updateInProgress);
    expect(autoUpdater.downloadUpdate).toHaveBeenCalledTimes(1);
  });

  it('asks before checking again during a download, and registers its listeners once', async () => {
    const countListeners = () =>
      autoUpdater.on.mock.calls.filter(
        ([event]) => event === 'checking-for-update'
      ).length;

    appUpdate.updateStatus = UPDATER_STATUS.updateInProgress;

    await appUpdate.forceCheck();
    await appUpdate.forceCheck();

    expect(dialog.showMessageBox).toHaveBeenCalledTimes(2);
    expect(dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Update in progress' })
    );
    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled();
    expect(countListeners()).toBe(1);
  });

  it('closes the check window when a background download is restarted', async () => {
    const progressWindow = makeFakeWindow();

    progressWindow.loadURL = jest.fn();
    progressWindow.webContents.on = jest.fn();
    progressWindow.close = jest.fn(() => progressWindow.emit('closed'));
    BrowserWindow.mockImplementation(() => progressWindow);
    isConnected.mockResolvedValue(true);
    dialog.showMessageBox.mockResolvedValue({ response: 1 });
    appUpdate.autoUpdateCheck = true;
    autoUpdater.autoDownload = true;
    appUpdate.updateStatus = UPDATER_STATUS.updateInProgress;

    await appUpdate.forceCheck();
    updaterHandlers['checking-for-update']();
    await flushPromises();
    expect(BrowserWindow).toHaveBeenCalledTimes(1);

    updaterHandlers['update-available'](info);

    expect(autoUpdater.checkForUpdates).toHaveBeenCalledTimes(1);
    expect(progressWindow.close).toHaveBeenCalledTimes(1);
    expect(appUpdate.updateStatus).toBe(UPDATER_STATUS.updateInProgress);
  });
});
