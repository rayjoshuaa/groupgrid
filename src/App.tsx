import { useEffect, useMemo, useRef, useState } from "react"
import { Info, Maximize, Printer, Shuffle, Users } from "lucide-react"

import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Toaster } from "@/components/ui/sonner"
import { Textarea } from "@/components/ui/textarea"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const SAMPLE_NAMES = [
  "Amara",
  "Ben",
  "Chanya",
  "David",
  "Emma",
  "Felix",
  "Grace",
  "Hugo",
  "Ink",
  "Jay",
  "Kanya",
  "Leo",
  "Mali",
  "Nina",
  "Oscar",
  "Ploy",
]

// Fun team names (colour + animal), enough for 12 groups; groups beyond
// that fall back to "Group N".
const FUN_TEAM_NAMES = [
  "Red Pandas",
  "Blue Whales",
  "Golden Eagles",
  "Green Turtles",
  "Purple Owls",
  "Silver Foxes",
  "Orange Tigers",
  "Pink Dolphins",
  "Black Bears",
  "White Wolves",
  "Gold Lions",
  "Teal Penguins",
]

type SplitMode = "count" | "size"
type TeamStyle = "fun" | "plain"

interface GroupResult {
  groups: string[][]
  titles: string[]
}

// Same parsing as FairPick: trim each line, drop blanks, and
// de-duplicate case-insensitively (first spelling wins).
function parseNames(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  text.split(/\r?\n/).forEach((line) => {
    const n = line.trim()
    if (n && !seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase())
      out.push(n)
    }
  })
  return out
}

// Keep-apart pairs: one pair per line, "Ben + Jay" or "Ben, Jay".
// Names are matched against the class list case-insensitively and the
// list spelling wins. Pairs naming someone who is not on the list are
// dropped, and the unknown names are reported so the teacher hears
// about them (feedback instead of silence).
function parseKeepApart(
  text: string,
  names: string[]
): { pairs: [string, string][]; ignored: string[] } {
  const byLower = new Map(names.map((n) => [n.toLowerCase(), n]))
  const pairs: [string, string][] = []
  const ignored: string[] = []
  const ignoredSeen = new Set<string>()
  const pairSeen = new Set<string>()
  text.split(/\r?\n/).forEach((line) => {
    const parts = line
      .split(/[+,]/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length !== 2) return
    const [a, b] = parts
    const ca = byLower.get(a.toLowerCase())
    const cb = byLower.get(b.toLowerCase())
    if (!ca && !ignoredSeen.has(a.toLowerCase())) {
      ignoredSeen.add(a.toLowerCase())
      ignored.push(a)
    }
    if (!cb && !ignoredSeen.has(b.toLowerCase())) {
      ignoredSeen.add(b.toLowerCase())
      ignored.push(b)
    }
    if (!ca || !cb || ca === cb) return
    const key = [ca.toLowerCase(), cb.toLowerCase()].sort().join("|")
    if (pairSeen.has(key)) return
    pairSeen.add(key)
    pairs.push([ca, cb])
  })
  return { pairs, ignored }
}

