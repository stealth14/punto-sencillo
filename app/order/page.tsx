import Register from "../register";

export default async function OrderPage({ searchParams }: PageProps<"/order">) {
  const { id } = await searchParams;
  return <Register key={typeof id === "string" ? id : "new"} view="order" id={typeof id === "string" ? id : undefined} />;
}
