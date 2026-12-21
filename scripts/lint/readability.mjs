function countLogicalOperators(node) {
  if (node.type !== 'LogicalExpression') {
    return 0;
  }
  return 1 + countLogicalOperators(node.left) + countLogicalOperators(node.right);
}

function getConditionWidth(node, sourceCode) {
  // A JSX branch is the rendered result, so measure the guard on its own.
  const rendersJsx =
    node.operator === '&&' && ['JSXElement', 'JSXFragment'].includes(node.right.type);
  const condition = rendersJsx ? node.left : node;

  // Measure tokens with one space between them, independent of source formatting.
  const tokens = sourceCode.getTokens(condition);
  return tokens.reduce(
    (width, token) => width + token.range[1] - token.range[0],
    tokens.length - 1,
  );
}

function isDenseChain(node, sourceCode) {
  const count = countLogicalOperators(node);
  return count >= 3 || (count === 2 && getConditionWidth(node, sourceCode) > 100);
}

export default {
  rules: {
    'no-dense-logical-expression': {
      meta: {
        schema: [],
        messages: {
          dense: 'Extract a named condition or split this logical chain into separate expressions.',
        },
      },
      create(context) {
        return {
          LogicalExpression(node) {
            if (node.parent.type === 'LogicalExpression') {
              return;
            }

            if (isDenseChain(node, context.sourceCode)) {
              context.report({ node, messageId: 'dense' });
            }
          },
        };
      },
    },
  },
};
