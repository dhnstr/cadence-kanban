import { listIssues } from "@/db/store";
import { getSessionUser } from "@/lib/auth";
import { CadenceApp } from "@/components/CadenceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ issues, storage }, sessionUser] = await Promise.all([
    listIssues(),
    getSessionUser(),
  ]);

  return (
    <CadenceApp
      initialIssues={issues}
      storageMode={storage}
      initialUser={sessionUser}
    />
  );
}
