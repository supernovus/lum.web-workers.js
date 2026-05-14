import { isValidCache } from "./cachedef.js";
import { isArrayOf, isObj } from "../../common.js";

const D = {
  CM: 'CacheManager',
}
const EVENTS = ['install', 'activate', 'fetch'];

/**
 * A class that acts as a registry of caches and manages lifecycle events.
 * 
 * Generally not created manually, but via a CacheBuilder instance.
 */
export class CacheManager {
  /**
   * Build a CacheManager instance.
   * 
   * This should be called from a CacheBuilder instance.
   * @protected
   * @param {Cache[]} caches - Cache definitions.
   * @param {object} [opts] Options (TBD).
   */
  constructor(caches, opts={}) {
    // First make sure the argument is valid!
    if (!isArrayOf(caches, isValidCache)) {
      console.error({caches, opts});
      throw new TypeError('Invalid caches array');
    }

    /**
     * A Map of cache definitions indexed by their `id`.
     */
    this.byId = new Map();

    /**
     * A Map of cache definitions indexed by their `name`.
     */
    this.byName = new Map();

    /**
     * A Map of event names to assigned event handler functions.
     */
    this.events = new Map();

    /**
     * Options.
     */
    this.opts = opts;

    for (let cache of caches) {
      cache.manager = this;
      this.byId.set(cache.id, cache);
      this.byName.set(cache.name, cache);
    }
  }

  /**
   * Get a flat list of cache definitions.
   */
  get items() {
    return this.byId.values();
  }

  /**
   * Get the number of cache definitions registered.
   */
  get length() {
    return this.byId.size;
  }

  /**
   * An alias for `length`.
   */
  get size() {
    return this.byId.size;
  }
  
  /**
   * Has this manager instance been started?
   */
  get started() {
    return this.events.size > 0;
  }

  _activate(ev, log) {
    log.if(2, ev);

    let claim = (this.opts.claimClients ?? true) 
      ? clients.claim() 
      : Promise.resolve(null);

    let clean = caches.keys().then(cns => Promise.all(cns.map(cn => {
      if (!this.byName.has(cn)) {
        log.if(1, 'Removing stale cache', cn);
        return caches.delete(cn);
      }
      // All is well, resolve now.
      return Promise.resolve(null);
    })));

    ev.waitUntil(Promise.allSettled([claim, clean]));
  }

  _fetch(ev, log) {
    log.if(2, ev);

    let info = {
      log,
      url: new URL(ev.request.url),
      event: ev,
      get req() {
        return this.event.request.clone();
      }
    }

    let cds = this.items;
    for (let cd of cds) {
      info.cd = cd;
      if (cd.test(info)) {
        // A cache handles the Request URL, lets go!
        ev.respondWith(cd.fetch(info));
        break;
      }
    }
  }

  _install(ev, log) {
    log.if(2, ev);

    ev.waitUntil(Promise.allSettled(this.items.map((def) => {
      if (def.precache && def.urls) {
        return def.open().then((cache) => {
          log.if(1, 'Pre-caching', def);
          cache.addAll(def.urls);
        });
      }
      // Not applicable, resolve immediately.
      return Promise.resolve(null);
    })));
  }

  _log(ename) {
    let lls = Object.assign({}, this.opts.log);
    let key = D.CM+':'+ename;
    let clv = lls[ename] ?? lls.default ?? 1;
    let dbg = lls.self ?? 0;
    return {
      key, 
      clv,
      lls,
      if(mlv, ...args) {
        if (lls.self) {
          console.debug(D.CM+'@log', mlv, this);
        }
        
        if (this.clv >= mlv) {
          console.debug(this.key, ...args);
        }
      },
    }
  }

  /**
   * Start the Manager.
   * 
   * Registers event listeners on the service worker context.
   */
  start() {
    if (this.started) {
      console.warn('CacheManager already started', this);
      return this;
    }

    for (let evn of EVENTS) {
      let log = this._log(evn);
      let evm = '_'+evn;
      let evh = (ev) => this[evm](ev, log);
      evh.log = log;
      self.addEventListener(evn, evh);
      this.events.set(evn, evh);
    }

    return this;
  }

  /**
   * Stop the Manager.
   * 
   * Removes any of the registered event listeners.
   */
  stop() {
    for (let [evn, evh] of this.events) {
      self.removeEventListener(evn, evh);
    }
    this.events.clear();
    return this;
  }
}
