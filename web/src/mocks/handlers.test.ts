// @vitest-environment node
import {setupServer} from 'msw/node';
import {beforeAll,afterAll,beforeEach,describe,it,expect} from 'vitest';
import {handlers,resetDemo,configureDemo} from './handlers';
import type {Progress} from '../api/types';
const server=setupServer(...handlers);
const origin='http://localhost';
beforeAll(()=>server.listen({onUnhandledRequest:'error'}));afterAll(()=>server.close());beforeEach(()=>{resetDemo();configureDemo({delayMs:0});});
async function signIn(){let token=(await(await fetch(`${origin}/api/auth/csrf`)).json()).token;await fetch(`${origin}/api/auth/register`,{method:'POST',headers:{'Content-Type':'application/json','X-XSRF-TOKEN':token},body:JSON.stringify({email:'learner@example.test',password:'12345678'})});token=(await(await fetch(`${origin}/api/auth/csrf`)).json()).token;return token;}
describe('public contract fixtures',()=>{
  it('rejects private data without a session',async()=>{expect((await fetch(`${origin}/api/progress`)).status).toBe(401);});
  it('requires CSRF on a mutation',async()=>{await signIn();expect((await fetch(`${origin}/api/auth/logout`,{method:'POST'})).status).toBe(403);});
  it('records graded attempts but never retry',async()=>{
    const token=await signIn();const form=()=>{const data=new FormData();data.set('letterCode','А');data.set('image',new File([new Uint8Array([0xff,0xd8,0xff,0xd9])],'frame.jpg',{type:'image/jpeg'}));return data;};
    const submit=()=>fetch(`${origin}/api/attempts`,{method:'POST',headers:{'X-XSRF-TOKEN':token},body:form()});
    expect((await(await submit()).json()).status).toBe('correct');configureDemo({next:'no_hand'});expect((await(await submit()).json()).status).toBe('retry');
    const progress=await(await fetch(`${origin}/api/progress`)).json() as Progress;
    expect(progress.totalAttempts).toBe(1);expect(progress.correctAttempts).toBe(1);expect(progress.byLetter).toHaveLength(24);expect(progress.recentAttempts).toHaveLength(1);
  });
});
