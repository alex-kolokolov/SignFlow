import {describe,it,expect,vi,afterEach} from 'vitest';
import {captureFrame,scaledDimensions,MAX_JPEG_BYTES} from './capture';
afterEach(()=>vi.restoreAllMocks());
function video(){return {readyState:2,videoWidth:1920,videoHeight:1080} as HTMLVideoElement;}
function canvasWith(sizes:number[]){const canvas=document.createElement('canvas');const drawImage=vi.fn();vi.spyOn(document,'createElement').mockReturnValue(canvas);vi.spyOn(canvas,'getContext').mockReturnValue({drawImage} as unknown as CanvasRenderingContext2D);let index=0;const toBlob=vi.spyOn(canvas,'toBlob').mockImplementation(done=>done(new Blob([new Uint8Array(sizes[Math.min(index++,sizes.length-1)])],{type:'image/jpeg'})));return {canvas,drawImage,toBlob};}
describe('JPEG preparation',()=>{
  it('preserves landscape and portrait proportions without upscaling',()=>{expect(scaledDimensions(1920,1080)).toEqual({width:1280,height:720});expect(scaledDimensions(1080,1920)).toEqual({width:720,height:1280});expect(scaledDimensions(640,480)).toEqual({width:640,height:480});});
  it('encodes an unmirrored frame and clears the pixel buffer',async()=>{const {canvas,drawImage,toBlob}=canvasWith([400]);const source=video();const image=await captureFrame(source);expect(image.type).toBe('image/jpeg');expect(drawImage).toHaveBeenCalledWith(source,0,0,1280,720);expect(toBlob.mock.calls[0].slice(1)).toEqual(['image/jpeg',.85]);expect(canvas.width).toBe(0);expect(canvas.height).toBe(0);});
  it('reduces quality before reducing resolution for a large JPEG',async()=>{const {toBlob}=canvasWith([MAX_JPEG_BYTES+1,MAX_JPEG_BYTES+1,400]);const image=await captureFrame(video());expect(image.size).toBe(400);expect(toBlob).toHaveBeenCalledTimes(3);expect(toBlob.mock.calls.map(call=>call[2])).toEqual([.85,.7,.55]);});
  it('never returns an oversized JPEG',async()=>{canvasWith([MAX_JPEG_BYTES+1]);await expect(captureFrame(video())).rejects.toThrow('слишком большой');});
  it('does not capture a video before it has a frame',async()=>{await expect(captureFrame({...video(),readyState:0} as HTMLVideoElement)).rejects.toThrow('ещё не готова');});
});
