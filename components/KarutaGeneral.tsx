"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabaseClient";
import Script from "next/script";
import Link from "next/link"; // ロゴ用に追加

// --- 型定義 ---
type CardRow = {
  id: string;
  group_code: string;
  yomi: string;
  image_data: string;
  created_at: string;
};
type PlayerScore = { player_id: string; player_name: string; score: number };

// --- 外部ヘルパー関数 ---
function randomCode(len = 24) {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

// --- 広告用パーツ ---
const GoogleAd = ({ slot }: { slot?: string }) => (
  <div className="ad-container no-print" style={{ marginBottom: '20px', textAlign: 'center' }}>
    <span style={{ fontSize: '10px', color: '#ccc', display: 'block' }}>ADVERTISEMENT</span>
    <ins className="adsbygoogle"
         style={{ display: 'block' }}
         data-ad-client="ca-pub-XXXXXXXXXXXXXXXX" // 自分のID
         data-ad-slot={slot || "XXXXXXXXXX"}
         data-ad-format="auto"
         data-full-width-responsive="true"></ins>
  </div>
);

const SidebarAds = () => (
  <aside className="sidebar no-print">
    <GoogleAd slot="1234567890" />
    <div style={{ position: 'sticky', top: '20px' }}>
      <GoogleAd slot="0987654321" />
    </div>
  </aside>
);

export default function KarutaGeneral({ code = "" }: { code?: string }) {
  const router = useRouter();

  // --- 状態管理 ---
  const [cards, setCards] = useState<CardRow[]>([]);
  const [groupName, setGroupName] = useState("");
  const [groupNameDraft, setGroupNameDraft] = useState("");
  const [yomi, setYomi] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [myId, setMyId] = useState("");
  const [myName, setMyName] = useState("");
  const [allScores, setAllScores] = useState<Record<string, PlayerScore>>({});
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [displayedYomi, setDisplayedYomi] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingGroupName, setIsEditingGroupName] = useState(false);
  const [currentIndexPlay, setCurrentIndexPlay] = useState(0);
  const [shuffledCards, setShuffledCards] = useState<CardRow[]>([]);
  const [resultMsg, setResultMsg] = useState("");
  const [waitingNext, setWaitingNext] = useState(false);
  const [feedback, setFeedback] = useState<{ id: string; type: "correct" | "wrong" } | null>(null);

  const typewriterTimer = useRef<NodeJS.Timeout | null>(null);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  // --- 初期化ロジック ---
  useEffect(() => {
    const init = async () => {
      let pid = localStorage.getItem("karuta_pid") || randomCode(12);
      let pname = localStorage.getItem("karuta_pname") || `ゲスト_${Math.floor(100 + Math.random() * 899)}`;
      localStorage.setItem("karuta_pid", pid);
      localStorage.setItem("karuta_pname", pname);
      setMyId(pid);
      setMyName(pname);

      if (code) {
        const { data: gData } = await supabase.from("groups").select("name").eq("code", code).maybeSingle();
        if (gData) {
          setGroupName(gData.name || "無題のグループ");
          setGroupNameDraft(gData.name || "");
        } else {
          await supabase.from("groups").upsert({ code: code, name: "無題のグループ" });
          setGroupName("無題のグループ");
        }
        loadCards();
        loadScores();
        await supabase.from("player_scores").upsert(
          { group_code: code, player_id: pid, player_name: pname },
          { onConflict: "group_code,player_id" }
        );
      }
    };
    init();
  }, [code]);

  // --- リアルタイム・データ・読み上げ（維持） ---
  useEffect(() => {
    if (!code) return;
    const ch = supabase.channel(`room-${code}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_state", filter: `group_code=eq.${code}` }, (payload: any) => {
        const row = payload.new;
        if (row) { setCurrentIndexPlay(row.current_index ?? 0); setWaitingNext(!!row.waiting_next); }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "player_scores", filter: `group_code=eq.${code}` }, () => { loadScores(); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [code]);

  const loadCards = async () => {
    const { data } = await supabase.from("cards").select("*").eq("group_code", code).order("created_at", { ascending: true });
    if (data) setCards(data);
  };

  const loadScores = async () => {
    const { data } = await supabase.from("player_scores").select("*").eq("group_code", code);
    if (data) {
      const map: Record<string, PlayerScore> = {};
      data.forEach((d: any) => (map[d.player_id] = d));
      setAllScores(map);
    }
  };

  const createGroup = async () => {
    if (busy) return;
    setBusy(true);
    const newCode = randomCode(24);
    await supabase.from("groups").insert({ code: newCode, name: groupNameDraft.trim() || "無題のグループ" });
    router.push(`/g/${newCode}`);
  };

  const addCard = async () => {
    if (busy || !yomi || !file || !code) return alert("読み札と画像を選んでください");
    setBusy(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement("canvas");
          const ratio = 800 / img.width; canvas.width = 800; canvas.height = img.height * ratio;
          canvas.getContext("2d")?.drawImage(img, 0, 0, 800, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          await supabase.from("cards").insert({ group_code: code, yomi: yomi, image_data: dataUrl });
          setYomi(""); setFile(null); await loadCards(); setBusy(false);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    } catch (e) { setBusy(false); }
  };

  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      voiceRef.current = voices.find(v => v.name.includes("Google 日本語")) || voices.find(v => v.lang === "ja-JP") || null;
    };
    loadVoices(); window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  const speak = (text: string) => {
    if (typeof window === "undefined" || !isVoiceEnabled) return;
    window.speechSynthesis.cancel();
    const uttr = new SpeechSynthesisUtterance(text.replace(/\s+/g, "、"));
    if (voiceRef.current) uttr.voice = voiceRef.current;
    uttr.lang = "ja-JP"; uttr.rate = 0.8;
    window.speechSynthesis.speak(uttr);
  };

  useEffect(() => {
    if (!isPlaying || !cards[currentIndexPlay]) return;
    if (waitingNext) { if (typewriterTimer.current) clearInterval(typewriterTimer.current); return; }
    const text = cards[currentIndexPlay].yomi;
    speak(text); setDisplayedYomi("");
    if (typewriterTimer.current) clearInterval(typewriterTimer.current);
    const delayTimer = setTimeout(() => {
      let i = 0;
      typewriterTimer.current = setInterval(() => {
        setDisplayedYomi(text.slice(0, i + 1)); i++;
        if (i >= text.length) if (typewriterTimer.current) clearInterval(typewriterTimer.current);
      }, 300);
    }, 1000);
    return () => { clearTimeout(delayTimer); if (typewriterTimer.current) clearInterval(typewriterTimer.current); };
  }, [currentIndexPlay, isPlaying, waitingNext, cards]);

  const startGame = async () => {
    if (cards.length === 0) return;
    await supabase.from("game_state").upsert({ group_code: code, current_index: 0, waiting_next: false }, { onConflict: "group_code" });
    setShuffledCards([...cards].sort(() => Math.random() - 0.5));
    setCurrentIndexPlay(0); setIsPlaying(true); setWaitingNext(false);
  };

  const goNext = async () => {
    const next = currentIndexPlay + 1;
    await supabase.from("game_state").upsert({ group_code: code, current_index: next, waiting_next: false }, { onConflict: "group_code" });
    setCurrentIndexPlay(next); setWaitingNext(false); setResultMsg("");
  };

  const handleCardClick = async (card: CardRow) => {
    const correct = cards[currentIndexPlay];
    if (!correct || waitingNext || feedback) return;
    if (card.id === correct.id) {
      setFeedback({ id: card.id, type: "correct" }); setResultMsg("✨ 正解！");
      await supabase.from("player_scores").upsert({ group_code: code, player_id: myId, player_name: myName, score: (allScores[myId]?.score || 0) + 1 }, { onConflict: "group_code,player_id" });
      setTimeout(async () => {
        if (shuffledCards.length === 1) {
          await supabase.from("game_state").upsert({ group_code: code, current_index: cards.length, waiting_next: false }, { onConflict: "group_code" });
          setCurrentIndexPlay(cards.length);
        } else {
          setWaitingNext(true); setShuffledCards(prev => prev.filter(x => x.id !== correct.id));
          await supabase.from("game_state").upsert({ group_code: code, current_index: currentIndexPlay, waiting_next: true }, { onConflict: "group_code" });
        }
        setFeedback(null);
      }, 800);
    } else {
      setFeedback({ id: card.id, type: "wrong" }); setResultMsg("❌ ちがいます");
      setTimeout(() => setFeedback(null), 600);
    }
  };

  const winner = useMemo(() => {
    const list = Object.values(allScores);
    return list.length ? list.sort((a, b) => b.score - a.score)[0].player_name : "ゲスト";
  }, [allScores]);

  const bannerImages = cards.length >= 5 
    ? cards.map(c => c.image_data)
    : ["/Sample1-1.png", "/Sample1-2.png", "/Sample2-1.png", "/Sample2-2.png", "/Sample3-1.png", "/Sample3-2.png", "/Sample4-1.png", "/Sample4-2.png","/Sample5-1.png", "/Sample5-2.png"];
  const doubleImages = [...bannerImages, ...bannerImages, ...bannerImages, ...bannerImages];

  return (
    <main style={{ padding: 0, maxWidth: '100vw' }}>
      <Script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossOrigin="anonymous" strategy="afterInteractive" />

      {/* === 全ページ共通：巨大な流れる帯ヘッダー (400px) === */}
      <header className="scrolling-belt-container no-print">
        <div className="belt-track">
          {doubleImages.map((src, i) => (<img key={i} src={src} alt="" />))}
        </div>

        {/* 左上：ロゴ */}
        <div style={{ position: 'absolute', top: '20px', left: '20px', zIndex: 100 }}>
          <Link href="/" className="appTitle" style={{ color: "white", textDecoration: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}>
            <span className="logo-card" style={{ background: '#fff', color: '#ff4d4f', padding: '2px 8px', borderRadius: '4px', marginRight: '4px' }}>ワ</span>
            <span>カルタ</span><span className="logo-exclamation">！</span>
          </Link>
        </div>

        {/* 【修正】右上の設定ボタン： codeがある（個別ページ）の時だけ表示する */}
        {code && (
          <div style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 100, display: 'flex', gap: '10px' }}>
            <button className={`btn btn-voice ${isVoiceEnabled ? 'is-active' : ''}`} onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}>
              {isVoiceEnabled ? "🔊 ON" : "🔇 OFF"}
            </button>
            <div className="badge-name" onClick={() => setIsEditingName(true)} style={{ cursor: 'pointer' }}>
              {isEditingName ? (
                <input autoFocus className="name-input-field" defaultValue={myName} 
                  style={{ width: '120px' }} // 入力中も幅を確保
                  onBlur={(e) => {
                    const nn = e.target.value.trim() || myName;
                    setMyName(nn); setIsEditingName(false);
                    localStorage.setItem("karuta_pname", nn);
                    supabase.from("player_scores").upsert({ group_code: code, player_id: myId, player_name: nn }, { onConflict: "group_code,player_id" }).then();
                  }} 
                />
              ) : (
                /* 【修正】名前表示が切れないように minWidth と padding を調整 */
                <span style={{ 
                  fontWeight: 800, 
                  whiteSpace: 'nowrap', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: '#fff', 
                  background: 'rgba(0,0,0,0.6)', 
                  padding: '8px 16px', 
                  borderRadius: '20px',
                  minWidth: '120px', // ゲスト_XXX が入るのに十分な幅を確保
                  boxShadow: '0 2px 10px rgba(0,0,0,0.2)'
                }}>
                  👤 {myName} <span style={{ fontSize: 16, marginLeft: 8 }}>✏️</span>
                </span>
              )}
            </div>
          </div>
        )}
        
        <div className="belt-overlay-dimmer">
          <div className="belt-text-container">
            <div className="belt-text-area">
              <h1 style={{ fontSize: '2.8rem', fontWeight: 900, textShadow: '0 4px 10px rgba(0,0,0,0.5)', margin: 0 }}>
                完全無料・遊び方無限大！<br/>世界にひとつのかるたメーカー
              </h1>
              <p style={{ fontSize: '1.2rem', marginTop: 30 }}>新しく人を覚える。仲間内で楽しむ。</p>
              <p style={{ fontSize: '1.2rem', marginTop: 10 }}>オリジナルかるたで、仲良くなろう。</p>
            </div>
          </div>
        </div>
      </header>

      {/* === メインレイアウト（中央寄せ2カラム） === */}
      <div className="page-layout" style={{ marginTop: '40px' }}>
        <div className="main-content">
          {!code ? (
            /* A. トップページ：グループ作成 */
            <>
              <div className="card section" style={{ background: '#fff', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
                <h2 className="h2" style={{ textAlign: 'left' }}>新しいかるたグループを作る</h2>
                <input className="input" value={groupNameDraft} onChange={(e) => setGroupNameDraft(e.target.value)} placeholder="グループのタイトルを入力" />
                <div style={{ display: "flex", justifyContent: "flex-start", width: "100%" }}>
                  <button className="btn btnPrimary" style={{ marginTop: 20, width: "100%", maxWidth: '400px', fontSize: 18, padding: 15 }} onClick={createGroup} disabled={busy}>
                    {busy ? "作成中..." : "かるた作成ページへ進む"}
                  </button>
                </div>
              </div>

              <div className="usage-guide-container no-print">
                <h2 className="usage-guide-title">✨ かるた作りの流れ</h2>
                <div className="usage-steps">
                  <div className="usage-step-card"><span className="usage-step-number">1</span><span className="usage-step-icon">📷</span><h3 className="usage-step-title">かるたを作る</h3><p className="usage-step-text">思い出の写真に、好きな読み札を添えて登録！</p></div>
                  <div className="usage-step-card"><span className="usage-step-number">2</span><span className="usage-step-icon">🔗</span><h3 className="usage-step-title">URLを共有</h3><p className="usage-step-text">専用URLを参加者に送るだけ！</p></div>
                  <div className="usage-step-card"><span className="usage-step-number">3</span><span className="usage-step-icon">🎙️</span><h3 className="usage-step-title">みんなで対戦</h3><p className="usage-step-text">AI読み上げ機能でリアルタイム競争！</p></div>
                  <div className="usage-step-card"><span className="usage-step-number">4</span><span className="usage-step-icon">🎁</span><h3 className="usage-step-title">形に残す</h3><p className="usage-step-text">印刷したり、リアルかるたとして注文も可能！</p></div>
                </div>
              </div>
            </>
          ) : (
            /* B. 個別ページ：対戦画面 */
            <>
              {!isPlaying ? (
                <>
                  <div className="card section no-print" style={{ border: 'none', background: 'none', boxShadow: 'none', padding: '10px 0' }}>
                    {isEditingGroupName ? (
                      <input autoFocus className="input" style={{ fontSize: 24, fontWeight: 900 }} defaultValue={groupName} onBlur={async (e) => {
                        const nt = e.target.value.trim() || "無題のグループ";
                        setGroupName(nt); setIsEditingGroupName(false);
                        await supabase.from("groups").update({ name: nt }).eq("code", code);
                      }} />
                    ) : (
                      <h1 onClick={() => setIsEditingGroupName(true)} style={{ cursor: 'pointer', fontSize: 32, fontWeight: 900, color: 'var(--primary)' }}>
                        グループ名：{groupName} <span style={{ fontSize: 24, marginLeft: 8 }}>✏️</span>
                      </h1>
                    )}
                    <div className="row" style={{ marginTop: 20, gap: 12 }}>
                      <button className="btn" style={{ flex: 1, fontSize:16 }} onClick={() => { navigator.clipboard.writeText(shareUrl); alert("URLをコピー！"); }}>🔗 URLコピー</button>
                      <button className="btn btnPrimary" style={{ flex: 1, fontSize:16 }} onClick={() => { if (cards.length < 1) return alert("カードを追加してください"); startGame(); }}>💡 プレイ開始 💡</button>
                    </div>
                  </div>
                  <div className="card section no-print" style={{ marginTop: 20 }}>
                    <h3 className="h2">カードを追加</h3>
                    <textarea className="textarea" value={yomi} onChange={(e) => setYomi(e.target.value)} placeholder="読み札を入力" />
                    <div className="row" style={{ marginTop: 12 }}>
                      <label className="file-upload-wrapper" style={{ flex: 1 }}>
                        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                        <div className={`file-upload-label ${file ? 'file-selected' : ''}`} style={{ width: "100%", justifyContent: "center" }}>{file ? "✅ 選択済み" : "📷 画像を選ぶ"}</div>
                      </label>
                      <button className="btn btnPrimary" onClick={addCard} disabled={busy || !yomi || !file} style={{ minWidth: 120 }}>{busy ? "..." : "追加"}</button>
                    </div>
                  </div>
                  <div className="row no-print" style={{ justifyContent: "space-between", marginTop: 40 }}>
                    <h2 className="h2">カード一覧 ({cards.length}枚)</h2>
                    <div className="row"><button className="btn" onClick={() => window.print()}>📄 PDF印刷</button>
                    <button 
  className="btn" 
  style={{ 
    background: '#ff4d4f',      // ロゴの赤
    color: '#fff',               // 白文字
    fontWeight: 'bold'
  }} 
  onClick={() => router.push(`/order/${code}`)}
>
  🎁 実物のかるたを注文
</button>
                    </div>
                  </div>
                  <div className="karutaGrid">
                    {cards.map((c) => (
                      <div key={c.id} className="karutaCard">
                        <img src={c.image_data} alt="" /><div className="card-yomi-tag">{c.yomi}</div>
                        <button className="no-print delete-btn" onClick={() => { if (confirm("消しますか？")) supabase.from("cards").delete().eq("id", c.id).then(loadCards); }}>×</button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                /* --- ゲーム画面 --- */
                <div className="card section">
                  {currentIndexPlay >= cards.length ? (
                    <div style={{ textAlign: "center", padding: "40px 0" }}>
                      <h2 style={{ fontSize: 40 }}>🏁 終了！</h2>
                      <div style={{ fontSize: 32, margin: "20px 0", color: 'var(--primary)', fontWeight: 900 }}>🏆 優勝：{winner} さん</div>
                      <button className="btn btnPrimary" onClick={() => setIsPlaying(false)}>一覧に戻る</button>
                    </div>
                  ) : (
                    <>
                      <div className="row" style={{ justifyContent: "space-between", marginBottom: 20 }}>
                        <span className="badge">{currentIndexPlay + 1} / {cards.length}</span>
                        <div style={{ fontWeight: 900, color: 'var(--secondary)', fontSize: 20 }}>{resultMsg}</div>
                        <button className="btn" onClick={() => setIsPlaying(false)} style={{ padding: "4px 10px", fontSize: 12 }}>中断</button>
                      </div>
                      <div className="yomi-display-area" style={{ textAlign: 'center', marginBottom: 30 }}><h3 className="yomi-text" style={{ fontSize: 28 }}>{displayedYomi}<span className="cursor"></span></h3></div>
                      <div className="karutaGrid">
                        {shuffledCards.map((c) => (
                          <div key={c.id} className={`karutaCard ${feedback?.id === c.id ? (feedback.type === "correct" ? "is-correct" : "is-wrong") : ""}`} onClick={() => handleCardClick(c)}>
                            <img src={c.image_data} alt="" />
                          </div>
                        ))}
                      </div>
                      {waitingNext && (
                        <div className="next-overlay">
                          <button className="next-btn" onClick={goNext}><span>次の問題へ</span><span style={{ fontSize: "1.5rem" }}>▶︎</span></button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        {/* サイドバー：広告 */}
        <SidebarAds />
      </div>
    </main>
  );
}