import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { SchoolForm } from "./school-form";

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Welcome to Studi</CardTitle>
          <CardDescription>Which school do you attend?</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading schools…</p>}>
            <SchoolPicker />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function SchoolPicker() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  const [schools, profile] = await Promise.all([
    supabase.from("schools").select("id, name, short_name").order("name"),
    supabase.from("profiles").select("school_id").eq("id", userId).maybeSingle(),
  ]);

  if (schools.error) {
    console.error("Loading schools failed", schools.error.message);
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load the list of schools. Please refresh the page.
      </p>
    );
  }

  return <SchoolForm schools={schools.data} current={profile.data?.school_id ?? null} />;
}
