import prefixer from '../reducerPrefixer';

describe('reducerPrefixer', () => {
  it('maps each action type to its prefixed value', () => {
    expect(prefixer('@@Test', ['FIRST', 'SECOND'])).toEqual({
      FIRST: '@@Test/FIRST',
      SECOND: '@@Test/SECOND',
    });
  });

  it('returns an empty object for an empty list', () => {
    expect(prefixer('@@Test', [])).toEqual({});
  });
});
