import {render,screen} from '@testing-library/react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {SessionProvider,useSession,safeReturn} from './session';
function Probe(){const s=useSession();return <p>{s.loading?'loading':s.error?'unavailable':s.user?'signed-in':'signed-out'}</p>;}
afterEach(()=>vi.unstubAllGlobals());
describe('session checks',()=>{
  it('does not interpret a network failure as logout',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('offline')));render(<SessionProvider><Probe/></SessionProvider>);expect(await screen.findByText('unavailable')).toBeVisible();expect(screen.queryByText('signed-out')).not.toBeInTheDocument();});
  it('treats 401 as signed out',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({message:'Войдите'},{status:401})));render(<SessionProvider><Probe/></SessionProvider>);expect(await screen.findByText('signed-out')).toBeVisible();});
  it('rejects external return addresses',()=>{expect(safeReturn('//evil.example')).toBe('/letters');expect(safeReturn('https://evil.example')).toBe('/letters');expect(safeReturn('/practice/А')).toBe('/practice/А');});
});
