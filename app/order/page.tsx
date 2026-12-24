import Register from "../register";

export default async function OrderPage({ searchParams }: PageProps<"/order">) {
  const { id } = await searchParams;
  return <Register view="order" id={typeof id === "string" ? id : undefined} />;
}
