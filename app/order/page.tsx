import Register from "../register";
import SavedOrderEditor from "../saved-order-editor";

export default async function OrderPage({ searchParams }: PageProps<"/order">) {
  const { id } = await searchParams;
  if (typeof id === "string") return <SavedOrderEditor key={id} id={id}/>;
  return <Register key="new" view="order" />;
}