function shuffleNames(names: string[]): string[] {
  const a = [...names]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

// Deal a shuffled list round-robin into groupCount groups. Sizes come
// out balanced by construction: they never differ by more than 1.
function deal(names: string[], groupCount: number): string[][] {
  const groups: string[][] = Array.from({ length: groupCount }, () => [])
  shuffleNames(names).forEach((n, i) => {
    groups[i % groupCount].push(n)
  })
  return groups
}

function findViolations(
  groups: string[][],
  pairs: [string, string][]
): [string, string][] {
  const where = new Map<string, number>()
  groups.forEach((g, gi) => g.forEach((m) => where.set(m, gi)))
  return pairs.filter(([a, b]) => where.get(a) === where.get(b))
}

// Saved lists are session-only (same rule as FairPick since v3.1.0):
// they live in React state and are never written to localStorage, so a
// page reload wipes them. The app removes the groupgrid_lists key on
// load defensively (see the effect in App).

// groupgrid_draft shape: the raw textarea text (a plain string, not JSON).
function initialDraft(): string {
  try {
    return localStorage.getItem("groupgrid_draft") ?? ""
  } catch {
    return ""
  }
}

const studentWord = (count: number) => (count === 1 ? "student" : "students")

export default function App() {
  const [draft, setDraft] = useState<string>(initialDraft)
  const [listName, setListName] = useState("")
  const [selectedList, setSelectedList] = useState("")
  // Session-only saved lists: list name -> raw list text, in memory only.
  const [lists, setLists] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<SplitMode>("count")
  const [valueText, setValueText] = useState("4")
  const [keepApartText, setKeepApartText] = useState("")
  const [teamStyle, setTeamStyle] = useState<TeamStyle>("fun")
  const [result, setResult] = useState<GroupResult | null>(null)
  const [srStatus, setSrStatus] = useState("")
  // Decision dialogs (family rule: decisions live in shadcn modals).
  const [clearOpen, setClearOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const listNameRef = useRef<HTMLInputElement>(null)
  const valueRef = useRef<HTMLInputElement>(null)

  const names = useMemo(() => parseNames(draft), [draft])
  const savedLists = useMemo(() => Object.keys(lists), [lists])

  // Saved lists are never persisted; remove the key defensively so no
  // older or stray data can survive under it.
  useEffect(() => {
    try {
      localStorage.removeItem("groupgrid_lists")
    } catch {
      /* storage unavailable */
    }
  }, [])

  // Persist the draft only, as a raw string. Skipped on first render so
  // stored data is only rewritten after a real change (same as FairPick).
  const firstPersist = useRef(true)
  useEffect(() => {
    if (firstPersist.current) {
      firstPersist.current = false
      return
    }
    try {
      localStorage.setItem("groupgrid_draft", draft)
    } catch {
      /* storage unavailable */
    }
  }, [draft])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.documentElement.requestFullscreen)
      void document.documentElement.requestFullscreen()
  }

  const canFullscreen =
    typeof document !== "undefined" &&
    !!document.documentElement.requestFullscreen

  // Keyboard: F toggles fullscreen (the only custom key). Inert while
  // typing in an input, textarea or select, and on combobox triggers —
  // the same guards as FairPick. toggleFullscreen touches no state, so
  // the first-render closure captured here stays correct.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (
        t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT"
      )
        return
      if (t.closest && t.closest('[role="combobox"]')) return
      if (e.key === "f" || e.key === "F") toggleFullscreen()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const handleDraftChange = (value: string) => {
    setDraft(value)
    // Groups on screen were made from the previous list; clear them so
    // stale groups never sit next to a different class list.
    setResult(null)
  }

  const focusSavedLists = () => {
    document.getElementById("saved-lists-select")?.focus()
  }

  const saveList = () => {
    const name = listName.trim()
    if (!name) {
      toast.warning("Give the list a name first.", { duration: 6000 })
      setSrStatus("Give the list a name first")
      listNameRef.current?.focus()
      return
    }
    if (names.length === 0) {
      toast.warning("Add some names first.", { duration: 6000 })
      setSrStatus("Add some names first")
      textareaRef.current?.focus()
      return
    }
    setLists((prev) => ({ ...prev, [name]: draft }))
    setSelectedList(name)
    toast.success("List saved.")
    setSrStatus(`List saved: ${name}`)
  }

  const loadList = () => {
    const name = selectedList
    if (!name) {
      toast.warning("Choose a saved list first.", { duration: 6000 })
      focusSavedLists()
      return
    }
    const text = lists[name]
    if (text != null) {
      setDraft(text)
      setListName(name)
      setResult(null)
      toast.success("List loaded.")
      setSrStatus(`List loaded: ${name}`)
    }
  }

  // Deleting a saved list is a decision: it asks in an AlertDialog
  // first (see the dialog at the bottom of the tree). Only the saved
  // copy goes; the names in the box stay.
  const requestDeleteList = () => {
    if (!selectedList) {
      toast.warning("Choose a saved list first.", { duration: 6000 })
      focusSavedLists()
      return
    }
    setDeleteOpen(true)
  }

  const confirmDeleteList = () => {
    const name = selectedList
    setLists((prev) => {
      const next = { ...prev }
      delete next[name]
      return next
    })
    setSelectedList("")
    toast.success(`“${name}” deleted.`)
    setSrStatus(`List deleted: ${name}`)
  }

  const loadSample = () => {
    setDraft(SAMPLE_NAMES.join("\n"))
    setResult(null)
    toast.success("Sample class loaded.")
    setSrStatus("Sample class loaded, 16 names")
  }

  // Clearing is a decision too: the Clear button opens an AlertDialog
  // and the list is only cleared on confirm.
  const confirmClearList = () => {
    setDraft("")
    setResult(null)
    toast.success("List cleared.")
    setSrStatus("List cleared")
  }

  // The live plan line under the number field.
  const value = parseInt(valueText, 10)
  const helperText = (() => {
    const n = names.length
    if (n === 0) return "Add your class list to see the plan."
    if (Number.isNaN(value) || value < 1)
      return "Enter a number to see the plan."
    if (mode === "count") {
      const g = Math.min(value, n)
      const base = Math.floor(n / g)
      const rem = n % g
      return rem === 0
        ? `${n} ${studentWord(n)} in ${g} ${g === 1 ? "group" : "groups"} of ${base}`
        : `${n} ${studentWord(n)} in ${g} groups of ${base} or ${base + 1}`
    }
    const g = Math.ceil(n / value)
    return `${n} ${studentWord(n)} at ${value} per group makes ${g} ${
      g === 1 ? "group" : "groups"
    }`
  })()

  const makeGroups = (reshuffle = false) => {
    const currentNames = names
    const n = currentNames.length
    if (n < 2) {
      toast.warning("Add at least 2 names to make groups.", {
        duration: 6000,
      })
      setSrStatus("Add at least 2 names to make groups")
      textareaRef.current?.focus()
      return
    }
    if (Number.isNaN(value) || value < 1) {
      toast.warning(
        mode === "count"
          ? "Enter a number of groups (1 or more)."
          : "Enter a group size (2 or more).",
        { duration: 6000 }
      )
      setSrStatus("Enter a number first")
      valueRef.current?.focus()
      return
    }

    let groupCount: number
    let clamped = false
    if (mode === "count") {
      groupCount = Math.min(value, n)
      clamped = value > n
    } else {
      if (value === 1) {
        toast.warning(
          "1 per group puts everyone on their own. Try 2 or more per group.",
          { duration: 6000 }
        )
        setSrStatus("Group size of 1 does not make groups")
        valueRef.current?.focus()
        return
      }
      if (value >= n) {
        toast.warning(
          `${value} per group is the whole class in one group. Try a smaller number per group.`,
          { duration: 6000 }
        )
        setSrStatus("That group size makes one group")
        valueRef.current?.focus()
        return
      }
      groupCount = Math.ceil(n / value)
    }

    const { pairs, ignored } = parseKeepApart(keepApartText, currentNames)

    // Deal, then check the keep-apart pairs. If a pair lands together,
    // reshuffle and re-deal (up to 200 attempts) and keep the attempt
    // with the fewest violations.
    let best = deal(currentNames, groupCount)
    let bestViolations = findViolations(best, pairs)
    for (let attempt = 1; attempt < 200 && bestViolations.length > 0; attempt++) {
      const candidate = deal(currentNames, groupCount)
      const violations = findViolations(candidate, pairs)
      if (violations.length < bestViolations.length) {
        best = candidate
        bestViolations = violations
      }
    }

    const titles = best.map((_, i) =>
      teamStyle === "fun" ? (FUN_TEAM_NAMES[i] ?? `Group ${i + 1}`) : `Group ${i + 1}`
    )
    setResult({ groups: best, titles })

    // Feedback goes out as toasts (family rule). The honesty rule
    // stays: a pair that could not be separated is named in a longer
    // warning toast, never dropped silently.
    if (reshuffle) {
      toast("Groups reshuffled.")
    } else {
      toast.success("Groups made.")
    }
    if (bestViolations.length > 0) {
      toast.warning(
        `Could not separate ${bestViolations
          .map(([a, b]) => `${a} and ${b}`)
          .join(", ")}.`,
        { duration: 8000 }
      )
    }
    if (clamped) {
      toast.warning(
        `Only ${n} ${studentWord(n)}, so that is ${n} groups of 1.`,
        { duration: 6000 }
      )
    }
    if (ignored.length > 0) {
      toast.warning(`Not in the class list: ${ignored.join(", ")}.`, {
        duration: 8000,
      })
    }

    const sizes = best.map((g) => g.length)
    const lo = Math.min(...sizes)
    const hi = Math.max(...sizes)
    const madeText =
      lo === hi
        ? `Groups made: ${best.length} groups of ${lo}`
        : `Groups made: ${best.length} groups of ${lo} or ${hi}`
    setSrStatus(
      bestViolations.length > 0
        ? `${madeText}. Could not keep apart: ${bestViolations
            .map(([a, b]) => `${a} and ${b}`)
            .join(", ")}`
        : madeText
    )
  }

  const printGroups = () => {
    window.print()
  }

  const studentCountText = `${names.length} ${studentWord(names.length)}`

  // Formal date for the printed document, e.g. "29 November 2026".
  const printDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col items-center bg-background px-4 py-3 text-foreground print:hidden">
        <header className="flex w-[90%] shrink-0 flex-col items-center gap-1 text-center print:hidden">
          <Badge variant="secondary">Teacher Tools</Badge>
          <h1 className="text-2xl font-bold tracking-tight">GroupGrid</h1>
          <p className="max-w-xl text-xs text-muted-foreground [@media(max-height:720px)]:hidden">
            Random student groups, balanced and fair, with keep-apart rules
            for students who work better apart.
          </p>
        </header>

        <main className="flex w-full flex-1 justify-center pt-3">
          <Card className="flex w-[90%] flex-col gap-2 py-3">
            <CardHeader className="print:hidden">
              <div className="flex items-start justify-end gap-4">
                <div className="flex items-center gap-2">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label="How to use GroupGrid"
                      >
                        <Info />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>How to use</DialogTitle>
                        <DialogDescription>
                          GroupGrid in four steps.
                        </DialogDescription>
                      </DialogHeader>
                      <ol className="list-decimal space-y-2 pl-5 text-sm">
                        <li>
                          Paste your class list — one name per line — or tap
                          Try a sample class.
                        </li>
                        <li>
                          Choose how to split the class: a number of groups,
                          or a number of students per group.
                        </li>
                        <li>
                          Add keep-apart pairs (one per line, like Ben + Jay)
                          for students who work better apart, then press Make
                          groups.
                        </li>
                        <li>
                          Press Reshuffle for a new mix, or Print groups for a
                          clean paper copy. Saved lists are kept only until
                          you reload this page — the list you type is still
                          saved automatically in this browser.
                        </li>
                      </ol>
                      <Separator />
                      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                        <span className="flex items-center gap-2">
                          <Kbd>F</Kbd> Fullscreen
                        </span>
                      </div>
                    </DialogContent>
                  </Dialog>

                  {canFullscreen && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={toggleFullscreen}
                          aria-label="Fullscreen"
                        >
                          <Maximize />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Fullscreen</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex w-full flex-col gap-4 pt-1">
              {/* Row 1 — class list (left) and group settings (right)
                  side by side on md+, stacked on mobile */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print:hidden">
                <section
                  aria-label="Your class list"
                  className="flex min-h-[420px] flex-col gap-3 rounded-xl border p-4 text-left md:min-h-0"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-base font-semibold text-foreground">
                        Your class list
                      </Label>
                      <Badge variant="secondary" className="shrink-0">
                        {studentCountText}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground [@media(max-height:760px)]:hidden">
                      One name per line. Saved automatically in this browser —
                      no account needed.
                    </p>
                  </div>
                  <Textarea
                    ref={textareaRef}
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    placeholder={"Amara\nBen\nChanya\nDavid\n…"}
                    aria-label="Class list, one name per line"
                    className="min-h-56 flex-1 resize-none field-sizing-fixed"
                  />
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Input
                      ref={listNameRef}
                      value={listName}
                      onChange={(e) => setListName(e.target.value)}
                      placeholder="List name (e.g. Year 5A)"
                      aria-label="List name"
                      className="h-10 min-w-36 flex-1"
                    />
                    <Button
                      variant="secondary"
                      className="h-10 w-24"
                      onClick={saveList}
                    >
                      Save list
                    </Button>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <Select
                      value={selectedList}
                      onValueChange={setSelectedList}
                    >
                      <SelectTrigger
                        id="saved-lists-select"
                        aria-label="Saved lists"
                        className="h-10 min-w-36 flex-1"
                      >
                        <SelectValue placeholder="Saved lists…" />
                      </SelectTrigger>
                      <SelectContent>
                        {savedLists.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      className="h-10 w-20"
                      onClick={loadList}
                    >
                      Load
                    </Button>
                    <Button
                      variant="outline"
                      className="h-10 w-20"
                      onClick={requestDeleteList}
                    >
                      Delete
                    </Button>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <Button variant="outline" className="h-10" onClick={loadSample}>
                      Try a sample class
                    </Button>
                    <Button
                      variant="outline"
                      className="h-10 w-20"
                      onClick={() => setClearOpen(true)}
                    >
                      Clear
                    </Button>
                  </div>
                </section>

                <section
                  aria-label="Group settings"
                  className="flex flex-col gap-3 rounded-xl border p-4 text-left"
                >
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-base font-semibold text-foreground">
                      Group settings
                    </Label>
                    <p className="text-sm text-muted-foreground [@media(max-height:760px)]:hidden">
                      Choose how to split the class, then press Make groups.
                      Group sizes never differ by more than one.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label>Split by</Label>
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      spacing={0}
                      value={mode}
                      onValueChange={(v) => {
                        if (v) setMode(v as SplitMode)
                      }}
                      aria-label="Split by"
                    >
                      <ToggleGroupItem value="count" className="flex-1">
                        Number of groups
                      </ToggleGroupItem>
                      <ToggleGroupItem value="size" className="flex-1">
                        Students per group
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="group-value">
                      {mode === "count"
                        ? "Number of groups"
                        : "Students per group"}
                    </Label>
                    <Input
                      ref={valueRef}
                      id="group-value"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={valueText}
                      onChange={(e) => setValueText(e.target.value)}
                      className="h-10 w-32"
                    />
                    <p className="min-h-5 text-sm text-muted-foreground">
                      {helperText}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="keep-apart">Keep apart</Label>
                    <p className="text-sm text-muted-foreground">
                      Students who should not be in the same group, one pair
                      per line.
                    </p>
                    <Textarea
                      id="keep-apart"
                      value={keepApartText}
                      onChange={(e) => setKeepApartText(e.target.value)}
                      placeholder={"Ben + Jay\nEmma, Leo"}
                      aria-label="Keep-apart pairs, one pair per line"
                      rows={3}
                      className="resize-none field-sizing-fixed"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="team-names">Team names</Label>
                    <Select
                      value={teamStyle}
                      onValueChange={(v) => setTeamStyle(v as TeamStyle)}
                    >
                      <SelectTrigger
                        id="team-names"
                        aria-label="Team names"
                        className="h-10 w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fun">Fun team names</SelectItem>
                        <SelectItem value="plain">
                          Plain (Group 1, 2, 3…)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-1">
                    <Button
                      size="lg"
                      className="w-full"
                      onClick={() => makeGroups()}
                    >
                      <Users />
                      Make groups
                    </Button>
                    <div className="sr-only" aria-live="polite">
                      {srStatus}
                    </div>
                  </div>
                </section>
              </div>

              {/* Row 2 — the groups, full width */}
              <section
                aria-label="Your groups"
                className="flex flex-col gap-3 rounded-xl border p-4 text-left"
              >
                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div className="flex items-center gap-2">
                    <Label className="text-base font-semibold text-foreground">
                      Your groups
                    </Label>
                    {result && (
                      <Badge variant="secondary" className="shrink-0">
                        {result.groups.length}{" "}
                        {result.groups.length === 1 ? "group" : "groups"}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 print:hidden">
                    <Button
                      variant="outline"
                      className="h-10"
                      onClick={() => makeGroups(true)}
                      disabled={!result}
                    >
                      <Shuffle />
                      Reshuffle
                    </Button>
                    <Button
                      variant="outline"
                      className="h-10"
                      onClick={printGroups}
                      disabled={!result}
                    >
                      <Printer />
                      Print groups
                    </Button>
                  </div>
                </div>

                {!result ? (
                  <p className="text-sm text-muted-foreground">
                    Your groups will appear here. Add your class list, choose
                    your settings, then press Make groups.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {result.groups.map((group, i) => (
                      <div key={i} className="rounded-xl border p-3">
                        <div className="flex items-center justify-between gap-2 pb-3">
                          <span className="min-w-0 truncate font-semibold">
                            {result.titles[i]}
                          </span>
                          <Badge variant="secondary" className="shrink-0">
                            {group.length} {studentWord(group.length)}
                          </Badge>
                        </div>
                        <ul className="flex flex-col gap-0.5 text-sm">
                          {group.map((member) => (
                            <li key={member}>{member}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </CardContent>

            <CardFooter className="flex flex-col items-center gap-3 print:hidden">
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Kbd>F</Kbd> Fullscreen
                </span>
              </div>
            </CardFooter>
          </Card>
        </main>

        <footer className="shrink-0 pt-3 text-center text-xs text-muted-foreground print:hidden">
          © 2026{" "}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            asChild
          >
            <a
              href="https://rayjoshuaa-portfolio.pages.dev"
              target="_blank"
              rel="noopener noreferrer"
            >
              Ray Joshua
            </a>
          </Button>
          . All rights reserved.
        </footer>
      </div>

      {/* Print-only document: a formal full-page "Class Groups" sheet,
          separate from the screen UI above (which is print:hidden).
          Rendered only when groups exist; hidden on screen. */}
      {result && (
        <section
          aria-label="Class groups"
          className="print-doc hidden text-black print:block"
        >
          <header className="text-center">
            <h1 className="text-[24pt] font-bold tracking-tight">
              Class Groups
            </h1>
            <p className="mt-1 text-[11pt] text-neutral-600">
              {names.length} {studentWord(names.length)} ·{" "}
              {result.groups.length}{" "}
              {result.groups.length === 1 ? "group" : "groups"} · {printDate}
            </p>
            <div className="mt-3 border-t-2 border-neutral-800" />
          </header>

          <div className="mt-6 grid print:grid-cols-2 gap-5">
            {result.groups.map((group, i) => (
              <div
                key={i}
                className="break-inside-avoid border border-neutral-300"
              >
                <div className="flex items-center justify-between gap-2 bg-neutral-100 px-3 py-2">
                  <span className="font-bold">{result.titles[i]}</span>
                  <span className="shrink-0 text-[10pt] text-neutral-600">
                    {group.length} {studentWord(group.length)}
                  </span>
                </div>
                <ol className="divide-y divide-neutral-200">
                  {group.map((member, j) => (
                    <li
                      key={member}
                      className="flex gap-2 px-3 py-1.5 text-[11.5pt]"
                    >
                      <span className="w-6 shrink-0 text-neutral-500">
                        {j + 1}.
                      </span>
                      <span>{member}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          <p className="mt-8 text-[9.5pt] text-neutral-500">
            Groups generated by GroupGrid · groupgrid.pages.dev
          </p>
        </section>
      )}

      {/* Decision dialogs (family rule: decisions in shadcn modals) */}
      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the class list?</AlertDialogTitle>
            <AlertDialogDescription>
              This clears the names and the groups you made. Saved lists
              stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={confirmClearList}
            >
              Clear list
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete the saved list “{selectedList}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the saved copy only. The names in the box stay
              as they are.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={confirmDeleteList}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
