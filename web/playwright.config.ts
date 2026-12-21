import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  testMatch:'frontend.spec.ts',
  outputDir:'test-results/demo',
  fullyParallel: false,
  workers: 1,
  globalTimeout: 120_000,
  use: {baseURL:'http://127.0.0.1:5173', trace:'retain-on-failure'},
  projects: (['msedge','chrome'] as const).map(channel=>({name:channel==='msedge'?'edge':'chrome',use:{browserName:'chromium' as const,channel,launchOptions:{args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}}})),
  webServer: {command:'npm run dev -- --mode demo',url:'http://127.0.0.1:5173',reuseExistingServer:!process.env.CI},
});
