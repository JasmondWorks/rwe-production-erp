"use client";

import { useState, type ReactNode } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { H1, Muted } from "@/shared/ui/typography";
import type { PageMeta } from "@/shared/ui/Table";

/**
 * One table-and-modal screen serving every master-data resource.
 *
 * The four party-shaped resources differ only in their columns and form
 * fields, so they share this instead of four near-identical screens. Anything
 * with real domain behaviour — components, deliveries, production — gets its
 * own view rather than being forced through here.
 */

export interface MasterDataRow {
  id: string;
  isActive: boolean;
}

export interface MasterDataTableProps<T extends MasterDataRow, TForm extends FieldValues> {
  title: string;
  description: string;
  /**
   * Rendered inside a tab panel: the page already owns the H1, and a second
   * one under it would break the heading order for assistive tech.
   */
  asPanel?: boolean;
  /** Singular, lower case: "manufacturer". Used in button and modal copy. */
  noun: string;
  /**
   * What `q` actually matches on, which differs by panel: parties search name,
   * contact and email, a category only its name. Stating the wrong fields is
   * worse than stating none.
   */
  searchHint?: string;

  rows: readonly T[];
  meta?: PageMeta;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: string | null;
  onRetry: () => void;

  columns: readonly TableColumn<T>[];
  /** Whether the signed-in role may create and edit. */
  canManage: boolean;

  /** The create/edit form, driven by the caller so field sets stay explicit. */
  form: UseFormReturn<TForm>;
  formFields: ReactNode;
  isSubmitting: boolean;
  onSubmit: (values: TForm) => Promise<void> | void;

  /** URL-backed search and page, owned by the view (see useMasterDataQuery). */
  search: string;
  onSearchChange: (next: string) => void;
  onPageChange: (next: number) => void;

  /** Called when the edit pencil is clicked, to seed the form. */
  onEdit: (row: T) => void;
  onCreate: () => void;
  editing: T | null;
  onCloseModal: () => void;
  isModalOpen: boolean;
}

export function MasterDataTable<T extends MasterDataRow, TForm extends FieldValues>({
  title,
  description,
  asPanel = false,
  noun,
  searchHint,
  rows,
  meta,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  columns,
  canManage,
  form,
  formFields,
  isSubmitting,
  onSubmit,
  search,
  onSearchChange,
  onPageChange,
  onEdit,
  onCreate,
  editing,
  onCloseModal,
  isModalOpen,
}: MasterDataTableProps<T, TForm>) {
  const statusColumn: TableColumn<T> = {
    key: "isActive",
    header: "Status",
    cell: (row) =>
      row.isActive ? <Badge>Active</Badge> : <Badge variant="secondary">Inactive</Badge>,
  };

  const actionsColumn: TableColumn<T> = {
    key: "actions",
    header: "",
    cell: (row) => (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${noun}`}
        onClick={() => onEdit(row)}
      >
        <Pencil />
      </Button>
    ),
  };

  const allColumns = canManage
    ? [...columns, statusColumn, actionsColumn]
    : [...columns, statusColumn];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {asPanel ? (
          <Muted className="max-w-prose">{description}</Muted>
        ) : (
          <div>
            <H1 className="text-h3 md:text-h2">{title}</H1>
            <Muted>{description}</Muted>
          </div>
        )}
        {canManage ? (
          <Button size="sm" onClick={onCreate}>
            <Plus />
            Add {noun}
          </Button>
        ) : null}
      </div>

      <InputGroup
        // The panel is reused for manufacturers, suppliers and categories, so
        // a bare "Search" leaves the user to infer which list it filters.
        // "category" + "s" would read "categorys", so the singular is used
        // rather than pluralising a word the caller supplies.
        label={`Find a ${noun}`}
        placeholder={searchHint ?? `Type a ${noun} name`}
        iconLeft={<Search className="size-4" />}
        value={search}
        onValueChange={onSearchChange}
        className="max-w-xs"
      />

      <Table
        caption={title}
        columns={allColumns}
        rows={rows}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error ?? undefined}
        onRetry={onRetry}
        emptyTitle={`No ${title.toLowerCase()} yet`}
        emptyDescription={
          canManage
            ? `Add the first ${noun} to start referencing it elsewhere.`
            : undefined
        }
        footer={
          meta ? (
            <Pagination meta={meta} isLoading={isFetching} onPageChange={onPageChange} />
          ) : null
        }
      />

      <Modal
        isOpen={isModalOpen}
        onClose={onCloseModal}
        title={editing ? `Edit ${noun}` : `Add ${noun}`}
        cancelText="Cancel"
        confirmText={isSubmitting ? "Saving…" : "Save"}
        isConfirmDisabled={isSubmitting}
        onConfirm={form.handleSubmit(onSubmit, (invalid) => {
          if (process.env.NODE_ENV !== "production") {
            console.warn("validation failed:", invalid);
          }
        })}
        onCancel={() => form.reset()}
      >
        {/* The form element wraps the fields so Enter submits. */}
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          {formFields}
        </form>
      </Modal>
    </section>
  );
}

/** Shared modal-and-form state, so each resource screen stays declarative. */
export function useMasterDataModal<T>() {
  const [editing, setEditing] = useState<T | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  return {
    editing,
    isModalOpen: isOpen,
    openCreate: () => {
      setEditing(null);
      setIsOpen(true);
    },
    openEdit: (row: T) => {
      setEditing(row);
      setIsOpen(true);
    },
    close: () => {
      setIsOpen(false);
      setEditing(null);
    },
  };
}
