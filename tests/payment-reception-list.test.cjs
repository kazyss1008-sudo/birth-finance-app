const {test}=require('node:test');const assert=require('node:assert/strict');const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');const Module=require('node:module');const original=Module._load;
const base={performanceId:10n,visitedAt:new Date('2099-12-20T14:00:00Z'),ticketCount:1,salesAmount:6000,ticketType:'通常',paymentMethod:'事前精算',paymentZero:false,customerKana:null,handledCastName:'Birth',note:null,reservationNo:'B-12201400-0001'};
Module._load=function(id,...args){if(id==='@/lib/prisma')return {prisma:{performance:{findUnique:async()=>({name:'確認公演'})},sale:{findMany:async()=>[{...base,id:1n,customerName:'代済客',paymentPrepaid:true},{...base,id:2n,customerName:'通常客',paymentPrepaid:false},{...base,id:3n,customerName:'招待客',paymentPrepaid:false,paymentZero:true,salesAmount:0}]}}};if(id==='./ShareButton')return {ShareButton:()=>null};return original.call(this,id,...args)};
global.React=React;
const Page=require('../app/performances/[id]/reservation-list/page.tsx').default;
test('printed reception list actually renders prepaid as zero while normal sale remains 6000',async()=>{
 const html=renderToStaticMarkup(await Page({params:Promise.resolve({id:'10'}),searchParams:Promise.resolve({visitedAt:'2099-12-20T14:00:00Z'})}));
 for(const [name,value]of [['代済客','¥0'],['通常客','¥6,000'],['招待客','¥0']]){
 const row=html.match(new RegExp(`<tr[^>]*>(?:(?!</tr>)[\\s\\S])*?${name}(?:(?!</tr>)[\\s\\S])*?</tr>`))?.[0];assert.ok(row,name);assert.ok(row.includes(value),row);
 }
});
