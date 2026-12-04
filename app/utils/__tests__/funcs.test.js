import { asserts } from '../funcs';

describe('asserts', () => {
  it('does not throw when the condition is truthy', () => {
    expect(() => asserts(true, 'never thrown')).not.toThrow();
  });

  it('throws an Error with the given message when the condition is falsy', () => {
    expect(() => asserts(false, 'value is required')).toThrow(Error);
    expect(() => asserts(false, 'value is required')).toThrow(
      new Error('value is required')
    );
  });

  it.each([
    ['no message', undefined],
    ['an empty message', ''],
  ])('throws an Error with the default message when given %s', (_, message) => {
    expect(() => asserts(false, message)).toThrow(Error);
    expect(() => asserts(false, message)).toThrow(
      new Error('Assertion failed')
    );
  });

  it('rethrows an Error message as is, without wrapping it', () => {
    const error = new TypeError('already an error');
    let thrown;

    try {
      asserts(false, error);
    } catch (e) {
      thrown = e;
    }

    expect(thrown).toBe(error);
  });
});
