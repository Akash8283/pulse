import { PrismaClient, type User } from '@prisma/client';

export const prisma = new PrismaClient();

/** The fields of a user that other people may see */
export type PublicUser = Omit<User, 'passwordHash'>;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _omit, ...rest } = user;
  return rest;
}
