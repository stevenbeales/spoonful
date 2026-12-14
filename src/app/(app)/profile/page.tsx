import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
export default async function MyProfile() {
  const { profile } = await getSession();
  redirect(`/u/${profile.handle}`);
}
