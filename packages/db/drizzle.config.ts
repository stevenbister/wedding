import { defineConfig } from 'drizzle-kit';

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
	if (!process.env.CLOUDFLARE_ACCOUNT_ID) {
		throw new Error('CLOUDFLARE_ACCOUNT_ID is not set');
	}
	if (!process.env.CLOUDFLARE_DATABASE_ID) {
		throw new Error('CLOUDFLARE_DATABASE_ID is not set');
	}
	if (!process.env.CLOUDFLARE_D1_TOKEN) {
		throw new Error('CLOUDFLARE_D1_TOKEN is not set');
	}
}

export default defineConfig({
	schema: './src/schema.ts',
	out: './src/migrations',
	dialect: 'sqlite',
	verbose: true,
	strict: true,
	...(isProduction
		? {
				driver: 'd1-http',
				dbCredentials: {
					accountId: process.env.CLOUDFLARE_ACCOUNT_ID!,
					databaseId: process.env.CLOUDFLARE_DATABASE_ID!,
					token: process.env.CLOUDFLARE_D1_TOKEN!
				}
			}
		: {
				dbCredentials: {
					url: process.env.LOCAL_D1_DB
				}
			})
});
