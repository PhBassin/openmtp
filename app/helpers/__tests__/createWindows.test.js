/* eslint global-require: off */

/**
 * Characterization tests for app/helpers/createWindows.js.
 * They freeze the observable behaviour of every exported window opener
 * (BrowserWindow options, loaded URL, reuse, focus, return value).
 */

const LOAD_URL_PATH = 'file:///app/app.html';
const BACKGROUND_COLOR = '#123456';
const APP_TITLE = 'OpenMTP-test';
const PROFILE_ERROR_HTML = '<p>profile error</p>';

jest.mock('electron', () => {
  const BrowserWindow = jest.fn();

  BrowserWindow.getAllWindows = jest.fn(() => []);

  return { BrowserWindow };
});
jest.mock('../../constants/paths', () => ({
  PATHS: { loadUrlPath: 'file:///app/app.html' },
}));
jest.mock('../../constants/meta', () => ({
  APP_TITLE: 'OpenMTP-test',
  APP_VERSION: '0.0.0',
}));
jest.mock('../../utils/log', () => ({ log: { error: jest.fn() } }));
jest.mock('../../templates/loadProfileError', () => ({
  loadProfileErrorHtml: '<p>profile error</p>',
}));
jest.mock('../../templates/generateErrorReport', () => ({
  REPORT_BUGS_PAGE_TITLE: 'Report Bugs',
}));
jest.mock('../windowHelper', () => ({
  getWindowBackgroundColor: jest.fn(() => '#123456'),
}));
jest.mock('../remoteWindowHelpers', () => {
  const remote = { enable: jest.fn() };

  return { getRemoteWindow: () => remote, __remote: remote };
});

const WEB_PREFERENCES = {
  nodeIntegration: true,
  contextIsolation: false,
  enableRemoteModule: true,
};

let BrowserWindow;
let remote;
let log;
let windows;
let createdWindows;

const makeFakeWindow = (config = {}, title = config.title) => {
  const listeners = {};
  const webListeners = {};
  const win = {
    config,
    calls: [],
    loadURL: jest.fn(),
    isDestroyed: jest.fn(() => false),
    destroy: jest.fn(),
    focus: jest.fn(() => win.calls.push('focus')),
    show: jest.fn(() => win.calls.push('show')),
    minimize: jest.fn(() => win.calls.push('minimize')),
    getTitle: jest.fn(() => title),
    on: jest.fn((event, cb) => {
      listeners[event] = cb;
    }),
    webContents: {
      on: jest.fn((event, cb) => {
        webListeners[event] = cb;
      }),
    },
    emit: (event) => listeners[event](),
    emitWeb: (event) => webListeners[event](),
    hasListener: (event) => !!listeners[event],
    hasWebListener: (event) => !!webListeners[event],
  };

  return win;
};

beforeEach(() => {
  jest.resetModules();
  ({ BrowserWindow } = require('electron'));
  remote = require('../remoteWindowHelpers').__remote;
  ({ log } = require('../../utils/log'));
  createdWindows = [];
  BrowserWindow.mockImplementation((config) => {
    const win = makeFakeWindow(config);

    createdWindows.push(win);

    return win;
  });
  windows = require('../createWindows');
  delete process.env.START_MINIMIZED;
});

const baseConfig = {
  show: false,
  title: APP_TITLE,
  webPreferences: WEB_PREFERENCES,
  backgroundColor: BACKGROUND_COLOR,
};

