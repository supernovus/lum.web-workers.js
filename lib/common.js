export function enumOf(...ids) {
  let eo = {};
  for (let id of ids) {
    if (!id) {
      console.error('invalid id', id);
      continue;
    }
    id = id.toString().toUpperCase();
    eo[id] = id;
  }
  return eo;
}

/**
 * Is a value an array with values that pass a test?
 * @param {mixed} av - Value to test.
 * @param {(string|function)} test - Test that all items must pass.
 * 
 * If this is a string then it will be used as the desired result of
 * a `typeof` test against every value in the array.
 * 
 * Otherwise it must be a function to test every value in the array.
 * 
 * @param {boolean} [allowEmpty=false] Value to return if array is empty.
 * @returns {boolean}
 */
export function isArrayOf(av, test, allowEmpty=false) {
  if (!Array.isArray(av)) return false;
  if (av.length === 0) return allowEmpty;

  if (typeof test === 'string') {
    let tn = test;
    test = (iv) => (typeof iv === tn);
  }

  if (typeof test === 'function') {
    for (let iv of av) {
      if (!test(iv)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Is a value able to be used as a fetch() target?
 * 
 * Valid fetch targets must be one of:
 * - A URI string.
 * - A URL object.
 * - A Request object.
 * @param {mixed} v - Value to test.
 * @returns {boolean}
 */
export const isFetchable = v =>
  (typeof v === 'string' || v instanceof URL || v instanceof Request);

/**
 * Is the value a non-null object?
 * @param {mixed} v - Value to test.
 * @returns {boolean}
 */
export const isObj = v => (typeof v === 'object' && v !== null);
