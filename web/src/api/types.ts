export const LETTER_CODES = ['А','Б','В','Г','Е','Ж','И','К','Л','М','Н','О','П','Р','С','Т','У','Ф','Ч','Ш','Ы','Э','Ю','Я'] as const;
export type LetterCode = typeof LETTER_CODES[number];
export function isLetterCode(value:unknown):value is LetterCode {return typeof value==='string' && (LETTER_CODES as readonly string[]).includes(value);}
export interface User {id:string;email:string}
export interface Letter {code:LetterCode;gestureType:'STATIC';exampleUrl:string;exampleMediaType:'image/jpeg'}
export type RetryReason = 'no_hand'|'multiple_hands'|'low_quality'|'uncertain';
export type GradedStatus = 'correct'|'incorrect';
export type AttemptResult =
  | {status:'correct';targetLetter:LetterCode;predictedLetter:LetterCode;attemptId:string}
  | {status:'incorrect';targetLetter:LetterCode;predictedLetter:LetterCode|null;exampleUrl:string;attemptId:string}
  | {status:'retry';targetLetter:LetterCode;reason:RetryReason;message:string};
export interface LetterStat {letterCode:LetterCode;total:number;correct:number}
export interface RecentAttempt {id:string;targetLetter:LetterCode;status:GradedStatus;predictedLetter:LetterCode|null;createdAt:string}
export interface Progress {totalAttempts:number;correctAttempts:number;byLetter:LetterStat[];recentAttempts:RecentAttempt[]}
export interface ApiErrorBody {code:string;message:string}
