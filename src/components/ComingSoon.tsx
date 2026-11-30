import Link from "next/link";
import { getDevicePrefs } from "@/lib/i18n/server";
import { Icon } from "./Icon";
import { MODULES } from "./modules";

export async function ComingSoon({ module }: { module: (typeof MODULES)[number]["key"] }) {
  const { t } = await getDevicePrefs();
  const m = MODULES.find((x) => x.key === module)!;
  return (
    <section className="card empty">
      <div className="module-icon">
        <Icon name={m.icon} size={28} />
      </div>
      <h2>{t.comingTitle}</h2>
      <p>{t[m.sub]}.</p>
      <p>{m.phase === 2 ? t.comingPhase2 : t.comingPhase3}</p>
      <Link href="/" className="btn">
        {t.backHome}
      </Link>
    </section>
  );
}
