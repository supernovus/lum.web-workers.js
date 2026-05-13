/**
 * @module @lumjs/web-workers/window
 */

import { ServiceWorkerHelper } from "./sw.js";

/**
 * A simple registry for workers.
 */
export class WorkerRegistry {

  constructor() {
    /**
     * A set containing Dedicated Workers.
     * @type {Set<Worker>}
     */
    this.dedicated = new Set();

    /**
     * A set container Shared Workers.
     * @type {Set<SharedWorker>}
     */
    this.shared = new Set();

    /**
     * The current Service Worker helper instance.
     * @type {?ServiceWorkerHelper}
     */
    this.service = null;
  }

  /**
   * Get an array of all Dedicated and Shared Workers.
   * @returns {(Worker|SharedWorker)[]}
   */
  get workers() {
    return [
      ...this.dedicated,
      ...this.shared,
    ];
  }

  /**
   * Add one or more workers to this registry.
   * @param {...(Worker|SharedWorker|ServiceWorkerRegistration|ServiceWorkerHelper)} workers
   * 
   * You can pass as many Worker and SharedWorker instances as you want,
   * and each will be added to the appropriate Set property.
   * 
   * If you pass a ServiceWorkerRegistration object, it will automatically
   * be wrapped into a ServiceWorkerHelper instance using default options.
   * For more control you can pass an existing helper instance instead.
   * As there can only be a single Service Worker active at any time,
   * only the last registration or helper instance passed will be retained.
   * 
   * @returns {this}
   */
  add(...workers) {
    for (let worker of workers) {
      if (worker instanceof ServiceWorkerHelper) {
        this.service = worker;
      }
      else if (worker instanceof ServiceWorkerRegistration) {
        this.service = new ServiceWorkerHelper(worker);
      }
      else if (worker instanceof SharedWorker) {
        this.shared.add(worker);
      }
      else if (worker instanceof Worker) {
        this.dedicated.add(worker);
      }
      else {
        console.error({ worker });
        throw new TypeError('Invalid Worker');
      }
    }
    return this;
  }

}
