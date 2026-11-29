type NoticeRehearsal={startTime:string;location:string;room?:{name:string;facility:{name:string;mapUrl:string|null}}|null};
export function rehearsalNoticeText(rows:NoticeRehearsal[]){
 return rows.map(r=>{
  const location=r.room ? (r.room.name==='部屋指定なし'?r.room.facility.name:`${r.room.facility.name}(${r.room.name})`) : r.location.trim();
  if(!location||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.startTime))throw new Error('稽古場・開始時刻を設定してください');
  let url=r.room?.facility.mapUrl??'';
  try{if(!['https:','http:'].includes(new URL(url).protocol))url='';}catch{url='';}
  return `お疲れさまです！\n\n明日の稽古場は${location}です！${url?'\n'+url:''}\n\n開始時間 ${r.startTime}〜\n\n明日もよろしくお願いします！`;
 }).join('\n\n────────\n\n');
}
export function noticeMessages(text:string){
 const result:{type:'text';text:string}[]=[];let chunk='';
 for(const char of text){if(chunk.length+char.length>4900){result.push({type:'text',text:chunk});chunk='';}chunk+=char;}
 if(chunk)result.push({type:'text',text:chunk});if(result.length>5)throw new Error('稽古案内が長すぎます');return result;
}
