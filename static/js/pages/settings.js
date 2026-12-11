import { ref, reactive, watch } from 'vue';
import { api } from '../api.js';
import { router } from '../router.js';
import { auth, toast } from '../store.js';

export const Settings = {
  setup() {
    const logout = async () => {
      try { await api.post('/api/logout'); } catch { /* signed out either way */ }
      auth.authenticated = false;
      router.replace('/page/login');
    };

    const deleteAll = async () => {
      if (prompt('This permanently deletes every book. Type DELETE to confirm.') !== 'DELETE') return;
      try {
        await api.post('/api/delete_all.json');
        toast('All books deleted');
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    return { auth, logout, deleteAll };
  },
  template: `
    <div class="space-y-10">
      <h1 class="page-title">Settings</h1>

      <section class="space-y-3">
        <h2 class="eyebrow">Data</h2>
        <div class="list">
          <div class="flex items-center justify-between gap-4 py-4">
            <div>
              <div class="font-medium text-stone-900 dark:text-stone-100">Import</div>
              <p class="text-sm text-stone-500">Add books from a CSV file.</p>
            </div>
            <a href="/page/admin/import" class="btn btn-secondary"><Icon name="upload" :size="16" />Import</a>
          </div>
          <div class="flex items-center justify-between gap-4 py-4">
            <div>
              <div class="font-medium text-stone-900 dark:text-stone-100">Export</div>
              <p class="text-sm text-stone-500">Download every book as CSV.</p>
            </div>
            <a href="/api/export" download class="btn btn-secondary"><Icon name="download" :size="16" />Export</a>
          </div>
        </div>
      </section>

      <section v-if="!auth.disabled" class="space-y-3">
        <h2 class="eyebrow">Account</h2>
        <div class="flex items-center justify-between gap-4">
          <div class="text-sm text-stone-600 dark:text-stone-400">
            Signed in as <span class="font-medium text-stone-900 dark:text-stone-100">{{ auth.username }}</span>
          </div>
          <button type="button" class="btn btn-secondary" @click="logout"><Icon name="logout" :size="16" />Sign out</button>
        </div>
      </section>

      <section class="space-y-3">
        <h2 class="eyebrow !text-red-600 dark:!text-red-400">Danger zone</h2>
        <div class="flex items-center justify-between gap-4">
          <div>
            <div class="font-medium text-stone-900 dark:text-stone-100">Delete all books</div>
            <p class="text-sm text-stone-500">Export first if you want a backup.</p>
          </div>
          <button type="button" class="btn btn-danger -mr-3 shrink-0" @click="deleteAll">Delete all</button>
        </div>
      </section>
    </div>`,
};

const DELIMITERS = [
  { value: ',', label: 'Comma' },
  { value: ';', label: 'Semicolon' },
  { value: '\t', label: 'Tab' },
];

export const Import = {
  setup() {
    const file = ref(null);
    const delimiter = ref(',');
    const columns = ref(null);
    const fields = ref([]);
    const mapping = reactive({});
    const busy = ref(false);
    const result = ref(null);

    const form = () => {
      const fd = new FormData();
      fd.append('file', file.value);
      fd.append('delimiter', delimiter.value);
      return fd;
    };

    // Read the header row and pre-select columns whose names match a field.
    const readColumns = async () => {
      columns.value = null;
      if (!file.value) return;
      try {
        const r = await api.post('/api/import/read_columns', form());
        fields.value = r.presets;
        for (const f of r.presets) {
          mapping[f] = r.columns.find((c) => c.trim().toLowerCase() === f.toLowerCase()) ?? '-';
        }
        columns.value = r.columns;
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    const onFile = (e) => {
      file.value = e.target.files[0] || null;
      readColumns();
    };
    watch(delimiter, readColumns);

    const run = async () => {
      if (mapping.Title === '-') {
        toast('Choose which column holds the title', 'error');
        return;
      }
      const fd = form();
      for (const f of fields.value) fd.append(f, mapping[f]);
      busy.value = true;
      try {
        result.value = await api.post('/api/import', fd);
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        busy.value = false;
      }
    };

    const reset = () => {
      file.value = null;
      columns.value = null;
      result.value = null;
    };

    return { file, delimiter, columns, fields, mapping, busy, result, onFile, run, reset, DELIMITERS };
  },
  template: `
    <div class="space-y-6">
      <div>
        <a href="/page/admin" class="back-link"><Icon name="chevron-left" :size="16" />Settings</a>
        <h1 class="page-title">Import CSV</h1>
      </div>

      <div v-if="result" class="space-y-4">
        <p class="text-stone-800 dark:text-stone-200">
          Imported <span class="font-medium">{{ result.succeeded }}</span> of {{ result.total }} rows.
          <span v-if="result.failed" class="text-stone-500">{{ result.failed }} skipped (missing title or invalid dates).</span>
        </p>
        <div class="flex gap-2">
          <a href="/page/books" class="btn btn-primary">View books</a>
          <button type="button" class="btn btn-ghost" @click="reset">Import another file</button>
        </div>
      </div>

      <template v-else>
        <div class="space-y-5">
          <div>
            <label class="label" for="f-file">File</label>
            <input id="f-file" type="file" accept=".csv,text/csv" @change="onFile"
                   class="block w-full text-sm text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-200 file:px-3 file:py-2 file:text-sm file:font-medium file:text-stone-800 hover:file:bg-stone-300 dark:text-stone-400 dark:file:bg-stone-800 dark:file:text-stone-200">
          </div>
          <div>
            <span class="label">Delimiter</span>
            <Segmented v-model="delimiter" :options="DELIMITERS" />
          </div>
        </div>

        <div v-if="columns" class="space-y-5">
          <div>
            <h2 class="font-medium text-stone-900 dark:text-stone-100">Match columns</h2>
            <p class="mt-1 text-sm text-stone-500">Dates must be YYYY-MM-DD or RFC 3339.</p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <label v-for="f in fields" :key="f" class="block">
              <span class="label">{{ f }}</span>
              <select v-model="mapping[f]" class="input">
                <option v-for="c in columns" :key="c" :value="c">{{ c === '-' ? '— Skip —' : c }}</option>
              </select>
            </label>
          </div>
          <div class="flex justify-end">
            <button type="button" class="btn btn-primary" :disabled="busy" @click="run">{{ busy ? 'Importing…' : 'Import' }}</button>
          </div>
        </div>
      </template>
    </div>`,
};
