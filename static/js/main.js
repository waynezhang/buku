import { createApp, computed, ref, watch } from 'vue';
import { route, router } from './router.js';
import { auth, ui } from './store.js';
import { refreshAuth } from './api.js';
import * as components from './components.js';
import Home from './pages/home.js';
import Journal from './pages/journal.js';
import Books from './pages/books.js';
import { BookView, BookEdit } from './pages/book.js';
import { GroupList, GroupBooks } from './pages/groups.js';
import { Settings, Import } from './pages/settings.js';
import Login from './pages/login.js';

// The first route is the fallback for unknown paths. URLs match the old app
// so bookmarks keep working.
router.init([
  { path: '/page/home', component: Home },
  { path: '/page/journal', component: Journal },
  { path: '/page/books', component: Books },
  { path: '/page/backlog', component: Books, props: { status: 'to-read' } },
  { path: '/page/book/new', component: BookEdit },
  { path: '/page/book/:id/edit', component: BookEdit },
  { path: '/page/book/:id', component: BookView },
  { path: '/page/authors', component: GroupList, props: { kind: 'author' } },
  { path: '/page/author/:name', component: GroupBooks, props: { kind: 'author' } },
  { path: '/page/serieses', component: GroupList, props: { kind: 'series' } },
  { path: '/page/series/:name', component: GroupBooks, props: { kind: 'series' } },
  { path: '/page/admin', component: Settings },
  { path: '/page/admin/import', component: Import },
]);

const NAV = [
  { href: '/page/home', label: 'Reading', icon: 'book', match: (p) => p === '/page/home' },
  { href: '/page/books', label: 'Books', icon: 'library', match: (p) => /^\/page\/(book|backlog|author|series)/.test(p) },
  { href: '/page/journal', label: 'Journal', icon: 'calendar', match: (p) => p === '/page/journal' },
];
const SETTINGS = { href: '/page/admin', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/page/admin') };

// On touch devices the fixed tab bar rides up on top of the keyboard, so hide
// it while a field is focused. Scrolling the field into view is left to the
// browser.
const typing = ref(false);
const FIELD = 'input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]), textarea, select';
const isField = (el) => el instanceof Element && el.isConnected && el.matches(FIELD);
// Browsers fire no focusout when a focused field is removed from the page
// (e.g. tapping Save on iOS, which leaves the field focused, then the page
// changes), so re-check whenever focus may have been lost silently.
const recheckTyping = () => { typing.value = isField(document.activeElement); };

if (window.matchMedia('(pointer: coarse)').matches) {
  document.addEventListener('focusin', (e) => { if (isField(e.target)) typing.value = true; });
  // Moving between fields fires focusout then focusin; check after both.
  document.addEventListener('focusout', () => setTimeout(recheckTyping, 50));
  // Page changes can remove the focused field without a focusout.
  watch(() => route.path, () => setTimeout(recheckTyping, 50));
  // Keyboard closing grows the visual viewport back.
  window.visualViewport?.addEventListener('resize', () => { if (typing.value) recheckTyping(); });
}

const App = {
  components: { Login },
  setup() {
    const tabs = [NAV[0], NAV[1], { href: '/page/book/new', label: 'Add', icon: 'plus', add: true }, NAV[2], SETTINGS];
    const inSettings = computed(() => route.path.startsWith('/page/admin'));
    return { auth, route, nav: NAV, tabs, inSettings, typing, ui };
  },
  template: `
    <div v-if="!auth.checked" class="min-h-screen"></div>
    <Login v-else-if="!auth.authenticated" />
    <div v-else class="min-h-screen pb-28 sm:pb-16">
      <header class="sticky top-0 z-30 bg-stone-50/85 backdrop-blur-md pt-[env(safe-area-inset-top)] dark:bg-stone-950/85">
        <div class="mx-auto flex h-14 max-w-2xl items-center gap-6 px-4">
          <a href="/page/home" class="flex items-center gap-2 text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            <img src="/icons/favicon.svg" alt="" class="h-7 w-7 dark:ring-1 dark:ring-stone-700 rounded-[7px]">buku
          </a>
          <nav class="hidden items-center gap-1 sm:flex">
            <a v-for="n in nav" :key="n.href" :href="n.href" class="rounded-md px-2.5 py-1.5 text-sm transition-colors"
               :class="n.match(route.path) ? 'font-medium text-stone-900 dark:text-stone-50' : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'">{{ n.label }}</a>
          </nav>
          <div class="ml-auto flex items-center gap-1">
            <a href="/page/book/new" class="btn btn-primary hidden sm:inline-flex"><Icon name="plus" :size="16" />Add book</a>
            <a href="/page/admin" class="btn btn-ghost hidden px-2 sm:inline-flex" aria-label="Settings"
               :class="inSettings && '!text-stone-900 dark:!text-stone-50'"><Icon name="settings" /></a>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-2xl px-5 pt-6">
        <component :is="route.component" v-bind="route.props" :key="route.path" />
      </main>

      <nav v-show="!typing && !ui.hideTabBar" class="fixed inset-x-0 bottom-0 z-30 bg-stone-50/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:bg-stone-950/90 sm:hidden">
        <div class="mx-auto grid h-16 max-w-md grid-cols-5">
          <a v-for="t in tabs" :key="t.href" :href="t.href" class="flex flex-col items-center justify-center gap-1 text-[11px]"
             :class="t.add ? '' : t.match(route.path) ? 'text-stone-900 dark:text-stone-50' : 'text-stone-400 dark:text-stone-500'">
            <span v-if="t.add" class="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900 text-stone-50 shadow-md dark:bg-stone-100 dark:text-stone-900">
              <Icon name="plus" :size="20" />
            </span>
            <template v-else><Icon :name="t.icon" :size="20" />{{ t.label }}</template>
          </a>
        </div>
      </nav>
    </div>
    <Toasts />`,
};

const app = createApp(App);
for (const [name, component] of Object.entries(components)) app.component(name, component);
app.mount('#app');

refreshAuth();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
