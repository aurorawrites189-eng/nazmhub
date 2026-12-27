"use client";
export function ReaderFontControls() {
  const set = (px: number) => { const el = document.getElementById("story-body"); if (el) el.style.fontSize = px + "px"; };
  return (<div className="flex items-center gap-2" aria-label="Font size">
    <button onClick={() => set(16)} className="rounded-full border border-[#6D4C9F] px-3 py-1.5 text-sm font-bold">A-</button>
    <button onClick={() => set(18)} className="rounded-full border border-[#6D4C9F] px-3 py-1.5 font-bold">A</button>
    <button onClick={() => set(21)} className="rounded-full border border-[#6D4C9F] px-3 py-1.5 text-lg font-bold">A+</button>
  </div>);
}
