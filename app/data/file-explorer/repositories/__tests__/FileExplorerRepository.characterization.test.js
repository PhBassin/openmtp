/**
 * Characterization tests for FileExplorerRepository.
 *
 * They freeze, for every public method and every (device type x MTP mode)
 * combination, the observable behaviour of the repository: which data source
 * is called and with which arguments, the order of the `checkIf` and
 * `getMtpModeSetting` calls, the returned value, the thrown value (and its
 * type) and whether the method is synchronous or asynchronous.
 */
import { FileExplorerRepository } from '../FileExplorerRepository';
import { checkIf } from '../../../../utils/checkIf';
import { getMtpModeSetting } from '../../../../helpers/settings';

const mockCallLog = [];

const mockSourceMethods = [
  'initialize',
  'dispose',
  'listStorages',
  'listFiles',
  'renameFile',
  'deleteFiles',
  'makeDirectory',
  'filesExist',
  'transferFiles',
  'fetchDebugReport',
];

function mockCreateSource(sourceName) {
  const source = {};

  mockSourceMethods.forEach((method) => {
    const callName = `${sourceName}.${method}`;

    source[method] = jest.fn((...args) => {
      mockCallLog.push([callName, ...args]);

      return { returnedBy: callName };
    });
  });

  return source;
}

jest.mock('../../data-sources/FileExplorerLegacyDataSource', () => ({
  FileExplorerLegacyDataSource: jest.fn(() => mockCreateSource('legacy')),
}));
jest.mock('../../data-sources/FileExplorerKalamDataSource', () => ({
  FileExplorerKalamDataSource: jest.fn(() => mockCreateSource('kalam')),
}));
jest.mock('../../data-sources/FileExplorerLocalDataSource', () => ({
  FileExplorerLocalDataSource: jest.fn(() => mockCreateSource('local')),
}));
jest.mock('../../../../utils/checkIf', () => ({
  checkIf: jest.fn(),
}));
jest.mock('../../../../helpers/settings', () => ({
  getMtpModeSetting: jest.fn(),
}));

/**
 * Call a repository method and describe how it settled.
 * `throw`/`return` are synchronous outcomes, `reject`/`resolve` asynchronous ones.
 */
async function invoke(repository, method, args) {
  let result;

  try {
    result = repository[method](args);
  } catch (error) {
    return { settled: 'throw', value: error };
  }

  if (result instanceof Promise) {
    try {
      return { settled: 'resolve', value: await result };
    } catch (error) {
      return { settled: 'reject', value: error };
    }
  }

  return { settled: 'return', value: result };
}

const READ_MODE = ['getMtpModeSetting'];
const checkIfCall = (value, condition) => ['checkIf', value, condition];

const storageId = 65537;
const filePath = '/DCIM/Camera';
const fileList = ['/DCIM/a.jpg', '/DCIM/b.jpg'];
const onError = () => 'onError';
const onPreprocess = () => 'onPreprocess';
const onProgress = () => 'onProgress';
const onCompleted = () => 'onCompleted';

/**
 * Each scenario: the device type and MTP mode in effect, and which branch of
 * the expectations ('legacy' | 'kalam' | 'local') it must follow.
 */
const scenarios = [
  { deviceType: 'mtp', mtpMode: 'legacy', branch: 'legacy' },
  { deviceType: 'mtp', mtpMode: 'kalam', branch: 'kalam' },
  { deviceType: 'mtp', mtpMode: 'some-unknown-mode', branch: 'kalam' },
  { deviceType: 'mtp', mtpMode: undefined, branch: 'kalam' },
  { deviceType: 'local', mtpMode: 'legacy', branch: 'local' },
  { deviceType: 'local', mtpMode: 'kalam', branch: 'local' },
  { deviceType: 'some-unknown-device', mtpMode: 'kalam', branch: 'local' },
];

/**
 * Expected behaviour per method and per branch.
 * `outcome.from` means: the value returned by that data source call.
 */
