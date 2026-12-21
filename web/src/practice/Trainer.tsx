import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {api,ApiError,errorMessage} from '../api/client';
import type {AttemptResult,LetterCode} from '../api/types';
import {Icon,css} from '../ui';
import Camera from './Camera';
import {captureFrame} from './capture';

export default function Trainer({code}:{code:LetterCode}){
  const [phase,setPhase]=useState<'idle'|'capture'|'request'>('idle'),[result,setResult]=useState<AttemptResult|null>(null),[error,setError]=useState<{message:string;ambiguous:boolean}|null>(null);
  const pending=useRef(false),request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function check(video:HTMLVideoElement){
    if(pending.current)return;
    pending.current=true;setPhase('capture');setResult(null);setError(null);
    const controller=new AbortController();request.current=controller;
    try{
      const image=await captureFrame(video,controller.signal);if(controller.signal.aborted)return;
      setPhase('request');const value=await api.attempt(code,image,controller.signal);
      if(controller.signal.aborted)return;
      if(value.targetLetter!==code)throw new ApiError(502,'INVALID_RESPONSE','Сервер вернул результат для другой буквы. Обновите историю перед повтором.');
      setResult(value);
    }catch(reason){if(!controller.signal.aborted)setError({message:errorMessage(reason),ambiguous:reason instanceof ApiError&&['TIMEOUT','NETWORK_ERROR','INVALID_RESPONSE'].includes(reason.code)});}
    finally{if(!controller.signal.aborted){setPhase('idle');pending.current=false;request.current=null;}}
  }
  const reset=()=>{setResult(null);setError(null);};
  return <>
    <Camera onFrame={video=>void check(video)} busy={phase!=='idle'} busyLabel={phase==='capture'?'Готовим снимок…':'Проверяем жест…'}/>
    {result&&<section role="status" aria-live="polite" className={css('result',result.status==='retry'?'retry':result.status)}>
      <span className={css('result-icon')}><Icon name={result.status==='correct'?'check':result.status==='incorrect'?'close':'retry'}/></span>
      <div>
        <h2>{result.status==='correct'?'Верно!':result.status==='incorrect'?'Пока не совпало':'Попробуем ещё раз'}</h2>
        <p>{result.status==='correct'?`Жест совпал с буквой ${code}. Можно повторить или выбрать другую букву.`:result.status==='incorrect'?`Сверь положение руки с образцом буквы ${code} и попробуй ещё раз.`:result.message}</p>
        {result.status==='incorrect'&&result.predictedLetter&&<p>Распознана буква {result.predictedLetter}.</p>}
        <p>{result.status==='retry'?'Эта проверка не записана в историю.':'Результат сохранён в истории.'}</p>
        <div className={css('result-actions')}>
          <button className={css('text-button')} onClick={reset}>Попробовать ещё</button>
          {result.status!=='retry'&&<Link className={css('text-button')} to="/progress">Посмотреть историю</Link>}
          {result.status==='correct'&&<Link className={css('text-button')} to="/letters">Выбрать другую букву</Link>}
        </div>
      </div>
    </section>}
    {error&&<section className={css('result error')} role="alert">
      <span className={css('result-icon')}><Icon name="info"/></span>
      <div><h2>Проверка не завершилась</h2><p>{error.message}</p>
        {error.ambiguous&&<p>Сервер мог записать попытку. Перед повтором <Link className={css('text-button')} to="/progress">посмотри историю</Link>.</p>}
        <button className={css('text-button')} onClick={reset}>Вернуться к проверке</button>
      </div>
    </section>}
    <div className={css('camera-tip')}><Icon name="info"/><p>Для проверки нужен один снимок. Покажи жест целиком и нажми «Проверить».</p></div>
  </>;
}
