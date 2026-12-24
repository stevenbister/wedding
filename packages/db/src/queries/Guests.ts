import { eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { guests, songRequests, type GuestsInsert, type TGuests } from '../schema';
import { Database } from '../client';

export interface TSongRequestWithGuest {
	id: string;
	song: string;
	requestedBy: string;
	firstName: string;
	lastName: string;
}

export class Guests {
	readonly db = Database.getInstance();

	async getById(guestId: string) {
		const [guest] = await this.db.select().from(guests).where(eq(guests.id, guestId)).limit(1);
		const songRequest = await this.getSongRequest(guestId);

		const result = {
			...guest,
			songRequest: songRequest?.song ?? null
		};

		return result;
	}

	async getByPhoneNumber(phoneNumber: string): Promise<TGuests | null> {
		const [result] = await this.db
			.select()
			.from(guests)
			.where(eq(guests.phoneNumber, phoneNumber))
			.limit(1);

		return result;
	}

	async getAll(): Promise<TGuests[]> {
		return this.db.select().from(guests).orderBy(guests.lastName, guests.firstName);
	}

	async getPartner(guestId: string) {
		const partner = alias(guests, 'partner');

		const [row] = await this.db
			.select({
				partner
			})
			.from(guests)
			.leftJoin(partner, eq(guests.partnerId, partner.id))
			.where(eq(guests.id, guestId))
			.limit(1);

		return row?.partner ?? null;
	}

	async rsvp(guestId: string, rsvp: boolean | null) {
		const [result] = await this.db
			.update(guests)
			.set({ rsvp })
			.where(eq(guests.id, guestId))
			.returning();

		return result;
	}

	async addMessage(guestId: string, message: string) {
		const result = await this.db
			.update(guests)
			.set({ message })
			.where(eq(guests.id, guestId))
			.returning();

		return result;
	}

	async addDietaryRequirements(guestId: string, dietaryRequirements: string) {
		const result = await this.db
			.update(guests)
			.set({ dietaryRequirements })
			.where(eq(guests.id, guestId))
			.returning();

		return result;
	}

	async getPlusOne(guestId: string) {
		const [result] = await this.db.select().from(guests).where(eq(guests.plusOneOf, guestId));

		return result;
	}

	async upsertPlusOne(guestId: string, plusOneData: GuestsInsert) {
		const creator = await this.getById(guestId);

		if (!creator.canAddPlusOne) throw new Error('Not allowed to add a plus one');

		const result = await this.db
			.insert(guests)
			.values({
				...plusOneData,
				plusOneOf: guestId
			})
			.onConflictDoUpdate({
				target: guests.id,
				set: {
					...plusOneData,
					plusOneOf: guestId
				}
			})
			.returning();

		return result;
	}

	async addSongRequest(guestId: string, song: string) {
		const result = await this.db
			.insert(songRequests)
			.values({
				requestedBy: guestId,
				song
			})
			.onConflictDoUpdate({
				target: songRequests.requestedBy,
				set: { song }
			})
			.returning();

		return result;
	}

	async getSongRequest(guestId: string) {
		const [result] = await this.db
			.select({
				id: songRequests.id,
				song: songRequests.song
			})
			.from(songRequests)
			.where(eq(songRequests.requestedBy, guestId))
			.limit(1);

		return result;
	}

	async getAllSongRequests(): Promise<TSongRequestWithGuest[]> {
		return this.db
			.select({
				id: songRequests.id,
				song: songRequests.song,
				requestedBy: songRequests.requestedBy,
				firstName: guests.firstName,
				lastName: guests.lastName
			})
			.from(songRequests)
			.innerJoin(guests, eq(songRequests.requestedBy, guests.id))
			.orderBy(guests.lastName, guests.firstName);
	}
}