const STANDARD_WINDOWS = [
  {
    name: 'reportBugsWindow',
    catchLogName: 'reportBugsWindow',
    pageTitle: 'Report Bugs',
    hash: 'reportBugsPage',
    config: {
      ...baseConfig,
      height: 480,
      width: 600,
      resizable: false,
      minimizable: false,
      fullscreenable: false,
    },
  },
  {
    name: 'privacyPolicyWindow',
    catchLogName: 'privacyPolicyWindow',
    pageTitle: 'Privacy Policy',
    hash: 'privacyPolicyPage',
    config: {
      ...baseConfig,
      width: 800,
      height: 600,
      minWidth: 600,
      minHeight: 400,
      resizable: true,
      minimizable: true,
      fullscreenable: true,
    },
  },
  {
    name: 'appFeaturesWindow',
    catchLogName: 'appFeaturesWindow',
    pageTitle: 'New Features and Updates',
    hash: 'appFeaturesPage',
    config: {
      ...baseConfig,
      width: 800,
      height: 630,
      resizable: false,
      minimizable: true,
      fullscreenable: false,
    },
  },
  {
    name: 'keyboardShortcutsWindow',
    catchLogName: 'keyboardShortcutsWindow',
    pageTitle: 'Keyboard Shortcuts',
    hash: 'keyboardShortcutsPage',
    config: {
      ...baseConfig,
      width: 800,
      height: 600,
      minWidth: 600,
      minHeight: 400,
      resizable: true,
      minimizable: true,
      fullscreenable: true,
    },
  },
  {
    name: 'faqsWindow',
    catchLogName: 'faqsWindow',
    pageTitle: 'Help - FAQs',
    hash: 'faqsPage',
    config: {
      ...baseConfig,
      width: 920,
      height: 800,
      minWidth: 600,
      minHeight: 400,
      resizable: true,
      minimizable: true,
      fullscreenable: true,
    },
  },
  {
    name: 'helpPhoneNotConnectingWindow',
    catchLogName: 'helpPhoneIsNotConnectingWindow',
    pageTitle: 'Help - My Phone is not connecting',
    hash: 'helpPhoneNotConnectingPage',
    config: {
      ...baseConfig,
      width: 920,
      height: 800,
      minWidth: 600,
      minHeight: 400,
      resizable: true,
      minimizable: true,
      fullscreenable: true,
    },
  },
];

/**
 * Opens a standard window the way the callers do.
 * `focus === undefined` mirrors menu.js (no argument at all).
 */
const open = (name, focus) =>
  focus === undefined ? windows[name]() : windows[name](focus);

