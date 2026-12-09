"use client";

import { useState } from "react";
import { PackageSearch, Plus, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Input } from "@/shared/ui/input";
import { Loader } from "@/shared/ui/loader";
import Modal from "@/shared/ui/modal";
import { ConfirmationModal } from "@/shared/ui/Modal/Modals/ConfirmationModal";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Pagination, Table, type TableColumn, type TableSort } from "@/shared/ui/Table";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { toast } from "@/shared/ui/toast";
import {
  Blockquote,
  H1,
  H2,
  H3,
  H4,
  H5,
  H6,
  Lead,
  Muted,
  P,
} from "@/shared/ui/typography";

/**
 * Living reference for the component system.
 *
 * It exists for two reasons. Tokens fail silently — a typo yields no class and
 * no error — so every utility needs somewhere it can be seen. And the house
 * rule is ONE Input, ONE InputGroup, ONE Modal: showing every `type` branch in
 * one place is what makes a duplicate component obviously unnecessary.
 *
 * Dev-only; the page 404s in production.
 */

interface DemoRow {
  id: string;
  sku: string;
  name: string;
  onHand: number;
  isLow: boolean;
}

const DEMO_ROWS: DemoRow[] = [
  { id: "1", sku: "RES-10K-0603", name: "Resistor 10k 1%", onHand: 12500, isLow: false },
  { id: "2", sku: "CAP-100N-0402", name: "Capacitor 100nF", onHand: 340, isLow: true },
  { id: "3", sku: "MCU-STM32F103", name: "STM32F103C8T6", onHand: 86, isLow: true },
];

const COLUMNS: readonly TableColumn<DemoRow>[] = [
  {
    key: "sku",
    header: "SKU",
    sortable: true,
    cell: (row) => <span className="font-mono text-caption">{row.sku}</span>,
  },
  { key: "name", header: "Name", sortable: true, cell: (row) => row.name },
  {
    key: "onHand",
    header: "On hand",
    numeric: true,
    sortable: true,
    cell: (row) => row.onHand.toLocaleString(),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) =>
      row.isLow ? <Badge variant="warning">Low</Badge> : <Badge>OK</Badge>,
  },
];

const TOKENS = [
  "bg-base",
  "bg-surface",
  "bg-card-fill",
  "bg-card-hover",
  "bg-card-raised",
  "bg-accent",
  "bg-accent-tint",
  "bg-success",
  "bg-success-tint",
  "bg-info",
  "bg-info-tint",
  "bg-coral",
  "bg-coral-soft",
  "bg-amber",
  "bg-amber-soft",
] as const;

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <H2 className="text-card-title">{title}</H2>
        {note ? <Muted>{note}</Muted> : null}
      </div>
      <div className="flex flex-col gap-4 rounded-xl border border-card-line bg-surface p-5">
        {children}
      </div>
    </section>
  );
}

