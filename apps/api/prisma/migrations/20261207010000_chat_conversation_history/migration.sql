-- Allow a user to keep a history of live-chat conversations.
--
-- Previously `ChatConversation.userId` was unique, so closing a conversation
-- and starting a new one was impossible. Drop that constraint, index the
-- per-user history, and enforce at the database level that a user has at most
-- one OPEN conversation at a time.

DROP INDEX "ChatConversation_userId_key";

CREATE INDEX "ChatConversation_userId_status_createdAt_idx"
  ON "ChatConversation"("userId", "status", "createdAt");

CREATE UNIQUE INDEX "ChatConversation_one_open_per_user"
  ON "ChatConversation"("userId")
  WHERE "status" = 'OPEN';
