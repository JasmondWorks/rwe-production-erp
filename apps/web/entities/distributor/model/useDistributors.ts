"use client";

import { createResourceHooks } from "@/shared/api/createResourceHooks";

import * as actions from "../api/distributor.actions";
import type { CreateDistributorValues, Distributor, UpdateDistributorValues } from "./distributor.schema";

export const distributorHooks = createResourceHooks<
  Distributor,
  CreateDistributorValues,
  UpdateDistributorValues
>("distributors", {
  getAll: actions.getDistributorsAction,
  getById: actions.getDistributorByIdAction,
  create: actions.createDistributorAction,
  update: actions.updateDistributorAction,
});
