import {useCallback,useEffect,useState} from 'react';
import {api} from '../api/client';
import type {LetterCode} from '../api/types';
import {useResource} from '../hooks/useResource';
import {Icon,Spinner,css} from '../ui';

export default function Example({code}:{code:LetterCode}){
  const loader=useCallback((signal:AbortSignal)=>api.example(code,signal),[code]);
  const resource=useResource(loader),[url,setUrl]=useState<string|null>(null),[decodeError,setDecodeError]=useState(false);
  const demo=import.meta.env.DEV&&import.meta.env.VITE_API_MOCKING==='true';
  useEffect(()=>{
    setUrl(null);setDecodeError(false);
    if(!resource.data)return;
    if(resource.data.type!=='image/jpeg'){setDecodeError(true);return;}
    const objectUrl=URL.createObjectURL(resource.data);setUrl(objectUrl);
    return()=>URL.revokeObjectURL(objectUrl);
  },[resource.data]);
  return <section className={css('example-card')} aria-label={`Образец буквы ${code}`}><div className={css('example-heading')}><h2>Образец буквы {code}</h2>{demo&&<span className={css('example-tag')}>Временный</span>}</div><div className={css('example-placeholder')}>{resource.loading?<Spinner label="Загружаем образец…"/>:resource.error||decodeError?<><Icon name="retry"/><p role="alert">{resource.error||'Изображение образца не удалось открыть.'} Проверить жест всё равно можно.</p><button className={css('text-button')} onClick={resource.reload}>Загрузить снова</button></>:demo?<><span className={css('placeholder-letter')} aria-hidden="true">{code}</span><p>Проверенное изображение жеста предоставит команда.</p></>:url?<img className={css('gesture-image')} src={url} alt={`Правильный дактильный жест буквы ${code}`} onError={()=>setDecodeError(true)}/>:<Spinner label="Открываем изображение…"/>}</div><p className={css('example-caption')}>Сравни положение кисти и пальцев с учебным образцом.</p>{demo&&<p className={css('footer-note')}><Icon name="info"/>Заполнитель не является эталоном жеста.</p>}</section>;
}
