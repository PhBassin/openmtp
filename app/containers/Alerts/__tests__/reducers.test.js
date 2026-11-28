import reducer, { initialState } from '../reducers';
import { actionTypes, clearAlert, throwAlert } from '../actions';
import { deepFreeze } from '../../../__tests__/helpers/deepFreeze';

describe('Alerts reducer', () => {
  it('returns the initial state', () => {
    expect(reducer(undefined, { type: '@@INIT' })).toEqual({
      message: null,
      autoHideDuration: 2500,
      variant: 'error',
    });
  });

  it('returns the same state for an unknown action', () => {
    const state = deepFreeze({ ...initialState, message: 'hello' });

    expect(reducer(state, { type: 'UNKNOWN' })).toBe(state);
  });

  it('merges the payload on THROW_ALERT', () => {
    const state = deepFreeze({ ...initialState });
    const nextState = reducer(
      state,
      throwAlert({ message: 'Copied', variant: 'success' })
    );

    expect(nextState).toEqual({
      message: 'Copied',
      autoHideDuration: 2500,
      variant: 'success',
    });
    expect(nextState).not.toBe(state);
  });

  it('resets the known fields on CLEAR_ALERT', () => {
    const state = deepFreeze({
      message: 'Copied',
      autoHideDuration: 100,
      variant: 'success',
    });

    expect(reducer(state, clearAlert())).toEqual(initialState);
  });

  it('builds actions with the prefixed types', () => {
    expect(actionTypes).toEqual({
      THROW_ALERT: '@@Alerts/THROW_ALERT',
      CLEAR_ALERT: '@@Alerts/CLEAR_ALERT',
    });
  });
});
