function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

function staleDeleteInterval(raw: string | undefined): string {
  const value = raw?.trim() || "1h";
  if (/^\d+h$/.test(value)) return `${value.slice(0, -1)} hours`;
  if (/^\d+m$/.test(value)) return `${value.slice(0, -1)} minutes`;
  if (/^\d+s$/.test(value)) return `${value.slice(0, -1)} seconds`;
  return value;
}

export const config = {
  databaseUrl: required("DATABASE_URL"),
  aisstreamApiKey: process.env.AISSTREAM_API_KEY ?? "",
  port: Number(process.env.PORT || 3000),
  staleDeleteAfter: staleDeleteInterval(process.env.STALE_DELETE_AFTER),
};
