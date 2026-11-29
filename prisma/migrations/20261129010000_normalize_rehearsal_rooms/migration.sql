-- Normalize only master identities; retain original schedule display strings.
CREATE TEMPORARY TABLE venue_normalization AS
 SELECT r.id AS old_room_id, f.id AS old_facility_id, f.map_url, f.active AS facility_active, r.active AS room_active,
 CASE WHEN r.name='部屋指定なし' AND f.name ~ '地域センターレクホール$' THEN regexp_replace(f.name,'レクホール$','') ELSE f.name END AS facility_name,
 CASE WHEN r.name='部屋指定なし' AND f.name ~ '地域センターレクホール$' THEN 'レクホール' ELSE translate(r.name,'ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ０１２３４５６７８９','ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') END AS room_name
 FROM rehearsal_rooms r JOIN rehearsal_facilities f ON r.facility_id=f.id;
INSERT INTO rehearsal_facilities(id,name,map_url,active)
 SELECT DISTINCT ON(facility_name) (md5('facility:' || facility_name)::uuid)::text,facility_name,map_url,facility_active
 FROM venue_normalization ORDER BY facility_name,map_url NULLS LAST
 ON CONFLICT(name) DO NOTHING;
UPDATE rehearsal_facilities f SET map_url=v.map_url FROM venue_normalization v WHERE f.name=v.facility_name AND f.map_url IS NULL AND v.map_url IS NOT NULL;
INSERT INTO rehearsal_rooms(id,facility_id,name,active)
 SELECT DISTINCT ON(f.id,v.room_name) (md5('room:' || v.facility_name || ':' || v.room_name)::uuid)::text,f.id,v.room_name,v.room_active
 FROM venue_normalization v JOIN rehearsal_facilities f ON f.name=v.facility_name ORDER BY f.id,v.room_name,v.room_active DESC
 ON CONFLICT(facility_id,name) DO NOTHING;
UPDATE rehearsals h SET room_id=target.id FROM venue_normalization v
 JOIN rehearsal_facilities f ON f.name=v.facility_name JOIN rehearsal_rooms target ON target.facility_id=f.id AND target.name=v.room_name
 WHERE h.room_id=v.old_room_id AND h.room_id<>target.id;
DELETE FROM rehearsal_rooms old USING venue_normalization v,rehearsal_facilities f,rehearsal_rooms target
 WHERE old.id=v.old_room_id AND f.name=v.facility_name AND target.facility_id=f.id AND target.name=v.room_name AND old.id<>target.id
 AND NOT EXISTS(SELECT 1 FROM rehearsals h WHERE h.room_id=old.id);
DELETE FROM rehearsal_facilities old USING venue_normalization v
 WHERE old.id=v.old_facility_id AND old.name<>v.facility_name AND NOT EXISTS(SELECT 1 FROM rehearsal_rooms r WHERE r.facility_id=old.id);
DROP TABLE venue_normalization;
