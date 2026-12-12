const {test}=require('node:test');const assert=require('node:assert/strict');
const {facilityUseForDay,rehearsalNoticeText}=require('../lib/rehearsal-notice-text.ts');
const day='2027-01-02';
const row=(date,room='和室A',facilityId='f1')=>({date:new Date(date),startTime:'13:00',location:'',room:{facilityId,name:room,facility:{id:facilityId,name:facilityId==='f1'?'地域センター':'別施設',mapUrl:'https://example.com/map'}}});
const notice=calendar=>rehearsalNoticeText(calendar.filter(r=>r.date.toISOString().slice(0,10)===day),facilityUseForDay(calendar,day));
const first='地域センターは今回の稽古では初めて利用する稽古場です、あらかじめマップで場所を確認の上お気をつけてお越しください！';
const last='そして、地域センターを利用するのは明日が最後になります…！\nたくさんの思い出が詰まっている分少し寂しいですが、感謝の気持ちを噛み締めつつ明日も頑張りましょう！';
test('first use adds the exact first message one blank line after start time',()=>{
 const text=notice([row(day),row('2027-01-03','洋室')]);
 assert.equal(text,`お疲れさまです！\n\n明日の稽古場は地域センター(和室A)です！\nhttps://example.com/map\n\n開始時間 13:00〜\n\n${first}\n\n明日もよろしくお願いします！`);
});
test('last use counts previous visits to another room and preserves the closing line',()=>{
 const text=notice([row('2026-12-01','洋室'),row(day)]);
 assert.match(text,new RegExp('開始時間 13:00〜\\n\\n'+last+'\\n\\n明日もよろしくお願いします！$'));
 assert.doesNotMatch(text,/初めて/);
});
test('middle use has no addition; a facility used on only one day gets both messages',()=>{
 const middle=notice([row('2027-01-01'),row(day),row('2027-01-03')]);assert.doesNotMatch(middle,/初めて|最後/);assert.ok(middle.endsWith('明日もよろしくお願いします！'));
 assert.ok(notice([row(day)]).includes(`開始時間 13:00〜\n\n${first}\n\n${last}\n\n明日もよろしくお願いします！`));
});
test('dates, rather than time slots or room IDs, determine facility first and last use',()=>{
 const calendar=[row(day),{...row(day,'洋室'),startTime:'18:00'},row('2027-01-03','洋室')];
 assert.deepEqual(facilityUseForDay(calendar,day).get('f1'),{first:true,last:false});
 const text=notice(calendar);assert.equal(text.split(first).length-1,2);assert.doesNotMatch(text,/明日が最後/);
});
test('each facility has its own boundary, and missing map or unlinked location is handled safely',()=>{
 const main=row(day);main.room.facility.mapUrl=null;
 const text=notice([row('2027-01-01'),main,row(day,'部屋指定なし','f2'),row('2027-01-03')]);
 assert.doesNotMatch(text,/地域センターは今回|地域センターを利用するのは/);assert.match(text,/別施設は今回[\s\S]*そして、別施設を利用するのは/);
 assert.ok(text.includes('地域センター(和室A)です！\n\n開始時間'));
 const legacy={date:new Date(day),startTime:'13:00',location:'仮の稽古場',room:null};assert.doesNotMatch(notice([legacy]),/初めて|最後/);
});
