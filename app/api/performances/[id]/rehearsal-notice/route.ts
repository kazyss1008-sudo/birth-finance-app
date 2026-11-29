import {prisma} from '@/lib/prisma';
import {getSessionUser} from '@/lib/auth';
import {reply,failure,checkOrigin} from '@/lib/rehearsal-http';
import {japanDay} from '@/lib/rehearsal-report';
import {rehearsalNoticeText} from '@/lib/rehearsal-notice-text';
import {z} from 'zod';
type Ctx={params:Promise<{id:string}>};
export async function GET(_req:Request,{params}:Ctx){
 if(!await getSessionUser())return Response.json({error:'ログインしてください'},{status:401});
 try{const pid=BigInt((await params).id);const performance=await prisma.performance.findUnique({where:{id:pid},select:{id:true}});if(!performance)return Response.json({error:'公演がありません'},{status:404});
 const [setting,destinations,global,next]=await Promise.all([
  prisma.rehearsalNoticeSetting.findUnique({where:{performanceId:pid}}),
  prisma.lineDestination.findMany({where:{type:'group'},select:{id:true,name:true},orderBy:{name:'asc'}}),
  prisma.lineNotificationSetting.findUnique({where:{id:1}}),
  prisma.rehearsal.findFirst({where:{performanceId:pid,date:{gte:new Date(japanDay(new Date(),1))}},orderBy:[{date:'asc'},{startTime:'asc'}]})
 ]);
 let preview=null;if(next){const rows=await prisma.rehearsal.findMany({where:{performanceId:pid,date:next.date},include:{room:{include:{facility:true}}},orderBy:[{startTime:'asc'},{id:'asc'}]});try{preview={date:next.date.toISOString().slice(0,10),text:rehearsalNoticeText(rows)}}catch{preview={date:next.date.toISOString().slice(0,10),text:'稽古場・開始時刻を設定すると本文を確認できます。'}}}
 return reply({setting:setting??{enabled:false,targetId:null},destinations,owner:global?.schedulerOwner??'schedule',preview});
 }catch(e){return failure(e);}
}
export async function PUT(req:Request,{params}:Ctx){
 if(!await getSessionUser())return Response.json({error:'ログインしてください'},{status:401});
 try{checkOrigin(req);const pid=BigInt((await params).id);const input=z.object({enabled:z.boolean(),targetId:z.string().regex(/^C[0-9a-f]{32}$/).nullable()}).parse(await req.json());
 if(!await prisma.performance.findUnique({where:{id:pid},select:{id:true}}))return Response.json({error:'公演がありません'},{status:404});
 if(input.enabled&&!input.targetId)return Response.json({error:'送信先グループを選択してください'},{status:422});
 if(input.targetId){const target=await prisma.lineDestination.findUnique({where:{id:input.targetId}});if(target?.type!=='group')return Response.json({error:'LINEグループ内で「通知登録」を送信してから選択してください'},{status:422});}
 await prisma.rehearsalNoticeSetting.upsert({where:{performanceId:pid},create:{performanceId:pid,...input},update:input});return reply({ok:true});
 }catch(e){return failure(e);}
}
