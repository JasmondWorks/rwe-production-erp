'use client';

import { useState } from 'react';
import { AlertTriangle, Info, MoreHorizontal, Plus } from 'lucide-react';

import { DerivedGallery } from './DerivedGallery';
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Spinner,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  toast,
} from '@/shared/ui';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <div className="flex flex-wrap items-start gap-3 rounded-lg border border-border bg-card p-4">
        {children}
      </div>
    </section>
  );
}

export function DesignSystemGallery() {
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(true);

  return (
    <TooltipProvider>
      <Toaster />
      <main className="mx-auto flex max-w-4xl flex-col gap-8 p-6">
        <header>
          <h1 className="text-xl font-semibold text-foreground">Design system</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every primitive, rendered. Brand changes are edited in the primitive
            files; patterns are composed on top of them.
          </p>
        </header>

        <Section title="Tokens">
          {[
            'bg-brand-primary',
            'bg-brand-primaryLight',
            'bg-brand-primaryVeryLight',
            'bg-brand-secondary',
            'bg-brand-accent',
            'bg-destructive',
            'bg-success',
            'bg-warning',
            'bg-muted',
            'bg-subtle',
          ].map((token) => (
            <div key={token} className="flex flex-col items-center gap-1">
              <span className={`${token} size-12 rounded-md border border-border`} />
              <span className="text-[10px] text-muted-foreground">
                {token.replace('bg-', '')}
              </span>
            </div>
          ))}
        </Section>

        <Section title="Button">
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
        </Section>

        <Section title="Badge">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="destructive">Destructive</Badge>
          <Badge variant="draft">Draft</Badge>
          <Badge variant="completed">Completed</Badge>
          <Badge variant="cancelled">Cancelled</Badge>
          <Badge variant="low">Low stock</Badge>
        </Section>

        <Section title="Alert">
          <div className="flex w-full flex-col gap-3">
            <Alert>
              <Info />
              <AlertTitle>Heads up</AlertTitle>
              <AlertDescription>The neutral, default alert.</AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Something failed</AlertTitle>
              <AlertDescription>Interrupts, and announces as an alert.</AlertDescription>
            </Alert>
            <Alert variant="success">
              <AlertTitle>Saved</AlertTitle>
            </Alert>
            <Alert variant="warning">
              <AlertTitle>Below reorder level</AlertTitle>
            </Alert>
          </div>
        </Section>

        <Section title="Form controls">
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gallery-text">Text</Label>
              <Input id="gallery-text" placeholder="RES-10K-0603" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gallery-num">Number (tabular)</Label>
              <Input id="gallery-num" type="number" defaultValue={12500} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gallery-invalid">Invalid</Label>
              <Input id="gallery-invalid" aria-invalid defaultValue="bad value" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gallery-disabled">Disabled</Label>
              <Input id="gallery-disabled" disabled defaultValue="Locked" />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="gallery-area">Textarea</Label>
              <Textarea id="gallery-area" placeholder="Note…" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Select</Label>
              {/* The label is passed explicitly — without it Radix renders an
                  empty trigger in server HTML. SelectField handles this. */}
              <Select defaultValue="STORE">
                <SelectTrigger>
                  <SelectValue placeholder="Pick a role">Storekeeper</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Administrator</SelectItem>
                  <SelectItem value="STORE">Storekeeper</SelectItem>
                  <SelectItem value="PRODUCTION">Production lead</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Toggles</Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gallery-check"
                  checked={checked}
                  onCheckedChange={(v) => setChecked(v === true)}
                />
                <Label htmlFor="gallery-check">Checkbox</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="gallery-switch" checked={switched} onCheckedChange={setSwitched} />
                <Label htmlFor="gallery-switch">Switch</Label>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label>Radio group</Label>
              <RadioGroup defaultValue="increase" className="flex gap-4">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="increase" id="gallery-inc" />
                  <Label htmlFor="gallery-inc">Increase</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="decrease" id="gallery-dec" />
                  <Label htmlFor="gallery-dec">Decrease</Label>
                </div>
              </RadioGroup>
            </div>
          </div>
        </Section>

        <Section title="Overlays">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">Dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>A dialog</DialogTitle>
                <DialogDescription>Dismissible, with a close button.</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Confirm</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Complete this batch?</AlertDialogTitle>
                <AlertDialogDescription>
                  Parts will be deducted. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction>Complete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem>Edit</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Deactivate</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary">Popover</Button>
            </PopoverTrigger>
            <PopoverContent>Filter controls live in here.</PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="secondary">Tooltip</Button>
            </TooltipTrigger>
            <TooltipContent>On hover and on focus.</TooltipContent>
          </Tooltip>

          <Button variant="secondary" onClick={() => toast.success('Receipt saved')}>
            Toast
          </Button>
        </Section>

        <Section title="Table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Name</TableHead>
                <TableHead data-numeric="true">On hand</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-mono text-xs">RES-10K-0603</TableCell>
                <TableCell>Resistor 10k</TableCell>
                <TableCell data-numeric="true">12,500</TableCell>
                <TableCell>
                  <Badge variant="completed">OK</Badge>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-mono text-xs">CAP-100N-0402</TableCell>
                <TableCell>Capacitor 100nF</TableCell>
                <TableCell data-numeric="true">340</TableCell>
                <TableCell>
                  <Badge variant="low">Low</Badge>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Section>

        <Section title="Tabs, separator, scroll area">
          <Tabs defaultValue="lots" className="w-full">
            <TabsList>
              <TabsTrigger value="lots">Lots</TabsTrigger>
              <TabsTrigger value="movements">Movements</TabsTrigger>
            </TabsList>
            <TabsContent value="lots" className="text-sm text-muted-foreground">
              Lot list goes here.
            </TabsContent>
            <TabsContent value="movements" className="text-sm text-muted-foreground">
              Movement history goes here.
            </TabsContent>
          </Tabs>
          <Separator />
          <ScrollArea className="h-24 w-full rounded-md border border-border p-3">
            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i}>Scrollable row {i + 1}</span>
              ))}
            </div>
          </ScrollArea>
        </Section>

        <Section title="Loading">
          <Spinner />
          <Spinner className="size-8" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </Section>

        <div className="mt-4 border-t border-border pt-8">
          <h2 className="mb-1 text-base font-semibold text-foreground">
            Composed patterns
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            Built from the primitives above. Patterns are composed, never forked.
          </p>
          <DerivedGallery />
        </div>

        <Section title="Card">
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>Components at or below reorder level.</CardDescription>
            </CardHeader>
            <CardContent className="numeric text-2xl font-semibold text-foreground">
              7
            </CardContent>
          </Card>
        </Section>
      </main>
    </TooltipProvider>
  );
}
