import {RehearsalError} from './rehearsal-http';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
export const venueName = z.string().trim().min(1).max(200).refine(v=>!/[\r\n]/.test(v));
export const mapUrl = z.string().trim().max(2000).refine(v=>!v || (()=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}})(), '地図URLはhttpまたはhttpsで入力してください').transform(v=>v||null);
export function roomLabel(facility: string, room: string) { const value=room === '部屋指定なし' ? facility : `${facility}(${room})`;if(value.length>200)throw new RehearsalError('施設名と部屋名は合わせて200文字以内にしてください');return value; }
export function splitVenue(value: string) {
 const text=value.trim();const match=text.match(/^(.*)[(（〈【]([^()（）〈〉【】]+)[)）〉】]$/)??text.match(/^(.*(?:集会所|地域センター))((?:(?:和室|洋室)[A-ZＡ-Ｚ0-9０-９]*|レクホール))$/);
 return {facility:match?.[1].trim()||text,room:match?.[2].trim().normalize('NFKC')||'部屋指定なし'};
}
export async function resolveVenue(tx:Prisma.TransactionClient, input:{roomId?:string|null;location?:string}, previous?:{roomId:string|null;location:string}) {
 if(input.roomId !== undefined) {
  if(!input.roomId)return {roomId:null,location:''};
  const room=await tx.rehearsalRoom.findUnique({where:{id:input.roomId},include:{facility:true}});
  if(!room||((!room.active||!room.facility.active)&&previous?.roomId!==room.id))throw new RehearsalError('利用可能な施設・部屋を選択してください');
  return {roomId:room.id,location:roomLabel(room.facility.name,room.name)};
 }
 // Compatibility for the old schedule app's text editor.
 if(input.location===undefined)return {};
 if(previous?.location===input.location)return {};
 if(!input.location.trim())return {roomId:null,location:''};
 const names=splitVenue(input.location);const facility=await tx.rehearsalFacility.upsert({where:{name:names.facility},create:{name:names.facility},update:{}});
 const room=await tx.rehearsalRoom.upsert({where:{facilityId_name:{facilityId:facility.id,name:names.room}},create:{facilityId:facility.id,name:names.room},update:{}});
 if((!facility.active||!room.active)&&previous?.roomId!==room.id)throw new RehearsalError('利用可能な施設・部屋を選択してください');
 return {roomId:room.id,location:input.location};
}
