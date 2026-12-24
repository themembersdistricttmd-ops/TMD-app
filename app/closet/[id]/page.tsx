import TMDProductDetail from "@/components/TMDProductDetail";

export default async function ClosetProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TMDProductDetail productId={id} />;
}
