import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig({
	plugins: [
		cloudflareTest(async () => {
			const migrations = await readD1Migrations({
				projectPath: import.meta.dirname,
				migrationsDir: './src/migrations'
			});

			return {
				wrangler: {
					configPath: './test/wrangler.jsonc'
				},
				miniflare: {
					bindings: { TEST_MIGRATIONS: migrations }
				}
			};
		})
	],
	test: {
		expect: { requireAssertions: true },
		environment: 'node',
		include: ['src/**/*.{test,spec}.{js,ts}'],
		setupFiles: ['./vitest-setup.ts']
	}
});
