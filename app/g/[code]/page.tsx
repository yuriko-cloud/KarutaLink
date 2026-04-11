import KarutaGeneral from "../../../components/KarutaGeneral";

// Next.js 15の仕様に合わせたasync/await対応
export default async function GroupPage({ 
  params 
}: { 
  params: Promise<{ code: string }> 
}) {
  const { code } = await params;
  
  // URLのcodeを渡すことで「対戦/編集画面」が表示されます
  return <KarutaGeneral code={code} />;
}