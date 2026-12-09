# GroupGrid — Development Notes

Technical notes for GroupGrid (v1.0.0, shadcn/ui). The public README.md
will be a teacher-facing guide; this file keeps the build details.

GroupGrid follows the design of ClassTimer+ v2.1.5, the first app in the
Teacher Tools family and Ray's settled design reference, and was copied
from the FairPick shadcn project (v3.2.2) as the family template.

**Icon:** the black & white Teacher Tools icon set lives in `../icons-bw/`.
GroupGrid uses the `users` icon as `public/icon.svg` — its favicon only;
there is no brand mark on the page (same rule as ClassTimer+ and FairPick).

## Stack

- React 19 + Vite 8 + TypeScript
- Tailwind CSS **v4** (via `@tailwindcss/vite`)
- shadcn/ui — `radix-nova` style, `neutral` base colour, CSS variables,
  `lucide` icons (see `components.json`)
- lucide-react icons

All of `src/components/ui/` is the official shadcn component set, used
**verbatim, unmodified** (the same files as the FairPick template). No
component source was hand-written or altered.

## shadcn/ui components used

- **Button** — Make groups, Reshuffle, Print groups, Save list, Load,
  Delete, Try a sample class, Clear, fullscreen, how-to trigger, footer
  portfolio link (`asChild`)
- **Card** (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`,
  `CardFooter`) — the group maker panel and its sections
- **Badge** — "Teacher Tools" eyebrow, the class list panel's student
  count, the groups count, and each group card's size badge
- **Textarea** — the class list (one name per line) and the keep-apart
  pairs (one pair per line)
- **Input** — the list name field and the split number field
- **Select** (`SelectTrigger`, `SelectValue`, `SelectContent`,
  `SelectItem`) — the saved-lists chooser and the team-names style
- **ToggleGroup** (`ToggleGroupItem`) — the split mode toggle:
  "Number of groups" / "Students per group"
- **Label** — panel titles and every field label
- **Dialog** (`DialogTrigger`, `DialogContent`, `DialogHeader`,
  `DialogTitle`, `DialogDescription`) — How to use
- **Tooltip** (`TooltipProvider`, `Tooltip`, `TooltipTrigger`,
  `TooltipContent`) — fullscreen button tooltip
- **Kbd** — the fullscreen shortcut in the footer and the How to use dialog
- **Separator** — divider inside the How to use dialog
- Installed with the template set but not used by GroupGrid: Progress,
  ScrollArea, Switch, ButtonGroup, Toggle (ToggleGroup is used instead)

Layout is Tailwind utility classes only, mirroring FairPick v3.2.x:
Row 1 is two side-by-side panels in a two-column grid on desktop (class
list left, group settings right; stacked in that order on mobile) that
share one panel pattern — bordered rounded panel, bold title, a small
count badge where a count makes sense, muted description. Row 2 is the
full-width "Your groups" panel: a responsive grid of group cards
(1/2/3/4 columns across breakpoints). The card sizes to its content and
the page shell is `min-h-svh` and scrolls naturally (the template's body
scroll lock stays removed, as fixed in FairPick v3.2.2). Feedback text
sits in reserved-height lines so state changes never move the layout.
There is no custom colour palette and no glassmorphism: `src/index.css`
is the shadcn-generated theme file (Geist font as shipped by the preset)
plus the `@media print` rules for the print document (see Print).

## Grouping algorithm

- Names are parsed from the class list exactly like FairPick: trim each
  line, drop blanks, de-duplicate case-insensitively (first spelling
  wins).
- Target group count: in "Number of groups" mode it is the entered
  value, clamped to the class size; in "Students per group" mode it is
  `ceil(n / size)`.
- A deal is a Fisher-Yates shuffle (`Math.random`) dealt round-robin
  into the target number of groups, so group sizes are balanced by
  construction — they never differ by more than 1.
- Keep-apart pairs are parsed one per line ("Ben + Jay" or "Ben, Jay"),
  matched to the list case-insensitively. After a deal, every pair is
  checked; if any pair shares a group the app reshuffles and re-deals,
  up to 200 attempts in total, and keeps the attempt with the fewest
  violations. If the best attempt still has violations, the groups are
  shown and the settings feedback line names the pair(s) that could not
  be separated. Pairs naming students who are not on the list are
  ignored, and the unknown names are named in a warning toast.
- Team names: 12 fun colour + animal names; groups beyond 12 (or the
  "Plain" style) are titled "Group N".
- Reshuffle simply runs the same make-groups routine again.

## Print

"Print groups" calls `window.print()`. Since v1.1.0 the printout is a
dedicated print-only document, not the screen UI: the whole screen app
root carries `print:hidden`, and a sibling section (`hidden
print:block`, rendered only when groups exist) prints a formal
full-page "Class Groups" sheet — centred title, a subtitle with the
student count, group count and today's date, a dark rule, a two-column
grid of group boxes with shaded header bands and numbered member
lists, and a one-line footer credit. `src/index.css` carries the print
rules: an `@page` margin of 18mm, a white body background, and
`print-color-adjust: exact` on the print section so the header shading
survives on paper.

## Behaviour notes

- **Feedback instead of silence** — since v1.1.2, feedback is Sonner
  toasts (bottom-right, `<Toaster position="bottom-right" />`), not
  reserved feedback lines: making groups with fewer than 2 names, an
  empty/invalid number, a group size of 1, or a group size that
  swallows the whole class explains itself in a warning toast (~6s;
  keep-apart problems ~8s) and focuses the field that needs attention;
  list actions toast the same way. Destructive decisions (Clear list,
  Delete saved list) ask first in a shadcn `AlertDialog`. The sr-only
  aria-live announcements are unchanged. Toasts are hidden when
  printing (a `[data-sonner-toaster]` rule in the print CSS), so the
  printed sheet is unaffected
- **Class list editor** — one name per line; the draft is saved
  automatically; editing the list clears any groups on screen (they
  were made from the previous list), as do Load, Sample and Clear
- **Named saved lists** — save, load and delete lists (Year 5A,
  Year 6B…) during a visit; saved lists are kept in memory only and are
  erased when the page is reloaded (the typed draft still autosaves);
  Try a sample class loads the same 16 names as FairPick
- **Storage keys** — `groupgrid_draft` (raw class-list text, plain
  string) in localStorage. Saved lists are never persisted; the app
  calls `localStorage.removeItem("groupgrid_lists")` on load
  defensively. Groups, settings and keep-apart text are state only.
- **Keyboard** — `F` fullscreen (inert while typing in a field or when
  a combobox has focus)
- **Tab title** — "Teacher Tools: GroupGrid" (static, in `index.html`)
- Screen-reader `aria-live` announcements on group results and list
  actions only
- Fullscreen button (hidden when the browser has no fullscreen API) and
  a How to use dialog; footer "© 2026 Ray Joshua. All rights reserved."
  linking to the portfolio

## Run and build

```bash
npm install
npm run dev      # local development
npm run build    # type-check (tsc -b) + production build into dist/
npm run preview  # preview the production build
```

## Cloudflare Pages settings (for the deploy)

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: blank
- Environment variable: `NODE_VERSION=22`
- No server functions are needed — the output is fully static.

## Version

v1.0.0 — see `CHANGELOG.md`.
