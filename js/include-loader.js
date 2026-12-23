(function () {
  const INCLUDE_RE = /^@include\s+(views\/[a-zA-Z0-9_./-]+\.html)$/;
  const SAFE_PATH_RE = /^views\/[a-zA-Z0-9_./-]+\.html$/;
  const queue = [];

  function findIncludeComments(root) {
    const matches = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.nodeValue || '').trim();
      const match = INCLUDE_RE.exec(text);
      if (match) {
        const relPath = match[1];
        if (SAFE_PATH_RE.test(relPath) && !relPath.includes('..')) {
          matches.push({ node, relPath });
        }
      }
    }
    return matches;
  }

  function flushQueue() {
    window.__viewsReady = true;
    while (queue.length) {
      const fn = queue.shift();
      try {
        fn();
      } catch (err) {
        console.error('Initialization error:', err);
      }
    }
  }

  window.__onViewsReady = function (fn) {
    if (typeof fn !== 'function') return;
    if (window.__viewsReady) {
      fn();
    } else {
      queue.push(fn);
    }
  };

  async function expandAll(depth) {
    if (depth > 5) return;
    const found = findIncludeComments(document.body);
    if (!found.length) return;

    const uniquePaths = Array.from(new Set(found.map((item) => item.relPath)));
    const cache = new Map();

    await Promise.all(
      uniquePaths.map(async (relPath) => {
        const res = await fetch('/' + relPath);
        if (!res.ok) {
          throw new Error('Failed to load ' + relPath + ' (HTTP ' + res.status + ')');
        }
        cache.set(relPath, await res.text());
      })
    );

    found.forEach(({ node, relPath }) => {
      const html = cache.get(relPath);
      if (typeof html !== 'string' || !node.parentNode) return;
      const range = document.createRange();
      range.setStartBefore(node);
      const fragment = range.createContextualFragment(html);
      node.parentNode.replaceChild(fragment, node);
    });

    await expandAll(depth + 1);
  }

  const initialIncludes = findIncludeComments(document.body);

  if (!initialIncludes.length) {
    // Server already expanded all <!-- @include ... --> directives.
    window.__viewsReady = false;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', flushQueue, { once: true });
    } else {
      flushQueue();
    }
  } else {
    // Static hosting fallback: fetch and inject HTML partials before app init.
    window.__viewsReady = false;
    expandAll(0)
      .then(() => {
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', flushQueue, { once: true });
        } else {
          flushQueue();
        }
      })
      .catch((err) => {
        console.error('Failed to load page views:', err);
        const home = document.getElementById('home-view');
        if (home && !home.innerHTML.trim()) {
          const msg = document.createElement('div');
          msg.className = 'max-w-xl mx-auto my-20 p-6 rounded-2xl bg-white border border-slate-200 text-center text-slate-800';
          msg.textContent = 'Unable to load page sections. Please refresh or check that the views/ folder is deployed.';
          home.appendChild(msg);
        }
        flushQueue();
      });
  }
})();
