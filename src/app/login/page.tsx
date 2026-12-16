import { getSessionUser } from "@/lib/auth";
import { LoginView } from "@/components/LoginView";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  return <LoginView currentUser={user} />;
}
