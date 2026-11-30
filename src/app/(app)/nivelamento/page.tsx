import { getSession } from "@/lib/profile";
import { PlacementTest } from "./PlacementTest";

export default async function PlacementPage() {
  const { profile } = await getSession();
  return <PlacementTest current={profile.level} />;
}
