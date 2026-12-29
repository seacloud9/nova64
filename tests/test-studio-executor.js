import { TestRunner, Assert } from './test-runner.js';
import { executeStudioCartCode } from '../runtime/studio-executor.js';
import {
  createStudioCartFunction,
  stripTopLevelExports,
  explainCartError,
} from '../runtime/studio-executor.js';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { NAMESPACE_MAP } from '../runtime/namespace.js';

export async function runStudioExecutorTests() {
  const runner = new TestRunner();

  runner.test(
    'README first cart executes in Studio without legacy globals or browser print',
    () => {
      const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
      const section = readme.split('## 🎨 **Creating Your First 3D Cart**')[1];
      const source = section.match(/```javascript\n([\s\S]*?)```/)[1];
      const calls = [];
      const nova64 = Object.fromEntries(
        Object.entries(NAMESPACE_MAP).map(([group, names]) => [
          group,
          Object.fromEntries(
            names.map(name => [
              name,
              (...args) => {
                calls.push({ name: `${group}.${name}`, args });
                return 1;
              },
            ])
          ),
        ])
      );
      const compiled = createStudioCartFunction(source);
      const cart = runInNewContext(`(${compiled.toString()})()`, {
        nova64,
        print() {
          throw new Error('The cart called browser print');
        },
      });
      cart.init();
      cart.update(1 / 60);
      cart.draw();
      assert.ok(calls.some(call => call.name === 'scene.createCube'));
      assert.ok(calls.some(call => call.name === 'scene.createPlane'));
      assert.ok(calls.some(call => call.name === 'draw.print' && call.args[0] === 'Score: 0'));
    }
  );

  runner.test('README documents every API call namespaced and real', () => {
    // The original defect was not one bad example -- it was the README teaching a
    // flat API that v0.5.0 retired. A model reading `createCube(...)` emits
    // `createCube(...)`, so every documented call has to carry its namespace AND
    // name a function that actually exists. This guards the whole reference, not
    // just the first cart.
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const start = readme.indexOf('## 📚 **API Reference**');
    const section = readme.slice(start, readme.indexOf('## 🎪', start));
    assert.ok(start !== -1, 'API Reference section not found - update this test');

    const keywords = new Set(['if', 'for', 'while', 'function', 'return', 'switch', 'catch']);
    const bare = [...section.matchAll(/^\s*([a-z][A-Za-z0-9_]*)\s*\(/gm)]
      .map(match => match[1])
      .filter(name => !keywords.has(name));
    assert.deepEqual(
      [...new Set(bare)],
      [],
      'README API Reference lists bare globals; they were retired in v0.5.0 - use nova64.<group>.<name>'
    );

    // Every documented nova64.<group>.<name> must exist in NAMESPACE_MAP.
    const unknown = [];
    for (const match of section.matchAll(/nova64\.([a-z][A-Za-z0-9_]*)\.([a-zA-Z0-9_]+)\s*\(/g)) {
      const [, group, name] = match;
      const names = NAMESPACE_MAP[group];
      if (!names || !names.includes(name)) unknown.push(`nova64.${group}.${name}`);
    }
    assert.deepEqual([...new Set(unknown)], [], 'README documents calls that do not exist');
  });

  runner.test('no doc teaches the flat API that v0.5.0 retired', () => {
    // The README was not the only page doing this: every reference and guide under
    // docs/ listed calls bare, which is what a reader (or a model) copies. This
    // walks docs/ automatically so a NEW doc is covered without touching the test.
    const docsDir = new URL('../docs/', import.meta.url);
    const exempt = new Set([
      // Bug reports quote the broken code on purpose — rewriting them would
      // destroy the report.
      'NOVA64_UPSTREAM_ISSUES.md',
      'nova64-issue-studio-cart-contract.md',
    ]);
    const lookup = new Map();
    for (const [group, names] of Object.entries(NAMESPACE_MAP)) {
      for (const name of names) if (!lookup.has(name)) lookup.set(name, group);
    }
    const keywords = new Set([
      'if',
      'for',
      'while',
      'function',
      'return',
      'switch',
      'catch',
      'typeof',
      'new',
      'await',
      'const',
      'let',
      'var',
      'else',
      'do',
      'try',
      'class',
      'import',
      'export',
    ]);
    // A block deliberately showing the OLD way (migration guides, "don't do this").
    const isLegacy = block =>
      /❌|\b(before|old way|deprecated|legacy|wrong|avoid|don'?t)\b/i.test(
        block.split('\n').slice(0, 3).join('\n')
      );

    const offenders = [];
    for (const file of readdirSync(docsDir).filter(f => f.endsWith('.md'))) {
      if (exempt.has(file)) continue;
      const src = readFileSync(new URL(file, docsDir), 'utf8');
      for (const match of src.matchAll(/```(?:javascript|js)\n(.*?)```/gs)) {
        const block = match[1];
        if (isLegacy(block)) continue;
        for (const call of block.matchAll(/^\s*([a-z][A-Za-z0-9_]*)\s*\(/gm)) {
          const name = call[1];
          if (!keywords.has(name) && lookup.has(name)) {
            offenders.push(`${file}: ${name}() should be nova64.${lookup.get(name)}.${name}()`);
          }
        }
      }
    }
    assert.deepEqual([...new Set(offenders)], [], 'docs still teach retired bare globals');
  });

  runner.test('Studio accepts the module shape the old README documented', () => {
    // nova64@0.5.3's README showed `export function init()`, so that form is
    // everywhere — in copied snippets and in carts generated by assistants that
    // read it. It must RUN, not merely fail with a nicer message.
    const cart = executeStudioCartCode(
      [
        'export function init() { return 1; }',
        'export function update(dt) {}',
        'export function draw() {}',
      ].join('\n')
    );
    assert.equal(typeof cart.init, 'function');
    assert.equal(typeof cart.update, 'function');
    assert.equal(typeof cart.draw, 'function');
    assert.equal(cart.init(), 1);

    // Trailing export lists, `export default` and exported bindings too.
    const list = executeStudioCartCode(
      'function init() { return 2; }\nfunction draw() {}\nexport { init, draw };'
    );
    assert.equal(list.init(), 2);
    assert.equal(executeStudioCartCode('export default function init() { return 3; }').init(), 3);
    assert.equal(
      executeStudioCartCode('export const STEP = 4;\nfunction init() { return STEP; }').init(),
      4
    );
  });

  runner.test('Studio module syntax errors explain the script contract', () => {
    // `import` is still refused: unlike `export` (a declaration modifier that can
    // be dropped without changing behaviour), stripping an import would leave the
    // cart referencing bindings that were never created.
    for (const source of ["import cart from './cart.js'"]) {
      assert.throws(
        () => createStudioCartFunction(source),
        error =>
          error instanceof SyntaxError &&
          /studio/i.test(error.message) &&
          /without.*import.*export/i.test(error.message)
      );
    }
    // A genuine syntax error still reports against the original source.
    assert.throws(
      () => createStudioCartFunction('function init() { oops('),
      error => error instanceof SyntaxError && /Invalid Studio cart syntax/.test(error.message)
    );
    // The diagnostic must not rewrite strings/comments containing module keywords.
    const cart = executeStudioCartCode(`
      // export function init() {}
      function draw() { return 'export function init() {}'; }
    `);
    assert.equal(cart.draw(), 'export function init() {}');

    // Template literals and nested braces must survive the rewrite too.
    const tricky = executeStudioCartCode(
      [
        'const msg = `',
        'export function init(){}`;',
        'export function init() { return msg.trim(); }',
      ].join('\n')
    );
    assert.equal(tricky.init(), 'export function init(){}');
    assert.equal(
      executeStudioCartCode(
        'function init() { const o = {}; o.export = 9; return o.export; }'
      ).init(),
      9
    );

    // A cart that already parses is never rewritten.
    const valid = 'function init() { return 1; }';
    assert.equal(stripTopLevelExports(valid), valid);
  });

  runner.test('Studio export-stripping survives regex literals and division', () => {
    // A regex containing a quote or a brace used to desynchronise the scanner's
    // string/brace tracking, so the `export` after it went unrecognised.
    assert.equal(
      executeStudioCartCode(
        'const re = /["\']/;\nexport function init() { return re.source; }'
      ).init(),
      '["\']'
    );
    assert.equal(
      executeStudioCartCode(
        'const re = /\\{/;\nexport function init() { return re.test("{"); }'
      ).init(),
      true
    );
    // Division must still be read as division, not as the start of a regex.
    assert.equal(
      executeStudioCartCode('const a = 4, b = 2;\nexport function init() { return a / b; }').init(),
      2
    );
    // A `/` after `return` IS a regex, even though `return` ends in a word char.
    assert.equal(
      executeStudioCartCode('export function init() { return /x/.test("x"); }').init(),
      true
    );
    // A URL inside a string must not be mistaken for a regex.
    assert.equal(
      executeStudioCartCode('const u = "http://x/y";\nexport function init() { return u; }').init(),
      'http://x/y'
    );
  });

  runner.test('Game Studio executor allows carts to destructure namespaced draw APIs', () => {
    const previousNova64 = globalThis.nova64;
    const previousCls = globalThis.cls;

    globalThis.cls = () => {};
    globalThis.nova64 = {
      draw: {
        cls: () => 'cleared',
        print: () => 'printed',
      },
    };

    try {
      const cart = executeStudioCartCode(`
        const { cls, print } = nova64.draw;

        function init() {
          cls();
          print('ok');
        }

        function update(dt) {
          return dt;
        }
      `);

      Assert.isFunction(cart.init, 'init should be returned');
      Assert.isFunction(cart.update, 'update should be returned');
      Assert.doesNotThrow(() => cart.init(), 'namespaced destructuring should not collide');
    } finally {
      if (previousNova64 === undefined) delete globalThis.nova64;
      else globalThis.nova64 = previousNova64;

      if (previousCls === undefined) delete globalThis.cls;
      else globalThis.cls = previousCls;
    }
  });

  runner.test('Game Studio executor still resolves legacy global API identifiers', () => {
    const previousCreateCube = globalThis.createCube;
    globalThis.createCube = () => ({ id: 'cube' });

    try {
      const cart = executeStudioCartCode(`
        let cube;

        function init() {
          cube = createCube();
        }

        function draw() {
          return cube.id;
        }
      `);

      cart.init();
      Assert.equals(cart.draw(), 'cube', 'legacy global createCube should resolve');
    } finally {
      if (previousCreateCube === undefined) delete globalThis.createCube;
      else globalThis.createCube = previousCreateCube;
    }
  });

  // ── explainCartError: a retired flat global should say where it went ──────
  runner.test('explainCartError names the namespace a retired global moved to', () => {
    const msg = explainCartError(new ReferenceError('createCube is not defined'));
    Assert.isTrue(msg.includes('nova64.scene.createCube'), 'should name nova64.scene.createCube');
    Assert.isTrue(msg.includes('createCube is not defined'), 'should keep the original message');
  });

  runner.test('explainCartError resolves every group from NAMESPACE_MAP', () => {
    for (const [group, names] of Object.entries(NAMESPACE_MAP)) {
      const name = names.find(n => /^[A-Za-z_$][\w$]*$/.test(n));
      if (!name) continue;
      const msg = explainCartError(new ReferenceError(`${name} is not defined`));
      Assert.isTrue(
        msg.includes(`nova64.${group}.${name}`),
        `${name} should resolve to nova64.${group}`
      );
    }
  });

  runner.test('explainCartError leaves a genuine typo alone', () => {
    const msg = explainCartError(new ReferenceError('notARealApiName is not defined'));
    Assert.equals(msg, 'notARealApiName is not defined', 'unknown names pass through unchanged');
  });

  runner.test('explainCartError only rewrites ReferenceError', () => {
    const msg = explainCartError(new TypeError('createCube is not a function'));
    Assert.equals(msg, 'createCube is not a function', 'a TypeError is not a retired-global hint');
  });

  return runner.runAll();
}

if (process.argv[1] && process.argv[1].endsWith('test-studio-executor.js')) {
  runStudioExecutorTests().then(results => {
    process.exit(results.failed > 0 ? 1 : 0);
  });
}
