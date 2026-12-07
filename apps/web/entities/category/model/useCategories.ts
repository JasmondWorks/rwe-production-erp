"use client";

import { createResourceHooks } from "@/shared/api/createResourceHooks";

import * as actions from "../api/category.actions";
import type { Category, CreateCategoryValues, UpdateCategoryValues } from "./category.schema";

export const categoryHooks = createResourceHooks<
  Category,
  CreateCategoryValues,
  UpdateCategoryValues
>("categories", {
  getAll: actions.getCategoriesAction,
  create: actions.createCategoryAction,
  update: actions.updateCategoryAction,
});
