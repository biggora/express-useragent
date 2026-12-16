import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    splitting: false,
    clean: true,
    skipNodeModulesBundle: true,
    target: 'node18',
    outDir: 'dist',
    outExtension({ format }) {
      return {
        js: format === 'esm' ? '.mjs' : '.cjs',
      };
    },
    // CJS: make require('express-useragent') return the parser singleton (v1 compatible).
    // Aliases are non-enumerable so the instance stays clean for JSON/Object.keys.
    esbuildOptions(options, { format }) {
      if (format === 'cjs') {
        options.footer = {
          js: [
            '{',
            '  const parser = module.exports.default;',
            '  const aliases = {',
            '    default: parser,',
            '    useragent: parser,',
            '    useragentMiddleware: parser.express,',
            '    __esModule: true,',
            '  };',
            '  for (const [key, value] of Object.entries(aliases)) {',
            '    Object.defineProperty(parser, key, { value });',
            '  }',
            '  module.exports = parser;',
            '}',
          ].join('\n'),
        };
      }
    },
  },
  {
    entry: {
      'browser/express-useragent.global': 'src/browser.ts',
    },
    format: ['iife'],
    platform: 'browser',
    globalName: 'expressUseragent',
    sourcemap: true,
    splitting: false,
    clean: false,
    skipNodeModulesBundle: true,
    target: 'es2018',
    outDir: 'dist',
    outExtension() {
      return { js: '.js' };
    },
  },
  {
    entry: {
      'browser/express-useragent.global.min': 'src/browser.ts',
    },
    format: ['iife'],
    platform: 'browser',
    globalName: 'expressUseragent',
    sourcemap: false,
    minify: true,
    splitting: false,
    clean: false,
    skipNodeModulesBundle: true,
    target: 'es2018',
    outDir: 'dist',
    outExtension() {
      return { js: '.js' };
    },
  },
]);
