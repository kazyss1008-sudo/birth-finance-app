import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { lockPerformance } from '@/lib/tickets/service';
import { TicketError } from '@/lib/tickets/domain';
import { reply,failure,checkOrigin } from '@/lib/tickets/http';
const input=z.object({id:z.string().uuid().optional(),name:z.string().trim().min(1).max(100).refine(n=>n!=='当日精算','当日精算は標準の支払方法です'),castAllowed:z.boolean(),zeroAmount:z.boolean(),prepaid:z.boolean(),active:z.boolean()});
type Context={params:Promise<{id:string}>};
export async function GET(_req:Request,{params}:Context){try{
 if(!await getSessionUser())throw new TicketError('管理者ログインが必要です',401);
 const performanceId=BigInt((await params).id);
 return reply(await prisma.paymentMethod.findMany({where:{performanceId},orderBy:{name:'asc'}}));
}catch(e){return failure(e)}}
export async function PUT(req:Request,{params}:Context){try{
 checkOrigin(req);if(!await getSessionUser())throw new TicketError('管理者ログインが必要です',401);
 const performanceId=BigInt((await params).id);const {id,...data}=input.parse(await req.json());
 await prisma.$transaction(async tx=>{
  await lockPerformance(tx,performanceId);
  if(!await tx.performance.findUnique({where:{id:performanceId},select:{id:true}}))throw new TicketError('公演がありません',404);
  if(await tx.paymentMethod.findFirst({where:{performanceId,name:data.name,...(id?{id:{not:id}}:{})}}))throw new TicketError('同じ名前の支払方法が登録されています',409);
  if(id){const result=await tx.paymentMethod.updateMany({where:{id,performanceId},data});if(!result.count)throw new TicketError('支払方法がありません',404)}
  else await tx.paymentMethod.create({data:{...data,performanceId}});
 });return reply({ok:true});
}catch(e){return failure(e)}}
