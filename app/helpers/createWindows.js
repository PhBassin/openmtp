import { BrowserWindow } from 'electron';
import { PATHS } from '../constants/paths';
import { log } from '../utils/log';
import { loadProfileErrorHtml } from '../templates/loadProfileError';
import { APP_TITLE } from '../constants/meta';
import { undefinedOrNull } from '../utils/funcs';
import { PRIVACY_POLICY_PAGE_TITLE } from '../templates/privacyPolicyPage';
import {
  FAQS_PAGE_TITLE,
  HELP_PHONE_IS_NOT_CONNECTING,
} from '../templates/helpFaqsPage';
import { APP_FEATURES_PAGE_TITLE } from '../templates/appFeaturesPage';
import { KEYBOARD_SHORTCUTS_PAGE_TITLE } from '../templates/keyboardShortcutsPage';
import { getWindowBackgroundColor } from './windowHelper';
import { REPORT_BUGS_PAGE_TITLE } from '../templates/generateErrorReport';
import { getRemoteWindow } from './remoteWindowHelpers';

const remote = getRemoteWindow();

// todo move all create window methods to IpcEventService and all window create methods from renderer should be event-driven (aka via IpcEventService). The main process windows could be directly invoked.
//  This is done to avoid issues with 'electron/remote' (in the packaged builds the electron/remote enable doesn't work)

/**
 * Options shared by every window. `options` holds what is specific to one window.
 */
export const buildWindowConfig = (options) => ({
  show: false,
  title: APP_TITLE,
  ...options,
  webPreferences: {
    nodeIntegration: true,
    contextIsolation: false,
    enableRemoteModule: true,
  },
  backgroundColor: getWindowBackgroundColor(),
});

export const createRemoteEnabledWindow = (config) => {
  const windowObj = new BrowserWindow(config);

  remote.enable(windowObj.webContents);

  return windowObj;
};

const showAndFocus = (windowObj) => {
  windowObj.show();
  windowObj.focus();
};

const focusAndShow = (windowObj) => {
  windowObj.focus();
  windowObj.show();
};

/**
 * Returns an opener `(focus = true) => BrowserWindow | undefined` for a single-instance window
 * that loads `#${route}` of the app.
 *
 * - An already opened window is reused (and brought to front when `focus` is true).
 * - When `existingWindowTitle` is given, an untracked window whose title contains it is
 *   returned instead (and brought to front when `focus` is true).
 * - Errors are logged (labelled with `catchLogName`, which defaults to `name`) and
 *   `undefined` is returned. A window whose initialization fails is destroyed, so that the
 *   next call creates a new one.
 */
export const createWindowOpener = ({
  name,
  route,
  options,
  existingWindowTitle,
  catchLogName = name,
}) => {
  let windowObj = null;

  return (focus = true) => {
    let newWindow = null;

    try {
      if (windowObj) {
        if (focus) {
          focusAndShow(windowObj);
        }

        return windowObj;
      }

      const existingWindow = existingWindowTitle
        ? loadExistingWindow(
            BrowserWindow.getAllWindows(),
            existingWindowTitle,
            focus
          )
        : null;

      if (existingWindow) {
        return existingWindow;
      }

      newWindow = createRemoteEnabledWindow(buildWindowConfig(options));
      windowObj = newWindow;
      windowObj.loadURL(`${PATHS.loadUrlPath}#${route}`);
      windowObj.webContents.on('did-finish-load', () => {
        // windowObj is reset to null once the window is closed
        if (focus && windowObj) {
          showAndFocus(windowObj);
        }
      });

      windowObj.onerror = (error) => {
        log.error(error, `createWindows -> ${name} -> onerror`);
      };

      windowObj.on('closed', () => {
        windowObj = null;
      });

      return windowObj;
    } catch (e) {
      log.error(e, `createWindows -> ${catchLogName}`);

      if (newWindow) {
        windowObj = null;

        if (!newWindow.isDestroyed()) {
          newWindow.destroy();
        }
      }
    }
  };
};

/**
 * Non Bootable Device Window
 * A new window is created on every call, and creation errors are not caught.
 */
let _nonBootableDeviceWindow = null;

