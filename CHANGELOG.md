# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-05-14
### Added
- Initial release. It's not fully tested, but the Service Worker Cache Manager
  works using its default model (cache-first with refresh). Which is enough to
  make a web app that can be accessed when offline, but will also update itself
  when it's online. So it's already better than [@lumjs/service-worker] which
  didn't have any good way to update cache contents without simply bumping the
  version of the cache.

---

[Unreleased]: https://github.com/supernovus/lum.web-workers.js/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/supernovus/lum.web-workers.js/releases/tag/v1.0.0
[@lumjs/service-worker]: https://github.com/supernovus/lum.service-worker.js
