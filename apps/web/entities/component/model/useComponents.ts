"use client";

import { createResourceHooks } from "@/shared/api/createResourceHooks";

import * as actions from "../api/component.actions";
import type {
  Component,
  CreateComponentValues,
  UpdateComponentValues,
} from "./component.schema";

export const componentHooks = createResourceHooks<
  Component,
  CreateComponentValues,
  UpdateComponentValues
>("components", {
  getAll: actions.getComponentsAction,
  getById: actions.getComponentByIdAction,
  create: actions.createComponentAction,
  update: actions.updateComponentAction,
});
