import React from "react";
import ReviewPage from "@/app/features/clinic-documents/pages/ReviewPage";

interface Props {
  params: Promise<{ id: string }>;
}

async function page({ params }: Props) {
  const { id } = await params;
  return <ReviewPage documentId={id} />;
}

export default page;
