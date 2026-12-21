import type {User,Letter,LetterCode,AttemptResult,Progress} from './types';
import {userResponse,lettersResponse,attemptResponse,progressResponse,csrfResponse} from './validation';
import {ApiError} from './errors';
export {ApiError} from './errors';

let csrfToken:string|undefined;
let csrfRequest:Promise<string>|undefined;
let csrfVersion=0;
export function clearCsrf(){csrfVersion++;csrfToken=undefined;csrfRequest=undefined;}
function sessionExpired(){if(typeof window!=='undefined')window.dispatchEvent(new Event('session-expired'));}
export async function csrf(signal?:AbortSignal):Promise<string>{
  if(csrfToken)return csrfToken;
  const version=csrfVersion;
  const load=()=>request<unknown>('/auth/csrf',{signal}).then(csrfResponse).then(data=>{
    // A token loaded before a session change must not replace its new token.
    if(version!==csrfVersion)throw new ApiError(403,'CSRF_INVALID','Сессия изменилась. Повторите действие.');
    csrfToken=data.token;return data.token;
  });
  if(signal)return load();
  csrfRequest??=load().finally(()=>{if(version===csrfVersion)csrfRequest=undefined;});
  return csrfRequest;
}
async function request<T>(path:string,options:RequestInit={},binary=false):Promise<T>{
  const timeout=AbortSignal.timeout(15_000);
  const signal=options.signal?AbortSignal.any([options.signal,timeout]):timeout;
  const headers=new Headers(options.headers);
  try {
    if(options.method==='POST')headers.set('X-XSRF-TOKEN',await csrf(signal));
    const response=await fetch(`/api${path}`,{cache:'no-store',...options,headers,signal,credentials:'same-origin'});
    if(!response.ok){
      const body=await response.json().catch(()=>null) as {code?:unknown;message?:unknown}|null;
      if(response.status===401)sessionExpired();
      if(response.status===403&&body?.code==='CSRF_INVALID')clearCsrf();
      throw new ApiError(response.status,typeof body?.code==='string'?body.code:'HTTP_ERROR',typeof body?.message==='string'?body.message:'Не удалось выполнить запрос. Попробуйте ещё раз.');
    }
    if(binary){
      const image=await response.blob();
      if(!image.size)throw new ApiError(502,'INVALID_RESPONSE','Сервер не вернул изображение образца.');
      return image as T;
    }
    if(response.status===204)return undefined as T;
    try{return await response.json() as T;}
    catch(error){
      if(error instanceof SyntaxError)throw new ApiError(502,'INVALID_RESPONSE','Сервер вернул неожиданный ответ. Обновите страницу и попробуйте позже.');
      throw error;
    }
  }catch(error){
    if(error instanceof ApiError)throw error;
    if(options.signal?.aborted)throw error;
    if(timeout.aborted)throw new ApiError(0,'TIMEOUT','Сервис не ответил вовремя. Попробуйте позже.');
    throw new ApiError(0,'NETWORK_ERROR','Не удалось связаться с сервером. Проверьте подключение.');
  }
}
async function auth(action:'login'|'register',email:string,password:string,signal?:AbortSignal){
  const user=await request<User>(`/auth/${action}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password}),signal});
  clearCsrf();
  // The authenticated session is already valid even if refreshing CSRF fails.
  // The next mutation will fetch a new token before sending its body.
  await csrf(signal).catch(()=>undefined);
  return userResponse(user);
}
export const api = {
  me:(signal?:AbortSignal)=>request<User>('/me',{signal}).then(userResponse),
  login:(email:string,password:string,signal?:AbortSignal)=>auth('login',email,password,signal),
  register:(email:string,password:string,signal?:AbortSignal)=>auth('register',email,password,signal),
  logout:async(signal?:AbortSignal)=>{await request<void>('/auth/logout',{method:'POST',signal});clearCsrf();await csrf(signal).catch(()=>undefined);},
  letters:(signal?:AbortSignal)=>request<Letter[]>('/letters',{signal}).then(lettersResponse),
  example:(code:LetterCode,signal?:AbortSignal)=>request<Blob>(`/letters/${encodeURIComponent(code)}/example`,{signal},true),
  progress:(signal?:AbortSignal)=>request<Progress>('/progress',{signal}).then(progressResponse),
  attempt:(code:LetterCode,image:Blob,signal?:AbortSignal)=>{const data=new FormData();data.set('letterCode',code);data.set('image',image,'frame.jpg');return request<AttemptResult>('/attempts',{method:'POST',body:data,signal}).then(attemptResponse);},
};
export const errorMessage=(error:unknown)=>error instanceof Error?error.message:'Не удалось выполнить действие. Попробуйте ещё раз.';
