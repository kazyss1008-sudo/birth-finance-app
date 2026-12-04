'use client';
import {useEffect,useState} from 'react';
import {type PaymentChoice} from '@/lib/tickets/payment';
import styles from './Tickets.module.css';
type Draft=Omit<PaymentChoice,'id'>&{id?:string};
const fresh=():Draft=>({name:'',castAllowed:false,zeroAmount:false,prepaid:false,active:true});
export function PaymentMethods({id}:{id:string}){
 const [rows,setRows]=useState<PaymentChoice[]>([]),[draft,setDraft]=useState<Draft>(fresh),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){const r=await fetch(`/api/performances/${id}/payment-methods`);const d=await r.json();if(!r.ok)throw new Error(d.error);setRows(d)}
 useEffect(()=>{load().catch(e=>setError(e.message))},[id]);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{const r=await fetch(`/api/performances/${id}/payment-methods`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});const d=await r.json();if(!r.ok)throw new Error(d.error);await load();setDraft(fresh());setMessage('支払方法を保存しました')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function move(methodId:string,direction:'up'|'down'){
  setBusy(true);setError('');setMessage('');try{
   const r=await fetch(`/api/performances/${id}/payment-methods`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:methodId,direction})});const d=await r.json();if(!r.ok)throw new Error(d.error);await load();setMessage('支払方法の順番を保存しました');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <div className="card"><h2>支払方法</h2><p>標準は「当日精算」です。お客様の予約ページでは当日精算のみを使用します。</p><p>0円は売上も0円、代済みは売上を計上し、受付用の予約リストの金額を0円にします。設定変更は登録済みの予約へ自動反映されません。</p>
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <form className={styles.form} onSubmit={save}><fieldset disabled={busy} className={styles.fieldset}><h3>{draft.id?'支払方法を編集':'支払方法を追加'}</h3>
 <label>支払方法名<input required maxLength={100} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
 <label>選択できるページ<select value={draft.castAllowed?'cast':'admin'} onChange={e=>setDraft({...draft,castAllowed:e.target.value==='cast'})}><option value="admin">管理ページのみ</option><option value="cast">キャストページ選択可</option></select></label>
 <label>支払金額<select value={draft.zeroAmount?'zero':'normal'} onChange={e=>setDraft({...draft,zeroAmount:e.target.value==='zero'})}><option value="normal">通常の金額</option><option value="zero">0円</option></select></label>
 <label className={styles.check}><input type="checkbox" checked={draft.prepaid} onChange={e=>setDraft({...draft,prepaid:e.target.checked})}/>代済み</label>
 <label className={styles.check}><input type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/>この支払方法を使用する</label>
 <div className={styles.actions}><button>{busy?'保存中…':'支払方法を保存'}</button>{draft.id&&<button type="button" onClick={()=>setDraft(fresh())}>編集を取り消す</button>}</div></fieldset></form>
 <h3>登録済みの支払方法</h3><p>↑・↓で並べ替えると自動保存されます。当日精算は常に先頭です。</p><div className={styles.reservationScroll}><table className={styles.detailTable}><thead><tr><th>支払方法名</th><th>並び順</th><th>選択できるページ</th><th>支払金額</th><th>代済み</th><th>状態</th><th>操作</th></tr></thead><tbody><tr><td>当日精算</td><td>先頭固定</td><td>管理・キャスト・お客様</td><td>通常の金額</td><td>—</td><td>標準</td><td>—</td></tr>{rows.map((r,index)=><tr key={r.id}><td>{r.name}</td><td><div style={{display:'flex',gap:6}}><button type="button" aria-label={`${r.name}を上へ`} disabled={busy||index===0} onClick={()=>void move(r.id,'up')}>↑</button><button type="button" aria-label={`${r.name}を下へ`} disabled={busy||index===rows.length-1} onClick={()=>void move(r.id,'down')}>↓</button></div></td><td>{r.castAllowed?'キャストページ選択可':'管理ページのみ'}</td><td>{r.zeroAmount?'0円':'通常の金額'}</td><td>{r.prepaid?'あり':'なし'}</td><td>{r.active?'使用中':'停止中'}</td><td><button type="button" disabled={busy} onClick={()=>{setDraft({...r});setMessage('');window.scrollTo({top:0,behavior:'smooth'})}}>編集</button></td></tr>)}</tbody></table></div></div>
}
