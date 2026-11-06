ALTER TABLE "shop_invitations" RENAME COLUMN "token" TO "token_hash";
--> statement-breakpoint
UPDATE "shop_invitations" SET "token_hash" = encode(sha256(convert_to("token_hash", 'UTF8')), 'hex');
--> statement-breakpoint
ALTER TABLE "shop_invitations" RENAME CONSTRAINT "shop_invitations_token_unique" TO "shop_invitations_token_hash_unique";
