import { checkIf } from '../checkIf';

// exact message and Error type: toThrow(new Error(m)) alone also accepts a thrown string
const expectToThrowError = (fn, message) => {
  expect(fn).toThrow(Error);
  expect(fn).toThrow(new Error(message));
};

describe('checkIf', () => {
  describe('inArray', () => {
    it('returns true when the value is in the array', () => {
      expect(checkIf('b', 'inArray', ['a', 'b'])).toBe(true);
    });

    it('throws an Error when the value is not in the array', () => {
      expectToThrowError(
        () => checkIf('c', 'inArray', ['a', 'b']),
        `'assert' failed for condition=inArray`
      );
    });
  });

  describe('inObjectValues', () => {
    const comparator = { first: 'a', second: 'b' };

    it('returns true when the value is one of the object values', () => {
      expect(checkIf('b', 'inObjectValues', comparator)).toBe(true);
    });

    it('throws an Error when the value is not one of the object values', () => {
      expectToThrowError(
        () => checkIf('c', 'inObjectValues', comparator),
        `'assert' failed for condition=inObjectValues`
      );
    });
  });

  describe('undefinedOrNull', () => {
    it.each([[null], [undefined]])('accepts %s', (value) => {
      expect(() => checkIf(value, 'undefinedOrNull')).not.toThrow();
    });

    it.each([[0], [''], [false], [{}]])('rejects %p', (value) => {
      expect(() => checkIf(value, 'undefinedOrNull')).toThrow(TypeError);
    });
  });

  it('throws an Error when the condition is unknown', () => {
    expectToThrowError(
      () => checkIf('a', 'unknownCondition'),
      `invalid 'condition' provided in 'checkIf'`
    );
  });
});
