const {test,beforeEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const orig=Module._load;let staff,updated,deleted,query,body;
const old={id:9n,performanceId:10n,roomId:'r1',location:'施設(和室)',date:new Date('2027-01-01'),startTime:'13:00',endTime:'21:00'};
const room={id:'r1',name:'和室',active:true,facilityId:'f1',facility:{id:'f1',name:'施設',active:true,mapUrl:null}};
const db={$queryRaw:async()=>[],rehearsal:{findFirst:async q=>{query=q;return q.where.performanceId===10n?old:null},update:async q=>{updated++;body=q.data;return{...old,...q.data}},deleteMany:async q=>{query=q;deleted++;return{count:q.where.performanceId===10n?1:0}}},rehearsalRoom:{findUnique:async()=>room},performance:{findUnique:async()=>({id:10n})}};db.$transaction=async fn=>fn(db);
Module._load=function(id,...args){if(id==='@/lib/prisma')return{prisma:db};if(id==='@/lib/auth')return{getSessionUser:async()=>staff?{}:null};return orig.call(this,id,...args)};
const route=require('../app/api/performances/[id]/rehearsals/route.ts');const venue=require('../app/api/rehearsal-venues/route.ts');const notice=require('../app/api/performances/[id]/rehearsal-notice/route.ts');const {splitVenue}=require('../lib/rehearsal-venues.ts');
const ctx=id=>({params:Promise.resolve({id})});const req=(value,origin)=>new Request('http://localhost/api/test',{method:'PUT',headers:origin?{origin}:{},body:JSON.stringify(value)});
beforeEach(()=>{staff=true;updated=0;deleted=0;room.active=true;});
test('facility/room splitting covers existing bracket and legacy suffix spellings',()=>{
 for(const value of ['下板橋駅前集会所(和室)','下板橋駅前集会所（和室）','下板橋駅前集会所〈和室〉','下板橋駅前集会所和室'])assert.deepEqual(splitVenue(value),{facility:'下板橋駅前集会所',room:'和室'});
 assert.deepEqual(splitVenue('板橋地域センターレクホール'),{facility:'板橋地域センター',room:'レクホール'});
 assert.deepEqual(splitVenue('志村坂上地域センター(和室Ａ)'),{facility:'志村坂上地域センター',room:'和室A'});
 assert.deepEqual(splitVenue('稽古場未定'),{facility:'稽古場未定',room:'部屋指定なし'});
});
test('venue, notice and rehearsal routes require staff login and reject cross-origin changes',async()=>{
 staff=false;assert.equal((await venue.GET()).status,401);assert.equal((await notice.GET(req({}),ctx('10'))).status,401);assert.equal((await route.PUT(req({id:'9'}),ctx('10'))).status,401);
 staff=true;assert.equal((await route.PUT(req({id:'9'},'https://other.example'),ctx('10'))).status,403);assert.equal(updated,0);
});
test('editing and deletion are constrained to the selected performance',async()=>{
 assert.equal((await route.PUT(req({id:'9',roomId:'r1'}),ctx('99'))).status,404);assert.equal(updated,0);
 assert.equal((await route.DELETE(req({id:'9'}),ctx('99'))).status,404);assert.deepEqual(query.where,{id:9n,performanceId:99n});
});
test('selected room gives canonical display text; invalid dates and reversed times cause no write',async()=>{
 assert.equal((await route.PUT(req({id:'9',roomId:'r1',startTime:'14:00'}),ctx('10'))).status,200);assert.equal(body.location,'施設(和室)');assert.equal(body.roomId,'r1');
 updated=0;assert.equal((await route.PUT(req({id:'9',date:'2027-02-30'}),ctx('10'))).status,422);assert.equal((await route.PUT(req({id:'9',startTime:'22:00'}),ctx('10'))).status,422);assert.equal(updated,0);
});
