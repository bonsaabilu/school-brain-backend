/**
 * Safe Prisma select projection for User records that explicitly excludes `passwordHash`.
 */
export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Strips `passwordHash` from any User object before returning it in an API response.
 */
export function sanitizeUser<T extends { passwordHash?: unknown }>(
  user: T,
): Omit<T, 'passwordHash'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
}
