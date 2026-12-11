// Authors and series work the same way, so one pair of pages serves both.
import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { api } from '../api.js';
import { router } from '../router.js';
import { toast } from '../store.js';
import { enc, sortBooks } from '../utils.js';

const KINDS = {
  author: {
    title: 'Authors',
    noun: 'author',
    listPage: '/page/authors',
    page: (n) => `/page/author/${enc(n)}`,
    listAPI: '/api/authors.json',
    booksAPI: (n) => `/api/books/author/${enc(n)}.json`,
    renameAPI: (n) => `/api/author/${enc(n)}.json`,
    order: (books) => sortBooks(books, 'title'),
  },
  series: {
    title: 'Series',
    noun: 'series',
    listPage: '/page/serieses',
    page: (n) => `/page/series/${enc(n)}`,
    listAPI: '/api/series.json',
    booksAPI: (n) => `/api/books/series/${enc(n)}.json`,
    renameAPI: (n) => `/api/series/${enc(n)}.json`,
    order: (books) => books, // server returns reading order
  },
};

const ORDERS = [
  { value: 'name', label: 'A–Z' },
  { value: 'count', label: 'Most books' },
];

export const GroupList = {
  props: ['kind'],
  setup(props) {
    const k = KINDS[props.kind];
    const items = ref(api.peek(k.listAPI));
    const q = ref('');
    const order = ref('name');

    onMounted(async () => {
      try {
        items.value = await api.get(k.listAPI);
      } catch (e) {
        toast(e.message, 'error');
        items.value ??= [];
      }
    });

    const shown = computed(() => {
      let list = items.value || [];
      const term = q.value.trim().toLowerCase();
      if (term) list = list.filter((i) => i.name.toLowerCase().includes(term));
      if (order.value === 'count') list = [...list].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
      return list;
    });

    return { k, items, q, order, shown, ORDERS };
  },
  template: `
    <div class="space-y-5">
      <div class="flex items-baseline justify-between">
        <LibrarySwitch :active="kind" />
        <span v-if="items" class="text-sm tabular-nums text-stone-500">{{ shown.length }}</span>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="flex-1"><SearchField v-model="q" :placeholder="'Search ' + k.title.toLowerCase()" /></div>
        <Segmented v-model="order" :options="ORDERS" />
      </div>

      <Loading v-if="!items" />
      <Empty v-else-if="!shown.length" :text="'No ' + k.title.toLowerCase() + ' found'" />
      <div v-else class="list">
        <a v-for="i in shown" :key="i.name" :href="k.page(i.name)" class="row">
          <span class="min-w-0 flex-1 truncate text-stone-900 dark:text-stone-100">{{ i.name }}</span>
          <span class="flex shrink-0 items-center gap-2 text-sm tabular-nums text-stone-400">
            {{ i.count }}<Icon name="chevron-right" :size="16" />
          </span>
        </a>
      </div>
    </div>`,
};

export const GroupBooks = {
  props: ['kind', 'name'],
  setup(props) {
    const k = KINDS[props.kind];
    const books = ref(api.peek(k.booksAPI(props.name)) && k.order(api.peek(k.booksAPI(props.name))));
    const renaming = ref(false);
    const newName = ref('');
    const saving = ref(false);
    const nameInput = ref(null);

    onMounted(async () => {
      try {
        books.value = k.order(await api.get(k.booksAPI(props.name)));
      } catch (e) {
        toast(e.message, 'error');
        books.value = [];
      }
    });

    const readCount = computed(() => (books.value || []).filter((b) => b.status === 'read').length);

    watch(renaming, async (open) => {
      if (!open) return;
      newName.value = props.name;
      await nextTick();
      nameInput.value?.select();
    });

    const rename = async () => {
      const name = newName.value.trim();
      if (!name || name === props.name) {
        renaming.value = false;
        return;
      }
      saving.value = true;
      try {
        await api.post(k.renameAPI(props.name), { name });
        renaming.value = false;
        toast('Renamed');
        router.replace(k.page(name));
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        saving.value = false;
      }
    };

    return { k, books, readCount, renaming, newName, saving, nameInput, rename };
  },
  template: `
    <div class="space-y-6">
      <div>
        <a :href="k.listPage" class="back-link"><Icon name="chevron-left" :size="16" />{{ k.title }}</a>
        <div class="flex items-start justify-between gap-4">
          <h1 class="page-title min-w-0 break-words">{{ name }}</h1>
          <button type="button" class="btn btn-ghost shrink-0" @click="renaming = true"><Icon name="pencil" :size="16" />Rename</button>
        </div>
        <p v-if="books?.length" class="mt-1 text-sm text-stone-500">
          {{ books.length }} {{ books.length === 1 ? 'book' : 'books' }} · {{ readCount }} finished
        </p>
      </div>

      <Loading v-if="!books" />
      <Empty v-else-if="!books.length" text="No books" />
      <div v-else class="list">
        <BookRow v-for="b in books" :key="b.id" :book="b" :hide="kind" />
      </div>

      <Modal :open="renaming" :title="'Rename ' + k.noun" @close="renaming = false">
        <form class="space-y-4" @submit.prevent="rename">
          <input ref="nameInput" v-model="newName" class="input" autocomplete="off">
          <p class="text-xs text-stone-500">Updates every book by this {{ k.noun }}.</p>
          <div class="flex justify-end gap-2">
            <button type="button" class="btn btn-ghost" @click="renaming = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">Rename</button>
          </div>
        </form>
      </Modal>
    </div>`,
};
