import {act,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ApiError} from '../api/errors';
import Trainer from './Trainer';

const {attempt,capture}=vi.hoisted(()=>({attempt:vi.fn(),capture:vi.fn()}));
vi.mock('../api/client',async importOriginal=>({...await importOriginal<typeof import('../api/client')>(),api:{attempt}}));
vi.mock('./capture',()=>({captureFrame:capture}));
vi.mock('./Camera',()=>({default:({onFrame,busy}:{onFrame:(video:HTMLVideoElement)=>void;busy:boolean})=><button disabled={busy} onClick={()=>onFrame(document.createElement('video'))}>Проверить жест</button>}));
afterEach(()=>{attempt.mockReset();capture.mockReset();});
function openTrainer(){capture.mockResolvedValue(new Blob(['frame'],{type:'image/jpeg'}));return render(<MemoryRouter><Trainer code="А"/></MemoryRouter>);}

describe('feedback and uncertain outcomes',()=>{
  it('links a saved incorrect result to history and explains the recognized letter',async()=>{
    attempt.mockResolvedValue({status:'incorrect',targetLetter:'А',predictedLetter:'Б',attemptId:'saved',exampleUrl:'/api/letters/А/example'});
    openTrainer();fireEvent.click(screen.getByRole('button',{name:'Проверить жест'}));
    expect(await screen.findByText('Распознана буква Б.')).toBeVisible();
    expect(screen.getByText('Результат сохранён в истории.')).toBeVisible();
    expect(screen.getByRole('link',{name:'Посмотреть историю'})).toHaveAttribute('href','/progress');
  });
  it('directs the user to history when a server result cannot be read',async()=>{
    attempt.mockRejectedValue(new ApiError(502,'INVALID_RESPONSE','Неожиданный ответ'));
    openTrainer();fireEvent.click(screen.getByRole('button',{name:'Проверить жест'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер мог записать попытку');
    expect(screen.getByRole('link',{name:'посмотри историю'})).toHaveAttribute('href','/progress');
    expect(attempt).toHaveBeenCalledTimes(1);
  });
  it('does not show a result for a different requested letter as a saved success',async()=>{
    attempt.mockResolvedValue({status:'correct',targetLetter:'Б',predictedLetter:'Б',attemptId:'wrong-target'});
    openTrainer();fireEvent.click(screen.getByRole('button',{name:'Проверить жест'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('для другой буквы');
    expect(screen.queryByText('Верно!')).not.toBeInTheDocument();
    expect(screen.getByRole('link',{name:'посмотри историю'})).toBeVisible();
  });
  it('prevents duplicate checks and aborts an in-flight request on navigation',async()=>{
    let signal:AbortSignal|undefined;
    attempt.mockImplementation((_code,_image,requestSignal:AbortSignal)=>{signal=requestSignal;return new Promise(()=>{});});
    const view=openTrainer();
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Проверить жест'}));fireEvent.click(screen.getByRole('button',{name:'Проверить жест'}));});
    expect(attempt).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button',{name:'Проверить жест'})).toBeDisabled();
    view.unmount();expect(signal?.aborted).toBe(true);
  });
});
