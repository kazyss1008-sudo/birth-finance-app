ALTER TABLE "payment_methods" ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;
WITH ordered AS (
 SELECT id, (ROW_NUMBER() OVER (PARTITION BY performance_id ORDER BY name, id) - 1)::INTEGER AS position
 FROM payment_methods
)
UPDATE payment_methods SET sort_order = ordered.position FROM ordered WHERE payment_methods.id = ordered.id;
