import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { toast } from '../store.js';
import { statusMeta } from '../utils.js';

export default {
  setup() {
    const data = ref(null);
    const year = new Date().getFullYear();

    onMounted(async () => {
      try {
        data.value = await api.get('/api/home.json');
      } catch (e) {
        toast(e.message, 'error');
      }
    });

    const thisYear = computed(() => data.value?.current_year_record?.count || 0);

    const stats = computed(() => {
      const c = data.value?.counts || {};
      return [
        { label: 'Finished', value: c.finished || 0, href: '/page/books?status=read', dot: statusMeta('read').dot },
        { label: 'Reading', value: c.reading || 0, href: '/page/books?status=reading', dot: statusMeta('reading').dot },
        { label: 'To read', value: c.to_read || 0, href: '/page/books?status=to-read', dot: statusMeta('to-read').dot },
      ];
    });

    const years = computed(() => {
      const records = (data.value?.year_records || [])
        .filter((r) => r.year > 0)
        .sort((a, b) => a.year - b.year);
      const max = Math.max(1, ...records.map((r) => r.count));
      const short = records.length > 8;
      return records.map((r) => ({
        ...r,
        pct: Math.max(2, Math.round((r.count / max) * 100)),
        label: short ? `'${String(r.year).slice(2)}` : String(r.year),
      }));
    });

    return { data, year, thisYear, stats, years };
  },
  template: `
    <Loading v-if="!data" />
    <div v-else class="space-y-12">
      <section>
        <p class="eyebrow">{{ year }}</p>
        <h1 class="mt-2 text-3xl font-semibold leading-tight tracking-tight text-stone-900 dark:text-stone-50 sm:text-4xl">
          <a :href="'/page/books?status=read&year=' + year" class="decoration-stone-300 decoration-1 underline-offset-8 hover:underline dark:decoration-stone-600">{{ thisYear }} {{ thisYear === 1 ? 'book' : 'books' }}</a>
          read this year
        </h1>
        <div class="mt-6 flex gap-10">
          <a v-for="s in stats" :key="s.label" :href="s.href" class="transition-opacity active:opacity-60 sm:hover:opacity-70">
            <div class="text-2xl tabular-nums text-stone-900 dark:text-stone-50">{{ s.value }}</div>
            <div class="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
              <span class="h-1.5 w-1.5 rounded-full" :class="s.dot"></span>{{ s.label }}
            </div>
          </a>
        </div>
      </section>

      <section v-if="data.reading_books?.length">
        <h2 class="eyebrow mb-3">Currently reading</h2>
        <div class="list">
          <BookRow v-for="b in data.reading_books" :key="b.id" :book="b" />
        </div>
      </section>

      <section v-if="years.length">
        <h2 class="eyebrow mb-3">Books per year</h2>
        <div class="pt-6">
          <div class="flex h-40 items-end gap-1.5">
            <a v-for="y in years" :key="y.year" :href="'/page/books?status=read&year=' + y.year"
               :title="y.year + ': ' + y.count + ' books'"
               class="group relative flex h-full flex-1 items-end">
              <span class="absolute inset-x-0 -top-5 text-center text-[11px] tabular-nums text-stone-500 opacity-0 transition-opacity group-hover:opacity-100">{{ y.count }}</span>
              <span class="w-full rounded-sm transition-colors"
                    :class="y.year === year ? 'bg-amber-500' : 'bg-stone-300 group-hover:bg-stone-500 dark:bg-stone-700 dark:group-hover:bg-stone-500'"
                    :style="{ height: y.pct + '%' }"></span>
            </a>
          </div>
          <div class="mt-2 flex gap-1.5">
            <span v-for="y in years" :key="y.year" class="flex-1 text-center text-[11px] tabular-nums text-stone-400">{{ y.label }}</span>
          </div>
        </div>
      </section>
    </div>`,
};
