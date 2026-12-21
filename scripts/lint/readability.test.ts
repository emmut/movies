import { createRequire } from 'node:module';

import { describe, it } from 'vite-plus/test';

import plugin from './readability.mjs';

const require = createRequire(import.meta.url);
// Exercise the same Oxlint version that Vite+ installs for the project.
const requireFromVitePlus = createRequire(require.resolve('vite-plus/package.json'));
const { RuleTester } = requireFromVitePlus('oxlint/plugins-dev');

RuleTester.describe = describe;
RuleTester.it = it;

const atLimit = `${'a'.repeat(90)} && b && c`;
const overLimit = `a${atLimit}`;
const jsxGuardAtLimit = `${'a'.repeat(95)} && b`;
const jsxGuardOverLimit = `a${jsxGuardAtLimit}`;
const ruleName = 'no-dense-conditional-expression';
const denseExpressions = [
  'a && b && c && d',
  'a || b || c || d',
  'a ?? b ?? c ?? d',
  '(a && b) || (c ?? d)',
  'a && b || c ? d : e',
  'a && b ||\n  c ? d : e',
  'a ? b && c : d ?? e',
  'if (!a || !b || !c || !d || !e || !f || !g) { throw new Error(); }',
  'if (!a || !b || !c || !isReady()) { throw new Error(); }',
  'if (!a || !b || (!c && !d)) { throw new Error(); }',
  'const missing = !a || !b || !c || !d;',
  overLimit,
  overLimit.replaceAll(' && ', ' &&\n'),
];

new RuleTester().run(ruleName, plugin.rules[ruleName], {
  valid: [
    'a ? b : c',
    'a && b ? c : d',
    'a || b || c',
    'a ?? b ?? c',
    'if (!a || !b || !c || !d || !e || !f) { throw new Error(); }',
    'if (!a || !b ||\n  !c || !d || !e || !f) { throw new Error(); }',
    'if (!a || (!b || !c) || !d) { throw new Error(); }',
    atLimit,
    { code: `${jsxGuardAtLimit} && <Panel />`, filename: 'guard.tsx' },
  ],
  invalid: [
    ...denseExpressions.map((code) => ({ code, errors: [{ messageId: 'dense' }] })),
    {
      code: `${jsxGuardOverLimit} && <Panel />`,
      filename: 'guard.tsx',
      errors: [{ messageId: 'dense' }],
    },
  ],
});
