const {test,beforeEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const original=Module._load;let admin=true,rows=[],queries=[];
const db={performance:{findUnique:async()=>({id:10n})},paymentMethod:{findMany:async({where})=>rows.filter(r=>r.performanceId===where.performanceId),findFirst:async({where})=>rows.find(r=>r.performanceId===where.performanceId&&r.name===where.name&&r.id!==where.id?.not),create:async({data})=>{rows.push({...data,id:crypto.randomUUID()})},updateMany:async q=>{queries.push(q);const r=rows.find(r=>r.id===q.where.id&&r.performanceId===q.where.performanceId);if(r)Object.assign(r,q.data);return {count:r?1:0}}},$transaction:async fn=>fn(db)};
Module._load=function(id,...args){if(id==='@/lib/prisma')return {prisma:db};if(id==='@/lib/auth')return {getSessionUser:async()=>admin?{}:null};if(id==='@/lib/tickets/service')return {lockPerformance:async()=>{}};return original.call(this,id,...args)};
const route=require('../app/api/performances/[id]/payment-methods/route.ts');const ctx={params:Promise.resolve({id:'10'})};
const body={name:'振込済み',castAllowed:false,zeroAmount:false,prepaid:true,active:true};
const req=data=>new Request('http://localhost/api',{method:'PUT',headers:{'Content-Type':'application/json',origin:'http://localhost'},body:JSON.stringify(data)});
beforeEach(()=>{admin=true;rows=[];queries=[]});
test('administrator can create and edit per-performance methods; duplicates and reserved default are rejected',async()=>{
 assert.equal((await route.PUT(req(body),ctx)).status,200);assert.equal(rows[0].performanceId,10n);
 assert.equal((await route.PUT(req(body),ctx)).status,409);
 assert.equal((await route.PUT(req({...body,name:'当日精算'}),ctx)).status,422);
 assert.equal((await route.PUT(req({...body,id:rows[0].id,castAllowed:true,zeroAmount:true}),ctx)).status,200);
 const response=await route.GET(new Request('http://localhost'),ctx);assert.equal((await response.json())[0].zeroAmount,true);
});
test('unauthenticated/cast callers cannot manage methods and cross-performance edit is rejected',async()=>{
 admin=false;assert.equal((await route.PUT(req(body),ctx)).status,401);assert.equal((await route.GET(new Request('http://localhost'),ctx)).status,401);
 admin=true;rows=[{...body,id:crypto.randomUUID(),performanceId:20n}];
 assert.equal((await route.PUT(req({...body,id:rows[0].id}),ctx)).status,404);assert.equal(rows[0].performanceId,20n);
});
