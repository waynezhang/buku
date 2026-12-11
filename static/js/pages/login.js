import { ref } from 'vue';
import { api, refreshAuth } from '../api.js';

export default {
  setup() {
    const username = ref('');
    const password = ref('');
    const busy = ref(false);
    const error = ref('');

    const submit = async () => {
      busy.value = true;
      error.value = '';
      try {
        await api.post('/api/login', { username: username.value, password: password.value });
        await refreshAuth(); // shows the page that was requested, or home
      } catch (e) {
        error.value = e.message;
      } finally {
        busy.value = false;
      }
    };

    return { username, password, busy, error, submit };
  },
  template: `
    <div class="flex min-h-screen items-center justify-center px-4">
      <form class="w-full max-w-xs space-y-6" @submit.prevent="submit">
        <div class="text-center">
          <div class="text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">buku</div>
          <p class="mt-2 text-sm text-stone-500">Sign in to your library</p>
        </div>
        <div class="space-y-3">
          <input v-model="username" class="input" placeholder="Username" autocomplete="username" autocapitalize="off" required autofocus>
          <input v-model="password" type="password" class="input" placeholder="Password" autocomplete="current-password" required>
        </div>
        <p v-if="error" class="text-center text-sm text-red-600 dark:text-red-400">{{ error }}</p>
        <button type="submit" class="btn btn-primary w-full py-2.5" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      </form>
    </div>`,
};
