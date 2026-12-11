import { auth } from './store.js';
import { route, router } from './router.js';

// The backend reports most failures as HTTP 200 with { ok: false, message },
// so both that and non-2xx responses become thrown Errors here.
async function request(method, url, body) {
  const options = { method, headers: {} };
  if (body instanceof FormData) {
    options.body = body;
  } else if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const resp = await fetch(url, options);

  if (resp.status === 401) {
    auth.authenticated = false; // the app shell shows the login screen
    throw new Error('Please sign in again');
  }

  const isJSON = (resp.headers.get('Content-Type') || '').includes('json');
  const data = isJSON ? await resp.json() : null;
  if (!resp.ok || data?.ok === false) {
    throw new Error(data?.message || `Request failed (${resp.status})`);
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  del: (url) => request('DELETE', url),
};

export async function refreshAuth() {
  try {
    const r = await api.get('/api/auth/check');
    auth.authenticated = !!r.authenticated;
    auth.username = r.username || '';
    auth.disabled = !!r.auth_disabled;
  } catch {
    auth.authenticated = false;
  } finally {
    auth.checked = true;
  }
  if (auth.authenticated && (route.path === '/page/login' || route.path === '/')) {
    router.replace('/page/home');
  }
}
