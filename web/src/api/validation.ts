import {ApiError} from './errors';
import {isLetterCode,type AttemptResult,type Letter,type Progress,type User} from './types';
const record=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null;
const number=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const text=(value:unknown)=>typeof value==='string'&&value.length>0;
function invalid():never{throw new ApiError(502,'INVALID_RESPONSE','Сервер вернул неожиданный ответ. Обновите страницу и попробуйте позже.');}
export function csrfResponse(value:unknown):{token:string}{if(!record(value)||typeof value.token!=='string'||value.token.length===0)invalid();return {token:value.token};}
export function userResponse(value:unknown):User{if(!record(value)||!text(value.id)||!text(value.email))invalid();return value as unknown as User;}
export function lettersResponse(value:unknown):Letter[]{if(!Array.isArray(value)||!value.every(row=>record(row)&&isLetterCode(row.code)&&row.gestureType==='STATIC'&&row.exampleMediaType==='image/jpeg'&&text(row.exampleUrl))||new Set(value.map(row=>row.code)).size!==value.length)invalid();return value;}
export function attemptResponse(value:unknown):AttemptResult{
  if(!record(value)||!isLetterCode(value.targetLetter))invalid();
  if(value.status==='correct'&&value.predictedLetter===value.targetLetter&&text(value.attemptId))return value as unknown as AttemptResult;
  if(value.status==='incorrect'&&(value.predictedLetter===null||isLetterCode(value.predictedLetter)&&value.predictedLetter!==value.targetLetter)&&text(value.attemptId)&&text(value.exampleUrl))return value as unknown as AttemptResult;
  if(value.status==='retry'&&typeof value.reason==='string'&&['no_hand','multiple_hands','low_quality','uncertain'].includes(value.reason)&&text(value.message))return value as unknown as AttemptResult;
  return invalid();
}
export function progressResponse(value:unknown):Progress{
  if(!record(value)||!number(value.totalAttempts)||!number(value.correctAttempts)||(value.correctAttempts as number)>(value.totalAttempts as number)||!Array.isArray(value.byLetter)||value.byLetter.length!==24||!Array.isArray(value.recentAttempts)||value.recentAttempts.length>20)invalid();
  if(!value.byLetter.every(row=>record(row)&&isLetterCode(row.letterCode)&&number(row.total)&&number(row.correct)&&(row.correct as number)<=(row.total as number))||new Set(value.byLetter.map(row=>row.letterCode)).size!==24)invalid();
  const totals=value.byLetter.reduce((sum,row)=>({total:sum.total+row.total,correct:sum.correct+row.correct}),{total:0,correct:0});
  if(totals.total!==value.totalAttempts||totals.correct!==value.correctAttempts||value.recentAttempts.length>value.totalAttempts)invalid();
  if(!value.recentAttempts.every(row=>record(row)&&text(row.id)&&isLetterCode(row.targetLetter)&&
    (row.status==='correct'&&row.predictedLetter===row.targetLetter||row.status==='incorrect'&&(row.predictedLetter===null||isLetterCode(row.predictedLetter)&&row.predictedLetter!==row.targetLetter))&&
    typeof row.createdAt==='string'&&Number.isFinite(Date.parse(row.createdAt)))||new Set(value.recentAttempts.map(row=>row.id)).size!==value.recentAttempts.length)invalid();
  return value as unknown as Progress;
}
