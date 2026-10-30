"use client";

import { ReviewQueue } from "@/features/miniapp/review/review-queue";

/** The operator's review queue. The module's `miniapp_review` menu entry; 403 outside the operator organisation. */
export default function MiniappReviewPage() {
  return <ReviewQueue />;
}
