"use client";

import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import { useState } from "react";

function randomCode(len = 24) {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export default function NewGroupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const createGroup = async () => {
    if (busy) return;

    setBusy(true);
    try {
      const code = randomCode(24);
      const { error } = await supabase.from("groups").insert({
        code,
        name: name.trim() || null,
      });

      if (error) return alert(error.message);

      router.push(`/g/${code}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="container">
      <div className="card section">
        <h1 className="h1" style={{ marginBottom: 8 }}>
          新しいグループを作成
        </h1>
        <p className="muted" style={{ marginTop: 0 }}>
          グループ名は後から変更もできます（今は入力だけ対応）。
        </p>

        <div style={{ marginTop: 14 }}>
          <label className="muted">グループ名（任意）</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例：営業部オンボーディング"
            style={{ marginTop: 6 }}
          />
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn btnPrimary" onClick={createGroup} disabled={busy}>
            {busy ? "作成中..." : "新しいグループを作る"}
          </button>

          <button className="btn" onClick={() => router.push("/")}>
            戻る
          </button>
        </div>
      </div>
    </main>
  );
}