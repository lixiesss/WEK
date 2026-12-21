import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Chrome";
import { today } from "@/domain/format";
import { cookieName, sandbox, session } from "@/server/auth";
import { Problem, transaction } from "@/server/db";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) redirect("/login");
  try {
    const user = await transaction((db) => session(db, token), true);
    return (
      <Shell
        user={user}
        today={today()}
        demo={sandbox || process.env.WEK_SIMULATION === "1"}
      >
        {children}
      </Shell>
    );
  } catch (error) {
    if (error instanceof Problem && error.status === 401) redirect("/login");
    throw error;
  }
}
