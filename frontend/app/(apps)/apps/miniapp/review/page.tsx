"use client";

import { ReviewQueue } from "@/components/miniapp/review/ReviewQueue";

/** The operator's review queue. The module's `miniapp_review` menu entry; 403 outside the operator organisation. */
export default function MiniappReviewPage() {
  return <ReviewQueue />;
}
