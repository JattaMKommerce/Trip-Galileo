import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Samreen M D's digital visiting card, served at https://tripgalileo.com/samreen/
// `npm run build` here writes the finished page into ../public/samreen/, which the main
// site's build copies to dist/ and the deploy uploads with everything else.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../public/samreen',
    emptyOutDir: true,
    // not "assets": the deploy's first upload skips every folder named assets/ (it is meant for
    // the main site's own build folder), so the card's files would never reach the server.
    assetsDir: 'static',
  },
})
