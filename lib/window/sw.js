/**
 * @module @lumjs/web-workers/window
 */

import { debase64, isFetchable, isObj } from "./util.js";

const copy = Object.assign;

const V_FETCH = {
  method: 'GET',
}

const S_DEF = {
  jsonKey: 'subscription',
}

const S_FETCH = {
  headers: { 'Content-Type': 'application/json' },
  method: 'POST',
}

const sendSubAsData = ['', '*'];

/**
 * A class that helps make Service Workers easier to use.
 */
export class ServiceWorkerHelper {
  /**
   * Create a helper instance.
   * 
   * You generally would use the static register() method instead
   * of calling this directly, as it handles actually registering
   * a service worker.
   * 
   * @param {ServiceWorkerRegistration} reg - Active registration.
   * @param {object} [opts] Options.
   * 
   * Most of these are not used directly by the constructor, but by other
   * methods after the instance has been created.
   * 
   * @param {object} [opts.sub] Subscription options.
   * @param {object} [opts.sub.data] Extra data to include in POST data.
   * 
   * This is a way to supply extra properties for the JSON body sent to
   * `opts.sub.url`; anything added by the `opts.sub.jsonKey` property will
   * always override anything in here, so don't use conflicting key names.
   * 
   * @param {CustomBodyEncoder} [opts.sub.encodeBody] Body data encoder.
   * 
   * If for whatever reason you don't want to use JSON, or want to customise
   * the way the JSON encoding is implemented, you can supply a custom
   * encoding function here. It will receive the object representing the
   * body, and must return a value that can be used as a POST body (usually
   * a string, but the Fetch API supports other formats as well).
   * 
   * If you change the format from JSON to something else, you'll want to
   * specify a custom `opts.sub.fetch.headers` property to override the
   * `Content-Type` header!
   * 
   * The default encoder function if you don't specify one is:
   * 
   * ```js
   * (bodyData) => JSON.stringify(bodyData);
   * ```
   * 
   * @param {object} [opts.sub.fetch] Options for the fetch request
   * that sends the subscription data to `opts.sub.url`; default:
   * 
   * ```js
   * {
   *   headers: { 'Content-Type': 'application/json' },
   *   method: 'POST', 
   * }
   * ```
   * 
   * @param {string} [opts.sub.jsonKey] Property for subscription data.
   * 
   * The JSON data posted to the `opts.sub.url` URL will use this name
   * as the property to store the subscription data in. If this is set
   * to either an empty string, or an asterisk (`*`), then a copy of the 
   * subscription data will be used as the POST body, with `sub.data` to
   * add additional properties. The default is: `'subscription'`.
   * 
   * @param {(URL|string)} [opts.sub.url] URL to send subscription data to.
   * 
   * If using a VAPID subscription, this should usually be set, unless you
   * have a custom method to send the necessary data to the server.
   * 
   * @param {object} [opts.vapid] VAPID key options.
   * @param {object} [opts.vapid.fetch] Options for the fetch request that
   * gets the VAPID public key from `opts.vapid.url`; default:
   * 
   * ```js
   * {
   *   method: 'GET',
   * }
   * ```
   * 
   * @param {CustomGetVapidKey} [opts.vapid.getKey] Custom fetch data handler.
   * 
   * If for some reason you don't want to use plain text or JSON to get the
   * VAPID public key (encoded as Base64 text), you can provide a custom
   * handler function that will be passed the fetch response object, and must
   * return either a Base64-encoded string, or a Uint8Array.
   * 
   * @param {string} [opts.vapid.jsonKey] If `opts.vapid.url` is JSON,
   * you must use this option to specify the property key.
   * 
   * If this is NOT set or is not a string, then the response body from
   * the URL must be the Base64-encoded public key data as plain text.
   * 
   * @param {(string|Uint8Array)} [opts.vapid.pubKey] VAPID key content.
   * 
   * If this is a string it must be the Base64-encoded key data.
   * Both common Base64 variants are supported.
   * 
   * If this option is specified, then `opts.vapid.url` and all related
   * options will be ignored entirely.
   * 
   * @param {(URL|string)} [opts.vapid.url] URL to get key from.
   * 
   * In order to use the Push API, either this or `opts.vapid.pubKey` must
   * be set. If neither are set, you cannot subscribe to a push provider.
   * 
   */
  constructor(reg, opts = {}) {
    this.options = opts;
    this.registration = reg;
    this.subscription = null;
  }

  get ready() {
    return navigator.serviceWorker.ready;
  }

