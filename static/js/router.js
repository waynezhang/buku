import { shallowReactive, markRaw } from 'vue';

// Minimal history router. Routes are { path, component, props }, where path
// may contain :params. Any <a href="/page/..."> click is handled here, so
// pages use plain links (middle-click / cmd-click still open new tabs).

const routes = [];
let depth = 0; // in-app history entries, so back() never leaves the app

export const route = shallowReactive({ path: '', query: {}, component: null, props: {} });

function decode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

function resolve() {
  const url = new URL(window.location.href);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let hit = routes[0];
  const params = {};
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      hit = r;
      r.keys.forEach((k, i) => { params[k] = decode(m[i + 1]); });
      break;
    }
  }
  Object.assign(route, {
    path,
    query: Object.fromEntries(url.searchParams),
    component: hit.component,
    props: { ...hit.props, ...params },
  });
}

export const router = {
  push(to) {
    if (to === window.location.pathname + window.location.search) return;
    history.pushState(null, '', to);
    depth++;
    resolve();
    window.scrollTo(0, 0);
  },

  replace(to) {
    history.replaceState(null, '', to);
    resolve();
  },

  back(fallback = '/page/home') {
    if (depth > 0) {
      history.back(); // popstate decrements depth
    } else {
      router.replace(fallback);
    }
  },

  init(table) {
    for (const r of table) {
      const keys = [];
      const pattern = r.path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
      routes.push({ ...r, component: markRaw(r.component), keys, re: new RegExp(`^${pattern}$`) });
    }

    window.addEventListener('popstate', () => {
      depth = Math.max(0, depth - 1);
      resolve();
    });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="/page/"]');
      if (!a || a.target || a.hasAttribute('download')) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      router.push(a.getAttribute('href'));
    });

    resolve();
  },
};
