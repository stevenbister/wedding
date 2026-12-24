import type { TGuests } from '@wedding/db/schema';

export type DigestGuest = Pick<
	TGuests,
	| 'id'
	| 'firstName'
	| 'lastName'
	| 'rsvp'
	| 'message'
	| 'dietaryRequirements'
	| 'plusOneOf'
	| 'guestType'
>;

export interface DigestSongRequest {
	id: string;
	song: string;
	requestedBy: string;
	firstName: string;
	lastName: string;
}

type GuestType = NonNullable<TGuests['guestType']>;

export interface GuestSummary {
	id: string;
	name: string;
	rsvp: boolean | null;
	guestType: GuestType | null;
	plusOneOfName: string | null;
	dietaryRequirements: string | null;
	message: string | null;
}

export interface RsvpDigestData {
	weekOf: string;
	totals: {
		total: number;
		attending: number;
		declined: number;
		pending: number;
		allDay: number;
		evening: number;
	};
	attending: GuestSummary[];
	declined: GuestSummary[];
	pending: GuestSummary[];
	dietaryRequirements: { name: string; requirements: string }[];
	messages: { name: string; message: string }[];
	songRequests: { name: string; song: string }[];
}

export interface DigestEmail {
	subject: string;
	html: string;
	text: string;
	data: RsvpDigestData;
}

function fullName(name: { firstName: string; lastName: string }): string {
	return `${name.firstName} ${name.lastName}`.trim();
}

function nonEmpty(value: string | null | undefined): string | null {
	const trimmed = value?.trim();
	return trimmed ? trimmed : null;
}

function guestTypeLabel(guestType: GuestType | null): string | null {
	switch (guestType) {
		case 'all_day':
			return 'All day';
		case 'evening':
			return 'Evening';
		default:
			return null;
	}
}

function guestDisplayName(guest: GuestSummary): string {
	return guest.plusOneOfName ? `${guest.name} (plus one of ${guest.plusOneOfName})` : guest.name;
}

function guestDetails(guest: GuestSummary): string {
	return [
		guestTypeLabel(guest.guestType),
		guest.plusOneOfName ? `Plus one of ${guest.plusOneOfName}` : null
	]
		.filter((part): part is string => Boolean(part))
		.join(' · ');
}

function formatWeekOf(date: Date): string {
	return new Intl.DateTimeFormat('en-GB', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'Europe/London'
	}).format(date);
}

