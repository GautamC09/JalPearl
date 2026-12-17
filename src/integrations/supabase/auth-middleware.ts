import { createMiddleware } from "@tanstack/react-start";
import { createSessionSupabaseClient, isUnauthenticatedAuthError } from "./session.server";

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const { supabase, session, persistAuthStorage } = await createSessionSupabaseClient();
    let result: Awaited<ReturnType<typeof supabase.auth.getUser>>;
    try {
      result = await supabase.auth.getUser();
    } catch (error) {
      await persistAuthStorage();
      throw error;
    }

    const { data, error } = result;

    if (error && isUnauthenticatedAuthError(error)) {
      await session.clear();
      throw Object.assign(new Error("Unauthorized."), { statusCode: 401 });
    }
    if (error) {
      await persistAuthStorage();
      throw error;
    }
    if (!data.user) {
      await session.clear();
      throw Object.assign(new Error("Unauthorized."), { statusCode: 401 });
    }
    await persistAuthStorage();

    return next({
      context: {
        supabase,
        userId: data.user.id,
        user: data.user,
      },
    });
  },
);
