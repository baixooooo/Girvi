-- Add settings jsonb column to shops table for profile, licensing and print terms
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "settings" jsonb NOT NULL DEFAULT '{}'::jsonb;
