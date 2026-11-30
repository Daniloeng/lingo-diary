import { getSession } from "@/lib/profile";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  const { user, profile, fullName } = await getSession();
  return (
    <ProfileForm
      email={user.email ?? ""}
      initialName={profile.display_name ?? fullName}
      initialLevel={profile.level}
    />
  );
}