export default function DesignSystem() {
  const [sort, setSort] = useState<TableSort>({ key: "sku", dir: "asc" });
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [wideOpen, setWideOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [text, setText] = useState("");
  const [select, setSelect] = useState("COUNT_CORRECTION");
  const [combobox, setCombobox] = useState("");
  const [tab, setTab] = useState("bags");
  const [radio, setRadio] = useState("INCREASE");
  const [checked, setChecked] = useState(false);
  const [switched, setSwitched] = useState(true);
  const [password, setPassword] = useState("");

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <H1 className="text-h3 md:text-h2">Design system</H1>
          <Lead>
            Every component, rendered. Brand changes are edited in the primitive
            files; patterns are composed on top, never forked.
          </Lead>
        </div>
        <ThemeToggle />
      </header>

      <Section
        title="Tokens"
        note="Semantic roles, dark-first. Never a hex literal or a stock palette class in a component."
      >
        <div className="flex flex-wrap gap-3">
          {TOKENS.map((token) => (
            <div key={token} className="flex flex-col items-center gap-1">
              <span
                className={`${token} size-12 rounded-md border border-card-line`}
              />
              <span className="text-caption text-text-3">
                {token.replace("bg-", "")}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          {(["text-1", "text-2", "text-3"] as const).map((role) => (
            <span key={role} className={`text-${role} text-body-sm`}>
              text-{role}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Typography" note="H1–H6, P, Lead, Muted, Blockquote — never a raw h1 or p in a feature.">
        <H1>Display heading</H1>
        <H2>Section heading</H2>
        <H3>Card title</H3>
        <H4>Subsection</H4>
        <H5>Minor heading</H5>
        <H6>Overline</H6>
        <Lead>A lead paragraph introducing a screen.</Lead>
        <P>Body copy, the default paragraph.</P>
        <Muted>A muted caption or hint.</Muted>
        <Blockquote>A quoted note from the spec.</Blockquote>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Default</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="Add">
            <Plus />
          </Button>
          <Button isLoading>Saving</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Badge" note="Status variants read tokens, so a recolour is one edit in globals.css.">
        <div className="flex flex-wrap gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="warning">Low stock</Badge>
          <Badge variant="destructive">Cancelled</Badge>
        </div>
      </Section>

      <Section
        title="Tabs"
        note="Radix owns roving focus and arrow keys. Drive value/onValueChange from nuqs when the selection should survive a reload — the URL owns the active tab."
      >
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="bags">Bags</TabsTrigger>
            <TabsTrigger value="components">Components</TabsTrigger>
            <TabsTrigger value="disabled" disabled>
              Disabled
            </TabsTrigger>
          </TabsList>
          <TabsContent value="bags">
            <Muted>Every physical bag on the shelf.</Muted>
          </TabsContent>
          <TabsContent value="components">
            <Muted>The catalogue behind the bags.</Muted>
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Alert">
        <Alert>
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>The neutral, default alert.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Something failed</AlertTitle>
          <AlertDescription>Interrupts, and announces as an alert.</AlertDescription>
        </Alert>
        <Alert variant="success">
          <AlertTitle>Saved</AlertTitle>
        </Alert>
        <Alert variant="warning">
          <AlertTitle>Below reorder level</AlertTitle>
        </Alert>
        <Alert variant="info">
          <AlertTitle>Batch-level traceability only</AlertTitle>
        </Alert>
      </Section>

      <Section
        title="Input — one component, every type"
        note="There is no SelectField or CheckboxField. Adding a control means adding a branch to input.tsx."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Text" placeholder="RES-10K-0603" value={text} onValueChange={setText} />
          <Input label="Email" type="email" placeholder="you@company.com" />
          <Input label="Password" type="password" value={password} onValueChange={setPassword} />
          <Input label="Number (tabular)" type="number" defaultValue={12500} />
          <Input label="Date" type="date" />
          <Input label="Time" type="time" />
          <Input label="File" type="file" accept=".csv" />
          <Input label="Invalid" aria-invalid defaultValue="bad value" />
          <Input
            label="Textarea"
            type="textarea"
            wrapperClassName="sm:col-span-2"
            placeholder="Note…"
          />
          <Input
            label="Select"
            type="select"
            value={select}
            onValueChange={setSelect}
            options={[
              { label: "Count correction", value: "COUNT_CORRECTION" },
              { label: "Damaged", value: "DAMAGED" },
              { label: "Lost", value: "LOST" },
              { label: "Found", value: "FOUND" },
            ]}
          />
          <Input
            label="Combobox (pick one, or type a new one)"
            type="combobox"
            value={combobox}
            onValueChange={setCombobox}
            placeholder="Murata, or a name not in the list"
            options={[
              { label: "Murata", value: "mfr-murata" },
              { label: "Samsung Electro-Mechanics", value: "mfr-samsung" },
              { label: "Yageo", value: "mfr-yageo" },
            ]}
          />
          <Input
            label="Checkbox"
            type="checkbox"
            value={checked}
            onCheckedChange={(next) => setChecked(next === true)}
          />
          <Input
            label="Radio (with descriptions)"
            type="radio"
            wrapperClassName="sm:col-span-2"
            value={radio}
            onValueChange={setRadio}
            options={[
              {
                label: "Increase",
                value: "INCREASE",
                description: "Creates a new lot and a positive movement",
              },
              {
                label: "Decrease",
                value: "DECREASE",
                description: "Consumes the oldest lots first",
              },
            ]}
          />
          <Input label="Disabled" disabled value="Locked" />
        </div>
      </Section>

      <Section
        title="InputGroup — the only thing a feature imports for a field"
        note="Owns label, error, helpText and the password checklist. Four render paths."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup label="With helpText" helpText="2 to 40 letters, digits, dot, dash or underscore" />
          <InputGroup
            label="With error"
            error="That SKU is already in use"
            helpText="Suppressed while erroring"
          />
          <InputGroup
            label="Password rules"
            type="password"
            isPasswordValidationEnabled
          />
          <InputGroup
            label="Confirm password"
            type="password"
            isPasswordValidationEnabled
            matchValue={password}
          />
          <InputGroup label="Textarea path" type="textarea" helpText="Renders its own textarea" />
          <InputGroup
            label="Inline path (checkbox)"
            type="checkbox"
            helpText="Label sits beside the control"
          />
          <InputGroup label="Children escape hatch" className="sm:col-span-2">
            <div className="rounded-md border border-card-line bg-surface px-3 py-2 text-body-sm text-text-2">
              Any bespoke control — SearchableSelect, a map picker — renders here
              and still gets the label and error frame.
            </div>
          </InputGroup>
          <InputGroup label="Switch" className="sm:col-span-2">
            <Input
              type="checkbox"
              label={switched ? "Active" : "Deactivated"}
              value={switched}
              onCheckedChange={(next) => setSwitched(next === true)}
            />
          </InputGroup>
        </div>
      </Section>

      <Section
        title="Modal — never raw Dialog"
        note="ESLint blocks importing dialog.tsx outside modal.tsx. ConfirmationModal already exists."
      >
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Modal with footer
          </Button>
          <Button variant="secondary" onClick={() => setWideOpen(true)}>
            Wide modal
          </Button>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            ConfirmationModal
          </Button>
          <Button variant="secondary" onClick={() => toast.success("Receipt saved")}>
            Toast
          </Button>
        </div>

        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Add a user"
          subtitle="Access is invite-only. A temporary password is issued once."
          cancelText="Cancel"
          confirmText="Create user"
          onConfirm={() => setModalOpen(false)}
        >
          <div className="flex flex-col gap-4">
            <InputGroup label="Full name" />
            <InputGroup label="Email address" type="email" />
          </div>
        </Modal>

        <Modal
          isOpen={wideOpen}
          onClose={() => setWideOpen(false)}
          title="Receipt review"
          className="sm:max-w-[1050px] rounded-3xl"
        >
          <P>
            A className carrying its own max-w suppresses the sm:max-w-md
            default — no !important, no wrapper div. Omitting both footer text
            props hides the footer so you can render your own actions.
          </P>
        </Modal>

        <ConfirmationModal
          isOpen={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          title="Complete batch B-2026-0014?"
          description="Components for 100 units will be deducted from the oldest lots first. This cannot be undone."
          confirmText="Complete batch"
          isDestructive
          onConfirm={() => setConfirmOpen(false)}
        />
      </Section>

      <Section title="Table" note="One pattern for every list: loading, error, empty, server-driven sort.">
        <Table
          caption="Demo components"
          columns={COLUMNS}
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

      <Section title="Table — loading, empty, error">
        <Table caption="Loading" columns={COLUMNS} rows={[]} rowKey={(r) => r.id} isLoading />
        <Table
          caption="Empty"
          columns={COLUMNS}
          rows={[]}
          rowKey={(r) => r.id}
          emptyTitle="No components yet"
          emptyDescription="Add the first component to start receiving stock."
          emptyAction={<Button size="sm">Add component</Button>}
        />
        <Table
          caption="Error"
          columns={COLUMNS}
          rows={[]}
          rowKey={(r) => r.id}
          isError
          errorMessage="The server took too long to respond."
          onRetry={() => undefined}
        />
      </Section>

      <Section title="Card, Loader, Skeleton">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <H3 className="text-body">Low stock</H3>
              <Muted>Components at or below reorder level</Muted>
            </CardHeader>
            <CardContent>
              <span className="numeric text-h3 text-amber">7</span>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <H3 className="text-body">Loading states</H3>
            </CardHeader>
            <CardContent className="gap-3">
              <div className="flex items-center gap-3">
                <Loader />
                <Loader className="size-8" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        </div>
        <div className="flex items-center gap-2 text-text-3">
          <PackageSearch className="size-4" />
          <Muted>Icons come from lucide-react.</Muted>
        </div>
      </Section>
    </main>
  );
}
