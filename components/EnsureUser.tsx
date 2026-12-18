"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useRef } from "react";

// Creates the Convex users row once per session after sign-in.
export function EnsureUser() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const ensureUser = useMutation(api.users.ensureUser);
  const done = useRef(false);

  useEffect(() => {
    if (isLoading || !isAuthenticated || done.current) return;
    done.current = true;
    ensureUser().catch((err) => {
      console.error("ensureUser failed", err);
      done.current = false;
    });
  }, [isAuthenticated, isLoading, ensureUser]);

  return null;
}
