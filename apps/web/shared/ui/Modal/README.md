# `shared/ui/Modal/`

Cross-domain modals that compose `shared/ui/modal.tsx`.

**There is deliberately no `index.ts` here.** On a case-insensitive filesystem
(macOS, Windows) the specifier `@/shared/ui/Modal` is ambiguous with
`@/shared/ui/modal` — TypeScript resolves it to `modal.tsx` and fails with
`differs from already included file name only in casing`. Import the component
directly instead:

```ts
import { ConfirmationModal } from "@/shared/ui/Modal/Modals/ConfirmationModal";
```
