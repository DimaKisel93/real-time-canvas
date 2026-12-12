ALTER TABLE "canvas_elements" ADD COLUMN "zIndex" INTEGER NOT NULL DEFAULT 0;

DROP INDEX "canvas_elements_boardId_deletedAt_idx";
CREATE INDEX "canvas_elements_boardId_deletedAt_zIndex_createdAt_idx" ON "canvas_elements"("boardId", "deletedAt", "zIndex", "createdAt");
