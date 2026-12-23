import path from 'node:path';

const queries = new Set([
  'getElementById',
  'getElementsByClassName',
  'getElementsByTagName',
  'querySelector',
  'querySelectorAll',
]);

// ClientRouter swaps the body but runs each bundled script once per session,
// so elements looked up at module scope are stale after the first navigation
const queryDomOnPageLoad = {
  meta: {
    type: 'problem',
    messages: {
      moduleScope:
        "document.{{method}}() at the top of a page script only runs on the first visit. Move it into a function and register that with document.addEventListener('astro:page-load', init).",
    },
  },
  create(context) {
    const inPageScript =
      path.extname(context.filename) === '.astro' ||
      path.basename(path.dirname(context.filename)) === 'scripts';
    if (!inPageScript) return {};
    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== 'MemberExpression' ||
          callee.object.type !== 'Identifier' ||
          callee.object.name !== 'document' ||
          callee.property.type !== 'Identifier' ||
          !queries.has(callee.property.name)
        )
          return;
        for (let parent = node.parent; parent; parent = parent.parent) {
          if (/Function/.test(parent.type)) return;
        }
        context.report({
          node,
          messageId: 'moduleScope',
          data: { method: callee.property.name },
        });
      },
    };
  },
};

export default {
  meta: { name: 'portfolio' },
  rules: { 'query-dom-on-page-load': queryDomOnPageLoad },
};
