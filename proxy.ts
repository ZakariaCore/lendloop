import { clerkMiddleware } from "@clerk/nextjs/server";

// Keeps the Clerk session in sync on every request.
// Access checks live in the pages and Convex functions, not here.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
