// Small shared components, registered globally in main.js.
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { toasts, dismissToast } from './store.js';
import { statusMeta, prettyDate } from './utils.js';
import { router } from './router.js';

const ICONS = {
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  search: ['m21 21-5.2-5.2', 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  'chevron-down': ['m6 9 6 6 6-6'],
  'chevron-up': ['m18 15-6-6-6 6'],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  library: ['M5 4v16', 'M9.5 4v16', 'm14 4.6 4.2 15'],
  calendar: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'],
  'arrow-right': ['M5 12h14', 'm12 5 7 7-7 7'],
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5'],
  book: ['M12 6.25v13', 'M12 6.25C10.83 5.48 9.25 5 7.5 5S4.17 5.48 3 6.25v13C4.17 18.48 5.75 18 7.5 18s3.33.48 4.5 1.25m0-13C13.17 5.48 14.75 5 16.5 5s3.33.48 4.5 1.25v13C19.83 18.48 18.25 18 16.5 18s-3.33.48-4.5 1.25'],
  user: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z'],
  layers: ['m12 3 9 5-9 5-9-5 9-5Z', 'm3 13 9 5 9-5'],
  settings: [
    'M10.33 4.32c.42-1.76 2.92-1.76 3.34 0a1.72 1.72 0 0 0 2.58 1.07c1.54-.94 3.31.83 2.37 2.37a1.72 1.72 0 0 0 1.06 2.57c1.76.43 1.76 2.93 0 3.35a1.72 1.72 0 0 0-1.06 2.58c.94 1.54-.83 3.3-2.37 2.37a1.72 1.72 0 0 0-2.58 1.06c-.42 1.76-2.92 1.76-3.34 0a1.72 1.72 0 0 0-2.58-1.06c-1.54.93-3.3-.83-2.37-2.37a1.72 1.72 0 0 0-1.06-2.58c-1.76-.42-1.76-2.92 0-3.35a1.72 1.72 0 0 0 1.06-2.57c-.93-1.54.83-3.31 2.37-2.37a1.72 1.72 0 0 0 2.58-1.07Z',
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ],
  pencil: ['M16.86 3.49a2.1 2.1 0 1 1 2.97 2.97L7.5 18.79 3 20l1.21-4.5L16.86 3.49Z'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M5 7l1 13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-13', 'M9 7V4h6v3'],
  upload: ['M12 15V3', 'm7 8 5-5 5 5', 'M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4'],
  download: ['M12 3v12', 'm7 10 5 5 5-5', 'M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4'],
  logout: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 17l-5-5 5-5', 'M5 12h11'],
};

export const Icon = {
  props: { name: String, size: { type: [Number, String], default: 18 } },
  setup(props) {
    return { paths: computed(() => ICONS[props.name] || []) };
  },
  template: `
    <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path v-for="d in paths" :d="d" />
    </svg>`,
};

export const StatusBadge = {
  props: ['status'],
  setup(props) {
    return { meta: computed(() => statusMeta(props.status)) };
  },
  template: `
    <span class="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
      <span class="h-1.5 w-1.5 rounded-full" :class="meta.dot"></span>{{ meta.label }}
    </span>`,
};

// One book in a list. `hide` drops the author or series from the subtitle
// when the page is already about that author or series.
export const BookRow = {
  props: { book: Object, hide: { type: String, default: '' } },
  setup(props) {
    const subtitle = computed(() => [
      props.hide !== 'author' && props.book.author,
      props.hide !== 'series' && props.book.series,
    ].filter(Boolean).join(' · '));
    const date = computed(() => {
      const b = props.book;
      if (b.status === 'read') return prettyDate(b.finished_at);
      if (b.status === 'reading' && b.started_at) return `since ${prettyDate(b.started_at)}`;
      return '';
    });
    return { subtitle, date, meta: computed(() => statusMeta(props.book.status)) };
  },
  template: `
    <a :href="'/page/book/' + book.id" class="row">
      <div class="min-w-0 flex-1">
        <div class="truncate font-medium text-stone-900 dark:text-stone-100">{{ book.title }}</div>
        <div v-if="subtitle" class="mt-0.5 truncate text-sm text-stone-500 dark:text-stone-400">{{ subtitle }}</div>
      </div>
      <div class="flex shrink-0 items-center gap-2 text-xs tabular-nums text-stone-400 dark:text-stone-500" :title="meta.label">
        <span v-if="date">{{ date }}</span>
        <span class="h-2 w-2 rounded-full" :class="meta.dot"></span>
      </div>
    </a>`,
};

export const SearchField = {
  props: { modelValue: String, placeholder: String },
  emits: ['update:modelValue'],
  template: `
    <label class="relative block">
      <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
        <Icon name="search" :size="16" />
      </span>
      <input type="text" enterkeyhint="search" autocomplete="off" class="input px-9"
             :value="modelValue" :placeholder="placeholder"
             @input="$emit('update:modelValue', $event.target.value)">
      <button v-if="modelValue" type="button" aria-label="Clear"
              class="absolute inset-y-0 right-2 flex items-center px-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              @click="$emit('update:modelValue', '')">
        <Icon name="x" :size="16" />
      </button>
    </label>`,
};

// Segmented control. options: [{ value, label, count? }]
export const Segmented = {
  props: { modelValue: [String, Number], options: Array },
  emits: ['update:modelValue'],
  template: `
    <div class="segmented" role="tablist">
      <button v-for="o in options" :key="o.value" type="button" role="tab"
              :aria-selected="o.value === modelValue"
              class="segment" :class="o.value === modelValue && 'segment-active'"
              @click="$emit('update:modelValue', o.value)">
        {{ o.label }}<span v-if="o.count != null" class="ml-1 text-xs tabular-nums opacity-60 sm:ml-1.5">{{ o.count }}</span>
      </button>
    </div>`,
};

// Dialog. On phones it is a bottom sheet: slides up, has a grab handle and
// closes on a downward swipe; from sm up it is a centered dialog.
export const Modal = {
  props: { open: Boolean, title: String },
  emits: ['close'],
  setup(props, { emit }) {
    const onKey = (e) => { if (e.key === 'Escape' && props.open) emit('close'); };
    onMounted(() => window.addEventListener('keydown', onKey));
    onUnmounted(() => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    });

    // Keep the page behind from scrolling while open.
    watch(() => props.open, (open) => {
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) drag.value = 0;
    });

    // Swipe down on the handle/title area to close.
    const drag = ref(0);
    let startY = null;
    const dragStart = (e) => { startY = e.touches[0].clientY; };
    const dragMove = (e) => {
      if (startY !== null) drag.value = Math.max(0, e.touches[0].clientY - startY);
    };
    const dragEnd = () => {
      startY = null;
      if (drag.value > 80) emit('close'); // keep the offset; the sheet fades out from there
      else drag.value = 0;
    };
    const panelStyle = computed(() => (drag.value ? { transform: `translateY(${drag.value}px)`, transition: 'none' } : null));

    return { dragStart, dragMove, dragEnd, panelStyle };
  },
  template: `
    <Teleport to="body">
      <Transition name="sheet" :duration="260">
        <div v-if="open" class="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 sm:items-center sm:p-4"
             @click.self="$emit('close')">
          <div role="dialog" aria-modal="true" :style="panelStyle"
               class="sheet-panel flex max-h-[85vh] w-full flex-col rounded-t-2xl bg-stone-50 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(37,33,28,.14)] dark:bg-stone-900 sm:max-w-md sm:rounded-2xl sm:pb-0">
            <div class="shrink-0 touch-none px-5 pt-2.5 sm:pt-5" @touchstart="dragStart" @touchmove="dragMove" @touchend="dragEnd">
              <div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-300 dark:bg-stone-700 sm:hidden"></div>
              <div class="flex min-h-8 items-center justify-between pb-2">
                <h2 class="text-base font-semibold text-stone-900 dark:text-stone-100">{{ title }}</h2>
                <button type="button" class="btn btn-ghost -mr-2 hidden px-2 sm:inline-flex" aria-label="Close" @click="$emit('close')">
                  <Icon name="x" />
                </button>
              </div>
            </div>
            <div class="overflow-y-auto overscroll-contain px-5 pb-5">
              <slot />
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>`,
};

