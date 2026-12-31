import { randomInt } from "node:crypto";

/**
 * Every newly created account starts with this password. The account is forced
 * to choose its own password at first sign-in before it can use DMS.
 */
export const DEFAULT_TEMPORARY_PASSWORD = "password";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

/** Random one-time password, used when an administrator resets a password. */
export function generateTemporaryPassword(length = 16) {
  let value = "";
  for (let index = 0; index < length; index += 1) value += alphabet[randomInt(alphabet.length)];
  return value;
}
