'use client';

import { useState } from 'react';
import { PackageSearch, Plus, TriangleAlert } from 'lucide-react';

import {
  Badge,
  Button,
  CheckboxField,
  ConfirmDialog,
  DataTable,
  DateField,
  EmptyState,
  ErrorState,
  FileField,
  InputField,
  MultiTextField,
  PageHeader,
  Pagination,
  RadioField,
  SelectField,
  SelectWithOtherField,
  StatCard,
  SwitchField,
  TextareaField,
  YesNoField,
  todayLocal,
  type DataTableColumn,
  type DataTableSort,
} from '@/shared/ui';

interface DemoRow {
  id: string;
  sku: string;
  name: string;
  onHand: number;
  isLow: boolean;
}

const DEMO_ROWS: DemoRow[] = [
  { id: '1', sku: 'RES-10K-0603', name: 'Resistor 10k 1%', onHand: 12500, isLow: false },
  { id: '2', sku: 'CAP-100N-0402', name: 'Capacitor 100nF', onHand: 340, isLow: true },
  { id: '3', sku: 'MCU-STM32F103', name: 'STM32F103C8T6', onHand: 86, isLow: true },
];

const columns: readonly DataTableColumn<DemoRow>[] = [
  {
    key: 'sku',
    header: 'SKU',
    sortable: true,
    cell: (row) => <span className="font-mono text-xs">{row.sku}</span>,
  },
  { key: 'name', header: 'Name', sortable: true, cell: (row) => row.name },
  {
    key: 'onHand',
    header: 'On hand',
    numeric: true,
    sortable: true,
    cell: (row) => row.onHand.toLocaleString(),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (row) =>
      row.isLow ? <Badge variant="low">Low</Badge> : <Badge variant="completed">OK</Badge>,
  },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
        {children}
      </div>
    </section>
  );
}

export function DerivedGallery() {
  const [sort, setSort] = useState<DataTableSort>({ key: 'sku', dir: 'asc' });
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [switched, setSwitched] = useState(true);
  const [radio, setRadio] = useState('INCREASE');
  const [select, setSelect] = useState('COUNT_CORRECTION');
  const [other, setOther] = useState('');
  const [otherText, setOtherText] = useState('');
  const [yesNo, setYesNo] = useState<boolean | undefined>(undefined);
  const [date, setDate] = useState(todayLocal());
  const [tags, setTags] = useState<string[]>(['DC2448']);

  return (
    <div className="flex flex-col gap-8">
      <Section title="PageHeader">
        <PageHeader
          title="Components"
          description="Every part the company buys, with on-hand quantity derived from the ledger."
          actions={
            <Button size="sm">
              <Plus />
              Add component
            </Button>
          }
        />
      </Section>

      <Section title="StatCard">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Low stock" value={7} tone="warning" icon={<TriangleAlert />} />
          <StatCard label="Draft batches" value={3} />
          <StatCard label="On hand" value="1,284,500" description="across 412 components" />
          <StatCard label="Failed" value={0} tone="destructive" />
        </div>
      </Section>

      <Section title="Typed fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField label="SKU" required placeholder="RES-10K-0603" hint="2–40 characters." />
          <InputField
            label="Reorder level"
            type="number"
            defaultValue={500}
            error="Must be zero or more"
          />
          <SelectField
            label="Reason"
            required
            value={select}
            onChange={setSelect}
            options={[
              { value: 'COUNT_CORRECTION', label: 'Count correction' },
              { value: 'DAMAGED', label: 'Damaged' },
              { value: 'LOST', label: 'Lost' },
              { value: 'FOUND', label: 'Found' },
            ]}
          />
          <DateField label="Received at" value={date} onChange={setDate} max={todayLocal()} />
          <TextareaField
            label="Note"
            className="sm:col-span-2"
            hint="Required when the reason is Other."
          />
          <RadioField
            label="Direction"
            orientation="horizontal"
            value={radio}
            onChange={setRadio}
            options={[
              { value: 'INCREASE', label: 'Increase' },
              { value: 'DECREASE', label: 'Decrease' },
            ]}
          />
          <YesNoField
            label="Counted by two people?"
            hint="Stays empty until answered, so No is never assumed."
            value={yesNo}
            onChange={setYesNo}
          />
          <SelectWithOtherField
            label="Scrap cause"
            className="sm:col-span-2"
            value={other}
            onChange={setOther}
            otherValue={otherText}
            onOtherChange={setOtherText}
            options={[
              { value: 'SOLDER', label: 'Solder defect' },
              { value: 'PLACEMENT', label: 'Placement error' },
            ]}
          />
          <MultiTextField
            label="Lot references"
            hint="Enter or comma to add."
            value={tags}
            onChange={setTags}
          />
          <FileField label="Opening balance CSV" accept=".csv" hint="SKU and quantity columns." />
          <CheckboxField
            label="Only show low stock"
            checked={checked}
            onChange={setChecked}
          />
          <SwitchField label="Active" checked={switched} onChange={setSwitched} />
        </div>
      </Section>

      <Section title="DataTable">
        <DataTable
          caption="Demo components"
          columns={columns}
          rows={DEMO_ROWS}
          rowKey={(row) => row.id}
          sort={sort}
          onSortChange={setSort}
          footer={
            <Pagination
              meta={{ page, limit: 20, total: 68, totalPages: 4 }}
              onPageChange={setPage}
            />
          }
        />
      </Section>

      <Section title="DataTable — loading, empty, error">
        <DataTable
          caption="Loading"
          columns={columns}
          rows={[]}
          rowKey={(row) => row.id}
          isLoading
        />
        <DataTable
          caption="Empty"
          columns={columns}
          rows={[]}
          rowKey={(row) => row.id}
          emptyTitle="No components yet"
          emptyDescription="Add the first component to start receiving stock."
          emptyAction={<Button size="sm">Add component</Button>}
        />
        <DataTable
          caption="Error"
          columns={columns}
          rows={[]}
          rowKey={(row) => row.id}
          isError
          onRetry={() => undefined}
        />
      </Section>

      <Section title="EmptyState, ErrorState, ConfirmDialog">
        <EmptyState
          icon={<PackageSearch />}
          title="No matching lots"
          description="Try a different component or widen the date range."
        />
        <ErrorState requestId="9d21b7c0" onRetry={() => undefined} />
        <Button variant="destructive" className="self-start" onClick={() => setConfirmOpen(true)}>
          Complete batch
        </Button>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Complete batch B-2026-0014?"
          description="Components for 100 units will be deducted from the oldest lots first. This cannot be undone."
          confirmLabel="Complete batch"
          isDestructive
          onConfirm={() => setConfirmOpen(false)}
        />
      </Section>
    </div>
  );
}
