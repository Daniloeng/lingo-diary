import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { ProfileSync } from "@/components/PrefsProvider";
import { TimeZoneCookie } from "@/components/TimeZoneCookie";
import { getSession } from "@/lib/profile";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, name } = await getSession();
  return (
    <div className="shell">
      <ProfileSync profile={profile} />
      <TimeZoneCookie />
      <AppHeader name={name} />
      <main className="content">{children}</main>
      <BottomNav />
    </div>
  );
}
