/**
 * Tests of the single routing mechanism of FileExplorerRepository (`_route`):
 * the only place where the data source is chosen from the device type and
 * the MTP mode setting.
 */
import { FileExplorerRepository } from '../FileExplorerRepository';
import { getMtpModeSetting } from '../../../../helpers/settings';

jest.mock('../../data-sources/FileExplorerLegacyDataSource', () => ({
  FileExplorerLegacyDataSource: jest.fn(() => ({ name: 'legacy' })),
}));
jest.mock('../../data-sources/FileExplorerKalamDataSource', () => ({
  FileExplorerKalamDataSource: jest.fn(() => ({ name: 'kalam' })),
}));
jest.mock('../../data-sources/FileExplorerLocalDataSource', () => ({
  FileExplorerLocalDataSource: jest.fn(() => ({ name: 'local' })),
}));
jest.mock('../../../../helpers/settings', () => ({
  getMtpModeSetting: jest.fn(),
}));

describe('FileExplorerRepository._route', () => {
  let repository;
  let handlers;

  beforeEach(() => {
    getMtpModeSetting.mockReset();
    repository = new FileExplorerRepository();
    handlers = {
      legacy: jest.fn(() => 'from legacy'),
      kalam: jest.fn(() => 'from kalam'),
      local: jest.fn(() => 'from local'),
    };
  });

  it.each([
    ['legacy', 'legacy', 'legacyMtpDataSource'],
    ['kalam', 'kalam', 'kalamMtpDataSource'],
    ['an unknown mode', 'unknown-mode', 'kalamMtpDataSource'],
  ])(
    'routes an MTP device in %s mode to the matching data source',
    (_label, mode, sourceProperty) => {
      getMtpModeSetting.mockReturnValue(mode);
      const handlerName = sourceProperty.replace('MtpDataSource', '');

      const result = repository._route(
        'anyMethod',
        { deviceType: 'mtp' },
        handlers
      );

      expect(result).toBe(`from ${handlerName}`);
      expect(handlers[handlerName]).toHaveBeenCalledWith(
        repository[sourceProperty]
      );
      expect(getMtpModeSetting).toHaveBeenCalledTimes(1);
    }
  );

  it('routes a non-MTP device to the local data source without reading the mode', () => {
    const result = repository._route(
      'anyMethod',
      { deviceType: 'local' },
      handlers
    );

    expect(result).toBe('from local');
    expect(handlers.local).toHaveBeenCalledWith(repository.localDataSource);
    expect(getMtpModeSetting).not.toHaveBeenCalled();
  });

  it('uses the shared `mtp` handler for both MTP modes when no specific one is given', () => {
    const mtp = jest.fn(() => 'from mtp');

    getMtpModeSetting
      .mockReturnValueOnce('legacy')
      .mockReturnValueOnce('kalam');

    expect(repository._route('m', { deviceType: 'mtp' }, { mtp })).toBe(
      'from mtp'
    );
    expect(repository._route('m', { deviceType: 'mtp' }, { mtp })).toBe(
      'from mtp'
    );
    expect(mtp.mock.calls).toEqual([
      [repository.legacyMtpDataSource],
      [repository.kalamMtpDataSource],
    ]);
  });

  it.each([
    [
      'local',
      'local',
      'listStorages for deviceType=DEVICE_TYPE.local is unimplemented',
    ],
    ['mtp', 'legacy', 'listStorages for MTP_MODE.legacy is unimplemented'],
    ['mtp', 'kalam', 'listStorages for MTP_MODE.kalam is unimplemented'],
    // an unknown mode falls back to kalam, and so does its error
    ['mtp', 'unknown-mode', 'listStorages for MTP_MODE.kalam is unimplemented'],
  ])(
    'throws an Error for a missing %s/%s handler',
    (deviceType, mode, message) => {
      getMtpModeSetting.mockReturnValue(mode);
      let thrown;

      try {
        repository._route('listStorages', { deviceType }, {});
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(Error);
      expect(thrown.message).toBe(message);
    }
  );

  it('runs `beforeMtp` before reading the mode, for MTP devices only', () => {
    const order = [];
    const beforeMtp = jest.fn(() => order.push('beforeMtp'));

    getMtpModeSetting.mockImplementation(() => {
      order.push('readMode');

      return 'kalam';
    });

    repository._route('m', { deviceType: 'mtp', beforeMtp }, handlers);
    repository._route('m', { deviceType: 'local', beforeMtp }, handlers);

    expect(order).toEqual(['beforeMtp', 'readMode']);
  });

  it('uses the provided `mtpMode` instead of reading the setting', () => {
    const result = repository._route(
      'm',
      { deviceType: 'mtp', mtpMode: 'legacy' },
      handlers
    );

    expect(result).toBe('from legacy');
    expect(getMtpModeSetting).not.toHaveBeenCalled();
  });

  it('routes on a provided `mtpMode` even when it is undefined', () => {
    const result = repository._route(
      'm',
      { deviceType: 'mtp', mtpMode: undefined },
      handlers
    );

    expect(result).toBe('from kalam');
    expect(getMtpModeSetting).not.toHaveBeenCalled();
  });
});
