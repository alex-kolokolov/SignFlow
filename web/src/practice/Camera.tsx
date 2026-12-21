import {useEffect,useRef,useState} from 'react';
import {Button,Icon,css} from '../ui';
import {useCamera} from './useCamera';

export default function Camera({onFrame,busy=false,busyLabel="Проверяем жест…"}:{onFrame?:(video:HTMLVideoElement)=>void;busy?:boolean;busyLabel?:string}){
  const camera=useCamera(),video=useRef<HTMLVideoElement>(null),[ready,setReady]=useState(false),[playError,setPlayError]=useState<string|null>(null);
  useEffect(()=>{
    setReady(false);setPlayError(null);
    const node=video.current;let cancelled=false;
    if(node){node.srcObject=camera.stream;if(camera.stream)void node.play().catch(()=>{if(!cancelled)setPlayError('Не удалось запустить предпросмотр. Выключите и включите камеру ещё раз.');});}
    return()=>{cancelled=true;if(node)node.srcObject=null;};
  },[camera.stream]);
  const active=!!camera.stream;
  return <><section className={css('camera-card')} aria-label="Предпросмотр камеры"><div className={css('camera-stage',active?'on':'')}>{active&&<video ref={video} autoPlay playsInline muted className={css('live-video')} onCanPlay={()=>setReady(true)} onError={()=>setPlayError('Видеопоток прерван. Включите камеру ещё раз.')} aria-label="Изображение с камеры"/>}<span className={css('camera-bracket tl')}/><span className={css('camera-bracket tr')}/><span className={css('camera-bracket bl')}/><span className={css('camera-bracket br')}/>{!active?<><Icon name={camera.error?'shield':'camera'}/><h3>{camera.error?'Камера недоступна':'Здесь будет твоя рука'}</h3><p role={camera.error?'alert':undefined}>{camera.error||'Включи камеру, чтобы правильно расположить руку.'}</p><Button variant="yellow" onClick={()=>void camera.start()} disabled={camera.starting}>{camera.starting?<><span className={css('spinner')}/>Включаем камеру…</>:<><Icon name="camera"/>{camera.error?'Повторить запрос':'Включить камеру'}</>}</Button></>:(!ready||playError)&&<p className={css('video-notice')} role={playError?'alert':'status'}>{playError||'Готовим предпросмотр…'}</p>}</div><div className={css('camera-meta')}><span className={css('camera-status',active?'live':'')}>{active?'Камера включена':'Камера выключена'}</span>{active||camera.starting?<button className={css('text-button')} onClick={camera.stop}>Выключить</button>:<span>Снимки не сохраняются</span>}</div></section><div className={css('check-area')}><Button className="full" disabled={!active||!ready||busy||!!playError||!onFrame} onClick={()=>{if(video.current&&ready)onFrame?.(video.current);}}>{busy?<><span className={css('spinner')}/>{busyLabel}</>:<>Проверить жест<Icon name="arrow"/></>}</Button></div></>;
}
