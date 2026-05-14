import { CacheDef, isValidCache, STATE } from "./cachedef.js";
import { CacheManager } from "./manager.js";
import { CacheModels } from "./models.js";
import { isArrayOf } from "../../common.js";

const cp = Object.assign;

/**
 * The builder class used to define the caches for a service worker.
 */
export class CacheBuilder {
  /**
   * Create a CacheBuilder instance to define your service worker caches.
   * @param {object} [opts] Options.
   * 
   * When the build() method is called, these options will used by the
   * CacheManager instance that is created and returned.
   */
  constructor(opts={}) {
    this.opts = opts;
    this.caches = [];
    this.current = null;
  }

  /**
   * A getter that returns an object with all registered caching models.
   * 
   * This includes the `CacheModels` export, as well as `opts.cacheModels`
   * if that is defined. See the use() method for an example of usage.
   */
  get models() {
    return cp({}, this.opts.cacheModels, CacheModels);
  }

  /**
   * Add the current cache definition (if one exists and is valid),
   * and then set the _new_ current definition value.
   * 
   * Outside code should never need to call this manually, it's called by the
   * add() and build() methods automatically.
   * @protected
   * @param {?CacheDef} [value=null] New current value.
   * @returns {this}
   */
  _next(value=null) {
    if (isValidCache(this.current)) {
      this.caches.push(this.current);
    }
    this.current = value;
    return this;
  }

  /**
   * Add a cache definition.
   * 
   * This begins building a cache definition. If there was already
   * a cache being defined, it will be assumed to be finished, and
   * will be added to the list of caches for the manager.
   * 
   * After calling this, you **MUST** use at least one of the methods that
   * defines the test to use to determine if a request URL is handled by
   * this particular cache. Without a test, the cache will be discarded.
   * 
   * @param {string} id - Unique id for the cache.
   * @param {(number|string)} [ver] Cache definition version.
   * 
   * If you change the version, it will force the cache to be
   * rebuilt (the old version will be removed once it is no longer
   * in use by the active service worker).
   * 
   * @returns {this}
   */
  add(id, ver) {
    let cd;
    if (typeof id === 'string') {
      cd = new CacheDef(id, ver);
    }
    else if (id instanceof CacheDef) {
      cd = id;
    }
    else {
      console.error({id, ver});
      throw new TypeError('Invalid arguments');
    }
    return this._next(cd);
  }

  /**
   * Add a cache definition (alternative signature).
   * @method CacheBuilder#add
   * @variation 2
   * @param {CacheDef} def - The definition to be added.
   * @returns {this}
   */

  /**
   * Build a manager instance with the caches we have defined.
   * @returns {CacheManager}
   */
  build() {
    this._next(); // Finish the current definition.
    let man = new CacheManager(this.caches, this.opts);
    this.caches.length = 0;
    return man;
  }

  /**
   * Add a cache with a test to determine if its applicable.
   * @param {(CacheTest|string[]|true)} test
   * 
   * If this is an array of strings, then a test function will be generated
   * that checks if `url.pathname` is in the list, and the list of URLs will
   * be made available as the `cache.urls` property. This usage is mostly
   * designed for use with the precache() function.
   * 
   * If this is `true` then the cache will act as a catch-all. If you ever
   * use a catch-all, do it as the last cache added, as no caches after it
   * will be matched!
   * 
   * Otherwise this must be the function/method to use as the test itself.
   * 
   * @param {object} [opts] Options.
   * 
   * Currently this is only used for internal uses. If any public API options
   * are added later they will be documented here.
   * 
   * @returns {this}
   */
  match(test, opts={}) {
    if (opts.fromPrecache || isArrayOf(test, 'string')) {
      this.current.urls = test;
      test = function({url}) {
        return this.urls.includes(url.pathname);
      }
    }
    else if (test === true) {
      test = () => true; // catch-all test always returns true
    }
    else if (typeof test !== 'function') {
      console.error({test});
      throw new TypeError('Invalid test argument');
    }

    this.current.test = test;
    return this;
  }

  /**
   * Precache a fixed set of URLs.
   * @param {...string} [urls] URLs to be cached.
   * 
   * If arguments are specified and the current cache definition has not yet
   * had a test assigned, then the array will be passed to match() to be used
   * as the test argument which will auto-generate a test using the URL list.
   * 
   * If arguments are specified and there is already a test, then the array
   * will be assigned as the `urls` property and used in the `install` event,
   * but the existing test method will be left alone.
   * 
   * You *MAY* omit this **ONLY** if you called the match() method first with
   * an array of strings (not a function). If this argument is omitted and the
   * current cache definition does not have a `urls` property already this 
   * method will throw an error.
   * 
   * @returns {this}
   */
  precache(...urls) {
    if (isArrayOf(urls, 'string'))
    {
      if (!this.current.test) {
        this.match(urls, {fromPrecache: true});
      }
      else {
        this.current.urls = urls;
      }
    }
    else if (!Array.isArray(this.current.urls)) {
      console.error({cache: this.current, builder: this});
      throw new RangeError('Cannot precache without urls');
    }

    this.current.precache = true;
    return this;
  }

  /**
   * Update the options that will be used by the Manager.
   * @param {...object} [opts] Options to set.
   * @returns {this}
   */
  setOpts(...opts) {
    cp(this.opts, ...opts);
    return this;
  }

  /**
   * Update the properties of the current cache definition.
   * @param {...object} [props] Properties to set.
   * @returns {this}
   */
  setProps(...props) {
    cp(this.current, ...props);
    return this;
  }

  /**
   * Use a specific caching model.
   * 
   * If this method is not called, the `default` model will be used.
   * @param {(string|CacheFetch)} model - Model to use.
   * 
   * If this is a string, it must be the name of a function property
   * available in the `models` getter.
   * 
   * Otherwise it must be a CatchFetch function.
   * 
   * @returns {this}
   * @example
   * 
   *   builder.add('myCache').match(true).use(builder.models.networkFirst);
   *   // OR
   *   builder.add('static').precache('/index.html').use('cacheOnly');
   * 
   */
  use(model) {
    let mods = this.models;
    if (typeof model === 'string') {
      if (typeof mods[model] === 'function') {
        model = mods[model];
      }
      else {
        throw new RangeError('No such cache model: '+model);
      }
    }
    else if (typeof model !== 'function') {
      console.error({fetch: model});
      throw new TypeError('Invalid fetch function (cache model)');
    }
    this.current.fetch = model;
    return this;
  }

}
