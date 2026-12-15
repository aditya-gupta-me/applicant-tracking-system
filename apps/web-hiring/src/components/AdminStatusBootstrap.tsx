import { useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { useAdminStore } from "@/store/useAdminStore";

export function AdminStatusBootstrap() {
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!session) {
      useAdminStore.getState().setAdmin(null);
      return;
    }

    void useAdminStore.getState().checkAdminStatus();
  }, [isPending, session?.user.id]);

  return null;
}