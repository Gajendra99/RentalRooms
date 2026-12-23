import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import {
  formatMoney,
  humanizeCode,
  PropertyImage,
  safeJsonParse,
} from "@/lib/property-utils";

/**
 * Generates rich OpenGraph / Twitter previews when a property link is shared
 * on WhatsApp, Telegram, Slack, X, etc. (keeps exact street address private).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const property = await prisma.property.findUnique({
      where: { id },
      select: {
        title: true,
        propertyType: true,
        areaSqft: true,
        rentAmount: true,
        currency: true,
        city: true,
        locality: true,
        images: true,
        status: true,
      },
    });

    if (!property) {
      return { title: "Property Not Found" };
    }

    const imgs = safeJsonParse<PropertyImage[]>(property.images, []);
    const cover = imgs.find((i) => i.isCover)?.url || imgs[0]?.url || "/logo.png";
    const desc = `${humanizeCode(property.propertyType)} · ${property.areaSqft} sq ft · ${formatMoney(property.rentAmount, property.currency)}/mo in ${property.locality}, ${property.city}. Sign in on RentalRooms to view full details.`;

    return {
      title: property.title,
      description: desc,
      openGraph: {
        title: `${property.title} — ${formatMoney(property.rentAmount, property.currency)}/mo`,
        description: desc,
        type: "website",
        images: [{ url: cover, alt: property.title }],
      },
      twitter: {
        card: "summary_large_image",
        title: `${property.title} — ${formatMoney(property.rentAmount, property.currency)}/mo`,
        description: desc,
        images: [cover],
      },
    };
  } catch {
    return { title: "Rental Property" };
  }
}

export default function PropertyDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
