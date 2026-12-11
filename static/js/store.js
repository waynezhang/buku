import { reactive } from 'vue';

export const auth = reactive({
  checked: false,
  authenticated: false,
  disabled: false,
  username: '',
});

// Page-level shell state: a page with its own bottom bar hides the tab bar.
export const ui = reactive({ hideTabBar: false });

export const toasts = reactive([]);
let nextToastId = 1;

// action: optional { label, run } shown as a button in the toast (e.g. Undo).
export function toast(message, kind = 'info', action = null) {
  const id = nextToastId++;
  // Only the latest action can be undone: drop older action toasts.
  if (action) for (const t of toasts.filter((t) => t.action)) dismissToast(t.id);
  toasts.push({ id, message, kind, action });
  setTimeout(() => dismissToast(id), kind === 'error' || action ? 5000 : 2500);
}

export function dismissToast(id) {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}
