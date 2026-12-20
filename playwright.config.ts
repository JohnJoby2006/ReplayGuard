import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'tests',
  testMatch:'**/*.spec.ts',
  use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',trace:'off'},
  webServer:{command:'node server.mjs',url:'http://127.0.0.1:4173',reuseExistingServer:true},
})
