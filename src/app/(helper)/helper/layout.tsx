import { redirect } from "next/navigation";
import { requireActor } from "@/server/policies/auth";
import { getNotifications } from "@/server/services/notifications";
import { HelperFloatingDock } from "@/components/HelperFloatingDock";

export default async function HelperLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  let actor;
  try {
    actor = await requireActor();
  } catch {
    redirect("/login");
  }
  if (actor.role !== "helper") redirect("/");

  const notificationsResult = await getNotifications();
  const initialUnreadCount = notificationsResult.ok ? notificationsResult.data.unreadCount : 0;

  return (
    <>
      {children}
      <HelperFloatingDock initialUnreadCount={initialUnreadCount} userId={actor.id} />
    </>
  );
}
