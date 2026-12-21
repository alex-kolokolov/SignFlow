import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Navigate,Outlet,useLocation} from 'react-router-dom';
import {api,ApiError,errorMessage,clearCsrf} from '../api/client';
import type {User} from '../api/types';
import {Button,Empty,Frame,Spinner} from '../ui';

interface Session {user:User|null;loading:boolean;error:string|null;logoutError:string|null;logoutPending:boolean;retry:()=>void;adopt:(user:User)=>void;logout:()=>void}
const Context=createContext<Session|null>(null);
export function SessionProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState<string|null>(null),[logoutError,setLogoutError]=useState<string|null>(null),[logoutPending,setLogoutPending]=useState(false),[version,setVersion]=useState(0);
  const logoutBusy=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError(null);
    api.me(controller.signal).then(value=>{if(!controller.signal.aborted){setUser(value);setLoading(false);}}).catch(reason=>{if(controller.signal.aborted)return;if(reason instanceof ApiError&&reason.status===401){setUser(null);}else{setError(errorMessage(reason));}setLoading(false);});
    return()=>controller.abort();
  },[version]);
  useEffect(()=>{const expired=()=>{setUser(null);setError(null);setLoading(false);clearCsrf();};window.addEventListener('session-expired',expired);return()=>window.removeEventListener('session-expired',expired);},[]);
  const retry=useCallback(()=>setVersion(value=>value+1),[]);
  const adopt=useCallback((value:User)=>{setUser(value);setLoading(false);setError(null);setLogoutError(null);},[]);
  const logout=useCallback(()=>{
    if(logoutBusy.current)return;
    logoutBusy.current=true;setLogoutPending(true);setLogoutError(null);
    void api.logout().then(()=>{setUser(null);}).catch(reason=>{setLogoutError(errorMessage(reason));}).finally(()=>{logoutBusy.current=false;setLogoutPending(false);});
  },[]);
  return <Context.Provider value={{user,loading,error,logoutError,logoutPending,retry,adopt,logout}}>{children}</Context.Provider>;
}
export function useSession(){const value=useContext(Context);if(!value)throw new Error('SessionProvider is missing');return value;}
export function RequireSession(){
  const session=useSession(),location=useLocation();
  if(session.loading)return <Frame><Spinner label="Проверяем сессию…"/></Frame>;
  if(session.error)return <Frame><Empty title="Сервер недоступен" text={session.error}><Button onClick={session.retry}>Попробовать ещё</Button></Empty></Frame>;
  if(!session.user)return <Navigate to="/login" replace state={{from:location.pathname+location.search}}/>;
  return <Frame email={session.user.email} onLogout={session.logout} logoutPending={session.logoutPending}>{session.logoutError&&<p role="alert">{session.logoutError}</p>}<Outlet/></Frame>;
}
export function Home(){const session=useSession();if(session.loading)return <Frame><Spinner label="Проверяем сессию…"/></Frame>;if(session.error)return <Frame><Empty title="Сервер недоступен" text={session.error}><Button onClick={session.retry}>Попробовать ещё</Button></Empty></Frame>;return <Navigate to={session.user?'/letters':'/login'} replace/>;}
export function safeReturn(value:unknown){return typeof value==='string' && /^\/(letters|progress|practice\/[А-ЯЁ%a-zA-Z0-9_-]+)(?:\?.*)?$/.test(value)?value:'/letters';}
