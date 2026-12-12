const {test,beforeEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const orig=Module._load;
const A='C'+'a'.repeat(32),B='C'+'b'.repeat(32);let configs,deliveries,rows,globalSetting,pushes,fail,queries,disableOnRead;
const db={lineNotificationSetting:{findUnique:async()=>globalSetting},rehearsalNoticeSetting:{findMany:async()=>configs,findUnique:async({where})=>{const c=configs.find(c=>c.performanceId===where.performanceId);return disableOnRead?{...c,enabled:false}:c;}},lineDestination:{findUnique:async({where})=>({id:where.id,type:where.id.startsWith('C')?'group':'user'})},rehearsal:{findMany:async q=>{queries.push(q);return rows.filter(r=>r.performanceId===q.where.performanceId)}},rehearsalNoticeDelivery:{findUnique:async({where})=>deliveries.get(String(where.performanceId_day.performanceId)),upsert:async({create})=>{const key=String(create.performanceId);if(!deliveries.has(key))deliveries.set(key,{...create,id:key,sentAt:null});return deliveries.get(key)},update:async({where,data})=>Object.assign(deliveries.get(where.id),data)}};
Module._load=function(id,...args){if(id==='@/lib/prisma')return{prisma:db};if(id==='@/lib/line')return{pushLineMessages:async(target,messages,key)=>{pushes.push({target,messages,key});if(fail)throw Error('network')}};return orig.call(this,id,...args)};
const {sendPerformanceRehearsalNotices:run}=require('../lib/rehearsal-notices.ts');const {rehearsalNoticeText,noticeMessages}=require('../lib/rehearsal-notice-text.ts');
const rehearsal={performanceId:1n,date:new Date('2027-01-01'),startTime:'13:00',location:'旧名',room:{facilityId:'facility-1',name:'和室A',facility:{id:'facility-1',name:'地域センター',mapUrl:'https://maps.google.com/test'}}};
beforeEach(t=>{t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-31T11:30:00Z')});configs=[{performanceId:1n,enabled:true,targetId:A},{performanceId:2n,enabled:true,targetId:B}];deliveries=new Map();rows=[rehearsal,{...rehearsal,performanceId:2n}];globalSetting={schedulerOwner:'finance'};pushes=[];queries=[];fail=false;disableOnRead=false;});
test('exact requested text uses facility map and room, omitting map line when unset',()=>{
 assert.equal(rehearsalNoticeText([rehearsal]),'お疲れさまです！\n\n明日の稽古場は地域センター(和室A)です！\nhttps://maps.google.com/test\n\n開始時間 13:00〜\n\n明日もよろしくお願いします！');
 const noMap={...rehearsal,room:{...rehearsal.room,facility:{...rehearsal.room.facility,mapUrl:null}}};assert.match(rehearsalNoticeText([noMap]),/です！\n\n開始時間/);assert.doesNotMatch(rehearsalNoticeText([noMap]),/https|地図/);
 assert.doesNotMatch(rehearsalNoticeText([{...rehearsal,room:{...rehearsal.room,facility:{name:'会場',mapUrl:'javascript:alert(1)'}}}]),/javascript/);
});
test('each performance receives only its own notice and once per day; Japan year rollover is correct',async()=>{
 assert.deepEqual(await run('finance'),{sent:2,failed:0});assert.deepEqual(pushes.map(p=>p.target),[A,B]);
 assert.ok(queries.every(q=>[1n,2n].includes(q.where.performanceId)));
 assert.ok([...deliveries.values()].every(d=>d.day==='2027-01-01'));
 assert.notEqual(pushes[0].key,pushes[1].key);assert.doesNotMatch(pushes[0].messages[0].text,/スケジュールの確認/);
 assert.deepEqual(await run('finance'),{sent:0,failed:0});assert.equal(pushes.length,2);
});
test('only the current owner sends; disabled settings, empty days, and non-group targets do not send',async()=>{
 assert.deepEqual(await run('schedule'),{sent:0,failed:0});assert.equal(pushes.length,0);
 configs=[];await run('finance');assert.equal(pushes.length,0);
 configs=[{performanceId:1n,enabled:true,targetId:A}];rows=[];await run('finance');assert.equal(pushes.length,0);
 configs[0].targetId='U'+'a'.repeat(32);const log=console.error;console.error=()=>{};try{assert.equal((await run('finance')).failed,1)}finally{console.error=log}assert.equal(pushes.length,0);
});
test('failures retry the same saved payload and key; target changes never redirect an unsent notice',async()=>{
 configs=configs.slice(0,1);fail=true;const log=console.error;console.error=()=>{};try{
  assert.equal((await run('finance')).failed,1);const attempted=pushes[0];fail=false;await run('finance');assert.deepEqual(pushes[1],attempted);
  deliveries.get('1').sentAt=null;configs[0].targetId=B;assert.equal((await run('finance')).failed,1);assert.equal(pushes.length,2);
 }finally{console.error=log}
});
test('pause immediately before send prevents delivery; changed or deleted rehearsal blocks stale notice',async()=>{
 configs=configs.slice(0,1);disableOnRead=true;await run('finance');assert.equal(pushes.length,0);disableOnRead=false;
 rows=[{...rehearsal,startTime:'14:00'}];const log=console.error;console.error=()=>{};try{assert.equal((await run('finance')).failed,1);assert.equal(pushes.length,0)}finally{console.error=log}
});
test('20:00 inclusive and 21:00 exclusive, with no late or early sends',async t=>{
 for(const time of ['2026-12-31T10:59:59Z','2026-12-31T12:00:00Z']){t.mock.timers.setTime(new Date(time).getTime());assert.deepEqual(await run('finance'),{sent:0,failed:0});}
 assert.equal(pushes.length,0);t.mock.timers.setTime(new Date('2026-12-31T11:00:00Z').getTime());assert.equal((await run('finance')).sent,2);
});
test('multiple rehearsals are included and UTF-16 chunks stay within LINE limits without extra app text',()=>{
 const text=rehearsalNoticeText([rehearsal,{...rehearsal,startTime:'18:00'}]);assert.match(text,/13:00〜[\s\S]*18:00〜/);
 const messages=noticeMessages('😀'.repeat(5000));assert.ok(messages.every(m=>m.text.length<=4900));assert.equal(messages.map(m=>m.text).join(''),'😀'.repeat(5000));assert.throws(()=>noticeMessages('a'.repeat(25000)));
});
test('facility milestones use only this performance, and changes to other days block a stale notice',async()=>{
 rows=[{...rehearsal,date:new Date('2026-12-01')},rehearsal,{...rehearsal,date:new Date('2027-02-01')},{...rehearsal,performanceId:2n}];
 assert.deepEqual(await run('finance'),{sent:2,failed:0});
 assert.doesNotMatch(pushes[0].messages[0].text,/初めて|最後/);
 assert.match(pushes[1].messages[0].text,/初めて[\s\S]*明日が最後/);
 configs=configs.slice(0,1);deliveries=new Map();pushes=[];rows=[rehearsal];fail=true;
 const log=console.error;console.error=()=>{};try{
  await run('finance');assert.equal(pushes.length,1);
  fail=false;rows.push({...rehearsal,date:new Date('2027-02-01')});
  assert.equal((await run('finance')).failed,1);assert.equal(pushes.length,1);
 }finally{console.error=log}
});
