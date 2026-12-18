const {test,beforeEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const original=Module._load;
const target='C'+'a'.repeat(32);let delivery,setting,globalSetting,staff,pushes,stored,failed;
const db={rehearsalNoticeDelivery:{findUnique:async({where})=>where.performanceId_day.performanceId===3n?delivery:null,update:async({data})=>{stored++;Object.assign(delivery,data);return delivery;}},rehearsalNoticeSetting:{findUnique:async()=>setting},lineNotificationSetting:{findUnique:async()=>globalSetting},lineDestination:{findUnique:async()=>({type:'group'})}};
Module._load=function(id,...args){if(id==='@/lib/prisma')return{prisma:db};if(id==='@/lib/auth')return{getSessionUser:async()=>staff?{id:1n}:null};if(id==='./rehearsal-notice-content')return{performanceRehearsalNoticeText:async()=> '保存済み案内'};if(id==='@/lib/line')return{pushLineMessages:async(target,messages,key)=>{pushes.push({target,messages,key});if(failed)throw Error('failure');}};return original.call(this,id,...args)};
const {retryPerformanceRehearsalNotice:retry}=require('../lib/rehearsal-notices.ts');
const {POST}=require('../app/api/performances/[id]/rehearsal-notice/retry/route.ts');
beforeEach(t=>{t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-18T14:00:00Z')});delivery={id:'saved',recipient:target,text:'保存済み案内',sentAt:null};setting={enabled:true,targetId:target};globalSetting={schedulerOwner:'finance'};staff=true;pushes=[];stored=0;failed=false;});
test('manual retry works after the evening window using the original payload/key, and skips sent records',async()=>{
 assert.deepEqual(await retry(3n,'2026-12-19'),{sent:true,alreadySent:false});
 assert.deepEqual(pushes,[{target,messages:[{type:'text',text:'保存済み案内'}],key:'performance-rehearsal/3/2026-12-19'}]);assert.equal(stored,1);
 assert.deepEqual(await retry(3n,'2026-12-19'),{sent:false,alreadySent:true});assert.equal(pushes.length,1);assert.equal(stored,1);
});
test('wrong day/performance, changed content or target, and disabled settings prevent sends',async()=>{
 await assert.rejects(retry(3n,'2026-12-20'),/明日の/);await assert.rejects(retry(4n,'2026-12-19'),/ありません/);
 delivery.text='別の内容';await assert.rejects(retry(3n,'2026-12-19'),/異なります/);delivery.text='保存済み案内';
 setting.targetId='C'+'b'.repeat(32);await assert.rejects(retry(3n,'2026-12-19'),/送信先/);setting.targetId=target;
 setting.enabled=false;await assert.rejects(retry(3n,'2026-12-19'),/無効/);setting.enabled=true;
 globalSetting.schedulerOwner='schedule';await assert.rejects(retry(3n,'2026-12-19'),/無効/);assert.equal(pushes.length,0);
});
test('failure never marks sent and the next attempt retains the same LINE key',async()=>{
 failed=true;await assert.rejects(retry(3n,'2026-12-19'));assert.equal(delivery.sentAt,null);assert.equal(stored,0);
 failed=false;await retry(3n,'2026-12-19');assert.deepEqual(pushes[0],pushes[1]);assert.equal(stored,1);
});
test('authentication and origin are checked before retry, body cannot override recipient/text',async()=>{
 const req=(origin,extra={})=>new Request('https://example.invalid/api/retry',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({day:'2026-12-19',...extra})});
 const ctx={params:Promise.resolve({id:'3'})};staff=false;assert.equal((await POST(req('https://example.invalid'),ctx)).status,401);
 staff=true;assert.equal((await POST(req('https://evil.invalid'),ctx)).status,403);assert.equal(pushes.length,0);
 const response=await POST(req('https://example.invalid',{recipient:'different',text:'altered'}),ctx);assert.equal(response.status,200);assert.equal(pushes[0].target,target);assert.equal(pushes[0].messages[0].text,'保存済み案内');
});
