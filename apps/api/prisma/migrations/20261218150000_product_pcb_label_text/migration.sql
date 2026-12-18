-- What is printed on the finished board's own label, separate from
-- description: this is for the physical PCB label, not the catalogue entry.
ALTER TABLE "Product" ADD COLUMN "pcbLabelText" TEXT;
