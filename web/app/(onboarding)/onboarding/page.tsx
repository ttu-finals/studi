import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { SchoolForm } from "./school-form";
import {connection } from "next/server";

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 bg-canvas px-5 pt-10 pb-6 sm:justify-center sm:pt-6">
      <Logo />
      {/* Sits high on phones so the school list has room above the on-screen keyboard. */}
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Welcome to Studi</CardTitle>
          <CardDescription>Which school do you attend? Start typing to find it.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div aria-busy className="flex flex-col gap-4">
                <Skeleton className="h-11 rounded-xl" />
                <Skeleton className="h-10 rounded-lg" />
              </div>
            }
          >
            <SchoolPicker />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function SchoolPicker() {
  await connection();
  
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
