-- Admins can close / end a live chat conversation.
CREATE TYPE "ChatConversationStatus" AS ENUM ('OPEN', 'CLOSED');

ALTER TABLE "ChatConversation"
  ADD COLUMN "status" "ChatConversationStatus" NOT NULL DEFAULT 'OPEN',
  ADD COLUMN "closedAt" TIMESTAMP(3),
  ADD COLUMN "closedById" UUID;
