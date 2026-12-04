CREATE TABLE "payment_methods" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "performance_id" BIGINT NOT NULL REFERENCES "performances"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "name" VARCHAR(100) NOT NULL,
 "cast_allowed" BOOLEAN NOT NULL DEFAULT false,
 "zero_amount" BOOLEAN NOT NULL DEFAULT false,
 "prepaid" BOOLEAN NOT NULL DEFAULT false,
 "active" BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX "payment_methods_performance_id_name_key" ON "payment_methods"("performance_id", "name");
ALTER TABLE "reservations"
 ADD COLUMN "payment_method_id" TEXT REFERENCES "payment_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD COLUMN "payment_method_name" TEXT NOT NULL DEFAULT '当日精算',
 ADD COLUMN "payment_zero" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "payment_prepaid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "sales" ADD COLUMN "payment_zero" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "payment_prepaid" BOOLEAN;
