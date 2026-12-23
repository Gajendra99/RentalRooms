"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { PropertyWizard } from "@/components/PropertyWizard";
import { SerializedProperty } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader } from "@/components/Spinner";

export default function EditPropertyPage() {
  const params = useParams<{ id: string }>();
  const { notify } = useApp();
  const [property, setProperty] = useState<SerializedProperty | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ property: SerializedProperty }>(`/api/v1/owner/properties/${params.id}`)
      .then((res) => setProperty(res.data.property))
      .catch((err) => notify((err as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [params.id, notify]);

  if (loading) {
    return <PageLoader label="Loading property..." />;
  }
  if (!property) {
    return <p className="py-20 text-center text-sm text-zinc-500">Property not found.</p>;
  }

  return <PropertyWizard initialProperty={property} />;
}
