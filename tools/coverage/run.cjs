'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { stripTypeScriptTypes } = require('node:module');
const { createInstrumenter } = require('istanbul-lib-instrument');
const { createCoverageMap } = require('istanbul-lib-coverage');

const root = path.resolve(__dirname, '../..');
const names = ['core', 'game'];
const tests = [
  'core.test.js', 'guide.test.js', 'runtime.test.js',
  'tests/coverage/hud.node.cjs', 'tests/coverage/persistence.node.cjs',
  'tests/coverage/scenarios.node.cjs',
];
const zero = {};
const runtime = new Map(names.map(name => {
  const file = name + '.ts';
  const instrumenter = createInstrumenter({
    esModules: false, parserPlugins: ['typescript'], compact: false,
    coverageGlobalScope: 'globalThis', coverageGlobalScopeFunc: false,
  });
  const instrumented = instrumenter.instrumentSync(fs.readFileSync(path.join(root, file), 'utf8'), file);
  zero[file] = JSON.parse(JSON.stringify(instrumenter.lastFileCoverage()));
  return [name + '.js', stripTypeScriptTypes(instrumented)];
}));
const out = process.env.FLOORBOARDS_COVERAGE_RAW;
if (out) {
  const core = path.join(root, 'core.js');
  const defaultLoad = require.extensions['.js'];
  require.extensions['.js'] = (module, filename) => {
    if (filename === core) return module._compile(runtime.get('core.js'), filename);
    return defaultLoad(module, filename);
  };
  const evaluate = vm.runInContext;
  const shipped = new Map(names.map(name => [name + '.js', fs.readFileSync(path.join(root, name + '.js'), 'utf8')]));
  vm.runInContext = (code, context, options) => {
    const file = options?.filename ?? [...shipped].find(([, source]) => code === source)?.[0];
    if (runtime.has(file) && code === shipped.get(file)) {
      context.__coverage__ = globalThis.__coverage__ ??= {};
      if (file === 'game.js') {
        // Only control fallback seed generation in the test VM. Gameplay keeps its own PRNG.
        evaluate('Math.random=()=>0.2718281828', context);
      }
      code = runtime.get(file);
    }
    return evaluate(code, context, options);
  };
  process.on('exit', () => fs.writeFileSync(path.join(out, process.pid + '.json'),
    JSON.stringify(globalThis.__coverage__ ?? {})));
} else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floorboards-coverage-'));
  try {
    for (const file of tests) fs.accessSync(path.join(root, file), fs.constants.R_OK);
    const compiled = spawnSync(process.execPath, [
      require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.json', '--outDir', dir,
    ], { cwd: root, stdio: 'inherit' });
    if (compiled.error) throw compiled.error;
    assert.equal(compiled.status, 0, 'Pinned TypeScript compile failed.');
    for (const file of runtime.keys()) {
      assert.ok(fs.readFileSync(path.join(dir, file)).equals(fs.readFileSync(path.join(root, file))),
        'Shipped JavaScript differs from pinned TypeScript output: ' + file);
    }
    const raw = path.join(dir, 'raw');
    fs.mkdirSync(raw);
    const result = spawnSync(process.execPath, ['--require', __filename, '--test', ...tests],
      { cwd: root, stdio: 'inherit', env: { ...process.env, FLOORBOARDS_COVERAGE_RAW: raw } });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, 'Coverage tests failed.');
    const map = createCoverageMap(zero);
    const observed = new Set();
    for (const entry of fs.readdirSync(raw)) {
      const counters = JSON.parse(fs.readFileSync(path.join(raw, entry), 'utf8'));
      for (const [file, data] of Object.entries(counters)) {
        assert.ok(Object.hasOwn(zero, file), 'Unscoped source: ' + file);
        for (const field of ['statementMap', 'fnMap', 'branchMap']) {
          assert.deepEqual(data[field], zero[file][field], `Unmatched ${field} in ${file}`);
        }
        observed.add(file);
      }
      map.merge(counters);
    }
    assert.equal(observed.size, names.length, 'Missing authored runtime observations.');
    if (process.argv[2]) fs.writeFileSync(path.resolve(process.argv[2]), JSON.stringify(map.toJSON()));
    for (const kind of ['lines', 'branches']) {
      const { covered, total } = map.getCoverageSummary()[kind];
      console.log(`First-party app ${kind}: ${covered}/${total} (${(100 * covered / total).toFixed(2)}%)`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
