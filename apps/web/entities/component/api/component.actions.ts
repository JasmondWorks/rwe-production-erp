"use server";

import { crudCalls } from "@/shared/api/crud-actions";
import type {
  Component,
  CreateComponentValues,
  UpdateComponentValues,
} from "../model/component.schema";

const calls = crudCalls<Component, CreateComponentValues, UpdateComponentValues>(
  "/components",
  "component",
  "components",
);

export const getComponentsAction = calls.getAll;
export const getComponentByIdAction = calls.getById;
export const createComponentAction = calls.create;
export const updateComponentAction = calls.update;
