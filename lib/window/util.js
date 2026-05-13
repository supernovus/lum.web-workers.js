/**
 * @module @lumjs/web-workers/window
 */

export * from '../common.js';

/**
 * Convert a Base64 string into a Uint8Array.
 * 
 * Supports both standard Base64 and Base64-URL formats,
 * with or without the `=` padding characters at the end.
 * @param {string} base64String - String to be converted.
 * @returns {Uint8Array}
 */
export function debase64(base64String) 
{
  let padding = '='.repeat((4 - base64String.length % 4) % 4);
  let base64 = (base64String + padding)
    .replaceAll('-', '+')
    .replaceAll('_', '/');

  let rawData = window.atob(base64);
  let outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) 
  {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}
