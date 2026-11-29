'use client';
import {VenuePicker,type VenueFacility} from './RehearsalVenues';
import {useState,useEffect,useCallback,useRef,useId} from 'react';
import styles from './RehearsalMaster.module.css';
type Rehearsal={id:string;performanceId:string;date:string;startTime:string;endTime:string;roomId?:string|null;location:string;memo:string|null;sortOrder:number};
type Draft={date:string;startTime:string;endTime:string;roomId:string;memo:string};
const empty=():Draft=>({date:'',startTime:'',endTime:'',roomId:'',memo:''});
function formatDateJP(value:string){return new Date(value.slice(0,10)+'T00:00:00+09:00').toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric',weekday:'short'});}
export function RehearsalTab({perfId,rehearsals,reload,flash,flashErr,active=true}:{active?:boolean;perfId:string;rehearsals:Rehearsal[];reload:()=>Promise<void>;flash:(m:string)=>void;flashErr:(m:string)=>void}){
 const [facilities,setFacilities]=useState<VenueFacility[]>([]),[draft,setDraft]=useState<Draft>(empty),[editId,setEditId]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const editor=useRef<HTMLElement>(null);const formId=useId();
 useEffect(()=>{if(!active)return;fetch('/api/rehearsal-venues').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);setFacilities(d)}).catch(e=>flashErr(e.message));},[active]);
 useEffect(()=>{if(editId)editor.current?.scrollIntoView({behavior:'smooth',block:'start'});},[editId]);
 const update=(patch:Partial<Draft>)=>setDraft(d=>({...d,...patch}));
 async function save(e:React.FormEvent){e.preventDefault();if(!draft.date||!draft.startTime||!draft.endTime){flashErr('日付・開始時刻・終了時刻は必須です');return;}setBusy(true);try{
  const r=await fetch(`/api/performances/${perfId}/rehearsals`,{method:editId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...draft,id:editId??undefined,roomId:draft.roomId||null,memo:draft.memo||null})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'保存できませんでした');await reload();flash(editId?'更新しました':'稽古日程を追加しました');setEditId(null);setDraft(empty());
 }catch(e){flashErr(e instanceof Error?e.message:'通信エラー');}finally{setBusy(false);}}
 async function remove(id:string){if(!confirm('この稽古日程を削除しますか？関連するキャストスケジュールも削除されます。'))return;setBusy(true);try{const r=await fetch(`/api/performances/${perfId}/rehearsals`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok){const d=await r.json();throw new Error(d.error||'削除できませんでした');}await reload();if(editId===id){setEditId(null);setDraft(empty());}flash('削除しました');}catch(e){flashErr(e instanceof Error?e.message:'通信エラー')}finally{setBusy(false)}}
 function edit(r:Rehearsal){setEditId(r.id);setDraft({date:r.date.slice(0,10),startTime:r.startTime,endTime:r.endTime,roomId:r.roomId??'',memo:r.memo??''});}
 return <div><p><a href={`/performances/${perfId}/master/rehearsal-venues`}>施設・部屋・地図URLを管理</a></p>
 <section className={styles.editor} ref={editor} aria-label={editId?'稽古日程の編集':'稽古日程の登録'}><h2>{editId?'稽古日程を編集':'稽古日程登録'}</h2>
 <form className={styles.form} onSubmit={save}>
 <label className={styles.date} htmlFor={`${formId}-date`}>日付 *<input id={`${formId}-date`} type="date" required value={draft.date} onInput={e=>update({date:e.currentTarget.value})} onChange={e=>update({date:e.target.value})} disabled={busy}/></label>
 <label htmlFor={`${formId}-start`}>開始 *<input id={`${formId}-start`} type="time" required value={draft.startTime} onInput={e=>update({startTime:e.currentTarget.value})} onChange={e=>update({startTime:e.target.value})} disabled={busy}/></label>
 <label htmlFor={`${formId}-end`}>終了 *<input id={`${formId}-end`} type="time" required value={draft.endTime} onInput={e=>update({endTime:e.currentTarget.value})} onChange={e=>update({endTime:e.target.value})} disabled={busy}/></label>
 <div className={styles.venue}><VenuePicker key={editId??'new'} facilities={facilities} value={draft.roomId} onChange={roomId=>update({roomId})} label={editId?'変更後の稽古場':'新規稽古場'}/></div>
 <label className={styles.memo} htmlFor={`${formId}-memo`}>メモ<input id={`${formId}-memo`} value={draft.memo} onChange={e=>update({memo:e.target.value})} placeholder="備考" disabled={busy}/></label>
 <div className={styles.actions}><button className="primary" disabled={busy}>{busy?'保存中…':editId?'変更を保存':'追加'}</button>{editId&&<button className="secondary" type="button" disabled={busy} onClick={()=>{setEditId(null);setDraft(empty());}}>編集を取り消す</button>}</div>
 </form></section>
 {!rehearsals.length?<p className="subtitle">稽古日程がまだ登録されていません</p>:<div className={styles.tableWrap}><table className="table"><thead><tr><th>日付</th><th>時間</th><th>場所</th><th>メモ</th><th>操作</th></tr></thead><tbody>{rehearsals.map(r=><tr key={r.id} className={editId===r.id?styles.selected:undefined}><td style={{fontWeight:700,whiteSpace:'nowrap'}}>{formatDateJP(r.date)}</td><td style={{whiteSpace:'nowrap'}}>{r.startTime}〜{r.endTime}</td><td className={styles.location}>{r.location}</td><td>{r.memo}</td><td><div className={styles.rowActions}><button className="secondary" disabled={busy} onClick={()=>edit(r)}>編集</button><button className="danger" disabled={busy} onClick={()=>remove(r.id)}>削除</button></div></td></tr>)}</tbody></table></div>}
 </div>;
}
export function RehearsalMaster({id,active=true}:{id:string;active?:boolean}){
 const [rows,setRows]=useState<Rehearsal[]>([]),[message,setMessage]=useState(''),[error,setError]=useState('');
 const load=useCallback(async()=>{const r=await fetch(`/api/performances/${id}/schedule-grid`);if(!r.ok)throw new Error('稽古日程を読み込めませんでした');const d=await r.json();setRows(d.rehearsals);},[id]);
 useEffect(()=>{if(active)load().catch(e=>setError(e.message));},[load,active]);
 return <div className="card">{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}<RehearsalTab active={active} perfId={id} rehearsals={rows} reload={load} flash={m=>{setMessage(m);setError('')}} flashErr={m=>{setError(m);setMessage('')}}/></div>;
}
