/**
 * Recursively freezes an object so that any mutation made by a reducer
 * throws in strict mode (which babel enables for ES modules).
 */
export const deepFreeze = (value) => {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
    return value;
  }

  Object.values(value).forEach(deepFreeze);

  return Object.freeze(value);
};
