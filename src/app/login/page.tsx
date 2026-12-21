import { Login } from "@/components/Chrome";
import { sandbox } from "@/server/auth";

export default function LoginPage() {
  return <Login demo={sandbox} />;
}
