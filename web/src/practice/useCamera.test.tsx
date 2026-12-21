import {renderHook,act,waitFor} from '@testing-library/react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {useCamera} from './useCamera';
afterEach(()=>vi.unstubAllGlobals());
function fakeStream(){const track={stop:vi.fn(),addEventListener:vi.fn()};return {track,stream:{getTracks:()=>[track],getVideoTracks:()=>[track]} as unknown as MediaStream};}
describe('camera ownership',()=>{
  it('requests only on start and releases tracks on unmount',async()=>{const {stream,track}=fakeStream();const getUserMedia=vi.fn().mockResolvedValue(stream);vi.stubGlobal('navigator',{mediaDevices:{getUserMedia}});const view=renderHook(()=>useCamera());expect(getUserMedia).not.toHaveBeenCalled();await act(()=>view.result.current.start());expect(view.result.current.stream).toBe(stream);view.unmount();expect(track.stop).toHaveBeenCalledTimes(1);});
  it('releases a permission response arriving after unmount',async()=>{const {stream,track}=fakeStream();let resolve!:(value:MediaStream)=>void;vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn(()=>new Promise<MediaStream>(done=>{resolve=done;}))}});const view=renderHook(()=>useCamera());act(()=>{void view.result.current.start();});view.unmount();await act(async()=>{resolve(stream);});expect(track.stop).toHaveBeenCalledTimes(1);});
  it('shows an actionable permission denial',async()=>{vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockRejectedValue(new DOMException('denied','NotAllowedError'))}});const view=renderHook(()=>useCamera());await act(()=>view.result.current.start());await waitFor(()=>expect(view.result.current.error).toContain('Разрешите доступ'));expect(view.result.current.stream).toBeNull();});
});
