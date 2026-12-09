import { FileExplorerLegacyDataSource } from '../data-sources/FileExplorerLegacyDataSource';
import { FileExplorerLocalDataSource } from '../data-sources/FileExplorerLocalDataSource';
import { FileExplorerKalamDataSource } from '../data-sources/FileExplorerKalamDataSource';
import { DEVICE_TYPE, MTP_MODE } from '../../../enums';
import { checkIf } from '../../../utils/checkIf';
import { getMtpModeSetting } from '../../../helpers/settings';

export class FileExplorerRepository {
  constructor() {
    this.legacyMtpDataSource = new FileExplorerLegacyDataSource();
    this.localDataSource = new FileExplorerLocalDataSource();
    this.kalamMtpDataSource = new FileExplorerKalamDataSource();
  }

  /**
   * description - Single place where the data source is chosen from the device
   * type and the MTP mode setting, then the matching handler is called with it.
   *
   * - non-MTP device: `handlers.local(localDataSource)`
   * - MTP device, legacy mode: `(handlers.legacy || handlers.mtp)(legacyMtpDataSource)`
   * - MTP device, any other mode (kalam is the default):
   *   `(handlers.kalam || handlers.mtp)(kalamMtpDataSource)`
   *
   * A missing handler throws an "unimplemented" Error for `methodName`.
   *
   * @param {string} methodName - used in the "unimplemented" messages
   * @param {object} options
   * @param {string} options.deviceType
   * @param {string} [options.mtpMode] - MTP mode already read by the caller. When the key is absent, the setting is read here, for MTP devices only.
   * @param {function} [options.beforeMtp] - runs for MTP devices only, before the MTP mode is read
   * @param {{local?: function, mtp?: function, legacy?: function, kalam?: function}} handlers
   * @return {*} the value returned by the selected handler
   */
  _route(methodName, options, handlers) {
    const { deviceType, beforeMtp } = options;

    if (deviceType !== DEVICE_TYPE.mtp) {
      if (!handlers.local) {
        throw new Error(
          `${methodName} for deviceType=DEVICE_TYPE.local is unimplemented`
        );
      }

      return handlers.local(this.localDataSource);
    }

    if (beforeMtp) {
      beforeMtp();
    }

    // The key's presence, not its value, decides: callers that must read the
    // mode before routing pass it even when it is undefined, so it is not read twice.
    const selectedMtpMode =
      'mtpMode' in options ? options.mtpMode : getMtpModeSetting();

    if (selectedMtpMode === MTP_MODE.legacy) {
      const legacyHandler = handlers.legacy || handlers.mtp;

      if (!legacyHandler) {
        throw new Error(`${methodName} for MTP_MODE.legacy is unimplemented`);
      }

      return legacyHandler(this.legacyMtpDataSource);
    }

    const kalamHandler = handlers.kalam || handlers.mtp;

    if (!kalamHandler) {
      throw new Error(`${methodName} for MTP_MODE.kalam is unimplemented`);
    }

    return kalamHandler(this.kalamMtpDataSource);
  }

  /**
   * description - Initialize
   *
   * @return {Promise<{data: object, error: string|null, stderr: string|null}>}
   */
  async initialize({ deviceType }) {
    const mtpMode = getMtpModeSetting();

    checkIf(deviceType, 'string');

    return this._route(
      'initialize',
      { deviceType, mtpMode },
      { kalam: (dataSource) => dataSource.initialize() }
    );
  }

  /**
   * description - Dispose
   *
   * @return {Promise<{data: object, error: string|null, stderr: string|null}>}
   */
  async dispose({ deviceType }) {
    checkIf(deviceType, 'string');

    const mtpMode = getMtpModeSetting();

    return this._route(
      'dispose',
      { deviceType, mtpMode },
      {
        legacy: () => undefined,
        kalam: (dataSource) => dataSource.dispose(),
      }
    );
  }

  /**
   * description - Fetch storages
   *
   * @return {Promise<{data: object|boolean, error: string|null, stderr: string|null}>}
   */
  async listStorages({ deviceType }) {
    const mtpMode = getMtpModeSetting();

    return this._route(
      'listStorages',
      { deviceType, mtpMode },
      { mtp: (dataSource) => dataSource.listStorages() }
    );
  }

