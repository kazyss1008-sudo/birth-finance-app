ALTER TABLE "reservations" ADD COLUMN "customer_kana" VARCHAR(200) NOT NULL DEFAULT '';

-- Preserve kana already recorded on a linked sale, when available.
UPDATE "reservations" AS r SET "customer_kana" = s."customer_kana"
FROM "sales" AS s
WHERE s."reservation_id" = r."id" AND s."customer_kana" IS NOT NULL;
