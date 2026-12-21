export const MAX_JPEG_BYTES=1024*1024;
export function scaledDimensions(width:number,height:number,maxSide=1280){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw new Error('Камера ещё не готова. Дождитесь изображения и попробуйте снова.');
  const scale=Math.min(1,maxSide/Math.max(width,height));
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
function abortIfNeeded(signal?:AbortSignal){if(signal?.aborted)throw signal.reason||new DOMException('Проверка отменена','AbortError');}
function encode(canvas:HTMLCanvasElement,quality:number):Promise<Blob>{
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Не удалось подготовить снимок. Попробуйте ещё раз.')),3000);
    canvas.toBlob(blob=>{clearTimeout(timer);if(!blob||blob.type!=='image/jpeg'||blob.size===0)reject(new Error('Браузер не смог создать JPEG-снимок. Попробуйте другой браузер.'));else resolve(blob);},'image/jpeg',quality);
  });
}
export async function captureFrame(video:HTMLVideoElement,signal?:AbortSignal):Promise<Blob>{
  if(video.readyState<2)throw new Error('Камера ещё не готова. Дождитесь изображения и попробуйте снова.');
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
  if(!context)throw new Error('Браузер не поддерживает подготовку кадра.');
  try{
    for(const [maxSide,quality] of [[1280,.85],[1280,.70],[1280,.55],[1024,.70],[768,.70]]){
      abortIfNeeded(signal);
      const size=scaledDimensions(video.videoWidth,video.videoHeight,maxSide);
      canvas.width=size.width;canvas.height=size.height;
      // CSS preview mirroring does not affect this untransformed source frame.
      context.drawImage(video,0,0,size.width,size.height);
      const image=await encode(canvas,quality);abortIfNeeded(signal);
      if(image.size<=MAX_JPEG_BYTES)return image;
    }
    throw new Error('Снимок слишком большой. Попробуйте при более ровном освещении.');
  }finally{canvas.width=0;canvas.height=0;}
}
