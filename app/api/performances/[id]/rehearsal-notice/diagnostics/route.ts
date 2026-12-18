import {getSessionUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {inspectLineGroup} from '@/lib/line-diagnostics';
import {performanceRehearsalNoticeText} from '@/lib/rehearsal-notice-content';
import {japanDay} from '@/lib/rehearsal-report';
import {z} from 'zod';

export const maxDuration=60;
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 if(!await getSessionUser())return json({error:'ログインしてください'},401);
 const id=z.string().regex(/^\d+$/).safeParse((await params).id);
 const rawDay=new URL(request.url).searchParams.get('day')??japanDay(new Date(),1);
 const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!isNaN(new Date(d).getTime())&&new Date(d).toISOString().slice(0,10)===d).safeParse(rawDay);
 if(!id.success||!day.success)return json({error:'公演・日付を確認してください'},422);
 try{
  const performanceId=BigInt(id.data);
  const performance=await prisma.performance.findUnique({where:{id:performanceId},select:{name:true}});
  if(!performance)return json({error:'公演がありません'},404);
  const [setting,delivery,currentText]=await Promise.all([
   prisma.rehearsalNoticeSetting.findUnique({where:{performanceId}}),
   prisma.rehearsalNoticeDelivery.findUnique({where:{performanceId_day:{performanceId,day:day.data}}}),
   performanceRehearsalNoticeText(performanceId,day.data),
  ]);
  const line=await inspectLineGroup(setting?.targetId??null);
  return json({performance:performance.name,day:day.data,enabled:setting?.enabled??false,hasRehearsal:!!currentText,
   delivery:delivery?{createdAt:delivery.createdAt,sentAt:delivery.sentAt,matchesCurrentText:delivery.text===currentText,matchesCurrentTarget:delivery.recipient===setting?.targetId}:null,line});
 }catch{return json({error:'診断情報を取得できませんでした'},503);}
}
