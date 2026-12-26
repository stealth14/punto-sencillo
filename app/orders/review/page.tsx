import Register from "../../register";
import { redirect } from "next/navigation";

export default async function OrderReviewPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams;
  if (typeof id === "string") redirect("/order?id=" + encodeURIComponent(id));
  return <Register key="review:new" view="review"/>;
}
