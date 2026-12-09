# Changelog

## v1.1.3 — standard spacing pass

- Spacing aligned to the family standard: field labels now sit 8px
  above their inputs (Split by, number, Keep apart, Team names), the
  class-list panel uses the same 12px rhythm as the other panels,
  button groups (Load/Delete, sample/Clear, Reshuffle/Print) use 12px
  gaps, the groups header separates its two groups by 24px, and group
  card titles sit 12px above their member lists. No behaviour changes;
  the printed Class Groups sheet is unchanged.

## v1.1.2 — modals for decisions, toasts for alerts

- All feedback now appears as small toast messages in the bottom-right
  corner that disappear on their own (Sonner): "Groups made.",
  "Groups reshuffled.", "List saved.", "List loaded.",
  "Sample class loaded.", "List cleared." Problems stay longer: a
  keep-apart pair that could not be separated is still named, now in a
  warning toast ("Could not separate Ben and Jay."), as are keep-apart
  names that are not on the list and input problems like too few names.
  The old feedback lines under the panels are gone; screen-reader
  announcements work as before.
- Clearing the class list and deleting a saved list now ask first in a
  proper dialog (shadcn AlertDialog) with Cancel and a clear action
  button, instead of happening the moment the button is pressed.
- Printing is unchanged: Print groups still prints only the formal
  Class Groups sheet, and toasts never appear on paper.

## v1.1.1 — card title removed

- Removed the title block at the top-left of the card (Ray's request,
  applied to all apps): the app name above the card already says it.
  The how-to and fullscreen buttons stay at the top-right.
- No other changes.

## v1.1.0 — print redesigned: formal full-page class groups document

- Printing no longer squeezes the on-screen groups panel into a corner
  of the page. The screen app is now hidden completely when printing,
  and a dedicated print-only document prints instead.
- The printed sheet is a formal document: a centred "Class Groups"
  title, a subtitle with the student count, group count and today's
  date, and a dark rule. Groups appear in a two-column grid of boxes
  with shaded header bands (team name and group size) and numbered
  member lists. A small footer credits GroupGrid.
- Page margins are set to 18mm and the header shading is preserved on
  paper, so a typical class fills the page properly instead of leaving
  most of it blank. No screen behaviour changed.

## v1.0.0 — first release

- GroupGrid joins the Teacher Tools family: a random group maker built
  only from shadcn/ui components, in the design language of ClassTimer+
  v2.1.5 and FairPick (rows layout, page scrolls naturally).
- Paste a class list (one name per line) and split it two ways: a number
  of groups, or a number of students per group. Group sizes are always
  balanced — they never differ by more than one — and a live plan line
  shows the split before you make the groups.
- Keep-apart pairs ("Ben + Jay" or "Ben, Jay", one per line) are kept
  out of the same group whenever possible: the app re-deals up to 200
  times and keeps the attempt with the fewest clashes. If a pair still
  cannot be separated, the groups are shown anyway and the feedback line
  names the pair — nothing fails silently. Keep-apart names that are not
  on the class list are ignored and named in the feedback too.
- Fun team names (Red Pandas, Blue Whales…) or plain Group 1, 2, 3…
- Reshuffle for a new mix; Print groups prints only the groups section.
- Saved lists are session-only (erased on reload); the typed class list
  autosaves in the browser under `groupgrid_draft`. No sign-up, and no
  student data ever leaves the browser.
