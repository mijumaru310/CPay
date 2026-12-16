import Wallet from "./wallet";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Wallet id={(await params).id} />;
}