describe.each(STANDARD_WINDOWS)(
  '$name',
  ({ name, catchLogName, pageTitle, hash, config }) => {
    it('creates a BrowserWindow with its own options', () => {
      open(name);

      expect(BrowserWindow).toHaveBeenCalledTimes(1);
      expect(BrowserWindow).toHaveBeenCalledWith(config);
    });

    it('enables @electron/remote on the new window', () => {
      open(name);

      expect(remote.enable).toHaveBeenCalledTimes(1);
      expect(remote.enable).toHaveBeenCalledWith(createdWindows[0].webContents);
    });

    it('loads its route and returns the new window', () => {
      const result = open(name);

      expect(result).toBe(createdWindows[0]);
      expect(result.loadURL).toHaveBeenCalledWith(`${LOAD_URL_PATH}#${hash}`);
    });

    it('shows then focuses the window once loaded (default focus)', () => {
      const win = open(name);

      expect(win.calls).toEqual([]);
      win.emitWeb('did-finish-load');
      expect(win.calls).toEqual(['show', 'focus']);
    });

    it('does not show nor focus the window once loaded when focus is false', () => {
      const win = open(name, false);

      win.emitWeb('did-finish-load');
      expect(win.calls).toEqual([]);
    });

    it('reuses the already opened window and focuses then shows it', () => {
      const first = open(name);
      const second = open(name);

      expect(second).toBe(first);
      expect(BrowserWindow).toHaveBeenCalledTimes(1);
      expect(first.loadURL).toHaveBeenCalledTimes(1);
      expect(first.calls).toEqual(['focus', 'show']);
    });

    it('reuses the already opened window without focusing it when focus is false', () => {
      const first = open(name, false);
      const second = open(name, false);

      expect(second).toBe(first);
      expect(BrowserWindow).toHaveBeenCalledTimes(1);
      expect(first.calls).toEqual([]);
    });

    it('creates a new window once the previous one was closed', () => {
      const first = open(name);

      first.emit('closed');
      const second = open(name);

      expect(second).not.toBe(first);
      expect(BrowserWindow).toHaveBeenCalledTimes(2);
      expect(second.loadURL).toHaveBeenCalledWith(`${LOAD_URL_PATH}#${hash}`);
    });

    it('returns an untracked window whose title matches, focusing and showing it', () => {
      const existing = makeFakeWindow({}, `${pageTitle} - extra`);
      const other = makeFakeWindow({}, 'Something else');

      BrowserWindow.getAllWindows.mockReturnValue([other, existing]);

      const result = open(name);

      expect(result).toBe(existing);
      expect(existing.calls).toEqual(['focus', 'show']);
      expect(other.calls).toEqual([]);
      expect(existing.loadURL).not.toHaveBeenCalled();
      expect(BrowserWindow).not.toHaveBeenCalled();

      // the matching window is not tracked: the next call looks it up again
      open(name, false);
      expect(BrowserWindow.getAllWindows).toHaveBeenCalledTimes(2);
    });

    it('returns an untracked window whose title matches without bringing it to front when focus is false', () => {
      const existing = makeFakeWindow({}, pageTitle);

      BrowserWindow.getAllWindows.mockReturnValue([existing]);

      expect(open(name, false)).toBe(existing);
      expect(existing.calls).toEqual([]);
    });

    it('logs window errors through onerror', () => {
      const win = open(name);
      const error = new Error('boom');

      win.onerror(error);

      expect(log.error).toHaveBeenCalledWith(
        error,
        `createWindows -> ${name} -> onerror`
      );
    });

    it('logs and returns undefined when the window cannot be created', () => {
      const error = new Error('cannot create');

      BrowserWindow.mockImplementationOnce(() => {
        throw error;
      });

      expect(open(name)).toBeUndefined();
      expect(log.error).toHaveBeenCalledWith(
        error,
        `createWindows -> ${catchLogName}`
      );
    });
  }
);

describe('appUpdateAvailableWindow', () => {
  const config = {
    ...baseConfig,
    width: 650,
    height: 552,
    resizable: false,
    minimizable: true,
    fullscreenable: false,
  };

  it('creates the window with its options, enables remote and loads its route', () => {
    const win = windows.appUpdateAvailableWindow();

    expect(BrowserWindow).toHaveBeenCalledWith(config);
    expect(win).toBe(createdWindows[0]);
    expect(remote.enable).toHaveBeenCalledWith(win.webContents);
    expect(win.loadURL).toHaveBeenCalledWith(
      `${LOAD_URL_PATH}#appUpdatePage/updateAvailable`
    );
  });

  it('never looks up existing windows by title', () => {
    windows.appUpdateAvailableWindow();

    expect(BrowserWindow.getAllWindows).not.toHaveBeenCalled();
  });

  it('shows then focuses the window once loaded', () => {
    const win = windows.appUpdateAvailableWindow();

    win.emitWeb('did-finish-load');
    expect(win.calls).toEqual(['show', 'focus']);
  });

  it('reuses the opened window, focusing then showing it', () => {
    const first = windows.appUpdateAvailableWindow();
    const second = windows.appUpdateAvailableWindow();

    expect(second).toBe(first);
    expect(BrowserWindow).toHaveBeenCalledTimes(1);
    expect(first.calls).toEqual(['focus', 'show']);
  });

  it('creates a new window once the previous one was closed', () => {
    const first = windows.appUpdateAvailableWindow();

    first.emit('closed');

    expect(windows.appUpdateAvailableWindow()).not.toBe(first);
    expect(BrowserWindow).toHaveBeenCalledTimes(2);
  });

  it('logs window errors through onerror', () => {
    const win = windows.appUpdateAvailableWindow();
    const error = new Error('boom');

    win.onerror(error);

    expect(log.error).toHaveBeenCalledWith(
      error,
      'createWindows -> appUpdateAvailableWindow -> onerror'
    );
  });

  it('logs and returns undefined when the window cannot be created', () => {
    const error = new Error('cannot create');

    BrowserWindow.mockImplementationOnce(() => {
      throw error;
    });

    expect(windows.appUpdateAvailableWindow()).toBeUndefined();
    expect(log.error).toHaveBeenCalledWith(
      error,
      'createWindows -> appUpdateAvailableWindow'
    );
  });
});

