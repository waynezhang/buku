// Reading: the book(s) in progress up front, then this year at a glance
// (finished per month, the latest few), and a quiet link to the to-read pile.
// No action buttons: tapping a book opens its page, whose bottom bar starts
// or finishes it (all actions stay in the thumb zone on phones).
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { toast } from '../store.js';
import { prettyDate, daysBetween, isoDate, today, enc } from '../utils.js';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export default {
  setup() {
    const data = ref(null);
    const finishedBooks = ref([]);
    const now = new Date();
    const year = now.getFullYear();

    onMounted(async () => {
      try {
        const [home, read] = await Promise.all([api.get('/api/home.json'), api.get('/api/books/read.json')]);
        data.value = home;
        finishedBooks.value = read
          .filter((b) => b.finished_at)
          .sort((a, b) => isoDate(b.finished_at).localeCompare(isoDate(a.finished_at)));
      } catch (e) {
        toast(e.message, 'error');
      }
    });

    const thisYear = computed(() => finishedBooks.value.filter((b) => isoDate(b.finished_at).startsWith(String(year))));
    const months = computed(() => {
      const counts = Array(12).fill(0);
      for (const b of thisYear.value) counts[Number(isoDate(b.finished_at).slice(5, 7)) - 1]++;
      return counts.map((n, i) => ({ n, label: MONTHS[i], future: i > now.getMonth(), current: i === now.getMonth() }));
    });
    const recent = computed(() => finishedBooks.value.slice(0, 5));
    const toRead = computed(() => data.value?.counts?.to_read || 0);
    const progress = (b) => {
      if (!b.started_at) return '';
      const d = daysBetween(b.started_at, today());
      return `Day ${d} · since ${prettyDate(b.started_at)}`;
    };
    return { data, year, thisYear, months, recent, toRead, progress, enc };
  },
  template: `
    <Loading v-if="!data" />
    <div v-else class="space-y-12">
      <header>
        <h1 class="page-title">Reading</h1>
      </header>

      <section class="-mt-6">
        <div v-if="data.reading_books?.length" class="space-y-6">
          <a v-for="b in data.reading_books" :key="b.id" :href="'/page/book/' + b.id"
             class="block transition-opacity active:opacity-60">
            <p class="text-2xl font-semibold leading-snug tracking-tight text-stone-900 dark:text-stone-100">{{ b.title }}</p>
            <p class="mt-1 text-stone-600 dark:text-stone-300">{{ b.author }}</p>
            <p class="mt-3 flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
              <span class="h-2 w-2 rounded-full bg-amber-500"></span>{{ progress(b) }}
            </p>
          </a>
        </div>
        <p v-else class="text-stone-500 dark:text-stone-400">Nothing in progress.</p>
      </section>

      <section>
        <a :href="'/page/journal?year=' + year" class="block transition-opacity active:opacity-60">
          <h2 class="flex items-baseline justify-between">
            <span class="eyebrow">{{ year }}</span>
            <span class="text-sm text-stone-500 dark:text-stone-400"><span class="font-medium text-stone-900 dark:text-stone-100 tabular-nums">{{ thisYear.length }}</span> finished</span>
          </h2>
          <div class="mt-3 grid grid-cols-12 items-end gap-1" aria-hidden="true">
            <div v-for="(m, i) in months" :key="i" class="flex flex-col items-center gap-1.5">
              <div class="flex min-h-16 flex-col-reverse items-center gap-1">
                <span v-for="k in m.n" :key="k" class="h-2 w-2 rounded-full bg-stone-800 dark:bg-stone-300"></span>
                <span v-if="!m.n" class="h-2 w-2 rounded-full" :class="m.future ? '' : 'bg-stone-200 dark:bg-stone-700'"></span>
              </div>
              <span class="text-[11px]" :class="m.current ? 'font-semibold text-stone-900 dark:text-stone-100' : 'text-stone-400 dark:text-stone-500'">{{ m.label }}</span>
            </div>
          </div>
        </a>
      </section>

      <section v-if="recent.length">
        <h2 class="eyebrow mb-1">Recently finished</h2>
        <div class="list">
          <BookRow v-for="b in recent" :key="b.id" :book="b" />
        </div>
      </section>

      <a v-if="toRead" href="/page/books?status=to-read" class="inline-flex min-h-11 items-center gap-1 text-sm text-stone-400 transition-opacity active:opacity-60 dark:text-stone-500">
        <span class="tabular-nums">{{ toRead }}</span> to read <Icon name="arrow-right" :size="14" />
      </a>
    </div>`,
};
