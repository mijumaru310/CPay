import Guide from "@/components/guide";
import { Splash } from "@/components/reveal";
import { Button } from "@/components/ui/button";
export default function Home() {
  return (
    <main className="mx-auto max-w-lg p-6 pt-20">
      <Splash />
      <section className="rounded-3xl bg-primary p-8 text-white">
        <h1 className="text-4xl font-black">ℂ Pay</h1>
        <p className="mt-3">お金に、虚数という選択肢を。</p>
      </section>
      <p className="my-6">主催者の参加用QRをスマホで読み取ってください。</p>
      <Guide label="遊び方・カード図鑑を開く" />
      <div className="flex gap-3 mt-4">
        <Button asChild>
          <a href="/admin">ゲーム管理</a>
        </Button>
        {process.env.NODE_ENV === "development" && (
          <Button variant="outline" asChild>
            <a href="/debug">デバッグ画面を開く</a>
          </Button>
        )}
      </div>
    </main>
  );
}
