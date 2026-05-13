import { CacheModels } from "./models.js";
import { enumOf, isObj } from "../../common.js";

const NAME_SEP = '-cache-v';
export const STATE = enumOf('INVALID', 'PENDING', 'READY');

/**
 * Is the argument a CacheDef instance with a status that is not `INVALID` ?
 * @param {mixed} v - Value to test
 * @returns {boolean}
 */
export const isValidCache = (v) =>
  (v instanceof CacheDef) && v.state !== STATE.INVALID;

/**
 * Async method used by a cache definition to handle a fetch request.
 * 
 * The returned value from this will be passed to event.respondWith();
 * so make sure it resolves to a Response instance, even if it is
 * one representing an error.
 * @callback CacheFetch
 * @param {FetchRequestInfo} info - Request info object.
 * @this {CacheDef}
 * @returns {Promise<Response>}
 */

/**
 * Test if a Cache applies to a Request URL.
 * @callback CacheTest
 * @param {FetchRequestInfo} info - Request info object.
 * @this {CacheDef}
 * @returns {boolean} Does this cache handle the Request?
 */

/**
 * A Fetch handler Request info object.
 * @typedef {object} FetchRequestInfo
 * @prop {Request} req - A *clone* of the Request object (getter).
 * @prop {URL} url - The request URL as a proper URL object.
 * @prop {FetchEvent} event - The fetch event being handled.
 * @prop {object} log - TODO docs.
 * @prop {CacheDef} cd - The cache definition handling the request.
 */

/**
 * A cache definition object.
 */
export class CacheDef {
  /**
   * Build a CacheDef; generally only used by a CacheBuilder instance.
   * @protected
   * @param {string} id - A unique id (mandatory).
   * @param {(number|string)} [ver=1]
   * @param {CacheFetch} [model=CacheModels.default]
   */
  constructor(id, ver=1, model=CacheModels.default) {
    /** 
     * Unique id for this cache.
     * @type {string}
     */
    this.id = id;

    /**
     * A function that will be used to handle FetchEvents.
     * Uses `CacheModel.default` if not specified using the Builder.
     * @type {CacheFetch}
     */
    this.fetch = model;

    /**
     * The CacheManager this cache definition is registered with.
     * This will be assigned when the CacheManager instance is created.
     * @type {?CacheManager}
     */
    this.manager = null;

    /**
     * Pre-cache this URLs?
     * 
     * If this is true then the list of `urls` will be pre-cached during
     * the `install` Service Worker event.
     * 
     * If this is false then this cache won't do anything during
     * the `install` event, and any `urls` will be for reference only.
     * @type {boolean}
     */
    this.precache = false;

    /**
     * A function to test if a request is handled by this cache.
     * 
     * This **MUST** be assigned by the CacheBuilder, otherwise this
     * cache definition state will be _INVALID_, and will be discarded.
     * @type {CacheTest}
     */
    this.test = null;

    /**
     * A list of full URL paths. Mostly used for pre-caching.
     * @type {?string[]}
     */
    this.urls = null;

    /**
     * Current version of this cache.
     * @type {(number|string)}
     */
    this.ver = ver;
  }

  /**
   * Auto-generated name (getter).
   * @type {string}
   */
  get name() {
    let o = this.opts;
    let sep = o.nameSeparator ?? NAME_SEP;
    return this.id+sep+this.ver;
  }

  /**
   * Options from the `manager` instance (getter);
   * will be an empty object if the state is _PENDING_.
   * @type {object}
   */
  get opts() {
    return this.manager?.opts ?? {};
  }

  /**
   * A string indicating the state of this cache definition (getter).
   * 
   * - `INVALID` : The state if no `test` function has been assigned.
   * - `PENDING` : The state before the `manager` has been created and set.
   * - `READY`   : The state once the cache is ready to be used.
   * 
   * @type {string}
   */
  get state() {
    if (typeof this.test !== 'function') return STATE.INVALID;
    if (!isObj(this.manager)) return STATE.PENDING;
    return STATE.READY;
  }

  /**
   * Open the Service Worker Cache with `this.name`.
   * @returns {Promise<Cache>}
   */
  open() {
    return caches.open(this.name);
  }
}
