-- Remove the retired first-login password-change flag for new and existing accounts.
-- Password hashes and sessions are left unchanged.
ALTER TABLE "User" DROP COLUMN "mustChangePassword";
