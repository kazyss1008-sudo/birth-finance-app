import {ZodError} from 'zod';
export function reply(value:unknown){return Response.json(JSON.parse(JSON.stringify(value,(_,v)=>typeof v==='bigint'?String(v):v)),{headers:{'Cache-Control':'no-store'}});}
export class RehearsalError extends Error{constructor(message:string,public status=422){super(message)}}
export function checkOrigin(req:Request){const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)throw new RehearsalError('この送信元は許可されていません',403);}
export function failure(e:unknown){if(e instanceof RehearsalError)return Response.json({error:e.message},{status:e.status});if(e instanceof ZodError)return Response.json({error:'入力内容を確認してください'},{status:422});return Response.json({error:'処理を完了できませんでした。再読み込みしてお試しください'},{status:503});}
