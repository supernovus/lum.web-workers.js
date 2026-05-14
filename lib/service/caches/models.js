/**
 * Predefined caching models.
 */
export const CacheModels = {

  /**
   * Use cached data if available. No automatic refresh.
   */
  async cacheOnce(info) {
    /** @type {Cache} */
    let cache = await info.cd.open();
    let res = await cache.match(info.req);

    if (res) {
      info.log.if(3, 'request was cached', info);
      return res;
    }

    try {
      res = await fetch(info.req);
      if (res.ok) {
        info.log.if(3, 'fetched request', info, res.status);
        cache.put(info.req, res.clone());
      }
      return res;
    }
    catch (error) {
      console.error(error);
      return Response.error();
    }
  },

  /**
   * Use cached data if available, but refresh automatically.
   */
  async default(info) {
    let cache = await info.cd.open();
  
    let netRes = fetch(info.req).then(async (res) => {
      if (res.ok) {
        info.log.if(3, 'refreshed request', info, res.status);
        cache.put(info.req, res.clone());
      }
      return res;
    }).catch(error => {
      info.log.if(2, 'refresh failure', error);
      return Response.error();
    });

    return (await cache.match(info.req)) || (await netRes);
  },

  /**
   * Only use cached data if the network is unavailable.
   */
  async networkFirst(info) {
    let cache = await info.cd.open();

    let res;
    try {
      res = await fetch(info.req);
      if (res.ok) {
        info.log.if(3, 'fetched network request', info, res.status);
        cache.put(info.req, res.clone());
      }
      return res;
    }
    catch (err) {
      info.log.if(3, 'no network, trying cache', info, err);
      res = await cache.match(info.req);
      return res || Response.error();
    }
  }

}
