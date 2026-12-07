"use server";

import { crudCalls } from "@/shared/api/crud-actions";
import type {
  CreateManufacturerValues,
  Manufacturer,
  UpdateManufacturerValues,
} from "../model/manufacturer.schema";

const calls = crudCalls<Manufacturer, CreateManufacturerValues, UpdateManufacturerValues>(
  "/manufacturers",
  "manufacturer",
  "manufacturers",
);

export const getManufacturersAction = calls.getAll;
export const getManufacturerByIdAction = calls.getById;
export const createManufacturerAction = calls.create;
export const updateManufacturerAction = calls.update;
