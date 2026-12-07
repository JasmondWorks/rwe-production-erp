"use client";

import { createResourceHooks } from "@/shared/api/createResourceHooks";

import * as actions from "../api/supplier.actions";
import type { CreateSupplierValues, Supplier, UpdateSupplierValues } from "./supplier.schema";

export const supplierHooks = createResourceHooks<
  Supplier,
  CreateSupplierValues,
  UpdateSupplierValues
>("suppliers", {
  getAll: actions.getSuppliersAction,
  getById: actions.getSupplierByIdAction,
  create: actions.createSupplierAction,
  update: actions.updateSupplierAction,
});
