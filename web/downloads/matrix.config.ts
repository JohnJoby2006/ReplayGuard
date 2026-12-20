import {defineConfig,devices} from '@playwright/test'
export default defineConfig({
 testDir:'tests',
 testMatch:'**/*.spec.ts',
 reporter:[['list'],['html',{open:'never'}]],
 webServer:{command:'node server.mjs',url:'http://127.0.0.1:4173',reuseExistingServer:true},
 use:{baseURL:'http://127.0.0.1:4173',trace:'off'},
 projects:[
  {name:'Chrome',use:{...devices['Desktop Chrome'],channel:'chrome'}},
  {name:'Edge',use:{...devices['Desktop Edge'],channel:'msedge'}},
  {name:'Firefox',use:{...devices['Desktop Firefox']}},
  {name:'WebKit',use:{...devices['Desktop Safari']}},
  {name:'Pixel 7',use:{...devices['Pixel 7']}},
  {name:'iPhone 13',use:{...devices['iPhone 13']}}
 ]
})
