import PostgresAdapter from "@auth/pg-adapter";
import type { AdapterUser } from "next-auth/adapters";
import type { Pool } from "pg";

const userColumns = 'u.id, u.display_name AS name, u.email, u."emailVerified", u.image';

export function createAuthAdapter(pool: Pool): ReturnType<typeof PostgresAdapter> {
  return {
    ...PostgresAdapter(pool),

    async createUser({ name, email, emailVerified, image }) {
      const { rows } = await pool.query<AdapterUser>(
        `INSERT INTO users AS u (display_name, email, "emailVerified", image)
         VALUES ($1, $2, $3, $4)
         RETURNING ${userColumns}`,
        [name?.trim() || "Používateľ", email, emailVerified, image],
      );
      return rows[0];
    },

    async getUser(id) {
      const { rows } = await pool.query<AdapterUser>(
        `SELECT ${userColumns} FROM users u WHERE u.id = $1`,
        [id],
      );
      return rows[0] ?? null;
    },

    async getUserByEmail(email) {
      const { rows } = await pool.query<AdapterUser>(
        `SELECT ${userColumns} FROM users u WHERE u.email = $1`,
        [email],
      );
      return rows[0] ?? null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const { rows } = await pool.query<AdapterUser>(
        `SELECT ${userColumns}
         FROM users u JOIN accounts a ON a."userId" = u.id
         WHERE a.provider = $1 AND a."providerAccountId" = $2`,
        [provider, providerAccountId],
      );
      return rows[0] ?? null;
    },

    async updateUser({ id, name, email, emailVerified, image }) {
      const { rows } = await pool.query<AdapterUser>(
        `UPDATE users AS u
         SET display_name = COALESCE($2, u.display_name),
             email = COALESCE($3, u.email),
             "emailVerified" = CASE WHEN $4 THEN $5 ELSE u."emailVerified" END,
             image = CASE WHEN $6 THEN $7 ELSE u.image END
         WHERE u.id = $1
         RETURNING ${userColumns}`,
        [id, name?.trim() || null, email, emailVerified !== undefined, emailVerified, image !== undefined, image],
      );
      return rows[0];
    },
  };
}
