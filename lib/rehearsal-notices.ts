import {prisma} from '@/lib/prisma';
import {pushLineMessages} from '@/lib/line';
import {japanDay,isEveningDeliveryWindow} from '@/lib/rehearsal-report';
import {noticeMessages} from './rehearsal-notice-text';
import {performanceRehearsalNoticeText} from './rehearsal-notice-content';
import {RehearsalError} from './rehearsal-http';

// Explicit administrator retry: the existing tomorrow payload and LINE retry key stay immutable.
export async function retryPerformanceRehearsalNotice(performanceId:bigint,day:string){
 if(day!==japanDay(new Date(),1))throw new RehearsalError('再送できるのは明日の稽古案内だけです',409);
 const delivery=await prisma.rehearsalNoticeDelivery.findUnique({where:{performanceId_day:{performanceId,day}}});
 if(!delivery)throw new RehearsalError('再送できる未送信の案内がありません',404);
 if(delivery.sentAt)return {sent:false,alreadySent:true};
 const [setting,global,destination,text]=await Promise.all([
  prisma.rehearsalNoticeSetting.findUnique({where:{performanceId}}),
  prisma.lineNotificationSetting.findUnique({where:{id:1}}),
  prisma.lineDestination.findUnique({where:{id:delivery.recipient}}),
  performanceRehearsalNoticeText(performanceId,day),
 ]);
 if(global?.schedulerOwner!=='finance'||!setting?.enabled)throw new RehearsalError('稽古案内の送信設定が無効です',409);
 if(setting.targetId!==delivery.recipient||destination?.type!=='group')throw new RehearsalError('保存済み案内の送信先が変更されています',409);
 if(!text||text!==delivery.text)throw new RehearsalError('保存済み案内と現在の稽古内容が異なります',409);
 if(day!==japanDay(new Date(),1))throw new RehearsalError('日付が変わったため再送を中止しました',409);
 await pushLineMessages(delivery.recipient,noticeMessages(delivery.text),`performance-rehearsal/${performanceId}/${day}`);
 await prisma.rehearsalNoticeDelivery.update({where:{id:delivery.id},data:{sentAt:new Date()}});
 return {sent:true,alreadySent:false};
}
export async function sendPerformanceRehearsalNotices(owner:'finance'|'schedule'){
 const now=new Date();if(!isEveningDeliveryWindow(now))return {sent:0,failed:0};
 const global=await prisma.lineNotificationSetting.findUnique({where:{id:1}});
 if((global?.schedulerOwner??'schedule')!==owner)return {sent:0,failed:0};
 const day=japanDay(now,1);const configs=await prisma.rehearsalNoticeSetting.findMany({where:{enabled:true}});
 let sent=0,failed=0;
 for(const config of configs){try{
  const target=config.targetId;if(!target)throw new Error('送信先が未設定です');
  const destination=await prisma.lineDestination.findUnique({where:{id:target}});if(destination?.type!=='group')throw new Error('グループを選択してください');
  const key={performanceId:config.performanceId,day};
  let delivery=await prisma.rehearsalNoticeDelivery.findUnique({where:{performanceId_day:key}});
  if(delivery?.sentAt)continue;
  if(!delivery){const text=await performanceRehearsalNoticeText(config.performanceId,day);if(!text)continue;
   noticeMessages(text);
   delivery=await prisma.rehearsalNoticeDelivery.upsert({where:{performanceId_day:key},create:{...key,recipient:target,text},update:{}});
  }
  if(delivery.sentAt)continue;
  if(delivery.recipient!==target)throw new Error('未送信の宛先が変更されました');
  const current=await prisma.rehearsalNoticeSetting.findUnique({where:{performanceId:config.performanceId}});
  const currentGlobal=await prisma.lineNotificationSetting.findUnique({where:{id:1}});
  if(!current?.enabled||current.targetId!==target||(currentGlobal?.schedulerOwner??'schedule')!==owner||!isEveningDeliveryWindow(new Date())||japanDay(new Date(),1)!==day)continue;
  const text=await performanceRehearsalNoticeText(config.performanceId,day);
  if(!text||text!==delivery.text)throw new Error('未送信の稽古案内が変更されました');
  await pushLineMessages(target,noticeMessages(delivery.text),`performance-rehearsal/${config.performanceId}/${day}`);
  await prisma.rehearsalNoticeDelivery.update({where:{id:delivery.id},data:{sentAt:new Date()}});sent++;
 }catch{failed++;console.error('Performance rehearsal notice failed',{performanceId:String(config.performanceId)});}}
 return {sent,failed};
}
