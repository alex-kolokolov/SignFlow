// Loopback-only test fixture. This is not the product backend or an ML model.
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Buffer} from 'node:buffer';

const letters=['А','Б','В','Г','Е','Ж','И','К','Л','М','Н','О','П','Р','С','Т','У','Ф','Ч','Ш','Ы','Э','Ю','Я'];
const example=await readFile(new URL('../../public/assets/demo-example.jpg',import.meta.url));
const accounts=new Map(),sessions=new Map();
let next='correct',posts=0;
const empty=()=>({totalAttempts:0,correctAttempts:0,byLetter:letters.map(letterCode=>({letterCode,total:0,correct:0})),recentAttempts:[]});
const send=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
const fail=(res,status,code,message)=>send(res,status,{code,message});

const server=createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,'http://127.0.0.1:5181').pathname;
    if(path==='/health')return send(res,200,{ok:true});
    if(path==='/__test/reset'&&req.method==='POST'){
      accounts.clear();sessions.clear();next='correct';posts=0;return send(res,200,{ok:true});
    }
    if(path==='/__test/next'&&req.method==='POST'){
      next=new URL(req.url,'http://127.0.0.1:5181').searchParams.get('result');return send(res,200,{ok:true});
    }
    if(path==='/__test/stats')return send(res,200,{posts});
    const cookie=req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith('SIGNFLOW_TEST='))?.slice('SIGNFLOW_TEST='.length);
    let session=sessions.get(cookie);
    if(path==='/api/auth/csrf'){
      if(!session){
        const id=randomUUID();session={token:randomUUID(),email:null};sessions.set(id,session);
        res.setHeader('Set-Cookie',`SIGNFLOW_TEST=${id}; Path=/; HttpOnly; SameSite=Lax`);
      }
      return send(res,200,{token:session.token});
    }
    if(req.method==='POST'&&(!session||req.headers['x-xsrf-token']!==session.token))return fail(res,403,'CSRF_INVALID','Обновите токен и повторите действие.');
    if((path==='/api/auth/register'||path==='/api/auth/login')&&req.method==='POST'){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const body=JSON.parse(Buffer.concat(chunks).toString());
      const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
      if(!email.includes('@')||typeof body.password!=='string'||body.password.length<8)return fail(res,400,'INVALID_CREDENTIALS','Проверьте почту и пароль.');
      if(path.endsWith('register')&&accounts.has(email))return fail(res,400,'EMAIL_IN_USE','Эта почта уже используется.');
      if(path.endsWith('login')&&!accounts.has(email))return fail(res,401,'INVALID_CREDENTIALS','Проверьте почту и пароль.');
      if(!accounts.has(email))accounts.set(email,{user:{id:randomUUID(),email},progress:empty()});
      // The fixture validates transport and sessions; it deliberately stores no password.
      session.email=email;session.token=randomUUID();
      return send(res,path.endsWith('register')?201:200,accounts.get(email).user);
    }
    if(!session?.email)return fail(res,401,'UNAUTHENTICATED','Войдите в аккаунт, чтобы продолжить.');
    const account=accounts.get(session.email);
    if(path==='/api/auth/logout'&&req.method==='POST'){
      session.email=null;session.token=randomUUID();res.writeHead(204);return res.end();
    }
    if(path==='/api/me')return send(res,200,account.user);
    if(path==='/api/letters')return send(res,200,letters.map(code=>({code,gestureType:'STATIC',exampleUrl:`/api/letters/${encodeURIComponent(code)}/example`,exampleMediaType:'image/jpeg'})));
    if(/^\/api\/letters\/[^/]+\/example$/.test(path)){
      res.writeHead(200,{'Content-Type':'image/jpeg'});return res.end(example);
    }
    if(path==='/api/progress')return send(res,200,account.progress);
    if(path==='/api/attempts'&&req.method==='POST'){
      posts++;
      const request=new Request(`http://127.0.0.1:5181${path}`,{method:'POST',headers:req.headers,body:req,duplex:'half'});
      const form=await request.formData(),letter=form.get('letterCode'),image=form.get('image');
      if(!letters.includes(letter)||!(image instanceof File)||image.type!=='image/jpeg'||image.size===0||image.size>1024*1024)return fail(res,400,'INVALID_IMAGE','Нужен один JPEG не более 1 MiB.');
      const bytes=new Uint8Array(await image.arrayBuffer());
      if(bytes[0]!==0xff||bytes[1]!==0xd8)return fail(res,415,'INVALID_IMAGE','Файл не является JPEG.');
      if(next==='csrf-expired'){session.token=randomUUID();return fail(res,403,'CSRF_INVALID','Повторите проверку со свежим токеном.');}
      if(next==='unavailable')return fail(res,503,'ML_UNAVAILABLE','Проверка временно недоступна. Попробуйте позже.');
      const retry={no_hand:'Кисть не видна целиком. Попробуйте ещё раз.',multiple_hands:'Оставьте в кадре только одну кисть.',low_quality:'Добавьте света и подержите руку неподвижно.',uncertain:'Не удалось уверенно распознать жест. Попробуйте ещё раз.'};
      if(next in retry)return send(res,200,{status:'retry',targetLetter:letter,reason:next,message:retry[next]});
      const status=next==='incorrect'?'incorrect':'correct',predictedLetter=status==='correct'?letter:letter==='А'?'Б':'А',id=randomUUID();
      const progress=account.progress,stat=progress.byLetter.find(row=>row.letterCode===letter);
      progress.totalAttempts++;stat.total++;
      if(status==='correct'){progress.correctAttempts++;stat.correct++;}
      progress.recentAttempts.unshift({id,targetLetter:letter,status,predictedLetter,createdAt:new Date().toISOString()});
      progress.recentAttempts=progress.recentAttempts.slice(0,20);
      if(next==='broken-response'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{broken');}
      return send(res,200,{status,targetLetter:letter,predictedLetter,attemptId:id,...(status==='incorrect'?{exampleUrl:`/api/letters/${encodeURIComponent(letter)}/example`}:{})});
    }
    fail(res,404,'NOT_FOUND','Маршрут не найден.');
  }catch{
    if(!res.headersSent)fail(res,500,'TEST_FIXTURE_ERROR','Ошибка тестового сервера.');
    else res.end();
  }
});
server.listen(5181,'127.0.0.1');
process.on('SIGTERM',()=>server.close());
process.on('SIGINT',()=>server.close());
