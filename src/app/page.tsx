import { listIssues } from "@/db/store";
import { CadenceApp } from "@/components/CadenceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { issues, storage } = await listIssues();
  return <CadenceApp initialIssues={issues} storageMode={storage} />;
}
