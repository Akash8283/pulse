import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Listen on 127.0.0.1 as well as localhost, so two users can be tested side by side
  // (each origin keeps its own sign-in)
  server: { host: true },
});
