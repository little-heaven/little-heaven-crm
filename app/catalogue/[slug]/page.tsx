import { notFound } from "next/navigation";
import ServiceForm from "@/components/ServiceForm";
import { getCatalogue } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export default async function EditService({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = (await getCatalogue()).services.find((x) => x.slug === slug);
  if (!s) notFound();
  return <ServiceForm existing={s} />;
}
