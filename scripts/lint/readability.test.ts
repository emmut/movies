import { RuleTester } from 'vite-plus/lint/plugins-dev';
import { describe, it } from 'vite-plus/test';

import plugin from './readability.ts';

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
