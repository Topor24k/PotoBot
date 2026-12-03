"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useOnline } from "@/hooks/use-online";

/** Tells people when the connection drops, what still works, and when it's back. */
export function NetworkStatus() {
  const online = useOnline();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      toast.warning("You're offline", {
        id: "network",
        duration: Infinity,
        description: "Taking and editing photos still works. Saving online, QR links and your gallery need internet.",
      });
    } else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success("Back online", { id: "network", duration: 3000, description: undefined });
    }
  }, [online]);

  return null;
}
