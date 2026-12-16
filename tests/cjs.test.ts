import { afterEach, describe, expect, it } from 'vitest';
import { createRequire } from 'module';
import useragent, { UserAgent, express as esmExpress } from '../src/index';

type CommonJsModule = typeof useragent & {
  default: typeof useragent;
  useragent: typeof useragent;
  UserAgent: typeof UserAgent;
  express: typeof esmExpress;
  useragentMiddleware: typeof esmExpress;
  __esModule: boolean;
};

const requireModule = createRequire(__filename);
const commonJsBuild = requireModule('../dist/index.cjs') as CommonJsModule;

const SAMPLE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

describe('CommonJS build', () => {
  afterEach(() => {
    commonJsBuild.configure();
  });

  it('exposes the expected export surface', () => {
    expect(commonJsBuild).toBeDefined();
    expect(commonJsBuild.default).toBeDefined();
    expect(commonJsBuild.useragent).toBeDefined();
    expect(commonJsBuild.default).toBe(commonJsBuild.useragent);
    expect(typeof commonJsBuild.express).toBe('function');
    expect(typeof commonJsBuild.useragent.parse).toBe('function');
    expect(typeof commonJsBuild.UserAgent).toBe('function');
    expect(commonJsBuild.useragentMiddleware).toBe(commonJsBuild.express);
  });

  it('is the parser singleton itself (v1 compatible)', () => {
    expect(commonJsBuild).toBe(commonJsBuild.useragent);
    expect(commonJsBuild).toBe(commonJsBuild.default);
    expect(typeof commonJsBuild.parse).toBe('function');
    expect(commonJsBuild.parse(SAMPLE_UA)).toEqual(commonJsBuild.useragent.parse(SAMPLE_UA));
    expect(commonJsBuild.parse(SAMPLE_UA)).toEqual(useragent.parse(SAMPLE_UA));
  });

  it('keeps the aliases non-enumerable', () => {
    const keys = Object.keys(commonJsBuild);
    for (const alias of ['default', 'useragent', 'useragentMiddleware', '__esModule']) {
      expect(keys).not.toContain(alias);
    }
    expect(keys).toEqual(expect.arrayContaining(['express', 'UserAgent']));
    expect(() => JSON.stringify(commonJsBuild)).not.toThrow();
  });

  it('flags __esModule and supports destructuring', () => {
    expect(commonJsBuild.__esModule).toBe(true);
    const { useragent: destructured, UserAgent: Parser, express } = commonJsBuild;
    expect(destructured).toBe(commonJsBuild);
    expect(Parser).toBe(commonJsBuild.UserAgent);
    expect(typeof express).toBe('function');
  });

  it('shares configuration between the module and its aliases', () => {
    const ua = 'Mozilla/5.0 x-cjs/1.0';
    expect(commonJsBuild.parse(ua).isBot).toBe(false);
    commonJsBuild.configure({ bots: ['x-cjs'] });
    expect(commonJsBuild.parse(ua).isBot).toBeTruthy();
    expect(commonJsBuild.useragent.parse(ua).isBot).toBeTruthy();
  });

  it('parses user agents identically to the ESM source', () => {
    const esmAgent = useragent.parse(SAMPLE_UA);
    const cjsAgent = commonJsBuild.useragent.parse(SAMPLE_UA);
    expect(cjsAgent).toEqual(esmAgent);
  });

  it('hydrates the same data via the UserAgent class', () => {
    const esmHydrated = new UserAgent().hydrate(SAMPLE_UA).Agent;
    const cjsHydrated = new commonJsBuild.UserAgent().hydrate(SAMPLE_UA).Agent;
    expect(cjsHydrated).toEqual(esmHydrated);
  });

  it('connect-style middleware mirrors the ESM behaviour', () => {
    const middleware = commonJsBuild.express();
    const req: Record<string, unknown> = {
      headers: {
        'user-agent': SAMPLE_UA,
      },
    };
    const res: Record<string, Record<string, unknown>> = {
      locals: {},
    };
    let nextInvocations = 0;

    middleware(
      req as unknown as Parameters<typeof middleware>[0],
      res as unknown as Parameters<typeof middleware>[1],
      () => {
        nextInvocations += 1;
      },
    );

    expect(nextInvocations).toBe(1);
    const expectedAgent = commonJsBuild.useragent.parse(SAMPLE_UA);
    expect(req.useragent).toEqual(expectedAgent);
    expect(res.locals.useragent).toBe(req.useragent);
  });
});
