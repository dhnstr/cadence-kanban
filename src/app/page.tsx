import { redirect } from "next/navigation";
import { listCategories, listIssues } from "@/db/store";
import { getSessionUser } from "@/lib/auth";
import { CadenceApp } from "@/components/CadenceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sessionUser = await getSessionUser();
  if (sessionUser.isGuest) {
    redirect("/login");
  }

  const [{ issues, storage }, categories] = await Promise.all([
    listIssues(),
    listCategories(sessionUser.id),
  ]);

  return (
    <CadenceApp
      initialIssues={issues}
      initialCategories={categories}
      storageMode={storage}
      initialUser={sessionUser}
    />
  );
}
