import {prisma} from '@/lib/prisma';
import {getSessionUser} from '@/lib/auth';
import {reply, failure, checkOrigin} from '@/lib/rehearsal-http';
import {z} from 'zod';
import {venueName,mapUrl,roomLabel} from '@/lib/rehearsal-venues';
const facility=z.object({kind:z.literal('facility'),id:z.string().optional(),name:venueName,mapUrl:mapUrl,active:z.boolean()});
const room=z.object({kind:z.literal('room'),id:z.string().optional(),facilityId:z.string().min(1),name:venueName,active:z.boolean()});
const input=z.discriminatedUnion('kind',[facility,room]);
export async function GET(){if(!await getSessionUser())return replyError();return reply(await prisma.rehearsalFacility.findMany({orderBy:{name:'asc'},include:{rooms:{orderBy:{name:'asc'}}}}));}
function replyError(){return Response.json({error:'ログインしてください'},{status:401});}
async function save(req:Request,edit:boolean){
 if(!await getSessionUser())return replyError();
 try{checkOrigin(req);const value=input.parse(await req.json());if(edit&&!value.id)return Response.json({error:'IDが必要です'},{status:400});
 await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(29472901)`;
  if(value.kind==='facility'){
   const data={name:value.name,mapUrl:value.mapUrl,active:value.active};
   const saved=edit?await tx.rehearsalFacility.update({where:{id:value.id},data}):await tx.rehearsalFacility.create({data});
   if(edit){const rooms=await tx.rehearsalRoom.findMany({where:{facilityId:saved.id}});for(const r of rooms)await tx.rehearsal.updateMany({where:{roomId:r.id},data:{location:roomLabel(saved.name,r.name)}});}
  }else{
   const parent=await tx.rehearsalFacility.findUnique({where:{id:value.facilityId}});if(!parent)throw new Error('施設が見つかりません');
   if(edit){const previous=await tx.rehearsalRoom.findUnique({where:{id:value.id}});if(!previous||previous.facilityId!==value.facilityId)throw new Error('部屋の施設は変更できません');}
   const data={facilityId:value.facilityId,name:value.name,active:value.active};
   const saved=edit?await tx.rehearsalRoom.update({where:{id:value.id},data}):await tx.rehearsalRoom.create({data});
   if(edit)await tx.rehearsal.updateMany({where:{roomId:saved.id},data:{location:roomLabel(parent.name,saved.name)}});
  }
 },{timeout:20000});return reply({ok:true});
 }catch(error){if((error as {code?:string}).code==='P2002')return Response.json({error:'同じ名前が登録されています'},{status:409});return failure(error);}
}
export const POST=(req:Request)=>save(req,false);
export const PUT=(req:Request)=>save(req,true);