const methods = [
  {
    method: 'initialize',
    args: (deviceType) => ({ deviceType }),
    legacy: (deviceType) => ({
      log: [READ_MODE, checkIfCall(deviceType, 'string')],
      outcome: {
        settled: 'reject',
        value: 'initialize for MTP_MODE.legacy is unimplemented',
      },
    }),
    kalam: (deviceType) => ({
      log: [READ_MODE, checkIfCall(deviceType, 'string'), ['kalam.initialize']],
      outcome: { settled: 'resolve', from: 'kalam.initialize' },
    }),
    local: (deviceType) => ({
      log: [READ_MODE, checkIfCall(deviceType, 'string')],
      outcome: {
        settled: 'reject',
        value: 'initialize for deviceType=DEVICE_TYPE.local is unimplemented',
      },
    }),
  },
  {
    method: 'dispose',
    args: (deviceType) => ({ deviceType }),
    legacy: (deviceType) => ({
      log: [checkIfCall(deviceType, 'string'), READ_MODE],
      outcome: { settled: 'resolve', value: undefined },
    }),
    kalam: (deviceType) => ({
      log: [checkIfCall(deviceType, 'string'), READ_MODE, ['kalam.dispose']],
      outcome: { settled: 'resolve', from: 'kalam.dispose' },
    }),
    local: (deviceType) => ({
      log: [checkIfCall(deviceType, 'string'), READ_MODE],
      outcome: {
        settled: 'reject',
        value: 'dispose for deviceType=DEVICE_TYPE.local is unimplemented',
      },
    }),
  },
  {
    method: 'listStorages',
    args: (deviceType) => ({ deviceType }),
    legacy: () => ({
      log: [READ_MODE, ['legacy.listStorages']],
      outcome: { settled: 'resolve', from: 'legacy.listStorages' },
    }),
    kalam: () => ({
      log: [READ_MODE, ['kalam.listStorages']],
      outcome: { settled: 'resolve', from: 'kalam.listStorages' },
    }),
    local: () => ({
      log: [READ_MODE],
      outcome: {
        settled: 'reject',
        value: 'listStorages for deviceType=DEVICE_TYPE.local is unimplemented',
      },
    }),
  },
  {
    method: 'listFiles',
    args: (deviceType) => ({
      deviceType,
      filePath,
      ignoreHidden: true,
      storageId,
    }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['legacy.listFiles', { filePath, ignoreHidden: true, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'legacy.listFiles' },
    }),
    kalam: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['kalam.listFiles', { filePath, ignoreHidden: true, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'kalam.listFiles' },
    }),
    local: () => ({
      log: [['local.listFiles', { filePath, ignoreHidden: true }]],
      outcome: { settled: 'resolve', from: 'local.listFiles' },
    }),
  },
  {
    method: 'renameFile',
    args: (deviceType) => ({
      deviceType,
      filePath,
      newFilename: 'renamed.jpg',
      storageId,
    }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        [
          'legacy.renameFile',
          { filePath, newFilename: 'renamed.jpg', storageId },
        ],
      ],
      outcome: { settled: 'resolve', from: 'legacy.renameFile' },
    }),
    kalam: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        [
          'kalam.renameFile',
          { filePath, newFilename: 'renamed.jpg', storageId },
        ],
      ],
      outcome: { settled: 'resolve', from: 'kalam.renameFile' },
    }),
    local: () => ({
      log: [['local.renameFile', { filePath, newFilename: 'renamed.jpg' }]],
      outcome: { settled: 'resolve', from: 'local.renameFile' },
    }),
  },
  {
    method: 'deleteFiles',
    args: (deviceType) => ({ deviceType, fileList, storageId }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['legacy.deleteFiles', { fileList, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'legacy.deleteFiles' },
    }),
    kalam: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['kalam.deleteFiles', { fileList, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'kalam.deleteFiles' },
    }),
    local: () => ({
      log: [['local.deleteFiles', { fileList }]],
      outcome: { settled: 'resolve', from: 'local.deleteFiles' },
    }),
  },
  {
    method: 'makeDirectory',
    args: (deviceType) => ({ deviceType, filePath, storageId }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['legacy.makeDirectory', { filePath, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'legacy.makeDirectory' },
    }),
    kalam: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['kalam.makeDirectory', { filePath, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'kalam.makeDirectory' },
    }),
    local: () => ({
      log: [['local.makeDirectory', { filePath }]],
      outcome: { settled: 'resolve', from: 'local.makeDirectory' },
    }),
  },
  {
    method: 'filesExist',
    args: (deviceType) => ({ deviceType, fileList, storageId }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['legacy.filesExist', { fileList, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'legacy.filesExist' },
    }),
    kalam: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        READ_MODE,
        ['kalam.filesExist', { fileList, storageId }],
      ],
      outcome: { settled: 'resolve', from: 'kalam.filesExist' },
    }),
    local: () => ({
      log: [['local.filesExist', { fileList }]],
      outcome: { settled: 'resolve', from: 'local.filesExist' },
    }),
  },
  {
    method: 'transferFiles',
    args: (deviceType) => ({
      deviceType,
      destination: '/Users/someone/Downloads',
      fileList,
      direction: 'download',
      storageId,
      onError,
      onPreprocess,
      onProgress,
      onCompleted,
    }),
    legacy: () => ({
      log: [
        checkIfCall(storageId, 'number'),
        checkIfCall(onPreprocess, 'function'),
        READ_MODE,
        [
          'legacy.transferFiles',
          {
            destination: '/Users/someone/Downloads',
            fileList,
            direction: 'download',
            storageId,
            onError,
            onProgress,
            onCompleted,
            onPreprocess,
          },
        ],
      ],
      // transferFiles is synchronous: the data source value is returned as is
      outcome: { settled: 'return', from: 'legacy.transferFiles' },
    }),
    kalam: (deviceType) => ({
      log: [
        checkIfCall(storageId, 'number'),
        checkIfCall(onPreprocess, 'function'),
        READ_MODE,
        [
          'kalam.transferFiles',
          {
            deviceType,
            destination: '/Users/someone/Downloads',
            fileList,
            direction: 'download',
            storageId,
            onError,
            onProgress,
            onCompleted,
            onPreprocess,
          },
        ],
      ],
      outcome: { settled: 'return', from: 'kalam.transferFiles' },
    }),
    local: () => ({
      log: [],
      // synchronous throw, not a rejected promise
      outcome: {
        settled: 'throw',
        value:
          'transferFiles for deviceType=DEVICE_TYPE.local is unimplemented',
      },
    }),
  },
  {
    method: 'fetchDebugReport',
    args: (deviceType) => ({ deviceType }),
    legacy: () => ({
      log: [READ_MODE, ['legacy.fetchDebugReport']],
      outcome: { settled: 'resolve', from: 'legacy.fetchDebugReport' },
    }),
    kalam: () => ({
      log: [READ_MODE, ['kalam.fetchDebugReport']],
      outcome: { settled: 'resolve', from: 'kalam.fetchDebugReport' },
    }),
    local: () => ({
      log: [READ_MODE],
      outcome: {
        settled: 'reject',
        value:
          'fetchDebugReport for deviceType=DEVICE_TYPE.local is unimplemented',
      },
    }),
  },
];

