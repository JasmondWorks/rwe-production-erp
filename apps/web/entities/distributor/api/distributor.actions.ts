"use server";

import { crudCalls } from "@/shared/api/crud-actions";
import type {
  CreateDistributorValues,
  Distributor,
  UpdateDistributorValues,
} from "../model/distributor.schema";

const calls = crudCalls<Distributor, CreateDistributorValues, UpdateDistributorValues>(
  "/distributors",
  "distributor",
  "distributors",
);

export const getDistributorsAction = calls.getAll;
export const getDistributorByIdAction = calls.getById;
export const createDistributorAction = calls.create;
export const updateDistributorAction = calls.update;
