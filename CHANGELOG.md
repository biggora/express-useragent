# Changelog

## Unreleased

## 2.4.1 - 2026-12-21

- Synchronized dependency ranges and refreshed the lockfile.

## 2.4.0 - 2026-12-16

- Improved package metadata and docs for discoverability: new `description` and `keywords`, README sections for recipes, gotchas and an `Agent` field reference, and `llms.txt` shipped in the package.
- CommonJS `require('express-useragent')` now returns the parser singleton, so v1-style `require('express-useragent').parse()` works. Existing access paths (`.default`, `.useragent`, `.useragentMiddleware`, destructuring) are preserved.
- `homepage` in `package.json` now points to the project site.

## 2.3.0 - 2026-12-16

- Added configurable bot detection: `new UserAgent({ bots, replaceDefaultBots, ignoreBots })`
  and `express(options)` accept extra bot identifiers (strings or `RegExp`), can replace
  the built-in list, or can disable noisy built-in entries. The default instance is
  configured with `useragent.configure(options)` (replaces, not merges; no argument
  resets), and `express()` without arguments follows it at request time. Explicit
  `express(options)` still takes precedence. Default behaviour is unchanged when no
  options are passed.

## 2.2.6 - 2026-12-13

- Fixed Edge browser detection and version parsing for complete Edge product tokens.
- Added regression coverage for Motorola Edge user-agent detection.

## 2.2.5 - 2026-12-11

- Updated development dependencies and refreshed the lockfile.

## 2.2.3 - 2026-08-22

- Detect headless Chrome. The list carried `chromeheadless`, which is the Karma
  launcher label; Chrome itself reports `HeadlessChrome/<version>`.
- Detect Scrapy.
- Stop flagging Play Store WebViews as bots. The bare `google` pattern matched any
  user-agent carrying `Channel/googleplay`, which is why TikTok needed a hard-coded
  exemption; the pattern is now the documented Google crawler tokens and the
  exemption is gone. `botName` for Googlebot is now `googlebot` rather than `google`.
- Distinguish the Pinterest crawler (`Pinterest/0.2`) from the Pinterest in-app
  browser (`[Pinterest/iOS]`), which was reported as a bot.

## 2.2.1 - 2026-06-30

- Updated dependency metadata and lockfile entries for recent transitive security advisories.
- Added GitHub Pages demo assets and public repository metadata updates.

## 2.2.0 - 2026-05-16

- Added Yandex Browser version matching for YaBrowser user-agent strings.
- Fixed SSR browser entry loading when `window` is unavailable.
- Hardened parser and workflow checks with additional security coverage.

## 2.1.1 - 2026-05-10

- Fixed user-agent detection for Samsung Internet typos, TikTok bot requests,
  Android Safari handling, and Yandex Browser on Chromium.
- Restored ESM default export compatibility for `express()` and `UserAgent`.
- Added client hints support and DuckDuckGo browser detection.
- Added public npm package metadata and OIDC trusted publishing workflow support.
- Updated dependency maintenance fixes for recent transitive advisories.
