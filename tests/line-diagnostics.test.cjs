const {test,beforeEach,afterEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const original=Module._load;
let calls,staff,dbCalls;const target='C'+'a'.repeat(32);const savedFetch=global.fetch;
Module._load=function(id,...args){if(id==='@/lib/auth')return {getSessionUser:async()=>staff?{id:1n}:null};if(id==='@/lib/prisma')return{prisma:{performance:{findUnique:async()=>{dbCalls++;return null;}}}};return original.call(this,id,...args)};
const {inspectLineGroup}=require('../lib/line-diagnostics.ts');
const {GET}=require('../app/api/performances/[id]/rehearsal-notice/diagnostics/route.ts');
beforeEach(()=>{calls=[];staff=true;dbCalls=0;process.env.LINE_CHANNEL_ACCESS_TOKEN='fake-test-token';global.fetch=async(url,options)=>{calls.push({url,options});const body=url.endsWith('/consumption')?{totalUsage:18}:url.endsWith('/quota')?{type:'limited',value:200}:url.endsWith('/count')?{count:30}:{groupName:'確認グループ',groupId:target,pictureUrl:'https://example.invalid/private'};return Response.json(body);};});
afterEach(()=>{global.fetch=savedFetch;delete process.env.LINE_CHANNEL_ACCESS_TOKEN;});
test('only GET checks run; output includes useful quota/group checks without secrets or group identifiers',async()=>{
 const result=await inspectLineGroup(target);assert.equal(calls.length,4);assert.ok(calls.every(c=>!c.options.method||c.options.method==='GET'));
 assert.equal(result.quota.value.limit,200);assert.equal(result.consumption.value.used,18);assert.equal(result.members.value.count,30);assert.equal(result.group.value.name,'確認グループ');
 const text=JSON.stringify(result);assert.doesNotMatch(text,/fake-test-token|pictureUrl/);assert.ok(!text.includes(target));
});
test('provider rejection and network errors retain status without exposing response bodies',async()=>{
 global.fetch=async url=>url.endsWith('/summary')?Response.json({message:'private target details'},{status:404}):Promise.reject(Error('secret transport detail'));
 const result=await inspectLineGroup(target);assert.deepEqual(result.group,{ok:false,status:404,reason:'provider_error'});assert.equal(result.quota.reason,'network_error');assert.doesNotMatch(JSON.stringify(result),/private|secret/);
});
test('missing token makes no requests, invalid group never changes the fixed host/path',async()=>{
 delete process.env.LINE_CHANNEL_ACCESS_TOKEN;assert.equal((await inspectLineGroup(target)).quota.reason,'not_configured');assert.equal(calls.length,0);
 process.env.LINE_CHANNEL_ACCESS_TOKEN='fake-test-token';const result=await inspectLineGroup('https://bad.invalid/');assert.equal(result.group.reason,'invalid_group');assert.equal(calls.length,2);assert.ok(calls.every(c=>c.url.startsWith('https://api.line.me/v2/bot/message/')));
});
test('diagnostics require staff and valid inputs before any database or LINE requests',async()=>{
 staff=false;assert.equal((await GET(new Request('http://localhost/api/check'),{params:Promise.resolve({id:'3'})})).status,401);assert.equal(dbCalls,0);assert.equal(calls.length,0);
 staff=true;assert.equal((await GET(new Request('http://localhost/api/check?day=2026-02-30'),{params:Promise.resolve({id:'3'})})).status,422);assert.equal(dbCalls,0);
});
