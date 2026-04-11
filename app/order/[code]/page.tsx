"use client";

import { useEffect, useState, use } from "react";
import { supabase } from "../../../lib/supabaseClient";
import Link from "next/link";
import Script from "next/script";

export default function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [cards, setCards] = useState<any[]>([]);
  const [groupName, setGroupName] = useState("");
  const [loading, setLoading] = useState(true);

  // 注文フォームの状態
  const [form, setForm] = useState({ name: "", email: "", address: "", tel: "" });

  useEffect(() => {
    const loadData = async () => {
      const { data: gData } = await supabase.from("groups").select("name").eq("code", code).maybeSingle();
      const { data: cData } = await supabase.from("cards").select("*").eq("group_code", code);
      if (gData) setGroupName(gData.name);
      if (cData) setCards(cData);
      setLoading(false);
    };
    loadData();
  }, [code]);

  const totalPrice = cards.length * 100 + 1500; // 計算例：1枚100円 + 基本料1500円

  const handleOrder = () => {
    alert("注文シミュレーション：\n「" + groupName + "」のかるたを注文しました！\n（実際にはまだ決済されません）");
  };

  // --- 共通の流れる画像データ ---
  const bannerImages = cards.length >= 5 ? cards.map(c => c.image_data) : ["/Sample1-1.png", "/Sample1-2.png", "/Sample2-1.png", "/Sample2-2.png", "/Sample3-1.png"];
  const doubleImages = [...bannerImages, ...bannerImages, ...bannerImages, ...bannerImages];

  return (
    <main style={{ padding: 0, maxWidth: '100vw' }}>
      <Script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossOrigin="anonymous" strategy="afterInteractive" />

      {/* === ヘッダー：トップページと完全に同じ構成 === */}
      <header className="scrolling-belt-container no-print">
        <div className="belt-track">
          {doubleImages.map((src, i) => (<img key={i} src={src} alt="" />))}
        </div>
        <div style={{ position: 'absolute', top: '20px', left: '20px', zIndex: 100 }}>
          <Link href="/" className="appTitle" style={{ color: "white", textDecoration: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}>
            <span className="logo-card" style={{ background: '#fff', color: '#ff4d4f', padding: '2px 8px', borderRadius: '4px', marginRight: '4px' }}>ワ</span>
            <span>カルタ</span><span className="logo-exclamation">！</span>
          </Link>
        </div>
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

      {/* === メインレイアウト：2カラム === */}
      <div className="page-layout" style={{ marginTop: '40px' }}>
        <div className="main-content">
          <div className="card section" style={{ background: '#fff', textAlign: 'left' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 900, color: 'var(--primary)', marginBottom: '20px' }}>
              🎁 「{groupName}」の実物かるたを注文する
            </h1>
            
            {loading ? (
              <p>読み込み中...</p>
            ) : (
              <div className="order-summary" style={{ marginBottom: '30px', padding: '20px', background: '#f9f9f9', borderRadius: '10px' }}>
                <p>現在のカード枚数：<strong>{cards.length} 枚</strong></p>
                <p>いただいたメールアドレスに見積金額・納期等をご連絡させていただきます。</p>
                <p>まずはお気軽にお問い合わせください。</p>
              </div>
            )}

            <div className="order-form" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <h3 style={{ borderBottom: '2px solid #eee', paddingBottom: '10px' }}>お届け先情報</h3>
              <input className="input" placeholder="お名前" onChange={e => setForm({...form, name: e.target.value})} />
              <input className="input" placeholder="メールアドレス" onChange={e => setForm({...form, email: e.target.value})} />
              <input className="input" placeholder="電話番号" onChange={e => setForm({...form, tel: e.target.value})} />
              
              <button 
                className="btn btnPrimary" 
                style={{ marginTop: '20px', padding: '20px', fontSize: '1.2rem' }}
                onClick={handleOrder}
              >
                注文を確定する
              </button>
            </div>
          </div>
        </div>

        {/* 右側：いつもの広告 */}
        <aside className="sidebar no-print">
          <div className="ad-container"><span className="ad-label">ADVERTISEMENT</span><div style={{height: 300, background: '#eee'}} /></div>
        </aside>
      </div>
    </main>
  );
}