describe('nonBootableDeviceWindow', () => {
  const config = {
    ...baseConfig,
    center: true,
    maximizable: false,
    minimizable: false,
    width: 480,
    height: 320,
    resizable: false,
  };

  it('creates the window with its options, enables remote and loads the error page', () => {
    const win = windows.nonBootableDeviceWindow();

    expect(BrowserWindow).toHaveBeenCalledWith(config);
    expect(win).toBe(createdWindows[0]);
    expect(remote.enable).toHaveBeenCalledWith(win.webContents);
    expect(win.loadURL).toHaveBeenCalledWith(
      `data:text/html;charset=utf-8, ${encodeURI(PROFILE_ERROR_HTML)}`
    );
  });

  it('never looks up existing windows by title', () => {
    windows.nonBootableDeviceWindow();

    expect(BrowserWindow.getAllWindows).not.toHaveBeenCalled();
  });

  it('creates a new window on every call', () => {
    const first = windows.nonBootableDeviceWindow();
    const second = windows.nonBootableDeviceWindow();

    expect(second).not.toBe(first);
    expect(BrowserWindow).toHaveBeenCalledTimes(2);
  });

  it('shows then focuses the window once loaded', () => {
    const win = windows.nonBootableDeviceWindow();

    win.emitWeb('did-finish-load');
    expect(win.calls).toEqual(['show', 'focus']);
  });

  it('minimizes the window once loaded when START_MINIMIZED is set', () => {
    process.env.START_MINIMIZED = 'true';
    const win = windows.nonBootableDeviceWindow();

    win.emitWeb('did-finish-load');
    expect(win.calls).toEqual(['minimize']);
  });

  it('throws on load if the window was closed in the meantime', () => {
    const win = windows.nonBootableDeviceWindow();

    win.emit('closed');

    expect(() => win.emitWeb('did-finish-load')).toThrow(
      '"nonBootableDeviceWindow" is not defined'
    );
  });

  it('lets creation errors propagate to the caller', () => {
    BrowserWindow.mockImplementationOnce(() => {
      throw new Error('cannot create');
    });

    expect(() => windows.nonBootableDeviceWindow()).toThrow('cannot create');
  });
});

describe('loadExistingWindow', () => {
  it('returns null for a null or undefined list', () => {
    expect(windows.loadExistingWindow(null, 'x')).toBeNull();
    expect(windows.loadExistingWindow(undefined, 'x')).toBeNull();
  });

  it('returns null when no title matches', () => {
    const win = makeFakeWindow({}, 'Other');

    expect(windows.loadExistingWindow([win], 'Report Bugs')).toBeNull();
    expect(win.calls).toEqual([]);
  });

  it('focuses, shows and returns the first window whose title contains the given one', () => {
    const a = makeFakeWindow({}, 'OpenMTP - Report Bugs');
    const b = makeFakeWindow({}, 'Report Bugs');

    expect(windows.loadExistingWindow([a, b], 'Report Bugs')).toBe(a);
    expect(a.calls).toEqual(['focus', 'show']);
    expect(b.calls).toEqual([]);
  });

  it('returns the matching window without focusing nor showing it when focus is false', () => {
    const win = makeFakeWindow({}, 'Report Bugs');

    expect(windows.loadExistingWindow([win], 'Report Bugs', false)).toBe(win);
    expect(win.calls).toEqual([]);
  });
});

