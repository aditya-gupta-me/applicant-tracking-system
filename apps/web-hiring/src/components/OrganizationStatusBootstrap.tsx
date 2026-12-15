import { useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { useOrganizationStore } from "@/store/useOrganizationStore";

export function OrganizationStatusBootstrap() {
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!session) {
      useOrganizationStore.getState().setOrganization(null);
      return;
    }

    void useOrganizationStore.getState().checkOrganizationStatus();
  }, [isPending, session?.user.id]);

  return null;
}