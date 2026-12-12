import {prisma} from '@/lib/prisma';
import {facilityUseForDay,rehearsalNoticeText} from './rehearsal-notice-text';

// Share the same performance-scoped calendar and text between preview and delivery.
export async function performanceRehearsalNoticeText(performanceId:bigint,day:string){
 const calendar=await prisma.rehearsal.findMany({
  where:{performanceId},include:{room:{include:{facility:true}}},
  orderBy:[{date:'asc'},{startTime:'asc'},{id:'asc'}],
 });
 const rows=calendar.filter(row=>row.date.toISOString().slice(0,10)===day);
 return rows.length?rehearsalNoticeText(rows,facilityUseForDay(calendar,day)):null;
}
