import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import { api } from '../api.js';
import { router } from '../router.js';
import { toast, ui } from '../store.js';
import { STATUSES, statusMeta, prettyDate, isoDate, today, daysBetween, enc } from '../utils.js';

// What choosing each status does to the dates, given the current status.
function statusHint(target, b) {
  if (target === 'to-read') return b.status === 'read' ? 'Clears both dates' : 'Clears the start date';
  if (target === 'reading') return b.status === 'read' ? 'Starts again today, clears the finish date' : 'Starts today';
  return b.started_at ? 'Finishes today' : 'Starts and finishes today';
}

// Tapping the status line moves the book one step along.
const NEXT = { 'to-read': 'reading', reading: 'read' };
const NEXT_HINT = { 'to-read': 'Start reading', reading: 'Mark as finished' };
const DONE = { reading: 'Started reading', read: 'Marked as finished', 'to-read': 'Moved to To read' };

export const BookView = {
  props: ['id'],
  setup(props) {
    const book = ref(null);
    const missing = ref(false);
    const menuOpen = ref(false);
    const busy = ref(false);

    const load = async () => {
      try {
        book.value = await api.get(`/api/book/${props.id}.json`);
      } catch {
        missing.value = true;
      }
    };
    onMounted(() => { ui.hideTabBar = true; load(); });
    onUnmounted(() => { ui.hideTabBar = false; });

    const meta = computed(() => statusMeta(book.value?.status));
    const statusNote = computed(() => {
      const b = book.value;
      if (b?.status === 'reading' && b.started_at) return `since ${prettyDate(b.started_at)}`;
      if (b?.status === 'read' && b.finished_at) {
        const parts = [prettyDate(b.finished_at)];
        if (b.started_at) {
          const d = daysBetween(b.started_at, b.finished_at);
          parts.push(`${d} ${d === 1 ? 'day' : 'days'}`);
        }
        return parts.join(' · ');
      }
      return '';
    });
    const next = computed(() => NEXT[book.value?.status]);
    const nextHint = computed(() => NEXT_HINT[book.value?.status]);
    const others = computed(() => STATUSES.filter((s) => s.value !== book.value.status).map((s) => ({
      ...s, dot: statusMeta(s.value).dot, hint: statusHint(s.value, book.value),
    })));

    // Change status, with Undo that puts the previous dates back.
    const setStatus = async (status) => {
      if (busy.value || status === book.value.status) return;
      const prev = book.value;
      busy.value = true;
      try {
        await api.post(`/api/book/${props.id}/status.json`, { status });
        await load();
        menuOpen.value = false;
        toast(DONE[status], 'info', { label: 'Undo', run: () => undo(prev) });
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        busy.value = false;
      }
    };
    const undo = async (prev) => {
      try {
        await api.post(`/api/book/${prev.id}.json`, {
          title: prev.title, author: prev.author, series: prev.series, isbn: prev.isbn, comments: prev.comments,
          started_at: isoDate(prev.started_at), finished_at: isoDate(prev.finished_at),
        });
        if (String(prev.id) === String(props.id)) await load();
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    const remove = async () => {
      if (!confirm(`Delete "${book.value.title}"? This cannot be undone.`)) return;
      try {
        await api.del(`/api/book/${props.id}.json`);
        menuOpen.value = false;
        toast('Book deleted');
        router.replace('/page/books');
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    const details = computed(() => {
      const b = book.value;
      if (!b) return [];
      const rows = [
        { label: 'Started', value: prettyDate(b.started_at) || '—' },
        { label: 'Finished', value: prettyDate(b.finished_at) || '—' },
      ];
      if (b.isbn) rows.push({ label: 'ISBN', value: b.isbn, mono: true });
      rows.push({ label: 'Added', value: prettyDate(b.created_at) });
      return rows;
    });

    const back = () => router.back('/page/books');

    return { book, missing, menuOpen, busy, meta, statusNote, next, nextHint, others, setStatus, remove, details, back, enc };
  },
  template: `
    <Loading v-if="!book && !missing" />
    <Empty v-else-if="missing" text="Book not found" />
    <article v-else class="space-y-8">
      <header>
        <div class="mb-4 hidden items-center justify-between sm:flex">
          <a href="/page/books" class="back-link !mb-0" @click.prevent="back"><Icon name="chevron-left" :size="16" />Back</a>
          <button type="button" class="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-stone-200/60 hover:text-stone-900 active:bg-stone-200 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                  aria-label="More actions (desktop)" aria-haspopup="dialog" @click="menuOpen = true">
            <Icon name="more" :size="24" class="[stroke-width:3]" />
          </button>
        </div>
        <h1 class="text-2xl font-semibold leading-tight tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">{{ book.title }}</h1>
        <p v-if="book.author || book.series" class="mt-2 text-lg text-stone-600 dark:text-stone-400">
          <a v-if="book.author" :href="'/page/author/' + enc(book.author)" class="link">{{ book.author }}</a>
          <span v-if="book.author && book.series" class="mx-2 text-stone-300 dark:text-stone-600">·</span>
          <a v-if="book.series" :href="'/page/series/' + enc(book.series)" class="link">{{ book.series }}</a>
        </p>

        <!-- The status line is the control: a tap moves the book one step on. -->
        <component :is="next ? 'button' : 'div'" :type="next ? 'button' : null" :disabled="next ? busy : null"
                   data-status-line @click="next && setStatus(next)"
                   class="group -mx-2 mt-5 hidden rounded-lg px-2 py-1.5 text-left sm:block"
                   :class="next && 'transition-colors hover:bg-stone-200/50 active:bg-stone-200/80 disabled:opacity-60 dark:hover:bg-stone-800/60 dark:active:bg-stone-800'">
          <span class="flex items-center gap-2">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="meta.dot"></span>
            <span class="font-medium text-stone-900 dark:text-stone-100">{{ meta.label }}</span>
            <span v-if="statusNote" class="text-stone-500 dark:text-stone-400">· {{ statusNote }}</span>
          </span>
          <span v-if="next" class="mt-1 flex items-center gap-1 pl-[1.125rem] text-sm text-stone-400 dark:text-stone-500">
            {{ nextHint }}<Icon name="arrow-right" :size="14" class="transition-transform group-hover:translate-x-0.5" />
          </span>
        </component>
      </header>

      <dl class="list">
        <div v-for="d in details" :key="d.label" class="flex justify-between gap-4 py-3 text-sm">
          <dt class="text-stone-500 dark:text-stone-400">{{ d.label }}</dt>
          <dd class="text-right text-stone-900 dark:text-stone-100" :class="d.mono && 'font-mono'">{{ d.value }}</dd>
        </div>
      </dl>

      <section v-if="book.comments">
        <h2 class="eyebrow mb-3">Notes</h2>
        <p class="whitespace-pre-line leading-relaxed text-stone-800 dark:text-stone-200">{{ book.comments }}</p>
      </section>

      <!-- Phones: every control sits in the thumb zone, in place of the tab bar. -->
      <div class="h-20 sm:hidden"></div>
      <nav class="fixed inset-x-0 bottom-0 z-30 bg-stone-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:bg-stone-950/95 sm:hidden">
        <div class="flex h-[4.5rem] items-stretch gap-1 px-2">
          <button type="button" class="flex w-12 shrink-0 items-center justify-center rounded-xl text-stone-700 active:bg-stone-200/80 dark:text-stone-300 dark:active:bg-stone-800"
                  aria-label="Back" @click="back">
            <Icon name="chevron-left" :size="26" />
          </button>
          <component :is="next ? 'button' : 'div'" :type="next ? 'button' : null" :disabled="next ? busy : null"
                     data-status-bar @click="next && setStatus(next)"
                     class="my-2 flex min-w-0 flex-1 flex-col justify-center rounded-xl px-3 text-left"
                     :class="next && 'bg-stone-200/60 active:bg-stone-300/70 disabled:opacity-60 dark:bg-stone-800/70 dark:active:bg-stone-700'">
            <span class="flex min-w-0 items-center gap-2">
              <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="meta.dot"></span>
              <span class="shrink-0 font-medium text-stone-900 dark:text-stone-100">{{ meta.label }}</span>
              <span v-if="statusNote" class="truncate text-sm text-stone-500 dark:text-stone-400">· {{ statusNote }}</span>
            </span>
            <span v-if="next" class="mt-0.5 flex items-center gap-1 pl-[1.125rem] text-xs text-stone-500 dark:text-stone-400">
              {{ nextHint }}<Icon name="arrow-right" :size="12" />
            </span>
          </component>
          <button type="button" class="flex w-12 shrink-0 items-center justify-center rounded-xl text-stone-700 active:bg-stone-200/80 dark:text-stone-300 dark:active:bg-stone-800"
                  aria-label="More actions" aria-haspopup="dialog" @click="menuOpen = true">
            <Icon name="more" :size="26" class="[stroke-width:3]" />
          </button>
        </div>
      </nav>

      <Modal :open="menuOpen" :title="book.title" @close="menuOpen = false">
        <div class="-mx-5 -mb-3">
          <a :href="'/page/book/' + book.id + '/edit'" class="flex min-h-14 items-center gap-4 px-5 py-3 transition-colors hover:bg-stone-50 active:bg-stone-100 dark:hover:bg-stone-800/50 dark:active:bg-stone-800"
             @click="menuOpen = false">
            <Icon name="pencil" :size="18" class="shrink-0 text-stone-500" />
            <span class="font-medium text-stone-900 dark:text-stone-100">Edit details</span>
          </a>

          <p class="px-5 pb-1 pt-4 text-sm text-stone-400 dark:text-stone-500">Move to</p>
          <button v-for="o in others" :key="o.value" type="button" :disabled="busy" @click="setStatus(o.value)"
                  class="flex min-h-14 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-stone-50 active:bg-stone-100 disabled:opacity-60 dark:hover:bg-stone-800/50 dark:active:bg-stone-800">
            <span class="flex w-[18px] shrink-0 justify-center"><span class="h-2.5 w-2.5 rounded-full" :class="o.dot"></span></span>
            <span class="min-w-0 flex-1">
              <span class="block font-medium text-stone-900 dark:text-stone-100">{{ o.label }}</span>
              <span class="block text-sm text-stone-500 dark:text-stone-400">{{ o.hint }}</span>
            </span>
          </button>

          <div class="mt-2 border-t border-stone-200/80 dark:border-stone-800">
            <button type="button" class="flex min-h-14 w-full items-center gap-4 px-5 py-3 text-left text-red-600 transition-colors hover:bg-red-50 active:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/40"
                    @click="remove">
              <Icon name="trash" :size="18" class="shrink-0" />
              <span class="font-medium">Delete book</span>
            </button>
          </div>
        </div>
      </Modal>
    </article>`,
};

export const BookEdit = {
  props: ['id'],
  setup(props) {
    const form = reactive({
      title: '', author: '', series: '', isbn: '', started_at: '', finished_at: '', comments: '',
    });
    const loading = ref(!!props.id);
    const missing = ref(false);
    const saving = ref(false);
    const authors = ref([]);
    const series = ref([]);
    const searching = ref(false);
    const results = ref([]);
    const lastQuery = ref('');

    onMounted(async () => {
      if (props.id) {
        try {
          const b = await api.get(`/api/book/${props.id}.json`);
          Object.assign(form, {
            title: b.title, author: b.author, series: b.series, isbn: b.isbn, comments: b.comments,
            started_at: isoDate(b.started_at), finished_at: isoDate(b.finished_at),
          });
        } catch {
          missing.value = true;
        } finally {
          loading.value = false;
        }
      }
      try {
        const [a, s] = await Promise.all([api.get('/api/authors.json'), api.get('/api/series.json')]);
        authors.value = a.map((x) => x.name);
        series.value = s.map((x) => x.name);
      } catch { /* suggestions are optional */ }
    });

    // The server derives status from the dates, so the status control just
    // fills in or clears dates.
    const status = computed(() => (form.finished_at ? 'read' : form.started_at ? 'reading' : 'to-read'));
    const setStatus = (s) => {
      if (s === 'to-read') {
        form.started_at = '';
        form.finished_at = '';
      } else if (s === 'reading') {
        form.started_at ||= today();
        form.finished_at = '';
      } else {
        form.started_at ||= today();
        form.finished_at ||= today();
      }
    };

    const save = async () => {
      if (form.started_at && form.finished_at && form.started_at > form.finished_at) {
        toast('Finished date is before the start date', 'error');
        return;
      }
      saving.value = true;
      try {
        const url = props.id ? `/api/book/${props.id}.json` : '/api/book.json';
        const saved = await api.post(url, { ...form });
        toast('Saved');
        if (props.id) {
          // Return to the book page we came from, so Back doesn't revisit it.
          router.back(`/page/book/${props.id}`);
        } else {
          router.replace(`/page/book/${saved.id}`);
        }
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        saving.value = false;
      }
    };

    const cancel = () => router.back(props.id ? `/page/book/${props.id}` : '/page/books');

    const remove = async () => {
      if (!confirm(`Delete “${form.title}”? This cannot be undone.`)) return;
      try {
        await api.del(`/api/book/${props.id}.json`);
        toast('Book deleted');
        router.replace('/page/books');
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    const lookup = async () => {
      const parts = [`intitle:"${form.title.trim()}"`];
      if (form.author.trim()) parts.push(`inauthor:"${form.author.trim()}"`);
      lastQuery.value = parts.join(' ');
      searching.value = true;
      try {
        results.value = await api.get(`/api/google_book_search.json?query=${encodeURIComponent(lastQuery.value)}`);
        if (!results.value.length) toast('Nothing found on Google Books');
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        searching.value = false;
      }
    };

    const pick = (r) => {
      form.title = r.title || form.title;
      form.author = r.author || form.author;
      form.isbn = r.isbn || form.isbn;
      results.value = [];
    };

    return {
      form, loading, missing, saving, authors, series, status, setStatus, save, cancel, remove,
      searching, results, lastQuery, lookup, pick, STATUSES,
    };
  },
  template: `
    <Loading v-if="loading" />
    <Empty v-else-if="missing" text="Book not found" />
    <form v-else class="space-y-6" @submit.prevent="save">
      <h1 class="page-title">{{ id ? 'Edit book' : 'New book' }}</h1>

      <div class="space-y-5">
        <div>
          <label class="label" for="f-title">Title</label>
          <div class="flex gap-2">
            <input id="f-title" v-model="form.title" class="input" required autocomplete="off">
            <button type="button" class="btn btn-secondary shrink-0" :disabled="searching || !form.title.trim()"
                    title="Look up on Google Books" @click="lookup">
              <Icon name="search" :size="16" /><span class="hidden sm:inline">{{ searching ? 'Searching…' : 'Look up' }}</span>
            </button>
          </div>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
          <div>
            <label class="label" for="f-author">Author</label>
            <SuggestInput id="f-author" v-model="form.author" :options="authors" />
          </div>
          <div>
            <label class="label" for="f-series">Series</label>
            <SuggestInput id="f-series" v-model="form.series" :options="series" />
          </div>
        </div>

        <div>
          <span class="label">Status</span>
          <Segmented :modelValue="status" :options="STATUSES" @update:modelValue="setStatus" />
        </div>

        <div class="grid grid-cols-2 gap-3 sm:gap-5">
          <div class="min-w-0">
            <label class="label" for="f-started">Started</label>
            <input id="f-started" v-model="form.started_at" type="date" class="input">
          </div>
          <div class="min-w-0">
            <label class="label" for="f-finished">Finished</label>
            <input id="f-finished" v-model="form.finished_at" type="date" class="input" :min="form.started_at || null">
          </div>
        </div>

        <div>
          <label class="label" for="f-isbn">ISBN</label>
          <input id="f-isbn" v-model="form.isbn" class="input font-mono" autocomplete="off">
        </div>

        <div>
          <label class="label" for="f-notes">Notes</label>
          <textarea id="f-notes" v-model="form.comments" rows="5" class="input resize-y"></textarea>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button v-if="id" type="button" class="btn btn-danger -ml-2 px-2" @click="remove"><Icon name="trash" :size="16" />Delete</button>
        <button type="button" class="btn btn-ghost ml-auto" @click="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
      </div>


      <Modal :open="results.length > 0" title="Google Books" @close="results = []">
        <p class="mb-3 truncate text-xs text-stone-500">{{ lastQuery }}</p>
        <div class="list -mx-5 border-y border-stone-200 dark:border-stone-800">
          <button v-for="r in results" :key="r.id" type="button" @click="pick(r)"
                  class="block w-full px-5 py-3 text-left transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50">
            <div class="font-medium text-stone-900 dark:text-stone-100">{{ r.title }}</div>
            <div v-if="r.author" class="text-sm text-stone-500">{{ r.author }}</div>
            <div v-if="r.isbn" class="font-mono text-xs text-stone-400">{{ r.isbn }}</div>
          </button>
        </div>
      </Modal>
    </form>`,
};
