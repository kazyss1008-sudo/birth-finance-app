const {test}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const original=Module._load;
const event=(date,facilityId,performanceId=1n)=>({date:new Date(date),performanceId,startTime:'13:00',location:'',room:{name:'和室',facilityId,facility:{id:facilityId,name:facilityId==='f1'?'最終施設':'初回施設',mapUrl:null}}});
const calendar=[event('2026-12-01','f1'),event('2027-01-01','f1'),event('2027-01-01','f2'),event('2027-01-03','f2'),event('2027-02-01','f1',2n)];
const db={rehearsalNoticeDelivery:{findUnique:async()=>null},performance:{findUnique:async()=>({id:1n})},rehearsalNoticeSetting:{findUnique:async()=>null},lineDestination:{findMany:async()=>[]},lineNotificationSetting:{findUnique:async()=>({schedulerOwner:'finance'})},rehearsal:{findFirst:async()=>calendar[1],findMany:async q=>{assert.equal(q.where.performanceId,1n);return calendar.filter(r=>r.performanceId===q.where.performanceId)}}};
Module._load=function(id,...args){if(id==='@/lib/prisma')return{prisma:db};if(id==='@/lib/auth')return{getSessionUser:async()=>({id:1n})};return original.call(this,id,...args)};
const {GET}=require('../app/api/performances/[id]/rehearsal-notice/route.ts');
test('preview includes the same performance-specific first and last facility wording as delivery',async()=>{
 const response=await GET(new Request('http://localhost/api/performances/1/rehearsal-notice'),{params:Promise.resolve({id:'1'})});assert.equal(response.status,200);
 const data=await response.json();assert.equal(data.preview.date,'2027-01-01');
 assert.match(data.preview.text,/そして、最終施設を利用するのは明日が最後になります…！/);
 assert.match(data.preview.text,/初回施設は今回の稽古では初めて利用する稽古場です/);
 assert.doesNotMatch(data.preview.text,/最終施設は今回|そして、初回施設/);
 assert.equal(data.preview.text.split('明日もよろしくお願いします！').length-1,2);
});
