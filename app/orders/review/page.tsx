import Register from "../../register";

export default async function OrderReviewPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams;
  return <Register key={`review:${typeof id === "string" ? id : "new"}`} view="review" id={typeof id === "string" ? id : undefined}/>;
}
