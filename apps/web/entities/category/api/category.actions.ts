"use server";

import { crudCalls } from "@/shared/api/crud-actions";
import type {
  Category,
  CreateCategoryValues,
  UpdateCategoryValues,
} from "../model/category.schema";

const calls = crudCalls<Category, CreateCategoryValues, UpdateCategoryValues>(
  "/categories",
  "category",
  "categories",
);

export const getCategoriesAction = calls.getAll;
export const createCategoryAction = calls.create;
export const updateCategoryAction = calls.update;
