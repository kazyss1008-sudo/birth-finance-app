import {getSessionUser} from '@/lib/auth';
import {retryPerformanceRehearsalNotice} from '@/lib/rehearsal-notices';
import {reply,failure,checkOrigin} from '@/lib/rehearsal-http';
import {z} from 'zod';
export const maxDuration=60;
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
 if(!await getSessionUser())return Response.json({error:'ログインしてください'},{status:401});
 try{
  checkOrigin(req);
  const id=z.string().regex(/^\d+$/).parse((await params).id);
  const {day}=z.object({day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).parse(await req.json());
  return reply(await retryPerformanceRehearsalNotice(BigInt(id),day));
 }catch(e){return failure(e);}
}
