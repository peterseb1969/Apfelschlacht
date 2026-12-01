import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		// The engine tests run whole simulations; CI runners are several times slower than a laptop.
		testTimeout: 60_000
	}
});
