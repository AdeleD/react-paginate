const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const pkg = require('../package.json');

function runNode(args) {
  return execFileSync(process.execPath, args, {
    cwd: rootDir,
    encoding: 'utf8',
  }).trim();
}

describe('Package exports and ESM/CJS interop', () => {
  it('declares valid main, module, types, and exports targets on disk', () => {
    expect(pkg.main).toBe('./dist/react-paginate.js');
    expect(pkg.module).toBe('./dist/react-paginate.mjs');
    expect(pkg.types).toBe('./index.d.ts');

    const dotExport = pkg.exports['.'];
    expect(dotExport).toEqual({
      import: {
        types: './dist/react-paginate.d.mts',
        default: './dist/react-paginate.mjs',
      },
      require: {
        types: './index.d.ts',
        default: './dist/react-paginate.js',
      },
      default: {
        types: './index.d.ts',
        default: './dist/react-paginate.js',
      },
    });

    const referencedFiles = [
      pkg.main,
      pkg.module,
      pkg.types,
      dotExport.import.types,
      dotExport.import.default,
      dotExport.require.types,
      dotExport.require.default,
      pkg.exports['./package.json'],
      pkg.exports['./theme/basic/react-paginate.css'],
    ];

    referencedFiles.forEach((relPath) => {
      const fullPath = path.resolve(rootDir, relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
    });

    const dts = fs.readFileSync(path.resolve(rootDir, 'index.d.ts'), 'utf8');
    const dmts = fs.readFileSync(
      path.resolve(rootDir, 'dist/react-paginate.d.mts'),
      'utf8'
    );
    expect(dmts).toBe(dts);
  });

  it('resolves ESM default import directly to the ReactPaginate component', () => {
    const script = `
      import React from 'react';
      import { renderToString } from 'react-dom/server';
      import ReactPaginate from 'react-paginate';
      const html = renderToString(React.createElement(ReactPaginate, { pageCount: 5 }));
      console.log(JSON.stringify({
        type: typeof ReactPaginate,
        hasNestedDefault: typeof ReactPaginate.default,
        html,
      }));
    `;

    const output = JSON.parse(runNode(['--input-type=module', '-e', script]));

    expect(output.type).toBe('function');
    expect(output.hasNestedDefault).toBe('undefined');
    expect(output.html).toContain('aria-label="Pagination"');
    expect(output.html).toContain('>Previous<');
    expect(output.html).toContain('>Next<');
  });

  it('preserves existing CommonJS require() export shape and rendering', () => {
    const script = `
      const React = require('react');
      const { renderToString } = require('react-dom/server');
      const pkg = require('react-paginate');
      const html = renderToString(React.createElement(pkg.default, { pageCount: 5 }));
      console.log(JSON.stringify({
        type: typeof pkg,
        esModule: pkg.__esModule,
        defaultType: typeof pkg.default,
        html,
      }));
    `;

    const output = JSON.parse(runNode(['-e', script]));

    expect(output.type).toBe('object');
    expect(output.esModule).toBe(true);
    expect(output.defaultType).toBe('function');
    expect(output.html).toContain('aria-label="Pagination"');
    expect(output.html).toContain('>Previous<');
    expect(output.html).toContain('>Next<');
  });
});
