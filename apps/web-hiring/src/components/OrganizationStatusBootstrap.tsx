import { useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { useOrganizationStore } from "@/store/useOrganizationStore";

export function OrganizationStatusBootstrap() {
  const { data: session, isPending } = useSession();
  const userId = session?.user.id;

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!userId) {
      useOrganizationStore.getState().setOrganization(null);
      return;
    }

    void useOrganizationStore.getState().checkOrganizationStatus();
  }, [isPending, userId]);

  return null;
}