import { redirect } from "next/navigation";
import { requireActor } from "@/server/policies/auth";
import { getNotifications } from "@/server/services/notifications";
import { HostFloatingDock } from "@/components/HostFloatingDock";

export default async function HostAppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let actor;
  try { actor = await requireActor(); } catch { redirect("/login"); }
  if (actor.role !== "host") redirect("/");

  const notificationsResult = await getNotifications();
  const initialUnreadCount = notificationsResult.ok ? notificationsResult.data.unreadCount : 0;

  return (
    <>
      {children}
      <HostFloatingDock initialUnreadCount={initialUnreadCount} userId={actor.id} />
    </>
  );
}
