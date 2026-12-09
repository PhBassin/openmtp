import { ipcMain } from 'electron';
import {
  faqsWindow,
  helpPhoneNotConnectingWindow,
  privacyPolicyWindow,
  reportBugsWindow,
} from '../../../helpers/createWindows';
import IpcEventService from '../IpcEventHandler';
import { IpcEvents } from '../IpcEventType';

jest.mock('electron', () => ({ ipcMain: { on: jest.fn() } }));
jest.mock('../../../helpers/createWindows', () => ({
  faqsWindow: jest.fn(),
  helpPhoneNotConnectingWindow: jest.fn(),
  privacyPolicyWindow: jest.fn(),
  reportBugsWindow: jest.fn(),
}));

const handlers = {};

beforeAll(() => {
  ipcMain.on.mockImplementation((event, handler) => {
    handlers[event] = handler;
  });
  IpcEventService.shared.start();
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('IpcEventService window handlers', () => {
  it.each([
    ['OPEN_FAQS_WINDOW', faqsWindow],
    ['OPEN_HELP_PHONE_NOT_CONNECTING_WINDOW', helpPhoneNotConnectingWindow],
    ['OPEN_HELP_PRIVACY_POLICY_WINDOW', privacyPolicyWindow],
  ])('%s opens its window with the default focus', (event, opener) => {
    handlers[IpcEvents[event]]({}, undefined);

    expect(opener).toHaveBeenCalledTimes(1);
    expect(opener).toHaveBeenCalledWith();
  });

  it('REPORT_BUGS_DISPOSE_MTP_REPLY forwards the reply to the report bugs window contents without focusing it', () => {
    const send = jest.fn();
    const args = { error: null };

    reportBugsWindow.mockReturnValue({ webContents: { send } });
    handlers[IpcEvents.REPORT_BUGS_DISPOSE_MTP_REPLY]({}, args);

    expect(reportBugsWindow).toHaveBeenCalledTimes(1);
    expect(reportBugsWindow).toHaveBeenCalledWith(false);
    expect(send).toHaveBeenCalledWith(
      IpcEvents.REPORT_BUGS_DISPOSE_MTP_REPLY_FROM_MAIN,
      args
    );
  });

  it('REPORT_BUGS_DISPOSE_MTP_REPLY does nothing more when no window is returned', () => {
    reportBugsWindow.mockReturnValue(undefined);

    expect(() =>
      handlers[IpcEvents.REPORT_BUGS_DISPOSE_MTP_REPLY]({}, {})
    ).not.toThrow();
  });
});
