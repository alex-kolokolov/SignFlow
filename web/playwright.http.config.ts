import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./e2e',
  testMatch:'http-api.spec.ts',
  outputDir:'test-results/http',
  fullyParallel:false,
  workers:1,
  globalTimeout:180_000,
  use:{baseURL:'http://127.0.0.1:5174',trace:'retain-on-failure'},
  projects:(['msedge','chrome'] as const).map(channel=>({
    name:channel==='msedge'?'edge':'chrome',
    use:{browserName:'chromium' as const,channel,launchOptions:{args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}},
  })),
  webServer:[
    {command:'node e2e/support/contract-server.mjs',url:'http://127.0.0.1:5181/health',reuseExistingServer:false},
    {command:'npm run build && npm run preview -- --port 5174',url:'http://127.0.0.1:5174',reuseExistingServer:false,env:{API_PROXY_TARGET:'http://127.0.0.1:5181',VITE_API_MOCKING:'false'}},
  ],
});