  /**
   * description - Fetch files in the path
   *
   * @param deviceType
   * @param filePath
   * @param ignoreHidden
   * @param storageId
   * @return {Promise<{data: array|null, error: string|null, stderr: string|null}>}
   */
  async listFiles({ deviceType, filePath, ignoreHidden, storageId }) {
    return this._route(
      'listFiles',
      { deviceType, beforeMtp: () => checkIf(storageId, 'number') },
      {
        mtp: (dataSource) =>
          dataSource.listFiles({ filePath, ignoreHidden, storageId }),
        local: (dataSource) => dataSource.listFiles({ filePath, ignoreHidden }),
      }
    );
  }

  /**
   * description - Rename a file
   *
   * @param deviceType
   * @param filePath
   * @param newFilename
   * @param storageId
   * @return {Promise<{data: null|boolean, error: string|null, stderr: string|null}>}
   */
  async renameFile({ deviceType, filePath, newFilename, storageId }) {
    return this._route(
      'renameFile',
      { deviceType, beforeMtp: () => checkIf(storageId, 'number') },
      {
        mtp: (dataSource) =>
          dataSource.renameFile({ filePath, newFilename, storageId }),
        local: (dataSource) => dataSource.renameFile({ filePath, newFilename }),
      }
    );
  }

  /**
   * description - Delete files
   *
   * @param deviceType
   * @param fileList
   * @param storageId
   * @return {Promise<{data: null|boolean, error: string|null, stderr: string|null}>}
   */
  async deleteFiles({ deviceType, fileList, storageId }) {
    return this._route(
      'deleteFiles',
      { deviceType, beforeMtp: () => checkIf(storageId, 'number') },
      {
        mtp: (dataSource) => dataSource.deleteFiles({ fileList, storageId }),
        local: (dataSource) => dataSource.deleteFiles({ fileList }),
      }
    );
  }

  /**
   * description - Create a directory
   *
   * @param deviceType
   * @param filePath
   * @param storageId
   * @return {Promise<{data: null|boolean, error: string|null, stderr: string|null}>}
   */
  async makeDirectory({ deviceType, filePath, storageId }) {
    return this._route(
      'makeDirectory',
      { deviceType, beforeMtp: () => checkIf(storageId, 'number') },
      {
        mtp: (dataSource) => dataSource.makeDirectory({ filePath, storageId }),
        local: (dataSource) => dataSource.makeDirectory({ filePath }),
      }
    );
  }

  /**
   * description - Check if files exist
   *
   * @param {string} deviceType
   * @param {[string]} fileList
   * @param {string} storageId
   * @return {Promise<boolean>}
   */
  async filesExist({ deviceType, fileList, storageId }) {
    return this._route(
      'filesExist',
      { deviceType, beforeMtp: () => checkIf(storageId, 'number') },
      {
        mtp: (dataSource) => dataSource.filesExist({ fileList, storageId }),
        local: (dataSource) => dataSource.filesExist({ fileList }),
      }
    );
  }

  /**
   * description - Upload or download files from MTP device to local or vice versa
   *
   * @param {string} deviceType
   * @param {string} destination
   * @param {'upload'|'download'} direction
   * @param {[string]} fileList
   * @param {string} storageId
   * @param {errorCallback} onError
   * @param {progressCallback} onProgress
   * @param {preprocessCallback} onPreprocess
   * @param {completedCallback} onCompleted
   *
   * @return
   */
  transferFiles({
    deviceType,
    destination,
    fileList,
    direction,
    storageId,
    onError,
    onPreprocess,
    onProgress,
    onCompleted,
  }) {
    const transferArgs = {
      destination,
      fileList,
      direction,
      storageId,
      onError,
      onProgress,
      onCompleted,
      onPreprocess,
    };

    // Not async: errors are thrown synchronously, as before.
    return this._route(
      'transferFiles',
      {
        deviceType,
        beforeMtp: () => {
          checkIf(storageId, 'number');
          checkIf(onPreprocess, 'function');
        },
      },
      {
        legacy: (dataSource) => dataSource.transferFiles(transferArgs),
        kalam: (dataSource) =>
          dataSource.transferFiles({ deviceType, ...transferArgs }),
      }
    );
  }

  /**
   * description: fetch the data for generating bug/error reports
   *
   * @param {string} deviceType
   * @return {Promise<{data: string|null, error: string|null, stderr: string|null}>}
   */
  async fetchDebugReport({ deviceType }) {
    const mtpMode = getMtpModeSetting();

    return this._route(
      'fetchDebugReport',
      { deviceType, mtpMode },
      { mtp: (dataSource) => dataSource.fetchDebugReport() }
    );
  }
}
