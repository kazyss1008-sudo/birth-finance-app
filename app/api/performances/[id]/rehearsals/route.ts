import {getSessionUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {reply,failure,checkOrigin,RehearsalError} from '@/lib/rehearsal-http';
import {resolveVenue} from '@/lib/rehearsal-venues';
import {z} from 'zod';
type Ctx={params:Promise<{id:string}>};
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v);return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;});
const values=z.object({id:z.string().regex(/^\d+$/).optional(),date:date.optional(),startTime:time.optional(),endTime:time.optional(),roomId:z.string().min(1).nullable().optional(),location:z.string().trim().max(200).optional(),memo:z.string().max(5000).nullable().optional()});
const denied=()=>Response.json({error:'ログインしてください'},{status:401});
export async function GET(_req:Request,{params}:Ctx){if(!await getSessionUser())return denied();const pid=BigInt((await params).id);const rows=await prisma.rehearsal.findMany({where:{performanceId:pid},orderBy:[{date:'asc'},{startTime:'asc'},{sortOrder:'asc'}]});return reply(rows.map(r=>({...r,date:r.date.toISOString().slice(0,10)})));}
async function save(req:Request,ctx:Ctx,edit:boolean){
 if(!await getSessionUser())return denied();
 try{checkOrigin(req);const pid=BigInt((await ctx.params).id);const v=values.parse(await req.json());
 if((edit&&!v.id)||(!edit&&(!v.date||!v.startTime||!v.endTime)))return Response.json({error:'日付・開始時刻・終了時刻を確認してください'},{status:422});
 const result=await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(29472901)`;
  const old=edit?await tx.rehearsal.findFirst({where:{id:BigInt(v.id!),performanceId:pid}}):null;
  if(edit&&!old)throw new RehearsalError('稽古日程が見つかりません',404);
  const start=v.startTime??old?.startTime;const end=v.endTime??old?.endTime;if(!start||!end||start>=end)throw new RehearsalError('終了時刻は開始時刻より後に設定してください');
  const venue=await resolveVenue(tx,v,old??undefined);
  const data={...(v.date!==undefined?{date:new Date(v.date)}:{}),...(v.startTime!==undefined?{startTime:v.startTime}:{}),...(v.endTime!==undefined?{endTime:v.endTime}:{}),...(v.memo!==undefined?{memo:v.memo||null}:{}),...venue};
  return edit?await tx.rehearsal.update({where:{id:old!.id},data}):await tx.rehearsal.create({data:{...data,performanceId:pid,date:new Date(v.date!),startTime:v.startTime!,endTime:v.endTime!}});
 },{timeout:20000});return reply({id:result.id});
 }catch(e){return failure(e);}
}
export const POST=(req:Request,ctx:Ctx)=>save(req,ctx,false);
export const PUT=(req:Request,ctx:Ctx)=>save(req,ctx,true);
export async function DELETE(req:Request,{params}:Ctx){if(!await getSessionUser())return denied();try{checkOrigin(req);const pid=BigInt((await params).id);const {id}=z.object({id:z.string().regex(/^\d+$/)}).parse(await req.json());const result=await prisma.rehearsal.deleteMany({where:{id:BigInt(id),performanceId:pid}});return result.count?reply({ok:true}):Response.json({error:'稽古日程がありません'},{status:404});}catch(e){return failure(e);}}
