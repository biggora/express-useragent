[![npm version](https://img.shields.io/npm/v/express-useragent.svg)](https://www.npmjs.com/package/express-useragent)
[![npm downloads](https://img.shields.io/npm/dw/express-useragent.svg)](https://www.npmjs.com/package/express-useragent)
[![CI](https://img.shields.io/github/actions/workflow/status/biggora/express-useragent/ci.yml?branch=master)](https://github.com/biggora/express-useragent/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# express-useragent

User-agent parser for Node.js and browsers: browser, OS, device/platform and bot detection, with first-class Express middleware and TypeScript typings. Works server-side in Node.js and in the browser via a lightweight IIFE bundle.

[Express UserAgent Demo](https://biggora.github.io/express-useragent/)

> Requires Node.js 18 or newer.

## When to use it

Good fit:

- You want browser, OS, device type and a bot/crawler flag from one dependency.
- You use Express or Connect and want `req.useragent` populated by middleware.
- You want a typed result (`AgentDetails`) and a browser bundle with the same API.

Caveats:

- `isBot` is a heuristic match on the user-agent string, not verification. UAs are trivially spoofable. To authenticate a crawler, use reverse DNS or the vendor's published IP ranges.
- If you need a very detailed device database (exact phone models and similar), a dedicated device-detection parser may suit you better.

## Install

```bash
npm install express-useragent
```

## Quick Start

```ts
import http from 'node:http';
import { UserAgent } from 'express-useragent';

const server = http.createServer((req, res) => {
  const source = req.headers['user-agent'] ?? 'unknown';
  const parser = new UserAgent().hydrate(source);

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(parser.Agent));
});

server.listen(3000);
```

### Express Middleware

ESM usage (Node 18+):

```ts
import express from 'express';
import { express as useragent } from 'express-useragent';

const app = express();

app.use(useragent());

app.get('/', (req, res) => {
  res.json({
    browser: req.useragent?.browser,
    os: req.useragent?.os,
  });
});

app.listen(3000);
```

Alternatively, you can import the whole namespace:

```ts
import express from 'express';
import * as useragent from 'express-useragent';

const app = express();

app.use(useragent.express());

app.get('/', (req, res) => {
  res.json({
    browser: req.useragent?.browser,
    os: req.useragent?.os,
  });
});

app.listen(3000);
```

In CommonJS, `require('express-useragent')` returns the parser instance itself, as in v1:

```js
const express = require('express');
const useragent = require('express-useragent');

const app = express();

app.use(useragent.express());

app.get('/', (req, res) => {
  res.json({
    browser: req.useragent?.browser,
    os: req.useragent?.os,
  });
});

app.listen(3000);
```

### ESM vs CJS at a glance

- ESM (Node 18+):
  - Named import of middleware:
    ```ts
    import { express as useragent } from 'express-useragent';
    app.use(useragent());
    ```
  - Namespace import:
    ```ts
    import * as useragent from 'express-useragent';
    app.use(useragent.express());
    ```
- CommonJS (require): the module is the parser instance, so `.parse`, `.hydrate`, `.configure`, `.express` and `.UserAgent` are available directly.
  ```js
  const useragent = require('express-useragent');
  app.use(useragent.express());
  useragent.parse(ua).browser;
  useragent.configure({ ignoreBots: ['python'] });

  const { UserAgent, express } = require('express-useragent'); // destructuring also works
  ```
  `.default`, `.useragent` and `.useragentMiddleware` remain available for existing code.

### Migrating from v1.x to v2.x

- In v1.x, `import useragent from 'express-useragent'` returned an object with an `.express()` method used as middleware.
- In v2.x, the default export is a parser instance (for direct parsing). The Express middleware is provided as a named export `express` (and alias `useragentMiddleware`). Use one of:
  - `import { express as useragent } from 'express-useragent'` → `app.use(useragent())`
  - `import * as useragent from 'express-useragent'` → `app.use(useragent.express())`
- CommonJS `require('express-useragent').parse(...)` and `.express()` work as in v1; only the ESM default-import semantics changed.

See more end-to-end demos under `examples/`:
- `examples/server.ts` — Express middleware demo
- `examples/http.ts` — raw Node HTTP sample

## Recipes (task → code)

Express middleware (ESM; for CommonJS see "ESM vs CJS at a glance"):

```ts
import express from 'express';
import useragent from 'express-useragent';

const app = express();
app.use(useragent.express());

app.get('/', (req, res) => {
  res.json({ browser: req.useragent?.browser, isBot: req.useragent?.isBot });
});
```

Any other framework: call `parse` on the `User-Agent` header string. It returns the agent snapshot.

```ts
import { UserAgent } from 'express-useragent';

const parser = new UserAgent();

parser.parse(request.headers['user-agent'] ?? ''); // Fastify
parser.parse(ctx.get('user-agent')); // Koa
parser.parse(request.headers.get('user-agent') ?? ''); // Next.js route handler
parser.parse(req.headers['user-agent'] ?? ''); // plain node:http
```

Mobile, tablet or desktop (`isTablet` implies `isMobile`, so test it first):

```ts
const ua = parser.parse(source);
const kind = ua.isBot ? 'bot' : ua.isTablet ? 'tablet' : ua.isMobile ? 'mobile' : 'desktop';
```

Bot flag and name:

```ts
const ua = parser.parse('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
if (ua.isBot) console.log(ua.botName); // 'googlebot'
```

Add custom bots or drop noisy built-ins:

```ts
import useragent, { UserAgent } from 'express-useragent';

const custom = new UserAgent({ bots: ['MyCompanyBot', /acme-scan\/\d/], ignoreBots: ['python'] });
custom.parse('Mozilla/5.0 MyCompanyBot/1.0').botName; // 'mycompanybot'
custom.parse('python-requests/2.31').isBot; // false

// Or configure the shared default instance once at startup (replaces earlier options):
useragent.configure({ bots: ['MyCompanyBot'] });
```

Client Hints (reads `sec-ch-ua*` request headers when present; the middleware already does this):

```ts
const agent = new UserAgent().hydrateFromHeaders(source, req.headers).Agent;
agent.clientHints?.brands; // [{ brand: 'DuckDuckGo', version: '118' }, ...]
agent.isDuckDuckGo; // true when the brand list contains DuckDuckGo
```

## Gotchas

- v1 to v2: the default export is now a parser instance (with `.express` and `.UserAgent` attached), not a middleware factory. Use `useragent.express()`, not `useragent()`. See the migration notes above.
- In CommonJS, `require('express-useragent')` is the parser instance at runtime. TypeScript typings for `import x = require('express-useragent')` still describe the module namespace shape; in TypeScript prefer `import useragent from 'express-useragent'` (with `esModuleInterop`) or named imports.
- Smart TV user agents report `isDesktop: true` and `isSmartTV: true`. Check `isSmartTV` before `isDesktop`.
- `req.useragent` is typed through a global `Express.Request` declaration that is merged when the package is imported. Import `express-useragent` somewhere in your program (the middleware setup does this).
- `isBot` is a heuristic, spoofable, and some built-in entries are broad (`python`, `testing`, `insights`). Disable them with `ignoreBots` if they cause false positives.
- The default `useragent` instance and `useragent.configure()` are process-wide shared state. Configure once at startup, or use your own `new UserAgent(options)`.
- `parse()` returns a fresh object on every call. Nothing is cached between calls, so memoize by user-agent string yourself if you parse the same strings repeatedly.
- Requires Node.js 18 or newer.

## API Highlights

- `new UserAgent()` — build a fresh parser instance.
- `useragent.parse(source)` — quick parse returning the agent snapshot.
- `useragent.express()` — Express-compatible middleware that hydrates `req.useragent` and `res.locals.useragent`.
- `parser.Agent` — normalized fingerprint with convenience booleans (`isMobile`, `isBot`, etc.).

Sample payload:

```json
{
  "isMobile": false,
  "isDesktop": true,
  "isBot": false,
  "browser": "Chrome",
  "version": "118.0.0",
  "os": "macOS Sonoma",
  "platform": "Apple Mac",
  "source": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)..."
}
```

### Agent fields

The most useful fields of `AgentDetails`. Undetected `browser`, `version`, `os` and `platform` are the string `'unknown'`.

| Field         | Type                              | Meaning                                                                | Example                      |
| ------------- | --------------------------------- | ---------------------------------------------------------------------- | ---------------------------- |
| `browser`     | `string`                          | Browser or client name                                                 | `'Chrome'`, `'curl'`         |
| `version`     | `string \| number`                | Browser version                                                        | `'118.0.0.0'`                |
| `os`          | `string`                          | Operating system                                                       | `'Windows 10.0'`             |
| `platform`    | `string`                          | Device or platform family                                              | `'Apple Mac'`, `'Android'`   |
| `source`      | `string`                          | The trimmed user-agent string that was parsed                          | `'Mozilla/5.0 (...)'`        |
| `isBot`       | `boolean`                         | Matched the bot list or bot heuristic (not verification)               | `true`                       |
| `botName`     | `string`                          | Lowercased match, `''` when not a bot                                  | `'googlebot'`                |
| `isMobile`    | `boolean`                         | Phone or tablet                                                        | `true`                       |
| `isTablet`    | `boolean`                         | Tablet (also sets `isMobile`)                                          | `true`                       |
| `isDesktop`   | `boolean`                         | Desktop browser (`false` for bots and unrecognised clients)            | `true`                       |
| `isChrome`, `isFirefox`, `isSafari`, `isEdge` | `boolean` | Browser flags                                                  | `true`                       |
| `isWindows`, `isMac`, `isLinux`, `isAndroid`, `isiPhone`, `isiPad` | `boolean` | OS and device flags                                | `true`                       |
| `isSmartTV`   | `boolean`                         | Smart TV client                                                        | `false`                      |
| `geoIp`       | `Record<string, string \| string[]>` | `GEOIP*` request headers (middleware only)          | `{ geoip_country_code: 'LV' }` |
| `clientHints` | `ClientHints \| null`             | Parsed `sec-ch-ua*` headers (`hydrateFromHeaders` and middleware only) | `null`                       |

The full list is in the [`AgentDetails` interface](https://github.com/biggora/express-useragent/blob/master/src/express-useragent.ts) (also shipped as `dist/index.d.ts`).

### Custom bots

Bot detection can be tuned per parser instance. Pass options to `new UserAgent(options)` or to the middleware factory (`express(options)` / `useragent.express(options)`).

| Option               | Type                   | Description                                                                                         |
| -------------------- | ---------------------- | --------------------------------------------------------------------------------------------------- |
| `bots`               | `Array<string/RegExp>` | Extra bot identifiers. Checked before the built-in list, so `botName` is the custom match, lowercased. |
| `replaceDefaultBots` | `boolean`              | When `true`, only `bots` are used and the built-in list is dropped. Default `false`.                |
| `ignoreBots`         | `string[]`             | Built-in entries to disable, by their exact entry text (e.g. `'python'`, `'testing'`, `'insights'`). |

Strings match literally as case-insensitive substrings. `RegExp` entries contribute only their `.source` (flags are ignored) and are matched against the lowercased user-agent. Empty strings are skipped; other entry types throw a `TypeError`.

```ts
import { UserAgent } from 'express-useragent';

// Extend the built-in list with a string and a RegExp.
const parser = new UserAgent({ bots: ['MyCompanyBot', /acme-scan\/\d/] });
parser.parse('Mozilla/5.0 MyCompanyBot/1.0').botName; // 'mycompanybot'

// Disable a noisy built-in entry.
const quiet = new UserAgent({ ignoreBots: ['python'] });

// Middleware.
import express from 'express';
import { express as useragent } from 'express-useragent';

const app = express();
app.use(useragent({ bots: ['MyCompanyBot'] }));
```

Notes:

- `parse()` on a configured instance keeps its options.
- Unknown non-Mozilla clients containing `bot` are still flagged by the built-in heuristic.
- Only use trusted `RegExp` patterns; complex or untrusted patterns can cause catastrophic backtracking (ReDoS).
- Options objects are compiled once and cached. Do not mutate an options object after first use; create a new one instead (this applies to `configure()` too).

#### Configuring the default instance

The default `useragent` instance can be configured with `configure(options)`. `express()` called without arguments reads the default instance's options on each request, so it also follows later `configure()` calls.

```ts
import express from 'express';
import useragent from 'express-useragent';

useragent.configure({ bots: ['MyCompanyBot'], ignoreBots: ['python'] });

const app = express();
app.use(useragent.express());
```

- `configure(options)` replaces the current bot options; it does not merge with earlier ones. It returns the instance.
- `configure()` with no argument resets to the built-in defaults.
- Invalid options throw a `TypeError` and leave the current configuration unchanged.
- `express(options)` with explicit options always takes precedence over the default instance.
- The configuration is process-wide shared state. Configure once at startup, before handling requests.

## Browser Usage

The build exports drop-in browser bundles under `dist/browser/`:

- `express-useragent.global.js` — readable IIFE that exposes `window.UserAgent` and `window.useragent`.
- `express-useragent.global.min.js` — minified version of the same API.

```html
<script src="/vendor/express-useragent.global.min.js"></script>
<script>
  const agent = new UserAgent().parse(navigator.userAgent);
  console.log(agent.browser, agent.version);
</script>
```

Prefer consuming the ESM/CJS entry from your bundler when possible:

```ts
import { UserAgent } from 'express-useragent';

const agent = new UserAgent().parse(navigator.userAgent);
```

## Scripts

```bash
npm install        # install dependencies
npm run lint       # lint the TypeScript sources, tests, and examples
npm run typecheck  # run the TypeScript compiler in noEmit mode
npm test           # execute Vitest (includes adapted legacy suites)
npm run build      # emit dist/ (CJS, ESM, d.ts, browser bundles)
```

Examples for manual testing:

```bash
npm run http      # raw Node HTTP sample
npm run express   # Express middleware demo
npm run simple    # CLI parsing helper
```

## Contributing

Bug reports and PRs are welcome. When submitting changes, please include:

- Updated tests under `tests/` covering new parsing behaviour.
- `npm test` and `npm run lint` output or reproduction steps.
- Notes in the changelog for breaking updates.

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines, including how to update the bot list.

## License

[MIT](LICENSE) © Aleksejs Gordejevs and contributors.
