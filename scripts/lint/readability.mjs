function collectOperators(node, sourceCode, operators) {
  if (node.type !== 'LogicalExpression') {
    return;
  }

  collectOperators(node.left, sourceCode, operators);
  const operator = sourceCode.getFirstTokenBetween(
    node.left,
    node.right,
    (token) => token.value === node.operator,
  );
  operators.push(operator);
  collectOperators(node.right, sourceCode, operators);
}

function isLongInlineChain(node, operators) {
  const { start, end } = node.loc;
  return operators.length === 2 && start.line === end.line && end.column - start.column > 100;
}

function reportCrowdedLines(context, operators) {
  const operatorsPerLine = Map.groupBy(operators, (operator) => operator.loc.start.line);
  for (const line of operatorsPerLine.values()) {
    if (line.length >= 3) {
      context.report({ loc: line[2].loc, messageId: 'dense' });
    }
  }
}

export default {
  rules: {
    'no-dense-logical-expression': {
      meta: {
        schema: [],
        messages: {
          dense: 'Split this logical chain across lines or extract a named condition.',
        },
      },
      create(context) {
        return {
          LogicalExpression(node) {
            if (node.parent.type === 'LogicalExpression') {
              return;
            }

            const operators = [];
            collectOperators(node, context.sourceCode, operators);

            reportCrowdedLines(context, operators);
            if (isLongInlineChain(node, operators)) {
              context.report({ node, messageId: 'dense' });
            }
          },
        };
      },
    },
  },
};
