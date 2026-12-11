// Journal: reading history by year. The bar chart picks the year; below it,
// that year's count and its finished books, newest first.
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { route, router } from '../router.js';
import { toast } from '../store.js';
import { yearOf } from '../utils.js';

export default {
  setup() {
    const books = ref(null);
    const thisYear = new Date().getFullYear();
    const year = ref(Number(route.query?.year) || thisYear);

    onMounted(async () => {
      try {
        books.value = (await api.get('/api/books.json')).filter((b) => b.status === 'read' && b.finished_at);
      } catch (e) {
        toast(e.message, 'error');
        books.value = [];
      }
    });

    const years = computed(() => {
      const counts = new Map();
      for (const b of books.value || []) {
        const y = Number(yearOf(b.finished_at));
        counts.set(y, (counts.get(y) || 0) + 1);
      }
      if (!counts.has(thisYear)) counts.set(thisYear, 0);
      const ys = [...counts.keys()].sort((a, b) => a - b);
      const all = [];
      for (let y = ys[0]; y <= ys[ys.length - 1]; y++) all.push(y); // keep empty years visible
      const max = Math.max(1, ...counts.values());
      return all.map((y) => ({
        year: y,
        count: counts.get(y) || 0,
        pct: Math.max(2, Math.round(((counts.get(y) || 0) / max) * 100)),
        label: all.length > 8 ? `'${String(y).slice(2)}` : String(y),
      }));
    });

    const list = computed(() => (books.value || [])
      .filter((b) => Number(yearOf(b.finished_at)) === year.value)
      .sort((a, b) => String(b.finished_at).localeCompare(String(a.finished_at))));

    const pick = (y) => {
      year.value = y;
      router.replace(`/page/journal?year=${y}`);
    };

    return { books, years, year, list, pick };
  },
  template: `
    <Loading v-if="!books" />
    <div v-else class="space-y-8">
      <h1 class="page-title">Journal</h1>

      <div v-if="years.length" role="tablist" aria-label="Year">
        <div class="flex h-28 items-end gap-1">
          <button v-for="y in years" :key="y.year" type="button" role="tab" :aria-selected="y.year === year"
                  :title="y.year + ': ' + y.count" class="flex h-full flex-1 items-end" @click="pick(y.year)">
            <span class="w-full rounded-sm transition-colors" :style="{ height: y.pct + '%' }"
                  :class="y.year === year ? 'bg-stone-900 dark:bg-stone-100' : 'bg-stone-300 dark:bg-stone-700'"></span>
          </button>
        </div>
        <div class="mt-2 flex gap-1">
          <button v-for="y in years" :key="y.year" type="button" class="flex-1 py-1 text-center text-[11px] tabular-nums"
                  :class="y.year === year ? 'font-semibold text-stone-900 dark:text-stone-50' : 'text-stone-400 dark:text-stone-500'"
                  @click="pick(y.year)">{{ y.label }}</button>
        </div>
      </div>

      <section>
        <h2 class="text-lg font-semibold text-stone-900 dark:text-stone-50">
          {{ year }} <span class="ml-1 text-base font-normal text-stone-500 dark:text-stone-400">{{ list.length }} finished</span>
        </h2>
        <div v-if="list.length" class="list mt-2">
          <BookRow v-for="b in list" :key="b.id" :book="b" />
        </div>
        <p v-else class="mt-2 text-sm text-stone-500 dark:text-stone-400">No books finished in {{ year }}.</p>
      </section>
    </div>`,
};
