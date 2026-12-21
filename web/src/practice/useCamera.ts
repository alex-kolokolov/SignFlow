import {useCallback,useEffect,useRef,useState} from 'react';

export function cameraError(error:unknown){
  const name=typeof error==='object'&&error!==null&&'name' in error&&typeof error.name==='string'?error.name:'';
  if(name==='NotAllowedError'||name==='SecurityError')return 'Разрешите доступ к камере в настройках браузера и попробуйте снова.';
  if(name==='NotFoundError'||name==='OverconstrainedError')return 'Камера не найдена. Подключите камеру и попробуйте снова.';
  if(name==='NotReadableError'||name==='AbortError')return 'Камера занята или недоступна. Закройте другие приложения с камерой и повторите.';
  return 'Не удалось включить камеру. Проверьте устройство и попробуйте снова.';
}
export function useCamera(){
  const [stream,setStream]=useState<MediaStream|null>(null),[starting,setStarting]=useState(false),[error,setError]=useState<string|null>(null);
  const current=useRef<MediaStream|null>(null),version=useRef(0),mounted=useRef(false),pending=useRef(false);
  const stop=useCallback(()=>{
    version.current++;pending.current=false;current.current?.getTracks().forEach(track=>track.stop());current.current=null;
    if(mounted.current){setStream(null);setStarting(false);setError(null);}
  },[]);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stop();};},[stop]);
  const start=useCallback(async()=>{
    if(pending.current||current.current)return;
    if(window.isSecureContext===false){setError('Для камеры нужен HTTPS или localhost. Откройте защищённый адрес приложения.');return;}
    if(!navigator.mediaDevices?.getUserMedia){setError('Этот браузер не поддерживает доступ к камере. Попробуйте современный браузер.');return;}
    const own=++version.current;pending.current=true;setStarting(true);setError(null);
    try{
      const next=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720}}});
      if(!mounted.current||own!==version.current){next.getTracks().forEach(track=>track.stop());return;}
      current.current=next;next.getVideoTracks().forEach(track=>track.addEventListener('ended',stop,{once:true}));setStream(next);
    }catch(reason){if(mounted.current&&own===version.current)setError(cameraError(reason));}
    finally{if(mounted.current&&own===version.current){pending.current=false;setStarting(false);}}
  },[stop]);
  return {stream,starting,error,start,stop};
}
