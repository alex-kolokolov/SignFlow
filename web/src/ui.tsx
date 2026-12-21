import type {ButtonHTMLAttributes, ReactNode} from 'react';
import {Link,NavLink,Outlet,useLocation} from 'react-router-dom';
import styles from './ui.module.css';

export const css = (...names:string[]) => names.flatMap(name=>name.split(' ')).filter(Boolean).map(name=>styles[name] || name).join(' ');
const icons = {
  grid:<><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  chart:<path d="M4 20h16M7 16V9m5 7V4m5 12v-5"/>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
  camera:<><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="4"/></>,
  check:<path d="m5 12 4 4L19 6"/>,
  retry:<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/></>,
  shield:<><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></>,
  eye:<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  close:<path d="m6 6 12 12M18 6 6 18"/>,
  logout:<path d="M9 3H4v18h5m5-14 5 5-5 5m-7-5h12"/>,
  book:<path d="M12 6C8 3 4 4 2 5v15c3-1 6-1 10 1 4-2 7-2 10-1V5c-2-1-6-2-10 1Zm0 0v15"/>,
};
export function Icon({name}:{name:keyof typeof icons}) {return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;}
export function Button({children,variant='',className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'yellow'|'light'|''}) {return <button type="button" className={css('button',variant,className)} {...props}>{children}</button>;}
export function Spinner({label='Загружаем…'}:{label?:string}) {return <div role="status" className={css('loading-label')}><span className={css('spinner')} aria-hidden="true"/>{label}</div>;}
export function Empty({title,text,children}:{title:string;text:string;children?:ReactNode}) {return <section className={css('empty-state')}><div className={css('empty-symbol')}><Icon name="book"/></div><h2>{title}</h2><p>{text}</p>{children}</section>;}
export function Brand() {return <Link className={css('brand')} to="/letters" aria-label="SignFlow — буквы"><span className={css('brand-mark')}><img src="/assets/favicon.svg" width="37" height="37" alt=""/></span>signflow.</Link>;}
export function LetterScene() {return <div className={css('tile-scene')} aria-hidden="true"><span className={css('scene-loop')}/><span className={css('spark')}>✳</span><span className={css('letter-tile scene-a')}>А</span><span className={css('letter-tile scene-b')}>Б</span><span className={css('letter-tile scene-ya')}>Я</span></div>;}
export function PageHeading({eyebrow,title,text}:{eyebrow:string;title:string;text?:string}) {return <div className={css('page-head')}><div className={css('eyebrow')}>{eyebrow}</div><h1>{title}</h1>{text&&<p>{text}</p>}</div>;}
interface FrameProps {
  email?: string;
  onLogout?: () => void;
  logoutPending?: boolean;
  children?: ReactNode;
}
export function Frame({email,onLogout,logoutPending=false,children}:FrameProps) {
  const location=useLocation();
  const practicing=location.pathname.startsWith('/practice/');
  return (
    <div className={css('app-shell')}>
      <a href="#main" className={css('skip-link')}>Перейти к содержимому</a>
      <header className={css('topbar')}>
        <Brand/>
        <div className={css('topbar-right')}>
          <span className={css('prototype-badge')}>Учимся общаться</span>
          {email&&<div className={css('profile')}>
            <span className={css('profile-circle')} aria-hidden="true">{email.charAt(0).toUpperCase()}</span>
            <span className={css('profile-name')}>{email}</span>
          </div>}
          {onLogout&&<button type="button" className={css('mobile-logout')} onClick={onLogout} disabled={logoutPending} aria-label={logoutPending?'Выходим…':'Выйти'}>
            <Icon name="logout"/>
          </button>}
        </div>
      </header>
      <div className={css('workspace')}>
        <aside className={css('sidebar')}>
          <div>
            <div className={css('nav-label')}>Твоя практика</div>
            <nav className={css('nav')} aria-label="Основная навигация">
              <NavLink to="/letters" aria-current={practicing?'page':undefined} className={({isActive})=>css('nav-link',isActive||practicing?'active':'')}>
                <Icon name="grid"/>Буквы<span className={css('nav-count')} aria-hidden="true">24</span>
              </NavLink>
              <NavLink to="/progress" className={({isActive})=>css('nav-link',isActive?'active':'')}>
                <Icon name="chart"/>Прогресс
              </NavLink>
            </nav>
          </div>
          <div className={css('sidebar-note')}>
            <span className={css('note-icon')}><Icon name="book"/></span>
            <strong>В своём темпе</strong>
            <p>Выбери букву и попробуй её показать. Можно повторять сколько угодно.</p>
          </div>
          <div className={css('sidebar-bottom')}>
            {onLogout&&<button className={css('text-button')} onClick={onLogout} disabled={logoutPending}>
              <Icon name="logout"/>{logoutPending?'Выходим…':'Выйти'}
            </button>}
            <div>Русский дактильный алфавит</div>
          </div>
        </aside>
        <main id="main" tabIndex={-1}>{children??<Outlet/>}</main>
      </div>
    </div>
  );
}
