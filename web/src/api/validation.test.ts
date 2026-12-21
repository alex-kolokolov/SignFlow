// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {attemptResponse,userResponse,progressResponse} from './validation';
import {LETTER_CODES} from './types';
describe('unexpected API payloads',()=>{
  it('rejects a retry reason wrapped in an array',()=>{
    expect(()=>attemptResponse({status:'retry',targetLetter:'А',reason:['no_hand'],message:'Повторите'})).toThrow('неожиданный ответ');
  });
  it('rejects a profile without its email',()=>{expect(()=>userResponse({id:'user'})).toThrow('неожиданный ответ');});
  it('never treats an unknown result as retry or success',()=>{expect(()=>attemptResponse({status:'maybe',targetLetter:'А'})).toThrow('неожиданный ответ');});
  it('accepts a confidently classified other pose as incorrect',()=>{expect(attemptResponse({status:'incorrect',targetLetter:'А',predictedLetter:null,attemptId:'id',exampleUrl:'/api/letters/А/example'}).status).toBe('incorrect');});
  it('rejects inconsistent progress counters',()=>{expect(()=>progressResponse({totalAttempts:1,correctAttempts:2,byLetter:[],recentAttempts:[]})).toThrow('неожиданный ответ');});
  it('rejects totals which do not match per-letter progress',()=>{
    const byLetter=LETTER_CODES.map(letterCode=>({letterCode,total:0,correct:0}));
    expect(()=>progressResponse({totalAttempts:1,correctAttempts:0,byLetter,recentAttempts:[]})).toThrow('неожиданный ответ');
  });
  it('rejects an impossible history result instead of displaying it as correct',()=>{
    const byLetter=LETTER_CODES.map(letterCode=>({letterCode,total:letterCode==='А'?1:0,correct:letterCode==='А'?1:0}));
    const recentAttempts=[{id:'attempt',targetLetter:'А',predictedLetter:'Б',status:'correct',createdAt:'2026-11-02T12:00:00Z'}];
    expect(()=>progressResponse({totalAttempts:1,correctAttempts:1,byLetter,recentAttempts})).toThrow('неожиданный ответ');
  });
});
