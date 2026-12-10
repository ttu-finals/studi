import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getUserId } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { GoogleButton } from "./google-button";

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Ask questions about your study documents.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Suspense fallback={null}>
            <LoginActions searchParams={props.searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function LoginActions({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);

  if (await getUserId()) redirect(next);

  return (
    <>
      {params.error && (
        <p role="alert" className="text-sm text-destructive">
          Sign-in didn&apos;t complete. Please try again.
        </p>
      )}
      <GoogleButton next={next} />
    </>
  );
}
