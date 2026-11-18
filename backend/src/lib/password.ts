import bcrypt from "bcryptjs";

const PASSWORD_HASH_COST = 12;

export const hashPassword = (plainPassword: string) => bcrypt.hash(plainPassword, PASSWORD_HASH_COST);
export const verifyPassword = (plainPassword: string, passwordHash: string) => bcrypt.compare(plainPassword, passwordHash);

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer-not-a-password", PASSWORD_HASH_COST);
export const burnPasswordCheck = (plainPassword: string) => bcrypt.compare(plainPassword, DUMMY_HASH);
