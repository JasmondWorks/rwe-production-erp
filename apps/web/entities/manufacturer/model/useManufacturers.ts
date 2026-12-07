"use client";

import { createResourceHooks } from "@/shared/api/createResourceHooks";

import * as actions from "../api/manufacturer.actions";
import type {
  CreateManufacturerValues,
  Manufacturer,
  UpdateManufacturerValues,
} from "./manufacturer.schema";

export const manufacturerHooks = createResourceHooks<
  Manufacturer,
  CreateManufacturerValues,
  UpdateManufacturerValues
>("manufacturers", {
  getAll: actions.getManufacturersAction,
  getById: actions.getManufacturerByIdAction,
  create: actions.createManufacturerAction,
  update: actions.updateManufacturerAction,
});
