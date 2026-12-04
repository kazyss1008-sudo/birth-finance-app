const {test}=require('node:test');const assert=require('node:assert/strict');
const {resolvePayment,defaultPayment,receptionAmount}=require('../lib/tickets/payment.ts');
const {saleDetailRows}=require('../lib/tickets/sale-rows.ts');
const methods=[{id:'admin',name:'振込済み',castAllowed:false,zeroAmount:false,prepaid:true,active:true},{id:'free',name:'招待',castAllowed:true,zeroAmount:true,prepaid:false,active:true},{id:'stopped',name:'旧方法',castAllowed:true,zeroAmount:false,prepaid:false,active:false}];
test('public always uses standard payment; cast cannot choose administrator-only or stopped methods',()=>{
 assert.deepEqual(resolvePayment('public','admin',null,methods),defaultPayment);
 assert.throws(()=>resolvePayment('cast','admin',null,methods),/選択できません/);
 assert.throws(()=>resolvePayment('admin','stopped',null,methods),/選択できません/);
 assert.throws(()=>resolvePayment('admin','other-performance',null,methods),/選択できません/);
 assert.equal(resolvePayment('cast','free',null,methods).paymentZero,true);
});
test('booked payment terms survive master edits, stopping, and cast editing; explicit standard resets them',()=>{
 const old=resolvePayment('admin','admin',null,methods);
 assert.deepEqual(resolvePayment('cast','admin',old,[]),old);
 assert.deepEqual(resolvePayment('admin',undefined,old,[]),old);
 assert.deepEqual(resolvePayment('admin',null,old,[]),defaultPayment);
 assert.equal(resolvePayment('admin','free',old,methods).paymentZero,true);
});
test('prepaid retains normal sales and only zeros reception; zero-payment detail rows remain zero',()=>{
 const lines=[{name:'通常',ticketTypeId:'1',basePrice:6000,discount:1000,repeater:false,quantity:2},{name:'通常',ticketTypeId:'1',basePrice:6000,discount:1000,repeater:true,quantity:1}];
 const sale={id:'1',ticketCount:3,salesAmount:17000,paymentPrepaid:true,reservation:{lines},ticketType:'通常'};
 assert.equal(receptionAmount(sale),0);
 assert.equal(saleDetailRows([sale]).reduce((s,l)=>s+l.salesAmount,0),17000);
 assert.equal(saleDetailRows([{...sale,paymentZero:true,salesAmount:0}]).reduce((s,l)=>s+l.salesAmount,0),0);
 assert.equal(receptionAmount({salesAmount:6000,paymentPrepaid:false,paymentMethod:'代済という名前でも通常'}),6000);
 assert.equal(receptionAmount({salesAmount:6000,paymentPrepaid:null,paymentMethod:'代済'}),0);
});