export function buildRsvpDigest(
	guests: DigestGuest[],
	songRequests: DigestSongRequest[],
	generatedAt: Date
): RsvpDigestData {
	const guestsById = new Map(guests.map((guest) => [guest.id, guest]));

	const summaries: GuestSummary[] = guests.map((guest) => {
		const plusOneOf = guest.plusOneOf ? guestsById.get(guest.plusOneOf) : undefined;

		return {
			id: guest.id,
			name: fullName(guest),
			rsvp: guest.rsvp ?? null,
			guestType: guest.guestType ?? plusOneOf?.guestType ?? null,
			plusOneOfName: plusOneOf ? fullName(plusOneOf) : null,
			dietaryRequirements: nonEmpty(guest.dietaryRequirements),
			message: nonEmpty(guest.message)
		};
	});

	const byName = (a: GuestSummary, b: GuestSummary) => a.name.localeCompare(b.name);
	const attending = summaries.filter((guest) => guest.rsvp === true).sort(byName);
	const declined = summaries.filter((guest) => guest.rsvp === false).sort(byName);
	const pending = summaries.filter((guest) => guest.rsvp === null).sort(byName);

	return {
		weekOf: formatWeekOf(generatedAt),
		totals: {
			total: summaries.length,
			attending: attending.length,
			declined: declined.length,
			pending: pending.length,
			allDay: attending.filter((guest) => guest.guestType === 'all_day').length,
			evening: attending.filter((guest) => guest.guestType === 'evening').length
		},
		attending,
		declined,
		pending,
		dietaryRequirements: attending
			.flatMap((guest) =>
				guest.dietaryRequirements
					? [{ name: guestDisplayName(guest), requirements: guest.dietaryRequirements }]
					: []
			)
			.sort((a, b) => a.name.localeCompare(b.name)),
		messages: summaries
			.flatMap((guest) =>
				guest.message ? [{ name: guestDisplayName(guest), message: guest.message }] : []
			)
			.sort((a, b) => a.name.localeCompare(b.name)),
		songRequests: songRequests
			.flatMap((request) => {
				const song = nonEmpty(request.song);
				return song ? [{ name: fullName(request), song }] : [];
			})
			.sort((a, b) => a.name.localeCompare(b.name))
	};
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function escapeMultilineHtml(value: string): string {
	return escapeHtml(value).replace(/\r?\n/g, '<br>');
}

function renderEmpty(): string {
	return '<p style="margin:0;color:#7a6f63;">None</p>';
}

function renderList(items: string[]): string {
	if (items.length === 0) return renderEmpty();

	return `<ul style="margin:0;padding-left:20px;line-height:1.6;">${items
		.map((item) => `<li style="margin:0 0 6px;">${item}</li>`)
		.join('')}</ul>`;
}

function renderGuestList(guests: GuestSummary[]): string {
	return renderList(
		guests.map((guest) => {
			const details = guestDetails(guest);

			return `${escapeHtml(guest.name)}${
				details ? ` <span style="color:#7a6f63;">(${escapeHtml(details)})</span>` : ''
			}`;
		})
	);
}

function renderSection(title: string, body: string): string {
	return `<section style="margin:28px 0 0;">
<h2 style="margin:0 0 10px;font-size:16px;line-height:1.3;color:#2f2a24;">${escapeHtml(title)}</h2>
${body}
</section>`;
}

function renderSummaryCell(label: string, value: number, note?: string): string {
	return `<td style="padding:12px;border:1px solid #e7e1d8;border-radius:8px;text-align:center;vertical-align:top;">
<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#7a6f63;">${escapeHtml(label)}</div>
<div style="font-size:28px;font-weight:700;line-height:1.3;color:#2f2a24;">${value}</div>
${note ? `<div style="font-size:12px;color:#7a6f63;">${escapeHtml(note)}</div>` : ''}
</td>`;
}

function renderDigestHtml(data: RsvpDigestData): string {
	const { totals } = data;
	const summary = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px 0;margin:24px 0 0;">
<tr>
${renderSummaryCell('Attending', totals.attending, `${totals.allDay} all day · ${totals.evening} evening`)}
${renderSummaryCell('Declined', totals.declined)}
${renderSummaryCell('Awaiting response', totals.pending)}
${renderSummaryCell('Total guests', totals.total)}
</tr>
</table>`;

	const sections = [
		renderSection(`Attending (${data.attending.length})`, renderGuestList(data.attending)),
		renderSection(`Declined (${data.declined.length})`, renderGuestList(data.declined)),
		renderSection(`Awaiting response (${data.pending.length})`, renderGuestList(data.pending)),
		renderSection(
			`Dietary requirements (${data.dietaryRequirements.length})`,
			renderList(
				data.dietaryRequirements.map(
					({ name, requirements }) =>
						`<strong>${escapeHtml(name)}:</strong> ${escapeHtml(requirements)}`
				)
			)
		),
		renderSection(
			`Messages (${data.messages.length})`,
			renderList(
				data.messages.map(
					({ name, message }) =>
						`<strong>${escapeHtml(name)}</strong><br><span style="color:#4a4036;">${escapeMultilineHtml(message)}</span>`
				)
			)
		),
		renderSection(
			`Song requests (${data.songRequests.length})`,
			renderList(
				data.songRequests.map(
					({ name, song }) =>
						`${escapeHtml(song)} <span style="color:#7a6f63;">- requested by ${escapeHtml(name)}</span>`
				)
			)
		)
	].join('');

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wedding RSVP digest</title>
</head>
<body style="margin:0;padding:24px 12px;background:#f6f4ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2f2a24;">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;box-sizing:border-box;">
<h1 style="margin:0;font-size:24px;line-height:1.3;color:#2f2a24;">Wedding RSVP digest</h1>
<p style="margin:6px 0 0;color:#7a6f63;">Week of ${escapeHtml(data.weekOf)}</p>
${summary}
${sections}
</div>
</body>
</html>`;
}

function appendGuestSectionText(lines: string[], title: string, guests: GuestSummary[]): void {
	lines.push(`${title} (${guests.length})`);

	if (guests.length === 0) {
		lines.push('None');
	} else {
		for (const guest of guests) {
			const details = guestDetails(guest);
			lines.push(`- ${guest.name}${details ? ` (${details})` : ''}`);
		}
	}

	lines.push('');
}

function renderDigestText(data: RsvpDigestData): string {
	const { totals } = data;
	const lines: string[] = [
		'WEDDING RSVP DIGEST',
		`Week of ${data.weekOf}`,
		'',
		'SUMMARY',
		`Attending: ${totals.attending} (all day: ${totals.allDay}, evening: ${totals.evening})`,
		`Declined: ${totals.declined}`,
		`Awaiting response: ${totals.pending}`,
		`Total guests: ${totals.total}`,
		''
	];

	appendGuestSectionText(lines, 'ATTENDING', data.attending);
	appendGuestSectionText(lines, 'DECLINED', data.declined);
	appendGuestSectionText(lines, 'AWAITING RESPONSE', data.pending);

	lines.push(`DIETARY REQUIREMENTS (${data.dietaryRequirements.length})`);
	if (data.dietaryRequirements.length === 0) {
		lines.push('None');
	} else {
		for (const { name, requirements } of data.dietaryRequirements) {
			lines.push(`- ${name}: ${requirements}`);
		}
	}
	lines.push('');

	lines.push(`MESSAGES (${data.messages.length})`);
	if (data.messages.length === 0) {
		lines.push('None');
	} else {
		for (const { name, message } of data.messages) {
			const [firstLine, ...rest] = message.split(/\r?\n/);
			lines.push(`- ${name}: ${firstLine}`);
			for (const line of rest) {
				lines.push(`  ${line}`);
			}
		}
	}
	lines.push('');

	lines.push(`SONG REQUESTS (${data.songRequests.length})`);
	if (data.songRequests.length === 0) {
		lines.push('None');
	} else {
		for (const { name, song } of data.songRequests) {
			lines.push(`- ${song} - requested by ${name}`);
		}
	}

	return lines.join('\n');
}

export function buildDigestEmail(
	guests: DigestGuest[],
	songRequests: DigestSongRequest[],
	generatedAt: Date
): DigestEmail {
	const data = buildRsvpDigest(guests, songRequests, generatedAt);

	return {
		subject: `Wedding RSVP digest - week of ${data.weekOf}`,
		html: renderDigestHtml(data),
		text: renderDigestText(data),
		data
	};
}
