import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // three, React and GSAP change far less often than the app, so a deploy only re-downloads the app chunk.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'vendor', test: /node_modules[\\/](three|react|react-dom|scheduler|gsap)[\\/]/ }] } } } },
  server: {
    host: true,
    port: Number(process.env.PORT) || 5190, // the preview runner assigns PORT
    proxy: { '/socket.io': { target: 'http://localhost:4351', ws: true }, '/auth/club': 'http://localhost:4351' },
  },
});
