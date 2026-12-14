/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "ce675c7b79dd13c28b75195efcdd3244"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ceffb772a849bd86e472d87a4e657233"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6af8412e4c5088fb54b6c6972588d95b"
  }, {
    "url": "index.html",
    "revision": "1036e49a115eb8a1f44399f6982b4d3f"
  }, {
    "url": "icon.svg",
    "revision": "1c052381c5e716b6ac0cececdd095d97"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "ea15119dafb925df2173717282383a86"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-DLwvP21q.js",
    "revision": null
  }, {
    "url": "assets/three-BbGVvEEg.js",
    "revision": null
  }, {
    "url": "assets/preview_valhalla_azure_1797169113968-DQPlWTV5.jpg",
    "revision": null
  }, {
    "url": "assets/preview_open_stunt_1797169114141-Q3Iy-AtS.jpg",
    "revision": null
  }, {
    "url": "assets/preview_extreme_drift_1797169117105-BmjUv95-.jpg",
    "revision": null
  }, {
    "url": "assets/index-DkZ1k72K.js",
    "revision": null
  }, {
    "url": "assets/index-D4an8iv6.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "ea15119dafb925df2173717282383a86"
  }, {
    "url": "icon.svg",
    "revision": "1c052381c5e716b6ac0cececdd095d97"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6af8412e4c5088fb54b6c6972588d95b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ceffb772a849bd86e472d87a4e657233"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "ce675c7b79dd13c28b75195efcdd3244"
  }, {
    "url": "manifest.webmanifest",
    "revision": "61521327cddf6dc0bf659bac903aabdb"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