describe('findReportBugsWindow', () => {
  it('returns the open report bugs window without bringing it to front', () => {
    const win = makeFakeWindow({}, 'Report Bugs - OpenMTP-test');

    BrowserWindow.getAllWindows.mockReturnValue([
      makeFakeWindow({}, APP_TITLE),
      win,
    ]);

    expect(windows.findReportBugsWindow()).toBe(win);
    expect(win.calls).toEqual([]);
  });

  it('returns null without creating a window when it is not open', () => {
    BrowserWindow.getAllWindows.mockReturnValue([
      makeFakeWindow({}, APP_TITLE),
    ]);

    expect(windows.findReportBugsWindow()).toBeNull();
    expect(BrowserWindow).not.toHaveBeenCalled();
  });
});

describe('without the deprecated isRenderedPage parameter', () => {
  it.each(STANDARD_WINDOWS)(
    '$name takes focus as its first parameter',
    ({ name }) => {
      const win = windows[name](false);

      win.emitWeb('did-finish-load');
      expect(win.calls).toEqual([]);
    }
  );

  it.each(STANDARD_WINDOWS)(
    '$name opens the window when its first argument is true',
    ({ name }) => {
      const win = windows[name](true);

      expect(win).toBe(createdWindows[0]);
      win.emitWeb('did-finish-load');
      expect(win.calls).toEqual(['show', 'focus']);
    }
  );

  it('no longer mentions isRenderedPage nor the renderer-only remote helper', () => {
    // eslint-disable-next-line import/no-extraneous-dependencies
    const { readFileSync } = require('fs');
    const source = readFileSync(require.resolve('../createWindows'), 'utf8');

    expect(source).not.toMatch(/isRenderedPage/);
    expect(source).not.toMatch(/enableRemoteMainForRenderer/);
    expect(source).not.toMatch(/remote\.BrowserWindow/);
  });
});

