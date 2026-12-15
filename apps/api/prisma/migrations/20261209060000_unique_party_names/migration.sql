-- Party and category names are the identity a typed name resolves against
-- (see "Select-or-create parties"), so a second row with the same name would
-- make that resolution ambiguous. Declared in the schema from the start; this
-- migration is the one that creates them.
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");
CREATE UNIQUE INDEX "Manufacturer_name_key" ON "Manufacturer"("name");
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");
