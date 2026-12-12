type NoticeRehearsal={startTime:string;location:string;room?:{name:string;facility:{id?:string;name:string;mapUrl:string|null}}|null};
type FacilityUse={first:boolean;last:boolean};
// DATE columns represent rehearsal days; ignore start times and room changes.
export function facilityUseForDay(rows:{date:Date;room:{facilityId:string}|null}[],day:string){
 const dates=new Map<string,{first:string;last:string}>();
 for(const row of rows){
  if(!row.room)continue;
  const id=row.room.facilityId,date=row.date.toISOString().slice(0,10),range=dates.get(id);
  if(!range)dates.set(id,{first:date,last:date});
  else{if(date<range.first)range.first=date;if(date>range.last)range.last=date;}
 }
 return new Map([...dates].map(([id,range])=>[id,{first:range.first===day,last:range.last===day}]));
}
export function rehearsalNoticeText(rows:NoticeRehearsal[],facilityUse:ReadonlyMap<string,FacilityUse>=new Map()){
 return rows.map(r=>{
  const location=r.room ? (r.room.name==='部屋指定なし'?r.room.facility.name:`${r.room.facility.name}(${r.room.name})`) : r.location.trim();
  if(!location||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.startTime))throw new Error('稽古場・開始時刻を設定してください');
  let url=r.room?.facility.mapUrl??'';
  try{if(!['https:','http:'].includes(new URL(url).protocol))url='';}catch{url='';}
  const use=r.room?.facility.id?facilityUse.get(r.room.facility.id):undefined;
  const additions:string[]=[];
  if(use?.first)additions.push(`${r.room!.facility.name}は今回の稽古では初めて利用する稽古場です、あらかじめマップで場所を確認の上お気をつけてお越しください！`);
  if(use?.last)additions.push(`そして、${r.room!.facility.name}を利用するのは明日が最後になります…！\nたくさんの思い出が詰まっている分少し寂しいですが、感謝の気持ちを噛み締めつつ明日も頑張りましょう！`);
  return [`お疲れさまです！`,`明日の稽古場は${location}です！${url?'\n'+url:''}`,`開始時間 ${r.startTime}〜`,...additions,'明日もよろしくお願いします！'].join('\n\n');
 }).join('\n\n────────\n\n');
}
export function noticeMessages(text:string){
 const result:{type:'text';text:string}[]=[];let chunk='';
 for(const char of text){if(chunk.length+char.length>4900){result.push({type:'text',text:chunk});chunk='';}chunk+=char;}
 if(chunk)result.push({type:'text',text:chunk});if(result.length>5)throw new Error('稽古案内が長すぎます');return result;
}
