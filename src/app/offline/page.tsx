import { getDevicePrefs } from "@/lib/i18n/server";

export default async function OfflinePage() {
  const { t } = await getDevicePrefs();
  return (
    <main className="center-page">
      <div className="logo" aria-hidden="true">Ld</div>
      <h1>{t.offlineTitle}</h1>
      <p className="muted">{t.offlineSub}</p>
      {/* A full page load is wanted here, to retry the network. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn btn-primary">
        {t.tryAgain}
      </a>
    </main>
  );
}
