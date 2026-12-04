const {test,beforeEach}=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const original=Module._load;let admin=true,rows=[],queries=[];
const db={performance:{findUnique:async()=>({id:10n})},paymentMethod:{findMany:async({where})=>rows.filter(r=>r.performanceId===where.performanceId).sort((a,b)=>(a.sortOrder??0)-(b.sortOrder??0)||a.id.localeCompare(b.id)),aggregate:async({where})=>({_max:{sortOrder:Math.max(-1,...rows.filter(r=>r.performanceId===where.performanceId).map(r=>r.sortOrder??0))}}),findFirst:async({where})=>rows.find(r=>r.performanceId===where.performanceId&&r.name===where.name&&r.id!==where.id?.not),create:async({data})=>{rows.push({...data,id:crypto.randomUUID()})},updateMany:async q=>{queries.push(q);const r=rows.find(r=>r.id===q.where.id&&r.performanceId===q.where.performanceId);if(r)Object.assign(r,q.data);return {count:r?1:0}}},$transaction:async fn=>fn(db)};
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

const move=(id,direction='up')=>new Request('http://localhost/api',{method:'PATCH',headers:{'Content-Type':'application/json',origin:'http://localhost'},body:JSON.stringify({id,direction})});
test('reorder persists per-performance order, keeps first boundary, and new methods append',async()=>{
 for(const name of ['振込済み','招待','関係者'])await route.PUT(req({...body,name}),ctx);
 const [a,b,c]=rows.map(r=>r.id);
 assert.deepEqual(rows.map(r=>r.sortOrder),[0,1,2]);
 assert.equal((await route.PATCH(move(c),ctx)).status,200);
 let listed=await(await route.GET(new Request('http://localhost'),ctx)).json();
 assert.deepEqual(listed.map(r=>r.id),[a,c,b]);
 assert.equal(listed[1].prepaid,true);
 assert.equal((await route.PATCH(move(a),ctx)).status,200);
 await route.PUT(req({...body,name:'新規'}),ctx);
 listed=await(await route.GET(new Request('http://localhost'),ctx)).json();
 assert.deepEqual(listed.map(r=>r.name),['振込済み','関係者','招待','新規']);
 await route.PUT(req({...body,id:a,name:'改名'}),ctx);
 listed=await(await route.GET(new Request('http://localhost'),ctx)).json();assert.equal(listed[0].id,a);
});
test('reorder rejects unauthenticated, other-performance, invalid direction and cross-origin requests',async()=>{
 await route.PUT(req(body),ctx);const id=rows[0].id;
 admin=false;assert.equal((await route.PATCH(move(id),ctx)).status,401);admin=true;
 rows[0].performanceId=20n;assert.equal((await route.PATCH(move(id),ctx)).status,404);
 assert.equal((await route.PATCH(move(id,'sideways'),ctx)).status,422);
 const external=move(id);const bad=new Request(external,{headers:{origin:'http://other.invalid'}});
 assert.equal((await route.PATCH(bad,ctx)).status,403);
 assert.equal(rows[0].sortOrder,0);
});