// Text input with a small suggestion list, used instead of <datalist>, which
// sticks on iOS Safari (especially with CJK input). Suggestions update only
// when IME composition is finished, so they never interrupt typing.
export const SuggestInput = {
  props: { modelValue: String, options: { type: Array, default: () => [] }, id: String },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const open = ref(false);
    const query = ref('');
    let composing = false;
    const onInput = (e) => {
      emit('update:modelValue', e.target.value);
      open.value = true;
      if (!composing) query.value = e.target.value;
    };
    const onCompositionEnd = (e) => {
      composing = false;
      open.value = true;
      query.value = e.target.value;
    };
    const matches = computed(() => {
      const q = query.value.trim().toLowerCase();
      if (!q) return [];
      return props.options.filter((o) => o.toLowerCase().includes(q) && o.toLowerCase() !== q).slice(0, 6);
    });
    const pick = (v) => {
      emit('update:modelValue', v);
      query.value = v;
      open.value = false;
    };
    const onFocus = (e) => { query.value = e.target.value; open.value = true; };
    const onBlur = () => setTimeout(() => { open.value = false; }, 150);
    return { open, matches, onInput, onCompositionStart: () => { composing = true; }, onCompositionEnd, pick, onFocus, onBlur };
  },
  template: `
    <div class="relative">
      <input :id="id" class="input" :value="modelValue" autocomplete="off" spellcheck="false"
             @input="onInput" @compositionstart="onCompositionStart" @compositionend="onCompositionEnd"
             @focus="onFocus" @blur="onBlur">
      <ul v-if="open && matches.length"
          class="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-stone-200 bg-stone-50 shadow-lg dark:border-stone-700 dark:bg-stone-900">
        <li v-for="m in matches" :key="m">
          <button type="button" class="block w-full truncate px-3 py-2.5 text-left text-sm text-stone-800 hover:bg-stone-50 active:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800 dark:active:bg-stone-800"
                  @mousedown.prevent @click="pick(m)">{{ m }}</button>
        </li>
      </ul>
    </div>`,
};

