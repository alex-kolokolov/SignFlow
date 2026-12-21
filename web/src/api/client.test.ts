// @vitest-environment node
import {describe,it,expect,afterEach,vi} from 'vitest';
import {api,ApiError,clearCsrf,csrf} from './client';
afterEach(()=>{clearCsrf();vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('API client transport',()=>{
  it.each([200,204])('rejects an empty example with status %i',async status=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(null,{status})));
    await expect(api.example('А')).rejects.toMatchObject({code:'INVALID_RESPONSE'});
  });
  it('does not send a mutation with a malformed CSRF token',async()=>{const fetch=vi.fn().mockResolvedValue(Response.json({token:null}));vi.stubGlobal('fetch',fetch);await expect(api.login('learner@example.test','practice-only')).rejects.toMatchObject({code:'INVALID_RESPONSE'});expect(fetch).toHaveBeenCalledTimes(1);});
  it('sends one multipart request with CSRF and no explicit content type',async()=>{
    const fetch=vi.fn().mockResolvedValueOnce(Response.json({token:'fresh'})).mockResolvedValueOnce(Response.json({status:'retry',targetLetter:'А',reason:'no_hand',message:'Повторите'}));vi.stubGlobal('fetch',fetch);
    await api.attempt('А',new Blob(['jpeg'],{type:'image/jpeg'}));
    expect(fetch).toHaveBeenCalledTimes(2);const [url,options]=fetch.mock.calls[1];expect(url).toBe('/api/attempts');expect(options.headers.get('X-XSRF-TOKEN')).toBe('fresh');expect(options.headers.has('Content-Type')).toBe(false);expect(options.body.get('letterCode')).toBe('А');expect(options.credentials).toBe('same-origin');
  });
  it('handles 204 and refreshes CSRF after logout',async()=>{const fetch=vi.fn().mockResolvedValueOnce(Response.json({token:'old'})).mockResolvedValueOnce(new Response(null,{status:204})).mockResolvedValueOnce(Response.json({token:'new'}));vi.stubGlobal('fetch',fetch);await expect(api.logout()).resolves.toBeUndefined();expect(fetch).toHaveBeenCalledTimes(3);});
  it('never retries a failing mutation',async()=>{const fetch=vi.fn().mockResolvedValueOnce(Response.json({token:'fresh'})).mockResolvedValueOnce(Response.json({code:'ML_UNAVAILABLE',message:'Пока недоступно'},{status:503}));vi.stubGlobal('fetch',fetch);await expect(api.attempt('А',new Blob(['frame']))).rejects.toMatchObject({status:503,code:'ML_UNAVAILABLE'});expect(fetch).toHaveBeenCalledTimes(2);});
  it('distinguishes unavailable server from an expired session',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('offline')));await expect(api.me()).rejects.toMatchObject({code:'NETWORK_ERROR',status:0});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({message:'Войдите'},{status:401})));await expect(api.me()).rejects.toBeInstanceOf(ApiError);});
  it('preserves cancellation without turning it into a network error',async()=>{const controller=new AbortController();const reason=new DOMException('cancelled','AbortError');controller.abort(reason);vi.stubGlobal('fetch',vi.fn().mockRejectedValue(reason));await expect(api.me(controller.signal)).rejects.toBe(reason);});
  it('does not read private progress from the browser cache',async()=>{
    const fetch=vi.fn().mockResolvedValue(Response.json({id:'user',email:'learner@example.test'}));
    vi.stubGlobal('fetch',fetch);
    await api.me();
    expect(fetch.mock.calls[0][1]).toMatchObject({cache:'no-store',credentials:'same-origin'});
  });
  it('reports invalid JSON separately from a network failure',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('<html>upstream error</html>',{headers:{'Content-Type':'text/html'}})));
    await expect(api.me()).rejects.toMatchObject({code:'INVALID_RESPONSE',status:502});
  });
  it('loads a fresh token after CSRF rejection without repeating the failed POST',async()=>{
    const fetch=vi.fn()
      .mockResolvedValueOnce(Response.json({token:'old'}))
      .mockResolvedValueOnce(Response.json({code:'CSRF_INVALID',message:'Повторите'},{status:403}))
      .mockResolvedValueOnce(Response.json({token:'fresh'}))
      .mockResolvedValueOnce(Response.json({status:'retry',targetLetter:'А',reason:'no_hand',message:'Повторите'}));
    vi.stubGlobal('fetch',fetch);
    await expect(api.attempt('А',new Blob(['frame']))).rejects.toMatchObject({status:403});
    expect(fetch).toHaveBeenCalledTimes(2);
    await api.attempt('А',new Blob(['frame']));
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls[3][1].headers.get('X-XSRF-TOKEN')).toBe('fresh');
  });
  it('never overwrites a new session token with an old pending response',async()=>{
    let resolve!:(response:Response)=>void;
    const fetch=vi.fn().mockImplementationOnce(()=>new Promise<Response>(done=>{resolve=done;}))
      .mockResolvedValueOnce(Response.json({token:'new-session'}));
    vi.stubGlobal('fetch',fetch);
    const old=csrf();
    const rejected=expect(old).rejects.toMatchObject({code:'CSRF_INVALID'});
    clearCsrf();
    expect(await csrf()).toBe('new-session');
    resolve(Response.json({token:'old-session'}));
    await rejected;
    expect(await csrf()).toBe('new-session');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
