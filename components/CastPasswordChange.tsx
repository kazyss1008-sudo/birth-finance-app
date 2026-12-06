'use client';
import {useState} from 'react';
export function CastPasswordChange({performanceId,castId,email:initialEmail,onDone,onCancel}:{performanceId:string;castId?:string;email:string;onDone:(email:string)=>void;onCancel:()=>void}){
 const [email,setEmail]=useState(initialEmail),[current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 return <form onSubmit={async e=>{e.preventDefault();setError('');if(next!==confirm){setError('新しいパスワードが一致しません');return}if(new TextEncoder().encode(next).length>72){setError('新しいパスワードは72バイト以内で入力してください');return}setBusy(true);try{const r=await fetch('/api/cast/change-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({performanceId,castId,email,currentPassword:current,newPassword:next,confirmPassword:confirm})});const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.error||'変更結果を確認できませんでした。新しいパスワードでログインをお試しください');setCurrent('');setNext('');setConfirm('');onDone(email)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>
 <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}><div className="grid">
 <p>現在のパスワードを確認して変更します。変更後は新しいパスワードでログインしてください。</p>
 <label>メールアドレス<input className="input" type="email" required autoComplete="username" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>現在のパスワード<input className="input" type="password" required autoComplete="current-password" maxLength={72} value={current} onChange={e=>setCurrent(e.target.value)}/></label>
 <label>新しいパスワード（8文字以上）<input className="input" type="password" required autoComplete="new-password" minLength={8} maxLength={72} value={next} onChange={e=>setNext(e.target.value)}/></label>
 <label>新しいパスワード（確認）<input className="input" type="password" required autoComplete="new-password" minLength={8} maxLength={72} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
 {error&&<p className="error-msg" role="alert">{error}</p>}
 <button className="primary" type="submit">{busy?'変更中…':'パスワードを変更する'}</button>
 <button className="secondary" type="button" onClick={onCancel}>ログイン画面へ戻る</button>
 </div></fieldset></form>
}
