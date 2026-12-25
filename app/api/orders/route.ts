import { createOrderStore, orderFilePath } from "@/app/order-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const { get, mutate } = createOrderStore(orderFilePath());

export { get as GET, mutate as POST, mutate as PUT, mutate as DELETE };
