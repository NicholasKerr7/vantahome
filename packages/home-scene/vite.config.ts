import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const siteLayout = fileURLToPath(new URL('./src/site-layout.json', import.meta.url));
const layoutUrl = 'models/site-layout.json';

/** Serve and export the existing model metadata URL from the renderer’s only layout file. */
function webSiteLayout(): Plugin {
  return {
    name: 'site-layout',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        if (request.url?.split('?', 1)[0] !== `/${layoutUrl}`) return next();
        response.setHeader('Content-Type', 'application/json');
        response.end(readFileSync(siteLayout));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: layoutUrl, source: readFileSync(siteLayout) });
    },
  };
}

/** Build a normal web site or a self-contained native WebView runtime. */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), mode !== 'native' && webSiteLayout()],
  define: mode === 'native' ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {},
  publicDir: mode === 'native' ? false : 'public',
  build: mode === 'native' ? {
    outDir: 'dist-native',
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    lib: {
      entry: fileURLToPath(new URL('./src/main.tsx', import.meta.url)),
      name: 'VantaHomeScene',
      formats: ['iife'],
      fileName: () => 'scene.js',
      cssFileName: 'scene',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  } : {
    rollupOptions: {
      output: { manualChunks: { three: ['three', '@react-three/fiber', '@react-three/drei'] } },
    },
  },
}));
