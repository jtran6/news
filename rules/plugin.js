// Project lint rules. Each message is "what is wrong" + FIX + "what to do instead".
const FIX = ' Fix: ';

/** Reports each source position once, even when the parser visits it twice. */
function once(context, message) {
  const seen = new Set();
  return (node) => {
    const key = node.range[0];
    if (seen.has(key)) return;
    seen.add(key);
    context.report({ node, message });
  };
}

/** Catches a name however it is written: useX, React.useX, React['useX'] or { useX: renamed }. */
function banNames(names, message) {
  return {
    create(context) {
      const report = once(context, message);
      return {
        Identifier(node) {
          if (names.has(node.name)) report(node);
        },
        Literal(node) {
          if (names.has(node.value)) report(node);
        },
      };
    },
  };
}

const noEffect = banNames(
  new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect']),
  `Features can't use React effects.${FIX}load data with useQuery, change data with useAction, and listen to the browser with useWindowEvent, all from src/framework/client/hooks.ts. Compute derived values while rendering.`,
);

const timers = banNames(
  new Set(['setTimeout', 'setInterval', 'setImmediate', 'requestAnimationFrame', 'requestIdleCallback']),
  `Features can't use raw timers.${FIX}use useInterval(tick, milliseconds) from src/framework/client/hooks.ts, which stops itself when the component leaves the page.`,
);

const SUPPRESSION = /@ts-(ignore|nocheck|expect-error)|^\s*eslint(-|\s)/;
const noSuppressions = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (!SUPPRESSION.test(comment.value)) continue;
          context.report({
            loc: comment.loc,
            message: `Comments that silence types or lint aren't allowed.${FIX}delete the comment, then fix the error it was hiding.`,
          });
        }
      },
    };
  },
};

const SKIPS = new Set(['skip', 'only', 'todo', 'fixme', 'fails', 'skipIf', 'runIf']);
const SKIP_CALLS = new Set(['xit', 'xtest', 'xdescribe', 'fit', 'fdescribe']);
const TEST_CALLS = new Set(['test', 'it', 'describe', 'suite']);
const nameOf = (key) => (key.type === 'Identifier' ? key.name : key.value);
const rootOf = (node) => {
  while (node.type === 'MemberExpression' || node.type === 'CallExpression') node = node.object ?? node.callee;
  return node.name;
};
const noSkippedTests = {
  create(context) {
    const report = once(
      context,
      `Tests can't be skipped, focused or marked as expected to fail.${FIX}remove this modifier (such as .skip or .only) so the test runs, then make the code pass it.`,
    );
    return {
      MemberExpression(node) {
        if (SKIPS.has(nameOf(node.property))) report(node.property);
      },
      Identifier(node) {
        if (SKIP_CALLS.has(node.name)) report(node);
      },
      Property(node) {
        const inOptions =
          node.parent.type === 'ObjectExpression' &&
          node.parent.parent.type === 'CallExpression' &&
          TEST_CALLS.has(rootOf(node.parent.parent.callee));
        if ((inOptions || node.parent.type === 'ObjectPattern') && SKIPS.has(nameOf(node.key))) report(node.key);
      },
    };
  },
};

const noHiddenImports = {
  create(context) {
    const report = once(
      context,
      `The import rules can't follow this import.${FIX}use a normal import statement at the top of the file.`,
    );
    return {
      ImportExpression(node) {
        if (node.source.type !== 'Literal') report(node);
      },
      CallExpression(node) {
        const { callee } = node;
        if (callee.type === 'Identifier' && callee.name === 'require') report(node);
        if (callee.type === 'MemberExpression' && nameOf(callee.property) === 'glob' && callee.object.type === 'MetaProperty') report(node);
      },
      Identifier(node) {
        if (node.name === 'createRequire') report(node);
      },
    };
  },
};

/** A label's text is the control's name, so a label around a dropdown would make every option part of that name. */
const labelBesideSelect = {
  create(context) {
    const report = once(
      context,
      `A label can't hold a dropdown, because every option becomes part of the label's text.${FIX}put them side by side: <div className="field"><label htmlFor="size">Size</label><select id="size">…</select></div>`,
    );
    return {
      JSXOpeningElement(node) {
        if (node.name.name !== 'select') return;
        for (let outer = node.parent.parent; outer; outer = outer.parent) {
          if (outer.type === 'JSXElement' && outer.openingElement.name.name === 'label') report(outer.openingElement);
        }
      },
    };
  },
};

export default {
  rules: {
    'label-beside-select': labelBesideSelect,
    'no-effect': noEffect,
    'no-raw-timers': timers,
    'no-suppressions': noSuppressions,
    'no-skipped-tests': noSkippedTests,
    'no-hidden-imports': noHiddenImports,
  },
};
