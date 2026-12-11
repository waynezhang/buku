import { ref, computed, watch, onMounted } from 'vue';
import { api } from '../api.js';
import { route, router } from '../router.js';
import { toast } from '../store.js';
import { STATUSES, sortBooks, yearOf } from '../utils.js';

const SORTS = [
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
  { value: 'finished', label: 'Recently finished' },
  { value: 'added', label: 'Recently added' },
];

export default {
  props: ['status'], // preset for /page/backlog
  setup(props) {
    const all = ref(null);
    const q = ref(route.query.q || '');
    const status = ref(route.query.status || props.status || 'all');
    const year = ref(route.query.year || 'all');
    const sort = ref(route.query.sort || '');
    if (year.value !== 'all') status.value = 'read';

    onMounted(async () => {
      try {
        all.value = await api.get('/api/books.json');
      } catch (e) {
        toast(e.message, 'error');
        all.value = [];
      }
    });

    const counts = computed(() => {
      const c = { all: 0, 'to-read': 0, reading: 0, read: 0 };
      for (const b of all.value || []) { c.all++; c[b.status]++; }
      return c;
    });

    const statusOptions = computed(() =>
      [{ value: 'all', label: 'All' }, ...STATUSES].map((o) => ({ ...o, count: all.value ? counts.value[o.value] : null })));

    const years = computed(() => {
      const set = new Set((all.value || []).filter((b) => b.status === 'read').map((b) => yearOf(b.finished_at)).filter(Boolean));
      return [...set].sort((a, b) => b - a);
    });

    // Read books default to newest first; everything else to title order.
    const sortBy = computed({
      get: () => sort.value || (status.value === 'read' ? 'finished' : 'title'),
      set: (v) => { sort.value = v; },
    });

    const books = computed(() => {
      let list = all.value || [];
      if (status.value !== 'all') list = list.filter((b) => b.status === status.value);
      if (status.value === 'read' && year.value !== 'all') {
        list = list.filter((b) => String(yearOf(b.finished_at)) === String(year.value));
      }
      const term = q.value.trim().toLowerCase();
      if (term) {
        list = list.filter((b) => [b.title, b.author, b.series].some((s) => s && s.toLowerCase().includes(term)));
      }
      return sortBooks(list, sortBy.value);
    });

    watch(status, (s) => { if (s !== 'read') year.value = 'all'; });

    // Keep the URL in sync so filters survive reloads and the back button.
    watch([q, status, year, sort], () => {
      const p = new URLSearchParams();
      if (q.value) p.set('q', q.value);
      if (status.value !== 'all') p.set('status', status.value);
      if (year.value !== 'all') p.set('year', year.value);
      if (sort.value) p.set('sort', sort.value);
      const qs = p.toString();
      router.replace('/page/books' + (qs ? `?${qs}` : ''));
    });

    return { all, q, status, year, sortBy, statusOptions, years, books, SORTS };
  },
  template: `
    <div class="space-y-5">
      <div class="flex items-baseline justify-between gap-4">
        <h1 class="page-title">Books<span v-if="all" class="ml-2 text-base font-normal tabular-nums text-stone-400">{{ books.length }}</span></h1>
        <label class="relative inline-flex shrink-0 items-center gap-1 text-sm text-stone-500 dark:text-stone-400">
          {{ SORTS.find((s) => s.value === sortBy)?.label }}<Icon name="chevron-down" :size="14" />
          <select v-model="sortBy" class="absolute inset-0 cursor-pointer opacity-0" aria-label="Sort by">
            <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
      </div>

      <SearchField v-model="q" placeholder="Search title, author or series" />

      <Segmented v-model="status" :options="statusOptions" />

      <div v-if="status === 'read' && years.length" class="-mx-5 flex gap-4 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        <button type="button" class="chip" :class="year === 'all' && 'chip-active'" @click="year = 'all'">All years</button>
        <button v-for="y in years" :key="y" type="button" class="chip tabular-nums"
                :class="String(year) === String(y) && 'chip-active'" @click="year = String(y)">{{ y }}</button>
      </div>

      <Loading v-if="!all" />
      <Empty v-else-if="!books.length" text="No books found" />
      <div v-else class="list">
        <BookRow v-for="b in books" :key="b.id" :book="b" />
      </div>
    </div>`,
};
