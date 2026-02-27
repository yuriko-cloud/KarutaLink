"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";

type CardRow = {
  id: string;
  group_code: string;
  yomi: string;
  image_data: string; // ★DBにDataURL保存
  created_at: string;
};

export default function GroupPage() {
  const routeParams = useParams<{ code: string }>();
  const code = routeParams.code ?? "";

  const [cards, setCards] = useState<CardRow[]>([]);
  const [yomi, setYomi] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [msg, setMsg] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [groupName, setGroupName] = useState<string>("");
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const [groupNameDraft, setGroupNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [players, setPlayers] = useState<string[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState("");
  const [scores, setScores] = useState<Record<string, number>>({});
  const [currentIndexPlay, setCurrentIndexPlay] = useState(0);
  const [shuffledCards, setShuffledCards] = useState<typeof cards>([]);
  const [resultMsg, setResultMsg] = useState("");
  const [waitingNext, setWaitingNext] = useState(false);
  

  const deleteCard = async (id: string) => {
  if (!confirm("このカードを削除しますか？")) return;

  setMsg("");
  const d = await supabase.from("cards").delete().eq("id", id);

  if (d.error) {
    setMsg(d.error.message);
    return;
  }

  await loadCards();
};

  const speak = (text: string) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };

  const loadCards = async () => {
    if (!code) return;

    const r = await supabase
      .from("cards")
      .select("id,group_code,yomi,image_data,created_at")
      .eq("group_code", code)
      .order("created_at", { ascending: true });

    if (r.error) {
      setMsg(r.error.message);
      return;
    }

    const g = await supabase
    .from("groups")
    .select("name")
    .eq("code", code)
    .maybeSingle();

  if (!g.error && g.data?.name) {
    setGroupName(g.data.name);
  if (!savingName) {
    setGroupNameDraft(g.data.name);}
  }

const nextCards = r.data ?? [];
setCards(nextCards);
setCurrentIndex((i) => (nextCards.length === 0 ? 0 : Math.min(i, nextCards.length - 1)));
  };

useEffect(() => {
  if (!code) return;

  const ch = supabase
    .channel(`gs-${code}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "game_state", filter: `group_code=eq.${code}` },
      (payload) => {
        const row: any = payload.new;
        if (!row) return;
        setCurrentIndexPlay(row.current_index ?? 0);
        setWaitingNext(!!row.waiting_next);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(ch);
  };
}, [code]);

const fileToCompressedJpegDataUrl = (f: File, maxWidth = 800, quality = 0.8) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));

        ctx.drawImage(img, 0, 0, w, h);

        // JPEGにして小さくする
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };

      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = reader.result as string;
    };

    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(f);
  });

  const fileToDataUrl = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(f);
    });

  const shuffle = <T,>(array: T[]): T[] => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const handleCardClick = (card: any) => {
  const correct = cards[currentIndexPlay];
  if (!correct) return;
  if (waitingNext) return;

  if (card.id === correct.id) {
    setResultMsg("正解！");
    setWaitingNext(true);

    // ✅ 出題済みカードを選択肢から除外
    setShuffledCards((prev) => prev.filter((x) => x.id !== correct.id));
  } else {
    setResultMsg("残念！ちがいます");
  }
};

const goNext = async () => {
  if (!code) return;

  setResultMsg("");
  setWaitingNext(false);

  const next = currentIndexPlay + 1;

  await supabase
    .from("game_state")
    .upsert({ group_code: code, current_index: next, waiting_next: false });

  // ローカルも更新（体感を良くする）
  setCurrentIndexPlay(next);
};

const startGame = async () => {
  if (cards.length === 0) return;
  if (!code) return;

  // ここでDB初期化
  await supabase
    .from("game_state")
    .upsert({
      group_code: code,
      current_index: 0,
      waiting_next: false,
    });

  // ローカル側も初期化
  setShuffledCards(shuffle(cards));
  setCurrentIndexPlay(0);
  setResultMsg("");
  setWaitingNext(false);
  setIsPlaying(true);
};

const exitPlay = () => {
  setIsPlaying(false);
  setResultMsg("");
  setWaitingNext(false);
  // ここは好み：プレイ途中の並びを残したくないならクリア
  setShuffledCards([]);
  setCurrentIndexPlay(0);
};

  const addCard = async () => {
    if (busy) return;
    if (!code) return;

if (!yomi) {
  setMsg("読み札を入力してください");
  return;
}
if (!file) {
  setMsg("画像を選択してください");
  return;
}
if (file.size > 8 * 1024 * 1024) {
  setMsg("画像が大きすぎます（8MB以内にしてください）");
  return;
}

    setBusy(true);
    setMsg("");

    try {
      // ① groupsに存在しない場合は作る（外部キー対策）
      const g = await supabase.from("groups").select("code").eq("code", code).maybeSingle();
      if (g.error) throw g.error;
      if (!g.data) {
        const gi = await supabase.from("groups").insert({ code });
        if (gi.error) throw gi.error;
      }

      // ② 画像をDataURLに変換してDBへ保存
      const imageDataUrl = await fileToCompressedJpegDataUrl(file, 800, 0.8);
      if (imageDataUrl.length > 2_000_000) {
      setMsg("画像が大きすぎて保存できません。別の画像で試してください。");
      return;
}

      const ins = await supabase.from("cards").insert({
        group_code: code,
        yomi,
        image_data: imageDataUrl,
      });

      if (ins.error) throw ins.error;

      setYomi("");
      setFile(null);
      await loadCards();
    } catch (e: any) {
      setMsg(e?.message ?? "Unknown error");
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const saveGroupName = async () => {
  if (!code) return;

  setSavingName(true);
  setMsg("");

  const newName = groupNameDraft.trim();

  const u = await supabase
    .from("groups")
    .update({ name: newName || null })
    .eq("code", code);

  if (u.error) {
    setMsg(u.error.message);
    setSavingName(false);
    return;
  }

  setGroupName(newName);
  setSavingName(false);
};

  const nextCard = () => {
    if (cards.length === 0) return;
    const next = (currentIndex + 1) % cards.length;
    setCurrentIndex(next);
    speak(cards[next].yomi);
  };

  const finished = currentIndexPlay >= cards.length;

  const currentImageUrl = useMemo(() => {
    const c = cards[currentIndex];
    return c ? c.image_data : "";
  }, [cards, currentIndex]);

  const resetGameForAll = async () => {
  if (!code) return;

  await supabase.from("game_state").upsert({
    group_code: code,
    current_index: 0,
    waiting_next: false,
  });

  // 体感用にローカルも即反映
  setCurrentIndexPlay(0);
  setWaitingNext(false);
  setResultMsg("");
  setShuffledCards(shuffle(cards));
};
  
  const missing = [
  !yomi ? "読み札" : null,
  !file ? "画像" : null,
].filter(Boolean) as string[];

  return (
    <main className="container">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
     <div>
     <div className="row" style={{ alignItems: "center" }}>
     <input
      className="input"
      value={groupNameDraft}
      onChange={(e) => setGroupNameDraft(e.target.value)}
      placeholder="グループ名（例：営業部オンボーディング）"
      style={{ maxWidth: 420 }}
    />

    <div className="row">
  <button
    className="btn"
    onClick={() => navigator.clipboard.writeText(shareUrl)}
  >
    URLをコピー
  </button>

  <button
    className="btn btnPrimary"
    onClick={startGame}
  >
    プレイする
  </button>
</div>
  </div>

  <div className="muted" style={{ marginTop: 6 }}>
    Code: <span className="badge">{code}</span>
  </div>
</div>
</header>

<section className="card section">

  <h2 style={{ marginTop: 0 }}>カード追加</h2>

  <textarea
  className="textarea"
  placeholder="黒縁メガネ 営業部長の 浜田さん"
  value={yomi}
  onChange={(e) => setYomi(e.target.value)}
/>

  <div
    style={{
      marginTop: 10,
      display: "flex",
      alignItems: "center",
      gap: 10,
      flexWrap: "wrap",
    }}
  >
    <input
      type="file"
      accept="image/*"
      onChange={(e) => {
        const f = e.target.files?.[0] ?? null;
        setFile(f);
      }}
    />

    <button
  className="btn btnPrimary"
  onClick={addCard}
  disabled={busy || !yomi || !file}
>
      {busy ? "保存中..." : "追加"}
    </button>
  </div>

  {missing.length > 0 && (
    <p style={{ fontSize: 12, color: "#666", marginTop: 8 }}>
      追加するには {missing.join(" と ")} が必要です
    </p>
  )}

  {msg && (
    <p style={{ color: "crimson", marginTop: 8 }}>
      {msg}
    </p>
  )}
</section>

      <hr />

{!isPlaying && (
  <>
<h2 style={{ marginTop: 30 }}>カード一覧</h2>

<div
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
    gap: 20,
    marginTop: 16,
  }}
>
  {cards.map((c) => (
    <div
      key={c.id}
      style={{
        position: "relative",
        border: "1px solid #eee",
        borderRadius: 14,
        padding: 12,
        background: "#fff",
        boxShadow: "0 4px 10px rgba(0,0,0,0.04)",
      }}
    >
      {/* 削除ボタン（右上） */}
      <button
        onClick={() => deleteCard(c.id)}
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          border: "none",
          background: "#f5f5f5",
          borderRadius: "50%",
          width: 26,
          height: 26,
          cursor: "pointer",
          fontSize: 14,
        }}
      >
        ×
      </button>

      <img
        src={c.image_data}
        style={{
          width: "100%",
          borderRadius: 10,
          objectFit: "cover",
        }}
      />

      <p
        style={{
          fontSize: 13,
          marginTop: 10,
          lineHeight: 1.4,
        }}
      >
        {c.yomi}
      </p>
    </div>
  ))}
</div>
  </>
)}

{isPlaying && cards.length > 0 && (
  <div className="card section">
  {isPlaying && cards.length > 0 && (
  <div className="card section">

    {finished ? (
      <>
        <h2 className="h2">終了！</h2>
        <p className="muted">おつかれさまでした。</p>

        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn btnPrimary" onClick={resetGameForAll}>
            もう一度
          </button>

          <button className="btn" onClick={exitPlay}>
            カード一覧に戻る
          </button>
        </div>
      </>
    ) : (
      <>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="h2" style={{ margin: 0 }}>プレイ中</h2>

          <button className="btn" onClick={exitPlay}>
            終了する
          </button>
        </div>

        <h3 style={{ fontSize: 22, margin: "16px 0" }}>
          {cards[currentIndexPlay]?.yomi}
        </h3>

        {resultMsg && <p>{resultMsg}</p>}

        {waitingNext && (
          <div style={{ marginBottom: 12 }}>
            <button className="btn btnPrimary" onClick={goNext}>
              次の問題へ
            </button>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 12,
          }}
        >
          {shuffledCards.map((c) => (
            <img
              key={c.id}
              src={c.image_data}
              style={{
                width: "100%",
                cursor: "pointer",
                borderRadius: 8,
              }}
              onClick={() => handleCardClick(c)}
            />
          ))}
        </div>
      </>
    )}
  </div>
)}
  </div>
)}
      
    </main>
  );
}