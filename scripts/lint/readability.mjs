function getOperands(node) {
  switch (node.type) {
    case 'LogicalExpression':
      return [node.left, node.right];
    case 'ConditionalExpression':
      return [node.test, node.consequent, node.alternate];
    default:
      return [];
  }
}

function countConditionalOperators(node) {
  const operands = getOperands(node);
  if (operands.length === 0) {
    return 0;
  }
  return operands.reduce((count, operand) => count + countConditionalOperators(operand), 1);
}

function getConditionWidth(node, sourceCode) {
  // JSX operands render a result. Measure the surrounding logic without their markup.
  if (['JSXElement', 'JSXFragment'].includes(node.type)) {
    return 0;
  }

  const operands = getOperands(node);
  if (operands.length > 0) {
    const operatorWidth = node.type === 'ConditionalExpression' ? 6 : 4;
    return operands.reduce(
      (width, operand) => width + getConditionWidth(operand, sourceCode),
      operatorWidth,
    );
  }

  // Measure tokens with one space between them, independent of source formatting.
  const tokens = sourceCode.getTokens(node);
  return tokens.reduce(
    (width, token) => width + token.range[1] - token.range[0],
    tokens.length - 1,
  );
}

function isDenseChain(node, sourceCode) {
  const count = countConditionalOperators(node);
  return count >= 3 || (count === 2 && getConditionWidth(node, sourceCode) > 100);
}

export default {
  rules: {
    'no-dense-conditional-expression': {
      meta: {
        schema: [],
        messages: {
          dense:
            'Extract a named condition or split this conditional expression into separate expressions.',
        },
      },
      create(context) {
        function checkExpression(node) {
          if (getOperands(node.parent).length > 0) {
            return;
          }

          if (isDenseChain(node, context.sourceCode)) {
            context.report({ node, messageId: 'dense' });
          }
        }

        return {
          LogicalExpression: checkExpression,
          ConditionalExpression: checkExpression,
        };
      },
    },
  },
};
