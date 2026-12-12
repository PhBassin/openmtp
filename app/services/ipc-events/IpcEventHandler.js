import { ipcMain } from 'electron';
import { IpcEvents } from './IpcEventType';
import {
  faqsWindow,
  findReportBugsWindow,
  helpPhoneNotConnectingWindow,
  privacyPolicyWindow,
} from '../../helpers/createWindows';

export default class IpcEventService {
  static shared = new IpcEventService();

  start() {
    this.#init();
  }

  #init = () => {
    // todo move all create window methods to IpcEventService and all window create methods from renderer should be event-driven (aka via IpcEventService). The main process windows could be directly invoked.
    //  This is done to avoid issues with 'electron/remote' (in the packaged builds the electron/remote enable doesn't work)

    ipcMain.on(IpcEvents.OPEN_FAQS_WINDOW, (_, __) => {
      faqsWindow();
    });
    ipcMain.on(IpcEvents.OPEN_HELP_PHONE_NOT_CONNECTING_WINDOW, (_, __) => {
      helpPhoneNotConnectingWindow();
    });
    ipcMain.on(IpcEvents.OPEN_HELP_PRIVACY_POLICY_WINDOW, (_, __) => {
      privacyPolicyWindow();
    });

    ipcMain.on(IpcEvents.REPORT_BUGS_DISPOSE_MTP_REPLY, (_, args) => {
      // the reply is dropped when the user has closed the window in the meantime
      findReportBugsWindow()?.webContents.send(
        IpcEvents.REPORT_BUGS_DISPOSE_MTP_REPLY_FROM_MAIN,
        args
      );
    });
  };
}
