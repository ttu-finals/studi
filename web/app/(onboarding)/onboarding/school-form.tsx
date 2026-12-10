"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveSchool, type SaveSchoolState } from "./actions";

type School = { id: string; name: string; short_name: string };

export function SchoolForm({ schools, current }: { schools: School[]; current: string | null }) {
  const [state, action, pending] = useActionState<SaveSchoolState, FormData>(saveSchool, { error: null });

  return (
    <form action={action} className="flex flex-col gap-4">
      <label htmlFor="schoolId" className="text-sm font-medium">
        School
      </label>
      <select
        id="schoolId"
        name="schoolId"
        required
        defaultValue={current ?? ""}
        className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="" disabled>
          Choose your school…
        </option>
        {schools.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} ({s.short_name})
          </option>
        ))}
      </select>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
