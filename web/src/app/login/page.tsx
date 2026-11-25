import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Intellitask" };

export default function LoginPage() {
  return (
    <main className="it-atmo it-atmo--warm it-focus-stage">
      <div className="it-wordmark">Intellitask</div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
