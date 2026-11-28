import reducer, { initialState } from '../reducers';

describe('App reducer', () => {
  it('returns the initial state', () => {
    expect(reducer(undefined, { type: '@@INIT' })).toEqual({});
    expect(reducer(undefined, { type: '@@INIT' })).toBe(initialState);
  });

  it('returns the same state for any action', () => {
    const state = { some: 'value' };

    expect(reducer(state, { type: 'ANY' })).toBe(state);
  });
});
