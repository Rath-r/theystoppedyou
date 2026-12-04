import NextAuth from "next-auth";
import { pool } from "@/lib/db";
import { createAuthAdapter } from "./auth-adapter";
import authConfig from "./auth.config";

export const {
  handlers: { GET, POST },
  auth,
} = NextAuth({
  adapter: createAuthAdapter(pool),
  ...authConfig,
});