// Page title that switches between the three library views.
// Books · Authors · Series. Swiping left/right anywhere on the page moves
// to the next/previous view; the switch replaces history so Back leaves the
// library instead of stepping through views.
const LIBRARY_VIEWS = [
  { key: 'books', label: 'Books', href: '/page/books' },
  { key: 'author', label: 'Authors', href: '/page/authors' },
  { key: 'series', label: 'Series', href: '/page/serieses' },
];
let slideFrom = 0; // +1: new view enters from the right, -1: from the left

function scrollsSideways(el) {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

export const LibrarySwitch = {
  props: { active: String },
  setup(props) {
    const go = (i, dir = 0) => {
      const v = LIBRARY_VIEWS[i];
      if (!v || v.key === props.active) return;
      slideFrom = dir || Math.sign(i - LIBRARY_VIEWS.findIndex((x) => x.key === props.active));
      router.replace(v.href);
      window.scrollTo(0, 0);
    };

    let start = null;
    const onStart = (e) => {
      const t = e.touches[0];
      start = null;
      if (e.touches.length > 1) return;
      if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return; // leave iOS edge-swipe (back) alone
      if (e.target.closest('input, textarea, select, [role=dialog]') || scrollsSideways(e.target)) return;
      start = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const onEnd = (e) => {
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      const quick = Date.now() - start.t < 700;
      start = null;
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      const i = LIBRARY_VIEWS.findIndex((x) => x.key === props.active);
      go(dx < 0 ? i + 1 : i - 1, dx < 0 ? 1 : -1);
    };

    onMounted(() => {
      document.addEventListener('touchstart', onStart, { passive: true });
      document.addEventListener('touchend', onEnd, { passive: true });
      if (slideFrom) {
        const main = document.querySelector('main');
        main?.animate?.(
          [{ transform: `translateX(${slideFrom * 28}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }],
          { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
        slideFrom = 0;
      }
    });
    onUnmounted(() => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    });

    const pick = (i) => go(i);
    return { views: LIBRARY_VIEWS, pick };
  },
  template: `
    <nav class="flex min-w-0 items-baseline gap-4" aria-label="Library">
      <a v-for="(v, i) in views" :key="v.key" :href="v.href" :aria-current="v.key === active ? 'page' : null"
         @click.prevent="pick(i)"
         class="text-2xl font-semibold tracking-tight transition-colors"
         :class="v.key === active ? 'text-stone-900 dark:text-stone-50' : 'text-stone-300 hover:text-stone-500 dark:text-stone-600 dark:hover:text-stone-400'">{{ v.label }}</a>
    </nav>`,
};

export const Loading = {
  template: `
    <div class="flex justify-center py-16">
      <span class="h-5 w-5 opacity-0 [animation:spin_1s_linear_infinite,appear_.2s_.4s_forwards] motion-reduce:[animation:appear_.2s_.4s_forwards] rounded-full border-2 border-stone-300 border-t-stone-700 dark:border-stone-700 dark:border-t-stone-300"></span>
    </div>`,
};

export const Empty = {
  props: ['text'],
  template: `<div class="py-16 text-center text-sm text-stone-500 dark:text-stone-400"><slot>{{ text }}</slot></div>`,
};

export const Toasts = {
  setup() {
    return { toasts, dismissToast };
  },
  template: `
    <div class="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      <div v-for="t in toasts" :key="t.id" @click="dismissToast(t.id)"
           class="pointer-events-auto flex max-w-sm items-center gap-4 rounded-lg py-2.5 pl-4 text-sm shadow-md shadow-stone-900/10"
           :class="[t.kind === 'error' ? 'bg-red-600 text-white' : 'bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900', t.action ? 'pr-2' : 'pr-4']">
        <span>{{ t.message }}</span>
        <button v-if="t.action" type="button" class="-my-1 rounded-md px-2.5 py-1 font-semibold text-amber-400 active:opacity-60 dark:text-amber-600"
                @click.stop="dismissToast(t.id); t.action.run()">{{ t.action.label }}</button>
      </div>
    </div>`,
};