export const nonBootableDeviceWindow = () => {
  _nonBootableDeviceWindow = createRemoteEnabledWindow(
    buildWindowConfig({
      center: true,
      maximizable: false,
      minimizable: false,
      width: 480,
      height: 320,
      resizable: false,
    })
  );

  _nonBootableDeviceWindow.loadURL(
    `data:text/html;charset=utf-8, ${encodeURI(loadProfileErrorHtml)}`
  );

  _nonBootableDeviceWindow.webContents.on('did-finish-load', () => {
    if (!_nonBootableDeviceWindow) {
      throw new Error(`"nonBootableDeviceWindow" is not defined`);
    }

    if (process.env.START_MINIMIZED) {
      _nonBootableDeviceWindow.minimize();
    } else {
      showAndFocus(_nonBootableDeviceWindow);
    }
  });

  _nonBootableDeviceWindow.on('closed', () => {
    _nonBootableDeviceWindow = null;
  });

  return _nonBootableDeviceWindow;
};

export const reportBugsWindow = createWindowOpener({
  name: 'reportBugsWindow',
  route: 'reportBugsPage',
  existingWindowTitle: REPORT_BUGS_PAGE_TITLE,
  options: {
    height: 480,
    width: 600,
    resizable: false,
    minimizable: false,
    fullscreenable: false,
  },
});

// Returns the report bugs window when it is open, without creating, focusing nor showing it
export const findReportBugsWindow = () =>
  loadExistingWindow(
    BrowserWindow.getAllWindows(),
    REPORT_BUGS_PAGE_TITLE,
    false
  );

export const privacyPolicyWindow = createWindowOpener({
  name: 'privacyPolicyWindow',
  route: 'privacyPolicyPage',
  existingWindowTitle: PRIVACY_POLICY_PAGE_TITLE,
  options: {
    width: 800,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    resizable: true,
    minimizable: true,
    fullscreenable: true,
  },
});

const openAppUpdateAvailableWindow = createWindowOpener({
  name: 'appUpdateAvailableWindow',
  route: 'appUpdatePage/updateAvailable',
  options: {
    width: 650,
    height: 552,
    resizable: false,
    minimizable: true,
    fullscreenable: false,
  },
});

// always brought to front: this opener takes no `focus` parameter
export const appUpdateAvailableWindow = () => openAppUpdateAvailableWindow();

export const appFeaturesWindow = createWindowOpener({
  name: 'appFeaturesWindow',
  route: 'appFeaturesPage',
  existingWindowTitle: APP_FEATURES_PAGE_TITLE,
  options: {
    width: 800,
    height: 630,
    resizable: false,
    minimizable: true,
    fullscreenable: false,
  },
});

export const keyboardShortcutsWindow = createWindowOpener({
  name: 'keyboardShortcutsWindow',
  route: 'keyboardShortcutsPage',
  existingWindowTitle: KEYBOARD_SHORTCUTS_PAGE_TITLE,
  options: {
    width: 800,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    resizable: true,
    minimizable: true,
    fullscreenable: true,
  },
});

const HELP_WINDOW_OPTIONS = {
  width: 920,
  height: 800,
  minWidth: 600,
  minHeight: 400,
  resizable: true,
  minimizable: true,
  fullscreenable: true,
};

export const faqsWindow = createWindowOpener({
  name: 'faqsWindow',
  route: 'faqsPage',
  existingWindowTitle: FAQS_PAGE_TITLE,
  options: HELP_WINDOW_OPTIONS,
});

export const helpPhoneNotConnectingWindow = createWindowOpener({
  name: 'helpPhoneNotConnectingWindow',
  route: 'helpPhoneNotConnectingPage',
  // label kept from the original code, which differs from `name`
  catchLogName: 'helpPhoneIsNotConnectingWindow',
  existingWindowTitle: HELP_PHONE_IS_NOT_CONNECTING,
  options: HELP_WINDOW_OPTIONS,
});

// Returns the first window whose title contains `title`, brought to front when `focus` is true
export const loadExistingWindow = (allWindows, title, focus = true) => {
  if (!undefinedOrNull(allWindows)) {
    for (let i = 0; i < allWindows.length; i += 1) {
      const item = allWindows[i];

      if (item.getTitle().indexOf(title) !== -1) {
        if (focus) {
          focusAndShow(item);
        }

        return item;
      }
    }
  }

  return null;
};
