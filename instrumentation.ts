export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureDataMigrations } = await import("@/lib/data-migrations");
    await ensureDataMigrations();
  }
}
