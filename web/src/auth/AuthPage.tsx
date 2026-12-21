import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,Navigate,useLocation,useNavigate} from 'react-router-dom';
import {api,errorMessage} from '../api/client';
import {useSession,safeReturn} from './session';
import {Brand,Button,Icon,LetterScene,Spinner,css} from '../ui';

export default function AuthPage({register=false}:{register?:boolean}){
  const session=useSession(),location=useLocation(),navigate=useNavigate();
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState<string|null>(null);
  const request=useRef<AbortController|null>(null),busy=useRef(false);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy.current||!event.currentTarget.reportValidity())return;
    busy.current=true;setPending(true);setError(null);
    const controller=new AbortController();request.current=controller;
    try{
      const user=await api[register?'register':'login'](email,password,controller.signal);
      if(controller.signal.aborted)return;
      setPassword('');session.adopt(user);navigate(safeReturn(location.state?.from),{replace:true});
    }catch(reason){if(!controller.signal.aborted)setError(errorMessage(reason));}
    finally{if(!controller.signal.aborted){busy.current=false;setPending(false);}}
  }
  if(session.user)return <Navigate to={safeReturn(location.state?.from)} replace/>;
  return <div className={css('app-shell')}><a className={css('skip-link')} href="#main">Перейти к содержимому</a><header className={css('topbar')}><Brand/><span className={css('prototype-badge')}>Учимся общаться</span></header><div className={css('auth-layout')}><aside className={css('auth-art')}><div className={css('eyebrow')}>Русский дактильный алфавит</div><h2>Твоё пространство<br/>для практики.</h2><p>Пробуй жесты, замечай свой прогресс и возвращайся к буквам, которые хочется повторить.</p><LetterScene/><div className={css('auth-foot')}>24 буквы · камера · понятная обратная связь</div></aside><main id="main" className={css('auth-form')} tabIndex={-1}><div className={css('eyebrow')}>{register?'Начнём знакомство':'Рады тебя видеть'}</div><h1>{register?'Привет, давай учиться!':'С возвращением!'}</h1><p>{register?'Создай аккаунт, чтобы сохранять свои результаты.':'Войди, чтобы продолжить практику и увидеть свой прогресс.'}</p>{session.loading?<Spinner label="Проверяем сессию…"/>:<><form onSubmit={event=>void submit(event)} aria-label={register?'Регистрация':'Вход'}>{error&&<div className={css('auth-error')} role="alert">{error}</div>}<div className={css('field')}><label htmlFor="email">Электронная почта</label><input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@example.com" disabled={pending}/></div><div className={css('field')}><label htmlFor="password">Пароль</label><div className={css('password-wrap')}><input id="password" name="password" type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={register?8:1} maxLength={128} required value={password} onChange={event=>setPassword(event.target.value)} placeholder={register?'Не меньше 8 символов':'Твой пароль'} disabled={pending}/><button className={css('password-toggle')} type="button" onClick={()=>setShow(value=>!value)} aria-pressed={show} aria-label={show?'Скрыть пароль':'Показать пароль'} disabled={pending}><Icon name="eye"/></button></div>{register&&<small>От 8 до 128 символов</small>}</div><Button type="submit" className="full" disabled={pending}>{pending?<><span className={css('spinner')} aria-hidden="true"/>Подождём немного…</>:<>{register?'Создать аккаунт':'Войти'}<Icon name="arrow"/></>}</Button></form><div className={css('auth-links')}>{register?<>Уже есть аккаунт? <Link to="/login" state={location.state}>Войти</Link></>:<>Первый раз здесь? <Link to="/register" state={location.state}>Создать аккаунт</Link></>}</div></>}</main></div></div>;
}
