-- Initial schema for a new PostgreSQL database.
BEGIN;

CREATE TABLE "public"."accounts" (
    "id" serial NOT NULL,
    "userId" integer NOT NULL,
    "type" text NOT NULL,
    "provider" text NOT NULL,
    "providerAccountId" text NOT NULL,
    "refresh_token" text,
    "access_token" text,
    "expires_at" integer,
    "token_type" text,
    "scope" text,
    "id_token" text,
    "session_state" text,
    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "accounts_provider_providerAccountId_key" ON "public"."accounts" USING btree (provider, "providerAccountId");

CREATE TABLE "public"."drivers" (
    "id" serial NOT NULL,
    "owner_user_id" integer,
    "display_name" text NOT NULL,
    "slug" text NOT NULL,
    "start_date" date,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "user_id" integer,
    "color" text DEFAULT '#3b82f6',
    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX drivers_slug_key ON "public"."drivers" USING btree (slug);

CREATE INDEX idx_drivers_owner_user_id ON "public"."drivers" USING btree (owner_user_id);

CREATE TABLE "public"."follows" (
    "follower_id" integer NOT NULL,
    "following_id" integer NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "follows_pkey" PRIMARY KEY ("follower_id", "following_id")
);

CREATE TABLE "public"."quotes" (
    "id" serial NOT NULL,
    "user_id" character varying(255) NOT NULL,
    "text" text NOT NULL,
    "created_at" timestamptz DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public"."sessions" (
    "id" serial NOT NULL,
    "sessionToken" text NOT NULL,
    "userId" integer NOT NULL,
    "expires" timestamptz NOT NULL,
    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sessions_sessionToken_key" ON "public"."sessions" USING btree ("sessionToken");

CREATE TABLE "public"."stops" (
    "id" serial NOT NULL,
    "driver_id" integer NOT NULL,
    "occurred_at" timestamp,
    "lat" double precision NOT NULL,
    "lng" double precision NOT NULL,
    "label" text NOT NULL,
    "note" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "user_id" integer,
    CONSTRAINT "stops_pkey" PRIMARY KEY ("id")
);

CREATE INDEX idx_stops_driver_id ON "public"."stops" USING btree (driver_id);

CREATE INDEX idx_stops_occurred_at ON "public"."stops" USING btree (occurred_at);

CREATE TABLE "public"."users" (
    "id" serial NOT NULL,
    "email" text,
    "display_name" text NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "emailVerified" timestamptz,
    "image" text,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX users_email_key ON "public"."users" USING btree (email);

ALTER TABLE ONLY "public"."accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"(id) ON DELETE CASCADE;

ALTER TABLE ONLY "public"."drivers" ADD CONSTRAINT "drivers_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES "public"."users"(id) ON DELETE SET NULL;

ALTER TABLE ONLY "public"."drivers" ADD CONSTRAINT "drivers_user_id_fkey" FOREIGN KEY (user_id) REFERENCES "public"."users"(id);

ALTER TABLE ONLY "public"."follows" ADD CONSTRAINT "follows_follower_fkey" FOREIGN KEY (follower_id) REFERENCES "public"."users"(id) ON DELETE CASCADE;

ALTER TABLE ONLY "public"."follows" ADD CONSTRAINT "follows_following_fkey" FOREIGN KEY (following_id) REFERENCES "public"."users"(id) ON DELETE CASCADE;

ALTER TABLE ONLY "public"."sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"(id) ON DELETE CASCADE;

ALTER TABLE ONLY "public"."stops" ADD CONSTRAINT "stops_driver_id_fkey" FOREIGN KEY (driver_id) REFERENCES "public"."drivers"(id) ON DELETE CASCADE;

ALTER TABLE ONLY "public"."stops" ADD CONSTRAINT "stops_user_id_fkey" FOREIGN KEY (user_id) REFERENCES "public"."users"(id);

COMMIT;
