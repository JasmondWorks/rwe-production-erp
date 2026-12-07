"use server";

import { crudCalls } from "@/shared/api/crud-actions";
import type {
  CreateSupplierValues,
  Supplier,
  UpdateSupplierValues,
} from "../model/supplier.schema";

const calls = crudCalls<Supplier, CreateSupplierValues, UpdateSupplierValues>(
  "/suppliers",
  "supplier",
  "suppliers",
);

export const getSuppliersAction = calls.getAll;
export const getSupplierByIdAction = calls.getById;
export const createSupplierAction = calls.create;
export const updateSupplierAction = calls.update;
