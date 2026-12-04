import rootReducer from '..';
import { initialState as alertsInitialState } from '../../../containers/Alerts/reducers';
import { initialState as settingsInitialState } from '../../../containers/Settings/reducers';
import { throwAlert } from '../../../containers/Alerts/actions';

// @electron/remote cannot be loaded outside of Electron
jest.mock('../../../helpers/remoteWindowHelpers', () => ({
  getRemoteWindow: () => null,
}));

// loads the native Kalam MTP library, which the reducers do not use
jest.mock(
  '../../../data/file-explorer/controllers/FileExplorerController',
  () => ({})
);

describe('rootReducer', () => {
  it('combines the Alerts, Settings and router reducers', () => {
    const state = rootReducer()(undefined, { type: '@@INIT' });

    expect(Object.keys(state)).toEqual(['Alerts', 'Settings', 'router']);
    expect(state.Alerts).toBe(alertsInitialState);
    expect(state.Settings).toBe(settingsInitialState);
    expect(state.router).toEqual({ location: null });
  });

  it('adds the injected async reducers', () => {
    const asyncReducer = (state = { loaded: true }) => state;
    const state = rootReducer({ Async: asyncReducer })(undefined, {
      type: '@@INIT',
    });

    expect(Object.keys(state)).toEqual([
      'Alerts',
      'Settings',
      'router',
      'Async',
    ]);
    expect(state.Async).toEqual({ loaded: true });
  });

  it('routes actions to the matching slice', () => {
    const reducer = rootReducer();
    const state = reducer(undefined, { type: '@@INIT' });
    const nextState = reducer(state, throwAlert({ message: 'Hello' }));

    expect(nextState.Alerts.message).toBe('Hello');
    expect(nextState.Settings).toBe(state.Settings);
  });
});
