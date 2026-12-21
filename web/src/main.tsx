import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

async function start(){
  if(import.meta.env.DEV && import.meta.env.VITE_API_MOCKING==='true'){
    const {startDemo}=await import('./mocks/browser');
    await startDemo();
  }
  ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
}
void start().catch(()=>{const root=document.getElementById('root')!;root.setAttribute('role','alert');root.textContent='Не удалось запустить демонстрационный режим. Обновите страницу и проверьте настройки.';});
