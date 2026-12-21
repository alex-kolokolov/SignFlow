import {useCallback,useEffect,useState} from 'react';
import {errorMessage} from '../api/client';

export function useResource<T>(loader:(signal:AbortSignal)=>Promise<T>){
  const [version,setVersion]=useState(0),[state,setState]=useState<{loading:boolean;data:T|undefined;error:string|null}>({loading:true,data:undefined,error:null});
  const reload=useCallback(()=>setVersion(value=>value+1),[]);
  useEffect(()=>{window.addEventListener('demochange',reload);return()=>window.removeEventListener('demochange',reload);},[reload]);
  useEffect(()=>{
    const controller=new AbortController();setState({loading:true,data:undefined,error:null});
    loader(controller.signal).then(data=>{if(!controller.signal.aborted)setState({loading:false,data,error:null});}).catch(error=>{if(!controller.signal.aborted)setState({loading:false,data:undefined,error:errorMessage(error)});});
    return()=>controller.abort();
  },[loader,version]);
  return {...state,reload};
}
