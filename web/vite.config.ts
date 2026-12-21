import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import {loadEnv} from 'vite';

export default defineConfig(({mode})=>{
  const target=process.env.API_PROXY_TARGET||loadEnv(mode,process.cwd(),'API_').API_PROXY_TARGET||'http://127.0.0.1:8080';
  const proxy={'/api':{target,changeOrigin:true}};
  return {
    plugins:[react()],
    server:{port:5173,strictPort:true,proxy},
    preview:{port:4173,strictPort:true,proxy},
    test:{environment:'jsdom',setupFiles:['./src/test/setup.ts'],include:['src/**/*.test.{ts,tsx}'],restoreMocks:true},
  };
});
