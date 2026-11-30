import { getDevicePrefs } from "@/lib/i18n/server";

export default async function SetupPage() {
  const { t } = await getDevicePrefs();
  return (
    <main className="center-page">
      <div className="logo" aria-hidden="true">Ld</div>
      <h1>{t.setupTitle}</h1>
      <p className="muted">{t.setupSub}</p>
      <p className="muted small">
        <code>.env.example</code> → <code>.env.local</code>
      </p>
    </main>
  );
}