  /**
   * Subscribe to the Push API.
   * @param {object} [opts] Override options.
   * 
   * If you are calling this method manually (i.e. its not being called
   * from the register() static method), then you may specify any of the
   * options that are supported by the constructor here instead.
   * 
   * This usage is obviously entirely optional and only for advanced uses.
   * I'd recommend just passing all the options to register() and letting
   * it call this method automatically, and this argument won't be used.
   * 
   * @returns {Promise<PushSubscription>}
   */
  async subscribe(opts={}) {
    if (this.subscription && !opts.resubscribe) {
      return this.subscription;
    }

    const sw = this;
    const vo = copy({}, this.options.vapid, opts.vapid);
    const so = copy({}, S_DEF, this.options.sub, opts.sub);
    const reg = this.registration;

    let pres = reg.pushManager.getSubscription().then(async function (sub) {
      if (sub) {
        // If a subscripion already exists, use it.
        sw.subscription = sub;
        return sub;
      }

      const subOpts = copy({ userVisibleOnly: true }, vo.options, so.options);

      if (typeof vo.pubKey === 'string') {
        vo.pubKey = debase64(vo.pubKey);
      }

      if (vo.pubKey instanceof Uint8Array) {
        subOpts.applicationServerKey = vo.pubKey;
      }
      else if (isFetchable(vo.url)) { // We're going to get the key from the server.
        let fetchOpts = copy({}, V_FETCH, vo.fetch);
        let keyRes = await fetch(vo.url, fetchOpts);

        let keyStr, keyObj;
        if (typeof vo.getKey === 'function') {
          keyStr = await vo.getKey.call(sw, keyRes, vo, opts);
          if (keyStr instanceof Uint8Array) { // Binary data was returned.
            keyObj = keyStr;
            keyStr = null;
          }
        }
        else if (typeof vo.jsonKey === 'string') {
          let keyJson = await keyRes.json();
          keyStr = keyJson[vo.jsonKey];
        } else {
          keyStr = await keyRes.text();
        }
      
        if (typeof keyStr === 'string') { // Decode the base64 text.
          keyObj = debase64(keyStr);
        }

        if (keyObj instanceof Uint8Array) {
          subOpts.applicationServerKey = vo.pubKey = keyObj;
        } else if (!vo.allowNone) {
          throw new TypeError('No valid vapidKey data could be found');
        }
      }
      else {
        console.error({ vo, so, reg, sw });
        throw new Error('No valid pubKey or url could be found');
      }

      return reg.pushManager.subscribe(subOpts);
    });

    if (isFetchable(so.url)) { // A URL to send subscription info to
      pres = pres.then(async function (sub) {
        sw.subscription = sub;

        let fetchBody;
        if (sendSubAsData.includes(so.jsonKey)) { // Using the sub object AS the JSON body
          fetchBody = copy({}, so.data, sub);
        }
        else { // Adding the sub object TO a JSON body
          fetchBody = copy({}, so.data);
          fetchBody[so.jsonKey] = sub;
        }

        const encode = (typeof so.encodeBody === 'function')
          ? so.encodeBody
          : (data) => JSON.stringify(data);

        const fetchOpts = copy({}, S_FETCH, so.fetch, {
          body: encode.call(sw, fetchBody, so, opts),
        });

        const sres = await fetch(so.url, fetchOpts);
        so.serverData = await sres.json();

        return sub;
      });
    }
    else { // No URL? That's odd. Save the sub info anyway.
      pres = pres.then(sub => {
        sw.subscription = sub;
        return sub;
      });
    }

    // Finally, return the promise.
    return pres;
  } // subscribe()

  /**
   * Register a Service Worker and build a helper instance for it.
   * 
   * If either `opts.vapid.pubKey` or `opts.vapid.url` are set,
   * then `instance.subscribe()` will be called automatically.
   * 
   * @param {(URL|string)} url - URL for Service Worker script.
   * @param {object} [opts] Options for instance constructor.
   * @returns {Promise<ServiceWorkerHelper>}
   */
  static async register(url, opts = {}) {
    if (!('serviceWorker' in navigator)) { // Well that's not good...
      return Promise.reject(new Error("No serviceWorker API found"));
    }

    let regOpts = copy({}, opts, opts.register);

    return navigator.serviceWorker.register(url, regOpts).then(reg => {
      let instance = new this(reg, opts);
      if (opts.vapid && (opts.vapid.pubKey || opts.vapid.url)) {
        instance.subscribe();
      }
      return instance;
    });
  }

}

/**
 * A custom subscription body encoder function.
 * @callback CustomBodyEncoder
 * @this ServiceWorkerHelper
 * @param {object} bodyData - Data for the request body.
 * @param {object} subOpts - Subscription options.
 * 
 * The compiled options composing the defaults with:
 * - `this.options.sub`
 * - `methOpts.sub`
 * 
 * @param {object} methOpts - Options passed to subscribe() method.
 * @returns {(string|object)} Any valid request body value.
 * 
 * The Fetch API supports a number of different formats for a body
 * value, including (but not limited to):
 * 
 * - A plain `string` for formats like JSON, XML, etc.
 * - A `Blob` or `File` for binary data.
 * - A `URLSearchParams` instance for `application/x-www-form-urlencoded`.
 * - A `FormData` instance for `multipart/form-data`.
 * 
 */

/**
 * A custom function to get the VAPID key from a fetch response.
 * @callback CustomGetVapidKey
 * @this ServiceWorkerHelper
 * @param {Response} response - The fetch response object.
 * 
 * This will be as returned from fetch() so you can use any methods that
 * decode the body, just knowing that once the ReadableStream behind the
 * scenes has been _used_ once, it is closed and no other calls to read
 * it will be able to be used.
 * 
 * @param {object} vapidOpts - Vapid key options.
 * 
 * The compiled options composing the defaults with:
 * - `this.options.vapid`
 * - `methOpts.vapid`
 * 
 * @param {object} methOpts - Options passed to subscribe() method.
 * @returns {(string|Uint8Array)} VAPID public key.
 * 
 * If it is a string, it must be Base64 (either standard or URL-safe variant)
 * which will be decoded into a Uint8Array using the debase64() function.
 */
