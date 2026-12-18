import { defineConfig } from 'vite'
import path from 'node:path'

export default defineConfig({
  root:'web', publicDir:'../public',
  build:{outDir:'../dist',emptyOutDir:true},
  server:{fs:{allow:['web','public','node_modules'].map(s=>path.resolve(s))}}
})
