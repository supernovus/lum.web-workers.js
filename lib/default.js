/**
 * The default package module is not meant to be used directly.
 * 
 * If for whatever reason you do include it, it will be almost
 * identical to the `window` sub-module, except that it also
 * exports an object named `pkg` which contains the package.json
 * metadata.
 * 
 * @module @lumjs/web-workers
 */
import pkg from '../package.json' with { type: 'json' };
export {pkg};
export * from './window/index.js';
