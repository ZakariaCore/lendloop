"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Clerk's sign-in and sign-up screens follow the LendLoop palette and type.
const clerkAppearance = {
  variables: {
    colorPrimary: "#2e5a4c",
    colorText: "#1e2a24",
    colorTextSecondary: "#646a60",
    colorBackground: "#fffdf8",
    colorInputBackground: "#fffdf8",
    colorInputText: "#1e2a24",
    colorDanger: "#a4482a",
    borderRadius: "0.5rem",
    fontFamily: "var(--font-body)",
  },
  elements: {
    card: {
      boxShadow: "none",
      border: "1px solid #d8d0be",
      backgroundColor: "#fffdf8",
    },
    headerTitle: {
      fontFamily: "var(--font-display)",
      fontWeight: 600,
    },
    footerActionLink: {
      color: "#2e5a4c",
    },
    formButtonPrimary: {
      boxShadow: "none",
      textTransform: "none",
      fontWeight: 600,
    },
  },
} as const;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
