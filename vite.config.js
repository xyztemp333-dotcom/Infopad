import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'API_PORT');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true, // the address has to match APP_ORIGIN
      proxy: { '/api': `http://127.0.0.1:${env.API_PORT || 3001}` },
    },
    build: {
      // The design relies on CSS light-dark(); these are the first browsers that support it.
      cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    },
  };
});
