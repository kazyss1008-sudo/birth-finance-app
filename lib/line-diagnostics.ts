type Check<T>={ok:true;status:number;value:T}|{ok:false;status:number|null;reason:'not_configured'|'invalid_group'|'network_error'|'provider_error'|'invalid_response'};

// Only read-only LINE endpoints; never return tokens, recipient IDs, or raw error bodies.
export async function inspectLineGroup(target:string|null){
 const token=process.env.LINE_CHANNEL_ACCESS_TOKEN;
 async function read<T>(path:string,parse:(value:any)=>T):Promise<Check<T>>{
  if(!token)return {ok:false,status:null,reason:'not_configured'};
  let response:Response;
  try{response=await fetch(`https://api.line.me/v2/bot/${path}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:AbortSignal.timeout(10000)});}
  catch{return {ok:false,status:null,reason:'network_error'};}
  if(!response.ok)return {ok:false,status:response.status,reason:'provider_error'};
  try{return {ok:true,status:response.status,value:parse(await response.json())};}
  catch{return {ok:false,status:response.status,reason:'invalid_response'};}
 }
 const invalid:Check<never>={ok:false,status:null,reason:'invalid_group'};
 const valid=!!target&&/^C[0-9a-f]{32}$/.test(target);
 const [quota,consumption,group,members]=await Promise.all([
  read('message/quota',v=>{if(!['limited','none'].includes(v.type)||v.type==='limited'&&!Number.isFinite(v.value))throw Error();return {type:String(v.type),limit:v.type==='limited'?Number(v.value):null};}),
  read('message/quota/consumption',v=>{if(!Number.isFinite(v.totalUsage))throw Error();return {used:Number(v.totalUsage)};}),
  valid?read(`group/${target}/summary`,v=>{if(typeof v.groupName!=='string')throw Error();return {name:v.groupName};}):Promise.resolve(invalid),
  valid?read(`group/${target}/members/count`,v=>{if(!Number.isFinite(v.count))throw Error();return {count:Number(v.count)};}):Promise.resolve(invalid),
 ]);
 return {quota,consumption,group,members};
}
