const {test,beforeEach}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module'),bcrypt=require('bcryptjs');const original=Module._load;let rows,count,keys,updates,race;
const db={castLoginAttempt:{upsert:async q=>{keys.push(q.where.key);return {count}}},cast:{findMany:async({where})=>rows.filter(r=>r.performanceId===where.performanceId&&r.email.toLowerCase()===where.email.equals&&(!where.id||where.id===r.id)).map(r=>({...r})),update:async q=>{updates.push(q);const r=rows.find(r=>r.id===q.where.id);r.schedulePasswordHash=q.data.schedulePasswordHash;r.scheduleAuthVersion++;return r}},$queryRaw:async()=>{if(race){race();race=null}return []},$transaction:async fn=>fn(db)};
Module._load=function(id,...args){if(id==='@/lib/prisma')return {prisma:db};return original.call(this,id,...args)};
const {POST}=require('../app/api/cast/change-password/route.ts');
const input={performanceId:'10',email:'cast@example.invalid',currentPassword:'old-test-password',newPassword:'new-test-password',confirmPassword:'new-test-password'};
const req=(extra={},origin='http://localhost')=>new Request('http://localhost/api/cast/change-password',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify({...input,...extra})});
beforeEach(async()=>{rows=[{id:2n,performanceId:10n,email:input.email,schedulePasswordHash:await bcrypt.hash(input.currentPassword,4),scheduleAuthVersion:3}];count=1;keys=[];updates=[];race=null});
test('current credentials change only the matching cast and revoke prior session version',async()=>{
 const response=await POST(req({email:' CAST@example.invalid '}));assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.equal(rows[0].scheduleAuthVersion,4);assert.equal(await bcrypt.compare(input.newPassword,rows[0].schedulePasswordHash),true);assert.equal(await bcrypt.compare(input.currentPassword,rows[0].schedulePasswordHash),false);assert.equal(updates[0].where.id,2n);assert.match(keys[0],/^cast-login:10:[a-f0-9]{32}:\d+$/);assert.equal(keys[0].includes(input.email),false);
});
test('wrong password, duplicate email, another performance and legacy cast mismatch cannot write',async()=>{
 for(const extra of [{currentPassword:'wrong-password'},{performanceId:'11'},{castId:'3'}])assert.equal((await POST(req(extra))).status,401);
 rows.push({...rows[0],id:3n});assert.equal((await POST(req())).status,401);assert.equal(updates.length,0);
});
test('cross-origin, mismatched confirmation, weak and bcrypt-truncated passwords are rejected before access',async()=>{
 assert.equal((await POST(req({},'https://untrusted.invalid'))).status,403);
 for(const extra of [{confirmPassword:'different-password'},{newPassword:'short',confirmPassword:'short'},{newPassword:'あ'.repeat(25),confirmPassword:'あ'.repeat(25)}])assert.equal((await POST(req(extra))).status,400);
 assert.equal(keys.length,0);assert.equal(updates.length,0);
});
test('password change shares login attempt limiting and prevents lost administrator resets',async()=>{
 count=11;assert.equal((await POST(req())).status,429);assert.equal(updates.length,0);
 count=1;race=()=>rows[0].scheduleAuthVersion++;assert.equal((await POST(req())).status,409);assert.equal(updates.length,0);
});
test('legacy URL can change its own registered credentials',async()=>{assert.equal((await POST(req({castId:'2'}))).status,200)});
