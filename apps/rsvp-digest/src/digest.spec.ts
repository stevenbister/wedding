import { describe, expect, it } from 'vitest';
import { buildDigestEmail, buildRsvpDigest, type DigestGuest } from './digest';

function guest(
	overrides: Partial<DigestGuest> & Pick<DigestGuest, 'id' | 'firstName' | 'lastName'>
): DigestGuest {
	return {
		rsvp: null,
		message: null,
		dietaryRequirements: null,
		plusOneOf: null,
		guestType: null,
		...overrides
	};
}

const guests: DigestGuest[] = [
	guest({
		id: 'g1',
		firstName: 'Alice',
		lastName: 'Smith',
		rsvp: true,
		guestType: 'all_day',
		dietaryRequirements: 'Vegetarian',
		message: "Can't wait!\nSee you soon"
	}),
	guest({
		id: 'g2',
		firstName: 'Bob',
		lastName: 'Jones',
		rsvp: true,
		guestType: 'all_day',
		plusOneOf: 'g1'
	}),
	guest({
		id: 'g3',
		firstName: 'Cara',
		lastName: 'Brown',
		rsvp: false,
		guestType: 'evening',
		message: 'Sorry to miss it <script>alert("x")</script>'
	}),
	guest({
		id: 'g4',
		firstName: 'Dan',
		lastName: 'White',
		guestType: 'evening'
	}),
	guest({
		id: 'g5',
		firstName: 'Eve',
		lastName: 'Black',
		rsvp: true,
		guestType: 'evening'
	})
];

const songRequests = [
	{
		id: 's1',
		song: 'Song A',
		requestedBy: 'g1',
		firstName: 'Alice',
		lastName: 'Smith'
	},
	{
		id: 's2',
		song: '',
		requestedBy: 'g2',
		firstName: 'Bob',
		lastName: 'Jones'
	},
	{
		id: 's3',
		song: '   ',
		requestedBy: 'g3',
		firstName: 'Cara',
		lastName: 'Brown'
	},
	{
		id: 's4',
		song: '  Song B  ',
		requestedBy: 'g5',
		firstName: 'Eve',
		lastName: 'Black'
	}
];

const generatedAt = new Date('2026-12-21T09:00:00.000Z');

describe('buildRsvpDigest', () => {
	it('summarises guest responses and lists', () => {
		const data = buildRsvpDigest(guests, songRequests, generatedAt);

		expect(data.weekOf).toBe('21 December 2026');
		expect(data.totals).toEqual({
			total: 5,
			attending: 3,
			declined: 1,
			pending: 1,
			allDay: 2,
			evening: 1
		});
		expect(data.attending.map(({ name }) => name)).toEqual([
			'Alice Smith',
			'Bob Jones',
			'Eve Black'
		]);
		expect(data.attending[1]).toMatchObject({
			guestType: 'all_day',
			plusOneOfName: 'Alice Smith'
		});
		expect(data.declined.map(({ name }) => name)).toEqual(['Cara Brown']);
		expect(data.pending.map(({ name }) => name)).toEqual(['Dan White']);
		expect(data.dietaryRequirements).toEqual([{ name: 'Alice Smith', requirements: 'Vegetarian' }]);
		expect(data.messages.map(({ name }) => name)).toEqual(['Alice Smith', 'Cara Brown']);
		expect(data.songRequests).toEqual([
			{ name: 'Alice Smith', song: 'Song A' },
			{ name: 'Eve Black', song: 'Song B' }
		]);
	});

	it('handles an empty guest list', () => {
		const data = buildRsvpDigest([], [], generatedAt);

		expect(data.totals).toEqual({
			total: 0,
			attending: 0,
			declined: 0,
			pending: 0,
			allDay: 0,
			evening: 0
		});
		expect(data.attending).toEqual([]);
		expect(data.dietaryRequirements).toEqual([]);
		expect(data.messages).toEqual([]);
		expect(data.songRequests).toEqual([]);
	});
});

describe('buildDigestEmail', () => {
	it('builds subject, HTML and text versions', () => {
		const email = buildDigestEmail(guests, songRequests, generatedAt);

		expect(email.subject).toBe('Wedding RSVP digest - week of 21 December 2026');
		expect(email.html).toContain('Week of 21 December 2026');
		expect(email.html).toContain('Bob Jones');
		expect(email.html).toContain('Plus one of Alice Smith');
		expect(email.html).toContain('Can&#39;t wait!<br>See you soon');
		expect(email.html).not.toContain('<script>');
		expect(email.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
		expect(email.text).toContain('Attending: 3 (all day: 2, evening: 1)');
		expect(email.text).toContain('- Alice Smith (All day)');
		expect(email.text).toContain('- Bob Jones (All day · Plus one of Alice Smith)');
		expect(email.text).toContain('- Alice Smith: Vegetarian');
		expect(email.text).toContain('- Song A - requested by Alice Smith');
		expect(email.text).toContain('- Song B - requested by Eve Black');
		expect(email.text).not.toContain('requested by Bob Jones');
		expect(email.text).not.toContain('requested by Cara Brown');
	});

	it('renders empty sections when there is no data', () => {
		const email = buildDigestEmail([], [], generatedAt);

		expect(email.text).toContain('DIETARY REQUIREMENTS (0)\nNone');
		expect(email.text).toContain('MESSAGES (0)\nNone');
		expect(email.text).toContain('SONG REQUESTS (0)\nNone');
		expect(email.html).toContain('None');
	});
});