describe('shared window helpers', () => {
  it('are exported as functions', () => {
    expect({
      buildWindowConfig: typeof windows.buildWindowConfig,
      createRemoteEnabledWindow: typeof windows.createRemoteEnabledWindow,
      createWindowOpener: typeof windows.createWindowOpener,
    }).toEqual({
      buildWindowConfig: 'function',
      createRemoteEnabledWindow: 'function',
      createWindowOpener: 'function',
    });
  });

  describe('buildWindowConfig', () => {
    it('merges the window options into the common configuration', () => {
      expect(windows.buildWindowConfig({ width: 10, resizable: true })).toEqual(
        { ...baseConfig, width: 10, resizable: true }
      );
    });

    it('reads the background color at each call', () => {
      const { getWindowBackgroundColor } = require('../windowHelper');

      getWindowBackgroundColor.mockReturnValueOnce('#000000');

      expect(windows.buildWindowConfig({}).backgroundColor).toBe('#000000');
      expect(windows.buildWindowConfig({}).backgroundColor).toBe(
        BACKGROUND_COLOR
      );
    });
  });

  describe('createRemoteEnabledWindow', () => {
    it('creates a BrowserWindow with the given configuration and enables remote on it', () => {
      const config = { width: 10 };
      const win = windows.createRemoteEnabledWindow(config);

      expect(BrowserWindow).toHaveBeenCalledWith(config);
      expect(win).toBe(createdWindows[0]);
      expect(remote.enable).toHaveBeenCalledWith(win.webContents);
    });
  });

  describe('createWindowOpener', () => {
    const makeOpener = (overrides = {}) =>
      windows.createWindowOpener({
        name: 'testWindow',
        route: 'testPage',
        options: { width: 10 },
        ...overrides,
      });

    it('returns an opener that creates, loads and returns the window', () => {
      const win = makeOpener()();

      expect(BrowserWindow).toHaveBeenCalledWith({ ...baseConfig, width: 10 });
      expect(remote.enable).toHaveBeenCalledWith(win.webContents);
      expect(win.loadURL).toHaveBeenCalledWith(`${LOAD_URL_PATH}#testPage`);
      win.emitWeb('did-finish-load');
      expect(win.calls).toEqual(['show', 'focus']);
    });

    it('honours focus = false on load and on reuse', () => {
      const openWindow = makeOpener();
      const win = openWindow(false);

      win.emitWeb('did-finish-load');
      expect(openWindow(false)).toBe(win);
      expect(win.calls).toEqual([]);
    });

    it('focuses then shows the open window on reuse', () => {
      const openWindow = makeOpener();
      const win = openWindow();

      expect(openWindow()).toBe(win);
      expect(win.calls).toEqual(['focus', 'show']);
      expect(BrowserWindow).toHaveBeenCalledTimes(1);
    });

    it('does not throw when the window is closed before it finishes loading', () => {
      const win = makeOpener()();

      win.emit('closed');

      expect(() => win.emitWeb('did-finish-load')).not.toThrow();
      expect(win.calls).toEqual([]);
    });

    it('forgets the window once it is closed', () => {
      const openWindow = makeOpener();
      const first = openWindow();

      first.emit('closed');

      expect(openWindow()).not.toBe(first);
      expect(BrowserWindow).toHaveBeenCalledTimes(2);
    });

    it('keeps a separate window per opener', () => {
      const a = makeOpener()();
      const b = makeOpener({ name: 'otherWindow', route: 'otherPage' })();

      expect(a).not.toBe(b);
      expect(BrowserWindow).toHaveBeenCalledTimes(2);
    });

    it('does not look up existing windows without existingWindowTitle', () => {
      makeOpener()();

      expect(BrowserWindow.getAllWindows).not.toHaveBeenCalled();
    });

    it('returns a window matching existingWindowTitle without loading it', () => {
      const existing = makeFakeWindow({}, 'My Page');

      BrowserWindow.getAllWindows.mockReturnValue([existing]);

      const result = makeOpener({ existingWindowTitle: 'My Page' })();

      expect(result).toBe(existing);
      expect(existing.calls).toEqual(['focus', 'show']);
      expect(existing.loadURL).not.toHaveBeenCalled();
    });

    it('does not create a window when one matches existingWindowTitle', () => {
      BrowserWindow.getAllWindows.mockReturnValue([
        makeFakeWindow({}, 'My Page'),
      ]);

      makeOpener({ existingWindowTitle: 'My Page' })();

      expect(BrowserWindow).not.toHaveBeenCalled();
      expect(remote.enable).not.toHaveBeenCalled();
    });

    it('destroys and forgets a window whose initialization fails', () => {
      const openWindow = makeOpener();
      const error = new Error('boom');
      const broken = makeFakeWindow();

      broken.loadURL.mockImplementation(() => {
        throw error;
      });
      BrowserWindow.mockImplementationOnce(() => broken);

      expect(openWindow()).toBeUndefined();
      expect(log.error).toHaveBeenCalledWith(
        error,
        'createWindows -> testWindow'
      );
      expect(broken.destroy).toHaveBeenCalledTimes(1);

      const next = openWindow();

      expect(next).toBe(createdWindows[0]);
      expect(next.loadURL).toHaveBeenCalledTimes(1);
    });

    it('keeps an open window when bringing it to front fails', () => {
      const openWindow = makeOpener();
      const win = openWindow();

      win.focus.mockImplementationOnce(() => {
        throw new Error('boom');
      });

      expect(openWindow()).toBeUndefined();
      expect(win.destroy).not.toHaveBeenCalled();
      expect(openWindow()).toBe(win);
    });

    it('labels its logs with the window name', () => {
      const win = makeOpener()();
      const error = new Error('boom');

      win.onerror(error);
      expect(log.error).toHaveBeenCalledWith(
        error,
        'createWindows -> testWindow -> onerror'
      );

      BrowserWindow.mockImplementationOnce(() => {
        throw error;
      });
      expect(makeOpener()()).toBeUndefined();
      expect(log.error).toHaveBeenCalledWith(
        error,
        'createWindows -> testWindow'
      );
    });
  });
});
