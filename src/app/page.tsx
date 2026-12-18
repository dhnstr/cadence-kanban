import { redirect } from "next/navigation";
import { listCategories, listEvents, listIssues } from "@/db/store";
import { getSessionUser } from "@/lib/auth";
import { CadenceApp } from "@/components/CadenceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sessionUser = await getSessionUser();
  if (sessionUser.isGuest) {
    redirect("/login");
  }

  const [{ issues, storage }, categories, events] = await Promise.all([
    listIssues(),
    listCategories(sessionUser.id),
    listEvents(sessionUser.id),
  ]);

  return (
    <CadenceApp
      initialIssues={issues}
      initialCategories={categories}
      initialEvents={events}
      storageMode={storage}
      initialUser={sessionUser}
    />
  );
}
