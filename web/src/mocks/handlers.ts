import {http,HttpResponse,delay} from 'msw';
import {LETTER_CODES,isLetterCode,type AttemptResult,type Progress,type User,type RetryReason} from '../api/types';

export const RETRY_MESSAGES:Record<RetryReason,string> = {
  no_hand:'Кисть не видна целиком. Попробуйте ещё раз.',
  multiple_hands:'Оставьте в кадре только одну кисть.',
  low_quality:'Добавьте света и подержите руку неподвижно.',
  uncertain:'Не удалось уверенно распознать жест. Попробуйте ещё раз.',
};
export type DemoResult = 'correct'|'incorrect'|'other'|RetryReason;
export type DemoScenario = 'none'|'catalog-error'|'example-error'|'ml-error'|'rate-limit'|'empty-progress'|'progress-error'|'session-expired';
const emptyProgress = ():Progress => ({totalAttempts:0,correctAttempts:0,byLetter:LETTER_CODES.map(letterCode=>({letterCode,total:0,correct:0})),recentAttempts:[]});
const accounts=new Map<string,{user:User;progress:Progress}>();
const state:{user:User|null;token:string;next:DemoResult;scenario:DemoScenario;progress:Progress;delayMs:number}={user:null,token:'demo-csrf-0',next:'correct',scenario:'none',progress:emptyProgress(),delayMs:120};
export function resetDemo() {accounts.clear();state.user=null;state.token='demo-csrf-0';state.next='correct';state.scenario='none';state.progress=emptyProgress();state.delayMs=120;}
export function configureDemo(patch:Partial<Pick<typeof state,'next'|'scenario'|'delayMs'>>) {Object.assign(state,patch);}
export function getDemoSnapshot(){return {next:state.next,scenario:state.scenario};}
const error = (status:number,code:string,message:string) => HttpResponse.json({code,message},{status});
function rotateToken(){state.token=`demo-csrf-${crypto.randomUUID()}`;}
function authorization(request:Request,csrf=false){
  if(state.scenario==='session-expired'){state.user=null;state.scenario='none';}
  if(!state.user) return error(401,'UNAUTHENTICATED','Войдите в аккаунт, чтобы продолжить.');
  if(csrf&&request.headers.get('X-XSRF-TOKEN')!==state.token) return error(403,'CSRF_INVALID','Обновите страницу и попробуйте ещё раз.');
}
const handlers = [
  http.get('*/api/auth/csrf',()=>HttpResponse.json({token:state.token})),
  ...(['register','login'] as const).map(action=>http.post(`*/api/auth/${action}`,async({request})=>{
    await delay(state.delayMs);
    if(request.headers.get('X-XSRF-TOKEN')!==state.token) return error(403,'CSRF_INVALID','Обновите страницу и попробуйте ещё раз.');
    const body=await request.json() as {email?:unknown;password?:unknown};
    if(typeof body.email!=='string'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())||typeof body.password!=='string'||body.password.length<(action==='register'?8:1)||body.password.length>128) return error(400,'INVALID_CREDENTIALS','Проверьте электронную почту и пароль.');
    const email=body.email.trim().toLowerCase();
    if(action==='register'&&accounts.has(email))return error(400,'EMAIL_IN_USE','Эта почта уже используется. Войдите в аккаунт.');
    const account=accounts.get(email)||{user:{id:crypto.randomUUID(),email},progress:emptyProgress()};
    accounts.set(email,account);state.user=account.user;state.progress=account.progress;
    rotateToken();
    return HttpResponse.json(state.user,{status:action==='register'?201:200});
  })),
  http.post('*/api/auth/logout',({request})=>{const denied=authorization(request,true);if(denied)return denied;state.user=null;rotateToken();return new HttpResponse(null,{status:204});}),
  http.get('*/api/me',({request})=>authorization(request)||HttpResponse.json(state.user)),
  http.get('*/api/letters',async({request})=>{
    const denied=authorization(request);if(denied)return denied;
    await delay(state.delayMs);
    if(state.scenario==='catalog-error')return error(503,'CATALOG_UNAVAILABLE','Не удалось получить каталог букв.');
    return HttpResponse.json(LETTER_CODES.map(code=>({code,gestureType:'STATIC',exampleUrl:`/api/letters/${encodeURIComponent(code)}/example`,exampleMediaType:'image/jpeg'})));
  }),
  http.get('*/api/letters/:code/example',async({request,params})=>{
    const denied=authorization(request);if(denied)return denied;
    if(!isLetterCode(params.code))return error(400,'UNKNOWN_LETTER','Неизвестная буква.');
    if(state.scenario==='example-error')return error(503,'S3_UNAVAILABLE','Образец временно недоступен.');
    const bytes=await fetch('/assets/demo-example.jpg').then(response=>response.arrayBuffer());
    return new HttpResponse(bytes,{headers:{'Content-Type':'image/jpeg'}});
  }),
  http.post('*/api/attempts',async({request})=>{
    const denied=authorization(request,true);if(denied)return denied;
    await delay(state.delayMs);
    if(state.scenario==='ml-error')return error(503,'ML_UNAVAILABLE','Проверка временно недоступна. Попробуйте позже.');
    if(state.scenario==='rate-limit')return error(429,'RATE_LIMITED','Слишком много проверок. Попробуйте через минуту.');
    const form=await request.formData(),letter=form.get('letterCode'),image=form.get('image');
    if(!isLetterCode(letter)||!(image instanceof File)||image.size===0)return error(400,'INVALID_ATTEMPT','Выберите букву и отправьте снимок.');
    if(image.size>1024*1024)return error(413,'IMAGE_TOO_LARGE','Снимок слишком большой.');
    if(image.type!=='image/jpeg')return error(415,'UNSUPPORTED_IMAGE','Нужен JPEG-снимок.');
    if(Object.hasOwn(RETRY_MESSAGES,state.next)){const reason=state.next as RetryReason;return HttpResponse.json({status:'retry',targetLetter:letter,reason,message:RETRY_MESSAGES[reason]});}
    const status=state.next==='correct'?'correct':'incorrect';
    const predicted=state.next==='other'?null:status==='correct'?letter:letter==='А'?'Б':'А';
    const id=crypto.randomUUID();
    state.progress.totalAttempts++;
    if(status==='correct')state.progress.correctAttempts++;
    const stat=state.progress.byLetter.find(row=>row.letterCode===letter)!;
    stat.total++;if(status==='correct')stat.correct++;
    state.progress.recentAttempts.unshift({id,targetLetter:letter,status,predictedLetter:predicted,createdAt:new Date().toISOString()});
    state.progress.recentAttempts=state.progress.recentAttempts.slice(0,20);
    const result:AttemptResult=status==='correct'?{status,targetLetter:letter,predictedLetter:letter,attemptId:id}:{status,targetLetter:letter,predictedLetter:predicted,attemptId:id,exampleUrl:`/api/letters/${encodeURIComponent(letter)}/example`};
    return HttpResponse.json(result);
  }),
  http.get('*/api/progress',async({request})=>{const denied=authorization(request);if(denied)return denied;await delay(state.delayMs);if(state.scenario==='progress-error')return error(503,'PROGRESS_UNAVAILABLE','Прогресс временно недоступен.');return HttpResponse.json(state.scenario==='empty-progress'?emptyProgress():state.progress);}),
];
export {handlers};
