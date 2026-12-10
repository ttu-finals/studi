"use client";

import { useActionState, useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveSchool, type SaveSchoolState } from "./actions";

type School = { id: string; name: string; short_name: string };

/** Lowercase, strip accents and punctuation so "Dr. Hilla" matches "dr hilla". */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Every word typed must appear in the name or the short name ("ttu", "takoradi tech", "kumasi"). */
function matches(school: School, query: string) {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = `${normalize(school.name)} ${normalize(school.short_name)}`;
  return words.every((w) => haystack.includes(w));
}

export function SchoolForm({ schools, current }: { schools: School[]; current: string | null }) {
  const [state, action, pending] = useActionState<SaveSchoolState, FormData>(saveSchool, { error: null });
  const [value, setValue] = useState<School | null>(() => schools.find((s) => s.id === current) ?? null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <Combobox.Root
        items={schools}
        value={value}
        onValueChange={setValue}
        name="schoolId"
        required
        itemToStringLabel={(s: School) => s.name}
        itemToStringValue={(s: School) => s.id}
        isItemEqualToValue={(a: School, b: School) => a.id === b.id}
        filter={matches}
        autoHighlight
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="school-search" className="text-sm font-medium">
            School
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Combobox.Input
              id="school-search"
              placeholder="Search, e.g. TTU or Takoradi"
              autoComplete="off"
              className="h-11 w-full rounded-xl border border-input bg-background pr-18 pl-9 text-base outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:text-sm"
            />
            <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
              {value && (
                <Combobox.Clear
                  aria-label="Clear school"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </Combobox.Clear>
              )}
              <Combobox.Trigger
                aria-label="Show all schools"
                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronsUpDown className="size-4" />
              </Combobox.Trigger>
            </div>
          </div>
        </div>

        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} className="z-50 outline-none">
            <Combobox.Popup className="w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg transition-[opacity,transform] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
              <Combobox.Empty className="px-4 py-6 text-center text-sm text-muted-foreground empty:hidden">
                No school matches that. Try its short name, like &ldquo;TTU&rdquo;.
              </Combobox.Empty>
              <Combobox.List className="max-h-[min(18rem,var(--available-height))] overflow-y-auto overscroll-contain scroll-py-1 p-1 empty:p-0">
                {(school: School) => (
                  <Combobox.Item
                    key={school.id}
                    value={school}
                    className="grid cursor-default grid-cols-[1fr_auto] items-center gap-3 rounded-lg px-3 py-2.5 text-sm outline-none select-none data-highlighted:bg-brand-soft data-highlighted:text-foreground"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium text-pretty">{school.name}</span>
                      <span className="text-xs text-muted-foreground">{school.short_name}</span>
                    </span>
                    <Combobox.ItemIndicator>
                      <Check className="size-4 text-brand-ink" />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending || !value}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" /> Saving…
          </>
        ) : (
          "Continue"
        )}
      </Button>
    </form>
  );
}
