import { Database, Guests } from '@wedding/db';
import { buildDigestEmail } from './digest';

function requireEnv(name: 'DIGEST_TO' | 'DIGEST_FROM', value: string | undefined): string {
	const trimmed = value?.trim();

	if (!trimmed) {
		throw new Error(`${name} environment variable is not set`);
	}

	return trimmed;
}

async function sendWeeklyDigest(env: Env, generatedAt: Date) {
	Database.initialize(env.DB);

	const to = requireEnv('DIGEST_TO', env.DIGEST_TO);
	const from = requireEnv('DIGEST_FROM', env.DIGEST_FROM);

	const guests = new Guests();
	const [allGuests, songRequests] = await Promise.all([
		guests.getAll(),
		guests.getAllSongRequests()
	]);

	const digest = buildDigestEmail(allGuests, songRequests, generatedAt);

	const result = await env.SEND_EMAIL.send({
		from,
		to,
		subject: digest.subject,
		html: digest.html,
		text: digest.text
	});

	console.log('rsvp-digest: weekly digest sent', {
		messageId: result.messageId,
		guests: digest.data.totals.total,
		attending: digest.data.totals.attending,
		declined: digest.data.totals.declined,
		pending: digest.data.totals.pending
	});
}

export default {
	async fetch(_request, env) {
		Database.initialize(env.DB);

		return Response.json({
			name: 'rsvp-digest',
			status: 'ok'
		});
	},

	scheduled(controller, env, ctx) {
		console.log('rsvp-digest: scheduled', {
			cron: controller.cron,
			scheduledTime: new Date(controller.scheduledTime).toISOString()
		});

		ctx.waitUntil(sendWeeklyDigest(env, new Date(controller.scheduledTime)));
	}
} satisfies ExportedHandler<Env>;
