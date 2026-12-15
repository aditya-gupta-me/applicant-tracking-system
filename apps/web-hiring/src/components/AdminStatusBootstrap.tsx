import { useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { useAdminStore } from "@/store/useAdminStore";

export function AdminStatusBootstrap() {
  const { data: session, isPending } = useSession();
  const userId = session?.user.id;

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!userId) {
      useAdminStore.getState().setAdmin(null);
      return;
    }

    void useAdminStore.getState().checkAdminStatus();
  }, [isPending, userId]);

  return null;
}