'use client';
import {useEffect,useState} from 'react';
import styles from './Tickets.module.css';
export type VenueFacility={id:string;name:string;mapUrl:string|null;active:boolean;rooms:{id:string;facilityId:string;name:string;active:boolean}[]};
async function persist(body:unknown,edit=false){const r=await fetch('/api/rehearsal-venues',{method:edit?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error||'保存できませんでした');}
export function VenuePicker({facilities,value,onChange,label}:{facilities:VenueFacility[];value:string;onChange:(id:string)=>void;label:string}){
 const current=facilities.find(f=>f.rooms.some(r=>r.id===value));const [facilityId,setFacility]=useState(current?.id??'');
 useEffect(()=>{if(current)setFacility(current.id);},[value,current?.id]);
 const facility=facilities.find(f=>f.id===facilityId);
 return <div><label>{label}の施設<select className="select" aria-label={`${label}の施設`} value={facilityId} onChange={e=>{onChange('');setFacility(e.target.value);}}><option value="">未設定</option>{facilities.filter(f=>f.active||f.id===current?.id).map(f=><option key={f.id} value={f.id}>{f.name}{!f.active?'（利用停止）':''}</option>)}</select></label><label>{label}の部屋<select className="select" aria-label={`${label}の部屋`} value={value} disabled={!facility} onChange={e=>onChange(e.target.value)}><option value="">部屋を選択</option>{facility?.rooms.filter(r=>r.active||r.id===value).map(r=><option key={r.id} value={r.id}>{r.name}{!r.active?'（利用停止）':''}</option>)}</select></label></div>;
}
export function RehearsalVenues(){
 const [rows,setRows]=useState<VenueFacility[]>([]),[name,setName]=useState(''),[map,setMap]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=async()=>{const r=await fetch('/api/rehearsal-venues');const d=await r.json();if(!r.ok)throw new Error(d.error);setRows(d)};
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function save(body:unknown,edit:boolean){setBusy(true);setError('');setMessage('');try{await persist(body,edit);await load();setMessage('保存しました');return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}}
 return <main className={styles.page}><div className="card"><h2>稽古場マスタ（全公演共通）</h2><p>施設ごとに地図URLを登録し、その施設の部屋を追加します。利用停止にしても登録済みの日程は保持されます。</p>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <form className={styles.settings} onSubmit={async e=>{e.preventDefault();if(await save({kind:'facility',name,mapUrl:map,active:true},false)){setName('');setMap('')}}}><h3>施設を追加</h3><label>施設名<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label><label>地図URL<input type="url" value={map} maxLength={2000} onChange={e=>setMap(e.target.value)} placeholder="https://maps.google.com/..."/></label><button disabled={busy}>施設を追加</button></form>
 {rows.map(f=><FacilityEditor key={JSON.stringify(f)} facility={f} save={save} busy={busy}/>)}</div></main>;
}
function FacilityEditor({facility:f,save,busy}:{facility:VenueFacility;save:(v:unknown,edit:boolean)=>Promise<boolean>;busy:boolean}){
 const [name,setName]=useState(f.name),[map,setMap]=useState(f.mapUrl??''),[active,setActive]=useState(f.active),[room,setRoom]=useState('');
 return <section className={styles.line} aria-label={f.name}><form className={styles.settings} onSubmit={e=>{e.preventDefault();void save({kind:'facility',id:f.id,name,mapUrl:map,active},true)}}><h3>{f.name}</h3><label>施設名<input aria-label={`${f.name}の施設名`} required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label><label>地図URL<input aria-label={`${f.name}の地図URL`} type="url" maxLength={2000} value={map} onChange={e=>setMap(e.target.value)}/></label><label><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>施設を利用する</label><button disabled={busy}>施設を保存</button></form>
 <h4>部屋</h4>{f.rooms.map(r=><RoomEditor key={r.id} room={r} save={save} busy={busy}/>)}<form className={styles.actions} onSubmit={async e=>{e.preventDefault();if(await save({kind:'room',facilityId:f.id,name:room,active:true},false))setRoom('')}}><label>部屋名<input aria-label={`${f.name}に追加する部屋名`} required maxLength={200} value={room} onChange={e=>setRoom(e.target.value)}/></label><button disabled={busy}>部屋を追加</button></form></section>;
}
function RoomEditor({room:r,save,busy}:{room:VenueFacility['rooms'][number];save:(v:unknown,edit:boolean)=>Promise<boolean>;busy:boolean}){const [name,setName]=useState(r.name),[active,setActive]=useState(r.active);return <form className={styles.actions} onSubmit={e=>{e.preventDefault();void save({kind:'room',...r,name,active},true)}}><label>部屋名<input aria-label={`${r.name}の部屋名`} value={name} required maxLength={200} onChange={e=>setName(e.target.value)}/></label><label><input style={{width:22}} type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>利用する</label><button disabled={busy}>部屋を保存</button></form>;}
