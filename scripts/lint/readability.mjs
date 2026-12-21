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

function isJsx(node) {
  return ['JSXElement', 'JSXFragment'].includes(node.type);
}

function getOperatorWidth(node) {
  if (node.type === 'ConditionalExpression') {
    return 6;
  }
  if (node.operator === '&&' && isJsx(node.right)) {
    return 0;
  }
  return 4;
}

function getConditionWidth(node, sourceCode) {
  // JSX operands render a result. Measure the surrounding logic without their markup.
  if (isJsx(node)) {
    return 0;
  }

  const operands = getOperands(node);
  if (operands.length > 0) {
    return operands.reduce(
      (width, operand) => width + getConditionWidth(operand, sourceCode),
      getOperatorWidth(node),
    );
  }

  // Measure tokens with one space between them, independent of source formatting.
  const tokens = sourceCode.getTokens(node);
  return tokens.reduce(
    (width, token) => width + token.range[1] - token.range[0],
    tokens.length - 1,
  );
}

function isNegatedIdentifier(node) {
  if (node.type !== 'UnaryExpression') {
    return false;
  }
  return node.operator === '!' && node.argument.type === 'Identifier';
}

function isMissingValueChain(node) {
  if (node.type !== 'LogicalExpression') {
    return isNegatedIdentifier(node);
  }
  if (node.operator !== '||') {
    return false;
  }
  return isMissingValueChain(node.left) && isMissingValueChain(node.right);
}

function isMissingValueGuard(node, operatorCount) {
  const parent = node.parent;
  if (parent.type !== 'IfStatement' || parent.test !== node) {
    return false;
  }

  // A short list of required values has no mixed precedence or computed checks.
  return operatorCount <= 5 && isMissingValueChain(node);
}

function isDenseChain(node, sourceCode) {
  const count = countConditionalOperators(node);
  const exceedsLimit = count >= 3 || (count === 2 && getConditionWidth(node, sourceCode) > 100);
  return exceedsLimit && !isMissingValueGuard(node, count);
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
