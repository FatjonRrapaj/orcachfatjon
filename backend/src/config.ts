function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

export const config = {
  databaseUrl: required("DATABASE_URL"),
  aisstreamApiKey: process.env.AISSTREAM_API_KEY ?? "",
  port: Number(process.env.PORT || 3000),
};