function returnedValueOf(repository, callName) {
  const [sourceName, method] = callName.split('.');
  const sourceByName = {
    legacy: repository.legacyMtpDataSource,
    kalam: repository.kalamMtpDataSource,
    local: repository.localDataSource,
  };

  return sourceByName[sourceName][method].mock.results[0].value;
}

describe('FileExplorerRepository (characterization)', () => {
  let repository;

  beforeEach(() => {
    mockCallLog.length = 0;
    checkIf.mockReset();
    checkIf.mockImplementation((...args) => {
      mockCallLog.push(['checkIf', ...args]);

      return true;
    });
    getMtpModeSetting.mockReset();

    repository = new FileExplorerRepository();
  });

  it('exposes the same public methods', () => {
    const publicMethods = Object.getOwnPropertyNames(
      FileExplorerRepository.prototype
    ).filter((name) => name !== 'constructor' && !name.startsWith('_'));

    expect(publicMethods.sort()).toEqual([...mockSourceMethods].sort());
  });

  describe.each(methods)('$method', (spec) => {
    it.each(scenarios)(
      'deviceType=$deviceType, mtpMode=$mtpMode → $branch',
      async ({ deviceType, mtpMode, branch }) => {
        getMtpModeSetting.mockImplementation(() => {
          mockCallLog.push(READ_MODE);

          return mtpMode;
        });

        const expected = spec[branch](deviceType);
        const outcome = await invoke(
          repository,
          spec.method,
          spec.args(deviceType)
        );

        expect(mockCallLog).toStrictEqual(expected.log);
        expect(outcome.settled).toBe(expected.outcome.settled);

        if (expected.outcome.from) {
          expect(outcome.value).toBe(
            returnedValueOf(repository, expected.outcome.from)
          );
        } else if (['reject', 'throw'].includes(expected.outcome.settled)) {
          expect(outcome.value).toBeInstanceOf(Error);
          expect(outcome.value.message).toBe(expected.outcome.value);
        } else {
          expect(outcome.value).toBe(expected.outcome.value);
          expect(typeof outcome.value).toBe(typeof expected.outcome.value);
        }
      }
    );
  });

  it('reads the MTP mode setting again on every call (no caching)', async () => {
    getMtpModeSetting
      .mockReturnValueOnce('legacy')
      .mockReturnValueOnce('kalam');

    await repository.listStorages({ deviceType: 'mtp' });
    await repository.listStorages({ deviceType: 'mtp' });

    expect(getMtpModeSetting).toHaveBeenCalledTimes(2);
    expect(repository.legacyMtpDataSource.listStorages).toHaveBeenCalledTimes(
      1
    );
    expect(repository.kalamMtpDataSource.listStorages).toHaveBeenCalledTimes(1);
  });

  it('reads the MTP mode setting again on every call when the mode is read lazily (listFiles)', async () => {
    getMtpModeSetting
      .mockReturnValueOnce('legacy')
      .mockReturnValueOnce('kalam');

    await repository.listFiles({ deviceType: 'mtp', filePath, storageId });
    await repository.listFiles({ deviceType: 'mtp', filePath, storageId });

    expect(getMtpModeSetting).toHaveBeenCalledTimes(2);
    expect(repository.legacyMtpDataSource.listFiles).toHaveBeenCalledTimes(1);
    expect(repository.kalamMtpDataSource.listFiles).toHaveBeenCalledTimes(1);
  });

  it('propagates a failing checkIf before reading the MTP mode (listFiles)', async () => {
    checkIf.mockImplementation(() => {
      throw new Error('assert failed');
    });

    await expect(
      repository.listFiles({ deviceType: 'mtp', filePath, storageId: 'x' })
    ).rejects.toThrow('assert failed');
    expect(getMtpModeSetting).not.toHaveBeenCalled();
  });

  it('propagates a failing checkIf after reading the MTP mode (initialize)', async () => {
    checkIf.mockImplementation(() => {
      throw new Error('assert failed');
    });

    await expect(repository.initialize({ deviceType: 1 })).rejects.toThrow(
      'assert failed'
    );
    expect(getMtpModeSetting).toHaveBeenCalledTimes(1);
  });

  it('throws synchronously from transferFiles when checkIf fails', () => {
    checkIf.mockImplementation(() => {
      throw new Error('assert failed');
    });

    expect(() =>
      repository.transferFiles({ deviceType: 'mtp', storageId: 'x' })
    ).toThrow('assert failed');
  });
});
