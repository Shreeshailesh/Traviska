import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-router-dom') || id.includes('/react/') || id.includes('/react-dom/')) {
              return 'vendor-react';
            }
            if (id.includes('axios')) return 'vendor-http';
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/sitemap.xml': {
        target: 'https://traviska-backend.onrender.com',
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/sitemap.xml': {
        target: 'https://traviska-backend.onrender.com',
        changeOrigin: true,
      },
    },
  },
})