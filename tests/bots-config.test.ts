import { afterEach, describe, it, expect, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import useragent, { UserAgent, express } from '../src/index';
import type { AgentDetails } from '../src/index';

const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const CHROME_GOOGLEBOT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

describe('bot detection options', () => {
  describe('without options', () => {
    it('keeps detecting built-in bots', () => {
      const ua = new UserAgent().parse(GOOGLEBOT);
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('googlebot');
    });

    it('does not flag a regular browser', () => {
      expect(new UserAgent().parse(CHROME).isBot).toBe(false);
    });
  });

  describe('custom string bots', () => {
    it('detects a custom string bot with a lowercase botName', () => {
      const ua = new UserAgent({ bots: ['MyCompanyBot'] }).parse('Mozilla/5.0 MyCompanyBot/1.0');
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('mycompanybot');
    });

    it('escapes regex special characters in strings', () => {
      const parser = new UserAgent({ bots: ['Acme.Monitor'] });
      expect(parser.parse('Acme.Monitor/1.0').isBot).toBe(true);
      expect(parser.parse('AcmeXMonitor/1.0').isBot).toBe(false);
    });

    it('still detects built-in bots alongside custom ones', () => {
      const ua = new UserAgent({ bots: ['MyCompanyBot'] }).parse(GOOGLEBOT);
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('googlebot');
    });
  });

  describe('custom RegExp bots', () => {
    it('matches according to the pattern source', () => {
      const parser = new UserAgent({ bots: [/acme-scan\/\d/] });
      expect(parser.parse('acme-scan/2').isBot).toBe(true);
      expect(parser.parse('acme-scan/x').isBot).toBe(false);
    });

    it('matches case-insensitively even without the i flag', () => {
      const ua = new UserAgent({ bots: [/acme-scan\/\d/] }).parse('ACME-SCAN/2');
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('acme-scan/2');
    });
  });

  describe('precedence', () => {
    it('reports the custom entry when custom and built-in both match', () => {
      const ua = new UserAgent({ bots: ['googlebot-custom'] }).parse(
        'Mozilla/5.0 (compatible; Googlebot-Custom/1.0)',
      );
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('googlebot-custom');
    });
  });

  describe('ignoreBots', () => {
    it('stops a built-in entry from matching', () => {
      const parser = new UserAgent({ ignoreBots: ['python'] });
      expect(new UserAgent().parse('python-requests/2.31').isBot).toBe(true);
      expect(parser.parse('python-requests/2.31').isBot).toBe(false);
    });

    it('matches the entry text case-insensitively', () => {
      expect(new UserAgent({ ignoreBots: ['PYTHON'] }).parse('python-requests/2.31').isBot).toBe(
        false,
      );
    });

    it('keeps other built-in bots', () => {
      const ua = new UserAgent({ ignoreBots: ['python'] }).parse(GOOGLEBOT);
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('googlebot');
    });
  });

  describe('replaceDefaultBots', () => {
    const parser = new UserAgent({ replaceDefaultBots: true, bots: ['x-crawler9'] });

    it('drops the built-in list', () => {
      expect(parser.parse(CHROME_GOOGLEBOT).isBot).toBe(false);
    });

    it('still detects the custom bots', () => {
      const ua = parser.parse('Mozilla/5.0 (compatible; X-Crawler9/1.0)');
      expect(ua.isBot).toBe(true);
      expect(ua.botName).toBe('x-crawler9');
    });
  });

  describe('instance isolation', () => {
    it('honours the options on parse()', () => {
      expect(new UserAgent({ bots: ['MyCompanyBot'] }).parse('MyCompanyBot/1.0').isBot).toBe(true);
    });

    it('does not leak options between instances or into the default singleton', () => {
      const a = new UserAgent({ bots: ['MyCompanyBot'] });
      const b = new UserAgent({ bots: ['OtherBot'] });
      const source = 'Mozilla/5.0 MyCompanyBot/1.0';

      expect(a.parse(source).isBot).toBe(true);
      expect(b.parse(source).isBot).toBe(false);
      expect(new UserAgent().parse(source).isBot).toBe(false);
      expect(useragent.parse(source).isBot).toBe(false);
      expect(useragent.parse(GOOGLEBOT).isBot).toBe(true);
    });
  });

  describe('express middleware', () => {
    const run = (middleware: ReturnType<typeof express>, source: string) => {
      const req = { headers: { 'user-agent': source } } as unknown as Request;
      const res = { locals: {} } as unknown as Response & {
        locals: { useragent?: AgentDetails };
      };
      const next = vi.fn() as unknown as NextFunction;
      middleware(req, res, next);
      return { req, res, next };
    };

    it('applies the options to req.useragent and res.locals.useragent', () => {
      const { req, res, next } = run(
        express({ bots: ['MyCompanyBot'] }),
        'Mozilla/5.0 MyCompanyBot/1.0',
      );
      expect(req.useragent?.isBot).toBe(true);
      expect(req.useragent?.botName).toBe('mycompanybot');
      expect(res.locals.useragent?.isBot).toBe(true);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('does not flag the same UA without options', () => {
      const { req, next } = run(express(), 'Mozilla/5.0 MyCompanyBot/1.0');
      expect(req.useragent?.isBot).toBe(false);
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('invalid input', () => {
    it('throws a TypeError for a non-string, non-RegExp bots entry', () => {
      expect(() => new UserAgent({ bots: [123 as unknown as string] })).toThrow(TypeError);
    });

    it('throws a TypeError for a non-string ignoreBots entry', () => {
      expect(() => new UserAgent({ ignoreBots: [1 as unknown as string] })).toThrow(TypeError);
    });

    it('throws eagerly from express() on invalid options', () => {
      expect(() => express({ bots: [123 as unknown as string] })).toThrow(TypeError);
    });

    it('ignores empty-string bots instead of matching everything', () => {
      expect(new UserAgent({ bots: [''] }).parse(CHROME).isBot).toBe(false);
    });
  });
});

describe('configure()', () => {
  const COMPANY_UA = 'Mozilla/5.0 MyCompanyBot/1.0';
  const ACME_UA = 'Mozilla/5.0 (X11; Linux x86_64) AcmeScanner/1.0';
  const ZETA_UA = 'Mozilla/5.0 (X11; Linux x86_64) ZetaScanner/1.0';

  const run = (middleware: ReturnType<typeof express>, source: string) => {
    const req = { headers: { 'user-agent': source } } as unknown as Request;
    const res = { locals: {} } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;
    middleware(req, res, next);
    return req.useragent;
  };

  afterEach(() => {
    useragent.configure();
  });

  it('returns the same instance and applies the bots', () => {
    const result = useragent.configure({ bots: ['MyCompanyBot'] });
    expect(result).toBe(useragent);
    const ua = result.parse(COMPANY_UA);
    expect(ua.isBot).toBe(true);
    expect(ua.botName).toBe('mycompanybot');
  });

  it('resets to defaults when called without arguments or with undefined', () => {
    useragent.configure({ bots: ['MyCompanyBot'] });
    useragent.configure();
    expect(useragent.parse(COMPANY_UA).isBot).toBe(false);

    useragent.configure({ bots: ['MyCompanyBot'] });
    useragent.configure(undefined);
    expect(useragent.parse(COMPANY_UA).isBot).toBe(false);
  });

  it('replaces the previous options instead of merging them', () => {
    useragent.configure({ bots: ['AcmeScanner'] });
    expect(useragent.parse(ACME_UA).isBot).toBe(true);

    useragent.configure({ bots: ['ZetaScanner'] });
    expect(useragent.parse(ZETA_UA).isBot).toBe(true);
    expect(useragent.parse(ACME_UA).isBot).toBe(false);
  });

  it('throws a TypeError on invalid options and keeps the previous configuration', () => {
    useragent.configure({ bots: ['MyCompanyBot'] });
    expect(() => useragent.configure({ bots: [123 as unknown as string] })).toThrow(TypeError);
    expect(() => useragent.configure({ ignoreBots: [1 as unknown as string] })).toThrow(TypeError);
    expect(useragent.parse(COMPANY_UA).isBot).toBe(true);
  });

  it('configures a standalone instance without affecting the singleton', () => {
    const parser = new UserAgent();
    expect(parser.configure({ bots: ['MyCompanyBot'] })).toBe(parser);
    expect(parser.parse(COMPANY_UA).isBot).toBe(true);
    expect(useragent.parse(COMPANY_UA).isBot).toBe(false);
  });

  it('keeps configured options after reset()', () => {
    const parser = new UserAgent().configure({ bots: ['MyCompanyBot'] });
    parser.reset();
    expect(parser.parse(COMPANY_UA).isBot).toBe(true);
    expect(parser.hydrate(COMPANY_UA).Agent.isBot).toBe(true);
  });

  it('affects a middleware created before configure()', () => {
    const middleware = express();
    expect(run(middleware, COMPANY_UA)?.isBot).toBe(false);

    useragent.configure({ bots: ['MyCompanyBot'] });
    expect(run(middleware, COMPANY_UA)?.isBot).toBe(true);

    useragent.configure();
    expect(run(middleware, COMPANY_UA)?.isBot).toBe(false);
  });

  it('lets explicit middleware options override the singleton configuration', () => {
    useragent.configure({ bots: ['MyCompanyBot'] });
    expect(run(express({ bots: ['OtherBot'] }), COMPANY_UA)?.isBot).toBe(false);
    expect(run(express({ ignoreBots: ['python'] }), COMPANY_UA)?.isBot).toBe(false);
    expect(run(express({ bots: ['OtherBot'] }), 'Mozilla/5.0 OtherBot/1.0')?.isBot).toBe(true);
  });

  it('is available on the default export', () => {
    expect(typeof useragent.configure).toBe('function');
    expect(useragent.configure({ bots: ['MyCompanyBot'] })).toBe(useragent);
    expect(useragent.parse(COMPANY_UA).isBot).toBe(true);
  });
});
