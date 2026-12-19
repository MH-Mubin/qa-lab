export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://ledger:ledger@localhost:5433/ledger',
  jwtSecret: process.env.JWT_SECRET ?? 'local-test-secret-not-for-production',
}
