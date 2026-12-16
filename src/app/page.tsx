import { redirect } from "next/navigation";
import { listIssues } from "@/db/store";
import { getSessionUser } from "@/lib/auth";
import { CadenceApp } from "@/components/CadenceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sessionUser = await getSessionUser();
  if (sessionUser.isGuest) {
    redirect("/login");
  }

  const { issues, storage } = await listIssues();

  return (
    <CadenceApp
      initialIssues={issues}
      storageMode={storage}
      initialUser={sessionUser}
    />
  );
}
