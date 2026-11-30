import Link from "next/link";
import { isAIConfigured } from "@/lib/ai";
import { formatDay } from "@/lib/dates";
import { getDevicePrefs } from "@/lib/i18n/server";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { ConversationChat } from "./ConversationChat";
import { Icon } from "@/components/Icon";

export default async function ConversationPage() {
  const [{ t, locale }] = await Promise.all([getDevicePrefs(), getSession()]);
  const supabase = await createClient();
  const { data: past } = await supabase
    .from("conversations")
    .select("id, topic, level, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <>
      {isAIConfigured() ? <ConversationChat /> : <p className="notice error">{t.aiUnavailable}</p>}

      <h2 className="section-title">{t.pastConversations}</h2>
      {!past?.length ? (
        <p className="muted small">{t.noConversations}</p>
      ) : (
        <ul className="list" aria-label={t.pastConversations}>
          {past.map((c) => (
            <li key={c.id}>
              <Link href={`/conversa/${c.id}`} className="card list-item">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{c.topic}</div>
                  <div className="small muted">
                    {formatDay(String(c.created_at).slice(0, 10), locale)}
                    {c.level ? ` · ${c.level}` : ""}
                  </div>
                </div>
                <Icon name="chevron" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

