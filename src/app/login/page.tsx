import { LangToggle, ThemeToggle } from "@/components/PrefToggles";
import { getDevicePrefs } from "@/lib/i18n/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getDevicePrefs();
  const params = await searchParams;
  const callbackFailed = params.error === "callback";

  return (
    <main className="auth">
      <div className="auth-top">
        <LangToggle />
        <ThemeToggle />
      </div>
      <div className="auth-hero">
        <div className="logo" aria-hidden="true">Ld</div>
        <h1>{t.loginTitle}</h1>
        <p>{t.loginSub}</p>
      </div>
      <LoginForm callbackFailed={callbackFailed} />
    </main>
  );
}
