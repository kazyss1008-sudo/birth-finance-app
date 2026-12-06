import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { prisma } from '@/lib/prisma';
const schema=z.object({
 performanceId:z.string().regex(/^[1-9]\d{0,17}$/),castId:z.string().regex(/^[1-9]\d{0,17}$/).optional(),
 email:z.string().trim().email().max(254).transform(s=>s.toLowerCase()),
 currentPassword:z.string().min(1).max(72),
 newPassword:z.string().min(8).max(72).refine(s=>Buffer.byteLength(s,'utf8')<=72),
 confirmPassword:z.string().max(72),
}).refine(s=>s.newPassword===s.confirmPassword);
export async function POST(request:Request){
 const denied=()=>NextResponse.json({error:'メールアドレスまたは現在のパスワードが正しくありません'},{status:401});
 try{
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return NextResponse.json({error:'この送信元は許可されていません'},{status:403});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:'入力内容を確認してください。新しいパスワードは8文字以上・半角英数字なら72文字以内で、確認欄と同じ内容を入力してください。'},{status:400});
  const {performanceId,castId,email,currentPassword,newPassword}=parsed.data;
  // Share the login counter so changing endpoints cannot bypass its account limit.
  const window=Math.floor(Date.now()/(15*60*1000));
  const key=`cast-login:${performanceId}:${createHash('sha256').update(email).digest('hex').slice(0,32)}:${window}`;
  const attempt=await prisma.castLoginAttempt.upsert({where:{key},create:{key,expiresAt:new Date((window+1)*15*60*1000)},update:{count:{increment:1}}});
  if(attempt.count>10)return NextResponse.json({error:'試行回数が多いため、15分ほど待ってからお試しください'},{status:429});
  const where={performanceId:BigInt(performanceId),email:{equals:email,mode:'insensitive' as const},...(castId?{id:BigInt(castId)}:{})};
  const matches=await prisma.cast.findMany({where,take:2});const cast=matches.length===1?matches[0]:null;
  if(!cast?.schedulePasswordHash||!await bcrypt.compare(currentPassword,cast.schedulePasswordHash))return denied();
  const hash=await bcrypt.hash(newPassword,10);
  const changed=await prisma.$transaction(async tx=>{
   // Match the administrator account editor's lock order; recheck after hashing.
   await tx.$queryRaw`SELECT id FROM performances WHERE id = ${BigInt(performanceId)} FOR NO KEY UPDATE`;
   await tx.$queryRaw`SELECT id FROM casts WHERE id = ${cast.id} FOR UPDATE`;
   const current=await tx.cast.findMany({where,take:2});
   if(current.length!==1||current[0].id!==cast.id||current[0].scheduleAuthVersion!==cast.scheduleAuthVersion||current[0].schedulePasswordHash!==cast.schedulePasswordHash)return false;
   await tx.cast.update({where:{id:cast.id},data:{schedulePasswordHash:hash,scheduleAuthVersion:{increment:1}}});
   return true;
  },{maxWait:10000,timeout:15000});
  if(!changed)return NextResponse.json({error:'ログイン情報が更新されました。現在の情報でやり直してください'},{status:409});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:'パスワードを変更できませんでした。時間をおいてもう一度お試しください'},{status:503});}
}
