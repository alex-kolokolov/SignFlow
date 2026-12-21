import {setupWorker} from 'msw/browser';
import {handlers,configureDemo,getDemoSnapshot,resetDemo,type DemoResult,type DemoScenario} from './handlers';
declare global {interface Window {signflowDemo?: {configure:(patch:{next?:DemoResult;scenario?:DemoScenario;delayMs?:number})=>void;reset:()=>void;snapshot:typeof getDemoSnapshot}}}
export const worker=setupWorker(...handlers);
export async function startDemo(){
  window.signflowDemo={configure:patch=>{configureDemo(patch);if(patch.scenario!==undefined)window.dispatchEvent(new Event('demochange'));},reset:()=>{resetDemo();window.dispatchEvent(new Event('demochange'));},snapshot:getDemoSnapshot};
  await worker.start({quiet:true,onUnhandledRequest(request,print){if(new URL(request.url).pathname.startsWith('/api/'))print.error();}});
}
