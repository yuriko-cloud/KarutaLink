"use client";

import Link from "next/link";

export default function HomePage() {
  return (
    <main className="container">
      <div className="card section">
        <h1 className="h1" style={{ marginBottom: 8 }}>
          Karuta Link
        </h1>
        <p className="muted" style={{ marginTop: 0 }}>
          リンク共有だけで、仲間内の“顔と名前”をかるたで覚えるためのプライベート空間です。
        </p>

        <div className="row" style={{ marginTop: 14 }}>
          <Link href="/new" className="btn btnPrimary">
            新しいグループを作る
          </Link>

          <a
            className="btn"
            href="https://example.com"
            onClick={(e) => e.preventDefault()}
            title="（あとでヘルプを作れます）"
          >
            使い方（準備中）
          </a>
        </div>
      </div>

      <div className="card section" style={{ marginTop: 18 }}>
        <h2 className="h2">使い方</h2>
        <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
          <li>「新しいグループを作る」からグループを作成しましょう。</li>
          <li>読み札＋写真のセットを追加して、読み上げモードで練習することができます。</li>
          <li>グループURLを友達や同僚に共有して一緒に遊びながら顔と名前を覚えよう！</li>
        </ol>
      </div>

      <div className="card section" style={{ marginTop: 18 }}>
        <h2 className="h2">印刷して納品（有料・準備中）</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Webで遊ぶのは無料。実際のカード印刷・発送は有料で対応予定です。
        </p>
      </div>
    </main>
  );
}