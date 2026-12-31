import { useEffect, useMemo, useRef, useState } from "react";
import {
  Aperture, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleDot, Focus, Plus, RotateCcw, Search, Star, X,
} from "lucide-react";
import { PRESET_IMG } from "./presetAssets";
import {
  APERTURES, APERTURE_BLUR, CAMERA_BODIES, FOCALS, FOCAL_FEEL, FOCAL_SCALE,
  GEN_PRESETS, LENSES, type CameraSelection, type PresetItem,
} from "./presetData";

const btn = "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[13px] text-[#d6d6dc] hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap";
const cancelBtn = "rounded-full bg-white/[0.08] px-6 py-2 text-[14px] text-white transition-colors hover:bg-white/[0.14]";
const okBtn = "rounded-full bg-white px-6 py-2 text-[14px] font-medium text-[#111113] transition-all hover:bg-[#e4e4e7] disabled:opacity-40";
const clearBtn = "rounded-full bg-rose-400/[0.14] px-4 py-2 text-[13px] text-rose-200 transition-colors hover:bg-rose-400/25";

/* ================= 构图/节奏虚线辅助线 ================= */
export function GuideOverlay({ guide }: { guide?: string }) {
  if (!guide) return null;
  const stroke = "rgba(255,255,255,0.8)";
  const common = { fill: "none", stroke, strokeWidth: 1, strokeDasharray: "4 3" } as const;
  return (
    <svg viewBox="0 0 160 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden
      style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.8))" }}>
      {guide === "thirds" && <><line x1="53" y1="0" x2="53" y2="100" {...common} /><line x1="107" y1="0" x2="107" y2="100" {...common} /><line x1="0" y1="33" x2="160" y2="33" {...common} /><line x1="0" y1="67" x2="160" y2="67" {...common} /></>}
      {guide === "symmetry" && <line x1="80" y1="0" x2="80" y2="100" {...common} />}
      {guide === "diagonal" && <line x1="0" y1="100" x2="160" y2="0" {...common} />}
      {guide === "cross" && <><line x1="80" y1="0" x2="80" y2="100" {...common} /><line x1="0" y1="50" x2="160" y2="50" {...common} /></>}
      {guide === "lshape" && <path d="M28 8 V78 H150" {...common} />}
      {guide === "sshape" && <path d="M8 82 C50 82 46 52 80 50 C114 48 110 20 152 18" {...common} />}
      {guide === "circle" && <circle cx="80" cy="50" r="36" {...common} />}
      {guide === "pyramid" && <path d="M80 14 L146 88 H14 Z" {...common} />}
      {guide === "radial" && <>{[[-10, 6], [-10, 34], [-10, 66], [-10, 94], [170, 6], [170, 34], [170, 66], [170, 94]].map(([x, y], i) => (
        <line key={i} x1={x} y1={y} x2="80" y2="50" {...common} />))}</>}
      {guide === "spiral" && <path d="M152 8 A62 62 0 0 1 90 92 A40 40 0 0 1 50 52 A25 25 0 0 1 75 27 A15 15 0 0 1 90 42 A9 9 0 0 1 81 51" {...common} />}
      {guide === "frame" && <rect x="22" y="16" width="116" height="68" rx="10" {...common} />}
      {guide === "horizon" && <line x1="0" y1="62" x2="160" y2="62" {...common} />}
      {guide.startsWith("wave") && (
        <path d={guide === "wave-fast"
          ? "M4 50 L22 22 L36 78 L52 22 L68 78 L84 22 L100 78 L116 22 L132 78 L156 50"
          : guide === "wave-beat"
            ? "M4 50 H34 L44 20 L56 80 L66 50 H96 L106 20 L118 80 L128 50 H156"
            : guide === "wave-rise"
              ? "M4 62 C40 62 60 60 84 52 C112 42 132 26 156 14"
              : guide === "wave-line"
                ? "M4 74 C50 40 110 60 156 26"
                : "M4 58 C34 30 58 78 84 50 C110 24 132 66 156 44"} {...common} />
      )}
    </svg>
  );
}

/* ================= 弹窗外壳（照截图：页签 + 搜索 + 关闭） ================= */
function Shell({ label, tabs, tab, setTab, q, setQ, searchLabel, onClose, headerExtra, children, footer }: {
  label: string; tabs: { key: string; text: string }[]; tab: string; setTab: (k: string) => void;
  q: string; setQ: (v: string) => void; searchLabel: string; onClose: () => void;
  headerExtra?: React.ReactNode; children: React.ReactNode; footer: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-label={label}
        className="flex max-h-[92dvh] w-full max-w-[1060px] flex-col overflow-hidden rounded-[22px] border border-white/12 bg-[#1b1b1e] shadow-[0_30px_90px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-5 px-5 pt-4">
          {tabs.map((t) => (
            <button key={t.key} aria-label={t.text} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
              className={`text-[15px] transition-colors ${tab === t.key ? "font-semibold text-white" : "text-[#9c9ca6] hover:text-white"}`}>
              {t.text}
            </button>
          ))}
          <button className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
            aria-label={`关闭${label}`} onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-3 px-5 pt-3">
          <div className="flex w-[280px] max-w-full items-center gap-2 rounded-full bg-white/[0.06] px-3 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#8a8a94]" />
            <input aria-label={searchLabel} className="w-full bg-transparent text-[13px] text-white placeholder:text-[#6f6f79]"
              placeholder={searchLabel} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {headerExtra}
        </div>
        {children}
        <div className="flex flex-wrap items-center gap-2 px-5 pb-5 pt-2">{footer}</div>
      </div>
    </div>
  );
}

const matchQ = (it: PresetItem, q: string) => !q || it.name.includes(q) || it.desc.includes(q);
function byNames(group: string, names: string[]): PresetItem[] {
  return names.map((name) => (GEN_PRESETS[group] ?? []).find((it) => it.name === name)
    ?? { name, desc: `我的${group}偏好`, bg: "linear-gradient(140deg,#3a3a40,#1c1c20 60%,#101012)" });
}

/* ================= 风格框（横向轮播大图卡） ================= */
export function StyleModal({ current, myNames, favNames, recentNames, refThumb, refLabel, onClose, onConfirm, onClear, onToggleFav }: {
  current?: string; myNames: string[]; favNames: string[]; recentNames: string[];
  refThumb?: string; refLabel?: string;
  onClose: () => void; onConfirm: (item: PresetItem) => void; onClear: () => void; onToggleFav: (name: string) => void;
}) {
  const [tab, setTab] = useState("official");
  const [q, setQ] = useState("");
  const official = GEN_PRESETS["风格"] ?? [];
  const mine = byNames("风格", Array.from(new Set([...favNames, ...myNames])));
  const recent = byNames("风格", recentNames);
  const source = tab === "mine" ? mine : tab === "recent" ? recent : official;
  const list = source.filter((it) => matchQ(it, q));
  const startIdx = Math.max(0, list.findIndex((it) => it.name === current));
  const [idx, setIdx] = useState(startIdx);
  const safeIdx = list.length ? Math.min(idx, list.length - 1) : 0;
  const cur = list[safeIdx];
  const prev = list.length ? list[(safeIdx - 1 + list.length) % list.length] : undefined;
  const next = list.length ? list[(safeIdx + 1) % list.length] : undefined;
  const [picked, setPicked] = useState(current ?? (GEN_PRESETS["风格"]?.[0]?.name ?? ""));
  const pickedItem = [...official, ...mine, ...recent].find((it) => it.name === picked);
  const move = (d: number) => {
    if (!list.length) return;
    const nextIdx = (safeIdx + d + list.length) % list.length;
    setIdx(nextIdx);
    const item = list[nextIdx];
    if (item) setPicked(item.name);
  };
  const touchX = useRef<number | null>(null);
  const fav = cur ? favNames.includes(cur.name) : false;

  return (
    <Shell label="选择风格" searchLabel="搜索风格" q={q} setQ={(v) => { setQ(v); setIdx(0); }}
      tabs={[{ key: "mine", text: "我的风格" }, { key: "official", text: "影视风格" }, { key: "recent", text: "最近使用" }]}
      tab={tab} setTab={(k) => { setTab(k); setIdx(0); }} onClose={onClose}
      footer={<>
        <span className="flex min-w-0 items-center gap-2">
          {refThumb
            ? <img src={refThumb} alt="当前参考图" className="h-10 w-16 shrink-0 rounded-lg object-cover ring-1 ring-white/25" />
            : <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-white/20 text-[10px] text-[#8a8a94]">无参考图</span>}
          <span className="max-w-[180px] truncate text-[11px] leading-4 text-[#9c9ca6]">当前参考{refLabel ? `：${refLabel}` : ""}</span>
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {current && <button className={clearBtn} aria-label="清除风格" onClick={onClear}>清除风格</button>}
          <button className={cancelBtn} aria-label="取消选择风格" onClick={onClose}>取消</button>
          <button className={okBtn} aria-label="确定风格" disabled={!picked && !current}
            onClick={() => { if (pickedItem) onConfirm(pickedItem); else if (!picked && current) onClear(); }}>确定</button>
        </span>
      </>}>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {list.length === 0 ? (
          <div className="py-16 text-center text-[13px] leading-6 text-[#9c9ca6]">
            {q ? <>没有匹配的风格，换个关键词试试。</>
              : tab === "mine" ? <>还没有收藏的风格。<br />在「影视风格」里点星标收藏，就会收进这里。</>
              : <>还没有最近使用的风格。<br />选一次风格确定后，下次在这里一键复用。</>}
          </div>
        ) : cur && (
          <>
            <div className="relative mx-auto flex max-w-[860px] items-center justify-center py-2"
              onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
              onTouchEnd={(e) => {
                const x = e.changedTouches[0]?.clientX;
                if (touchX.current !== null && x !== undefined && Math.abs(x - touchX.current) > 42) move(x < touchX.current ? 1 : -1);
                touchX.current = null;
              }}>
              {prev && list.length > 1 && (
                <button aria-label={`上一个风格 ${prev.name}`} onClick={() => move(-1)}
                  className="absolute left-0 top-1/2 z-0 hidden aspect-[16/10] w-[30%] -translate-y-1/2 overflow-hidden rounded-[28px] opacity-45 transition-opacity hover:opacity-75 sm:block"
                  style={{ background: prev.bg }}>
                  {prev.img && <img src={prev.img} alt="" className="h-full w-full object-cover" draggable={false} />}
                </button>
              )}
              {next && list.length > 1 && (
                <button aria-label={`下一个风格 ${next.name}`} onClick={() => move(1)}
                  className="absolute right-0 top-1/2 z-0 hidden aspect-[16/10] w-[30%] -translate-y-1/2 overflow-hidden rounded-[28px] opacity-45 transition-opacity hover:opacity-75 sm:block"
                  style={{ background: next.bg }}>
                  {next.img && <img src={next.img} alt="" className="h-full w-full object-cover" draggable={false} />}
                </button>
              )}
              <button key={cur.name} aria-label={`${picked === cur.name ? "取消选择" : "选择"}风格 ${cur.name}`} aria-pressed={picked === cur.name}
                title={picked === cur.name ? "已选，再点一次取消" : "点选这个风格"}
                className={`relative z-10 block aspect-[16/10] w-[min(560px,86vw)] overflow-hidden rounded-[36px] shadow-[0_24px_60px_rgba(0,0,0,0.6)] transition-all ${picked === cur.name ? "ring-2 ring-white" : "opacity-80 ring-1 ring-white/25 hover:opacity-100"}`}
                style={{ background: cur.bg }}
                onClick={() => setPicked(picked === cur.name ? "" : cur.name)}>
                {cur.img
                  ? <img src={cur.img} alt={`${cur.name}风格预览`} className="h-full w-full object-cover" draggable={false} />
                  : <span className="flex h-full items-center justify-center text-[15px] text-white/80">{cur.name}</span>}
                <span className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                <span className={`absolute right-3 top-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur ${picked === cur.name ? "bg-white text-[#111113]" : "bg-black/50 text-white/90"}`}>
                  {picked === cur.name ? <><Check className="h-3 w-3" strokeWidth={3} />已选，再点取消</> : "未选中，点卡片选择"}
                </span>
              </button>
              <button aria-label="向左切换风格" onClick={() => move(-1)}
                className="absolute left-1 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-transform hover:scale-110 sm:left-[9%]">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button aria-label="向右切换风格" onClick={() => move(1)}
                className="absolute right-1 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-transform hover:scale-110 sm:right-[9%]">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="text-[16px] font-medium text-white">{cur.name}</span>
              <button aria-label={fav ? `取消收藏风格 ${cur.name}` : `收藏风格 ${cur.name}`} aria-pressed={fav}
                title={fav ? "已收藏到我的风格" : "收藏到我的风格"} onClick={() => onToggleFav(cur.name)}
                className="flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110">
                <Star className={`h-4.5 w-4.5 ${fav ? "fill-amber-300 text-amber-300" : "text-[#9c9ca6]"}`} />
              </button>
              <span className="mono text-[11px] text-[#8a8a94]">{safeIdx + 1}/{list.length}</span>
            </div>
            <p className="mx-auto mt-1 max-w-[560px] text-center text-[12px] leading-5 text-[#9c9ca6]" role="status">
              {cur.desc}。{picked
                ? `已选「${picked}」，确定后写入提示词；再点卡片取消选择，点「取消」不改动。`
                : current
                  ? `已取消选择，点「确定」清除已写入的风格「${current}」并删提示词风格词，点「取消」保持不变。`
                  : "未选择风格，点卡片选择。"}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {list.map((it, i) => (
                <button key={it.name} aria-label={`${picked === it.name && i === safeIdx ? "取消选择" : "预览并选择"}风格 ${it.name}`}
                  aria-pressed={picked === it.name}
                  onClick={() => {
                    if (picked === it.name && i === safeIdx) setPicked("");
                    else { setIdx(i); setPicked(it.name); }
                  }}
                  className={`relative h-9 w-14 overflow-hidden rounded-lg transition-all ${picked === it.name ? "ring-2 ring-white" : i === safeIdx ? "opacity-90 ring-1 ring-white/50" : "opacity-55 ring-1 ring-white/15 hover:opacity-100"}`}
                  style={{ background: it.bg }}>
                  {it.img && <img src={it.img} alt="" className="h-full w-full object-cover" draggable={false} />}
                  {picked === it.name && (
                    <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[#111113]">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}

/* ================= 配色框（网格 + 底部色板条 + 创建配色） ================= */
export interface CustomPalette { name: string; colors: string[] }

export function PaletteModal({ current, savedNames, custom, onClose, onConfirm, onClear, onToggleSave, onCreate, onDeleteCustom }: {
  current?: string; savedNames: string[]; custom: CustomPalette[];
  onClose: () => void; onConfirm: (item: PresetItem) => void; onClear: () => void;
  onToggleSave: (name: string) => void;
  onCreate: (name: string, colors: string[]) => void;
  onDeleteCustom: (name: string) => void;
}) {
  const [tab, setTab] = useState("official");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(current ?? "");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColors, setNewColors] = useState(["#0f2e33", "#14606b", "#2a9d8f", "#e76f51", "#f4a261"]);
  const [createError, setCreateError] = useState("");

  const official = GEN_PRESETS["配色"] ?? [];
  const mine: PresetItem[] = [
    ...custom.map((c) => ({
      name: c.name, desc: `我的配色，${c.colors.join(" ")}`, colors: c.colors,
      bg: `linear-gradient(120deg, ${c.colors.join(", ")})`,
    })),
    ...byNames("配色", savedNames),
  ];
  const list = (tab === "mine" ? mine : official).filter((it) => matchQ(it, q));
  const selectedItem = [...official, ...mine].find((it) => it.name === selected);

  const saveNew = () => {
    const name = newName.trim();
    if (!name) { setCreateError("先给配色起个名字"); return; }
    if ([...official, ...mine].some((it) => it.name === name)) { setCreateError("已经有同名配色，换个名字"); return; }
    onCreate(name, newColors);
    setCreating(false); setNewName(""); setCreateError("");
    setTab("mine"); setSelected(name);
  };

  return (
    <Shell label="选择配色" searchLabel="搜索配色" q={q} setQ={setQ}
      tabs={[{ key: "mine", text: "我的配色" }, { key: "official", text: "官方配色" }]}
      tab={tab} setTab={setTab} onClose={onClose}
      headerExtra={(
        <button aria-label="创建配色" aria-expanded={creating} onClick={() => setCreating((v) => !v)}
          className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-2 text-[13px] font-medium text-[#111113] transition-transform hover:scale-[1.03]">
          <Plus className="h-3.5 w-3.5" />创建配色
        </button>
      )}
      footer={<>
        {selectedItem
          ? <span className="flex min-w-0 flex-1 items-center gap-2 text-[12px] text-[#9c9ca6]">
              <span className="flex shrink-0 overflow-hidden rounded-md ring-1 ring-white/20">
                {(selectedItem.colors ?? []).map((c) => <span key={c} className="h-4 w-5" style={{ background: c }} />)}
              </span>
              <span className="truncate">已选：{selectedItem.name} · {(selectedItem.colors ?? []).join(" ")}，再点一次卡片取消</span>
            </span>
          : <span className="min-w-0 flex-1 truncate text-[12px] text-[#8a8a94]">{current
              ? `已取消选择，点「确定」清除已写入的配色「${current}」，点「取消」保持不变`
              : "点一张配色卡选择，确定后配色词与色值一起写进提示词"}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {current && <button className={clearBtn} aria-label="清除配色" onClick={onClear}>清除配色</button>}
          <button className={cancelBtn} aria-label="取消选择配色" onClick={onClose}>取消</button>
          <button className={okBtn} aria-label="确定配色" disabled={!selectedItem && !current}
            onClick={() => { if (selectedItem) onConfirm(selectedItem); else if (current) onClear(); }}>确定</button>
        </span>
      </>}>
      {creating && (
        <div className="mx-5 mt-3 rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="新配色名称" className="min-w-[160px] flex-1 rounded-full bg-white/[0.06] px-3.5 py-2 text-[13px] text-white placeholder:text-[#6f6f79]"
              placeholder="配色名称，如：我的武侠青绿" value={newName} maxLength={24}
              onChange={(e) => { setNewName(e.target.value); setCreateError(""); }} />
            <button className={okBtn} aria-label="保存新配色到我的配色" onClick={saveNew}>保存到我的配色</button>
            <button className={btn} aria-label="取消创建配色" onClick={() => setCreating(false)}>取消</button>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-2 max-md:grid-cols-3">
            {newColors.map((c, i) => (
              <label key={i} className="block">
                <span className="relative block h-12 cursor-pointer overflow-hidden rounded-xl ring-1 ring-white/20" style={{ background: c }}>
                  <input type="color" aria-label={`选择第${i + 1}个颜色`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    value={c} onChange={(e) => setNewColors(newColors.map((x, j) => (j === i ? e.target.value : x)))} />
                </span>
                <span className="mono mt-1 block text-center text-[11px] uppercase text-[#c9c9d1]">{c}</span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full ring-1 ring-white/15">
            {newColors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
          </div>
          {createError && <p role="alert" className="mt-2 text-[12px] text-rose-300">{createError}</p>}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {list.length === 0 && (
          <div className="py-14 text-center text-[13px] leading-6 text-[#9c9ca6]">
            {q ? <>没有匹配的配色，换个关键词试试。</>
              : <>还没有我的配色。<br />点右上「+ 创建配色」自选 5 色，或在官方配色卡上点星标收藏。</>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
          {list.map((it) => {
            const active = selected === it.name;
            const saved = savedNames.includes(it.name);
            const isCustom = custom.some((c) => c.name === it.name);
            return (
              <div key={it.name}>
                <button aria-label={`${active ? "取消选择" : "选择"}配色 ${it.name}`} aria-pressed={active} title={active ? "已选，再点一次取消" : it.desc}
                  className={`relative block aspect-[16/10] w-full overflow-hidden rounded-[14px] text-left transition-all ${active ? "ring-2 ring-white ring-offset-2 ring-offset-[#1b1b1e]" : "ring-1 ring-white/10 hover:ring-white/40"}`}
                  style={{ background: it.bg }} onClick={() => setSelected(active ? "" : it.name)}>
                  {it.img && <img src={it.img} alt={`${it.name}预览`} className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
                  <span className="absolute inset-x-0 bottom-0 flex h-[13px]">
                    {(it.colors ?? []).map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
                  </span>
                  {active && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#111113]">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
                <div className="mt-1.5 flex items-center gap-1">
                  <span className={`min-w-0 flex-1 truncate text-[13px] ${active ? "font-medium text-white" : "text-[#d6d6dc]"}`}>{it.name}</span>
                  {tab === "official" && (
                    <button aria-label={saved ? `取消收藏配色 ${it.name}` : `收藏配色 ${it.name} 到我的配色`} aria-pressed={saved}
                      onClick={() => onToggleSave(it.name)} className="shrink-0 transition-transform hover:scale-110">
                      <Star className={`h-3.5 w-3.5 ${saved ? "fill-amber-300 text-amber-300" : "text-[#8a8a94]"}`} />
                    </button>
                  )}
                  {tab === "mine" && isCustom && (
                    <button className="shrink-0 text-[11px] text-rose-300 hover:underline" aria-label={`删除我的配色 ${it.name}`}
                      onClick={() => { onDeleteCustom(it.name); if (selected === it.name) setSelected(""); }}>删除</button>
                  )}
                  {tab === "mine" && !isCustom && (
                    <button className="shrink-0 text-[11px] text-rose-300 hover:underline" aria-label={`取消收藏配色 ${it.name}`}
                      onClick={() => onToggleSave(it.name)}>取消收藏</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

/* ================= 构图 / 节奏框（真实预览卡 + 辅助线/节奏条） ================= */
export function GridPresetModal({ group, current, myNames, onClose, onConfirm, onClear, onSaveMine, onDeleteMine }: {
  group: string; current?: string; myNames: string[];
  onClose: () => void; onConfirm: (item: PresetItem) => void; onClear: () => void;
  onSaveMine: (name: string) => void; onDeleteMine: (name: string) => void;
}) {
  const [tab, setTab] = useState("official");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(current ?? "");
  const official = (GEN_PRESETS[group] ?? []).filter((it) => matchQ(it, q));
  const mine = byNames(group, myNames).filter((it) => matchQ(it, q));
  const list = tab === "official" ? official : mine;
  const selectedItem = [...(GEN_PRESETS[group] ?? []), ...mine].find((it) => it.name === selected);
  const isRhythm = group === "节奏";

  return (
    <Shell label={`选择${group}`} searchLabel={`搜索${group}`} q={q} setQ={setQ}
      tabs={[{ key: "mine", text: `我的${group}` }, { key: "official", text: `官方${group}` }]}
      tab={tab} setTab={setTab} onClose={onClose}
      footer={<>
        {selectedItem && tab === "official" && !myNames.includes(selectedItem.name) && (
          <button className={btn} aria-label={`保存为我的${group}`} onClick={() => onSaveMine(selectedItem.name)}>
            保存为我的{group}
          </button>
        )}
        {selectedItem
          ? <span className="min-w-0 flex-1 truncate text-[12px] text-[#9c9ca6]">已选：{selectedItem.name} · {selectedItem.pace ?? selectedItem.desc}，再点一次卡片取消</span>
          : <span className="min-w-0 flex-1 truncate text-[12px] text-[#8a8a94]">{current
              ? `已取消选择，点「确定」清除已写入的${group}「${current}」，点「取消」保持不变`
              : `点一张卡选择${group}，确定后写入提示词`}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {current && <button className={clearBtn} aria-label={`清除${group}`} onClick={onClear}>清除{group}</button>}
          <button className={cancelBtn} aria-label={`取消选择${group}`} onClick={onClose}>取消</button>
          <button className={okBtn} aria-label={`确定${group}`} disabled={!selectedItem && !current}
            onClick={() => { if (selectedItem) onConfirm(selectedItem); else if (current) onClear(); }}>确定</button>
        </span>
      </>}>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {list.length === 0 && (
          <div className="py-14 text-center text-[13px] leading-6 text-[#9c9ca6]">
            {tab === "mine"
              ? <>还没有保存的{group}偏好。<br />在官方{group}里选一个，点下方「保存为我的{group}」即可收藏。</>
              : <>没有匹配的{group}，换个关键词试试。</>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
          {list.map((it) => {
            const active = selected === it.name;
            const maxBar = Math.max(...(it.bars ?? [1]));
            return (
              <div key={it.name}>
                <button aria-label={`${active ? "取消选择" : "选择"}${group} ${it.name}`} aria-pressed={active} title={active ? "已选，再点一次取消" : it.desc}
                  className={`relative block aspect-[16/10] w-full overflow-hidden rounded-[14px] text-left transition-all ${active ? "ring-2 ring-white ring-offset-2 ring-offset-[#1b1b1e]" : "ring-1 ring-white/10 hover:ring-white/40"}`}
                  style={{ background: it.bg }} onClick={() => setSelected(active ? "" : it.name)}>
                  {it.img && <img src={it.img} alt={`${it.name}预览`} className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                  <GuideOverlay guide={it.guide} />
                  {isRhythm && it.bars && (
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-2 pt-5">
                      <span className="flex h-8 items-end gap-[3px]" aria-hidden>
                        {it.bars.map((b, i) => (
                          <span key={i} className="w-[7px] rounded-sm bg-white/90"
                            style={{ height: `${Math.max(14, (b / maxBar) * 100)}%` }} />
                        ))}
                      </span>
                      <span className="text-right text-[10px] leading-3.5 text-white/90">{it.pace}</span>
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#111113]">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
                <div className="mt-1.5 flex items-center gap-1">
                  <span className={`min-w-0 flex-1 truncate text-[13px] ${active ? "font-medium text-white" : "text-[#d6d6dc]"}`}>{it.name}</span>
                  {tab === "mine" && (
                    <button className="shrink-0 text-[11px] text-rose-300 hover:underline" aria-label={`删除我的${group} ${it.name}`}
                      onClick={() => onDeleteMine(it.name)}>删除</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

/* ================= 相机设置框（照截图 + 每调一个参数真实反馈） ================= */
const NOISE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

function WheelColumn({ label, options, index, icon, onPick }: {
  label: string; options: string[]; index: number;
  icon: React.ReactNode; onPick: (i: number) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [index]);
  const step = (d: number) => onPick((index + d + options.length) % options.length);
  return (
    <div className="flex min-w-0 flex-col items-center">
      <button aria-label={`${label}上一个选项`} onClick={() => step(-1)}
        className="flex h-6 w-10 items-center justify-center rounded-full bg-white/[0.06] text-[#c9c9d1] transition-all hover:bg-white/[0.14] hover:text-white">
        <ChevronUp className="h-4 w-4" />
      </button>
      <div className="relative mt-1.5 w-full max-w-[220px]">
        <span className="pointer-events-none absolute inset-x-1 top-1/2 z-10 h-9 -translate-y-1/2 rounded-full border border-white/40 bg-white/[0.06]" />
        <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-[#1b1b1e] to-transparent" />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-[#1b1b1e] to-transparent" />
        <div ref={listRef} role="listbox" aria-label={`${label}选项滚轮`}
          className="h-[132px] snap-y snap-mandatory overflow-y-auto rounded-[26px] border border-white/15 bg-white/[0.03] px-1 py-[46px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onWheel={(e) => { e.stopPropagation(); }}>
          {options.map((opt, i) => (
            <button key={opt} role="option" aria-selected={i === index} aria-label={`${label}：${opt}`}
              onClick={() => onPick(i)}
              className={`flex h-10 w-full snap-center items-center justify-center gap-1.5 rounded-full px-2 text-center transition-all ${i === index ? "text-[13px] font-semibold text-white" : "text-[12px] text-[#8a8a94] hover:text-white"}`}>
              {i === index && <span className="shrink-0 text-white/90">{icon}</span>}
              <span className="truncate">{opt}</span>
            </button>
          ))}
        </div>
      </div>
      <button aria-label={`${label}下一个选项`} onClick={() => step(1)}
        className="mt-1.5 flex h-6 w-10 items-center justify-center rounded-full bg-white/[0.06] text-[#c9c9d1] transition-all hover:bg-white/[0.14] hover:text-white">
        <ChevronDown className="h-4 w-4" />
      </button>
      <span className="mt-1.5 text-[13px] text-white">{label}</span>
      <span className="mono text-[10px] text-[#8a8a94]">{index + 1}/{options.length} · 滚轮/点选</span>
    </div>
  );
}

export function CameraModal({ ratio, previewImg, previewLabel, initial, hasCurrent, onClose, onConfirm, onClear }: {
  ratio: string; previewImg?: string; previewLabel?: string; initial: CameraSelection; hasCurrent?: boolean;
  onClose: () => void; onConfirm: (sel: CameraSelection) => void; onClear: () => void;
}) {
  const idxOf = (list: string[], v: string, fallback: number) => {
    const i = list.indexOf(v);
    return i >= 0 ? i : fallback;
  };
  const [bodyIdx, setBodyIdx] = useState(() => idxOf(CAMERA_BODIES.map((c) => c.name), initial.body, 0));
  const [lensIdx, setLensIdx] = useState(() => idxOf(LENSES.map((l) => l.name), initial.lens, 0));
  const [focalIdx, setFocalIdx] = useState(() => idxOf(FOCALS, initial.focal, 0));
  const [apIdx, setApIdx] = useState(() => idxOf(APERTURES, initial.aperture, 0));

  const body = CAMERA_BODIES[bodyIdx] ?? CAMERA_BODIES[0]!;
  const lens = LENSES[lensIdx] ?? LENSES[0]!;
  const focal = FOCALS[focalIdx] ?? "Auto";
  const aperture = APERTURES[apIdx] ?? "Auto";
  const scale = FOCAL_SCALE[focal] ?? 1.22;
  const ap = APERTURE_BLUR[aperture] ?? APERTURE_BLUR.Auto!;
  const img = previewImg || PRESET_IMG.cameraPreview;
  const baseFilter = `${body.filter} ${lens.filter}`;
  const reset = () => { setBodyIdx(0); setLensIdx(0); setFocalIdx(0); setApIdx(0); };

  const feedback = useMemo(() => [
    `${body.name}：${body.desc.split("，").slice(1).join("，")}`,
    `${lens.name}：${lens.desc.split("，").slice(1).join("，")}`,
    `焦距 ${focal}：${FOCAL_FEEL[focal] ?? ""}`,
    `光圈 ${aperture}：${ap.feel}`,
  ].join(" · "), [body, lens, focal, aperture, ap]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-label="相机设置"
        className="flex max-h-[94dvh] w-full max-w-[1060px] flex-col overflow-y-auto rounded-[22px] border border-white/12 bg-[#1b1b1e] shadow-[0_30px_90px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center px-5 pt-4">
          <span className="text-[15px] font-semibold text-white">相机设置</span>
          <span className="ml-auto flex items-center gap-1">
            <button aria-label="全部重置相机设置" onClick={reset}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] text-[#d6d6dc] transition-colors hover:bg-white/10 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" />全部重置
            </button>
            <button className="flex h-8 w-8 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
              aria-label="关闭相机设置" onClick={onClose}><X className="h-4 w-4" /></button>
          </span>
        </div>

        {/* 中央大预览：调任何参数立刻真实反馈 */}
        <div className="px-5 pt-3">
          <div className="relative mx-auto aspect-video w-full max-w-[640px] overflow-hidden rounded-[30px] bg-black ring-1 ring-white/20">
            <div className="absolute inset-0 transition-transform duration-500 ease-out"
              style={{ transform: `scale(${scale})`, transformOrigin: "50% 42%" }}>
              <img src={img} alt="" draggable={false}
                className="absolute inset-0 h-full w-full scale-110 object-cover transition-[filter] duration-500"
                style={{ filter: `${baseFilter} blur(${ap.blur}px)` }} />
              <img src={img} alt={`相机预览：${previewLabel ?? "内置预览画面"}`} draggable={false}
                className="absolute inset-0 h-full w-full object-cover transition-[filter] duration-500"
                style={{
                  filter: baseFilter,
                  WebkitMaskImage: `radial-gradient(ellipse ${ap.sharp}% ${ap.sharp + 14}% at 50% 42%, black 55%, transparent 98%)`,
                  maskImage: `radial-gradient(ellipse ${ap.sharp}% ${ap.sharp + 14}% at 50% 42%, black 55%, transparent 98%)`,
                }} />
              <span className="pointer-events-none absolute inset-0 mix-blend-overlay transition-opacity duration-500"
                style={{ backgroundImage: `url("${NOISE}")`, opacity: body.grain }} />
              <span className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                style={{ background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${lens.vignette}) 100%)` }} />
              {lens.anamorphic && (
                <>
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-[8%] bg-black" />
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[8%] bg-black" />
                  <span className="pointer-events-none absolute left-0 right-0 top-[38%] h-[3px] bg-gradient-to-r from-transparent via-cyan-200/70 to-transparent blur-[2px]" />
                </>
              )}
            </div>
            <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] text-white/90 backdrop-blur">
              {previewLabel ? `预览：${previewLabel}` : "预览：内置画面"} · 调参数即时反馈
            </span>
            <div className="mono absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-black/40 px-4 py-1.5 text-[11px] text-white backdrop-blur-md max-md:gap-2 max-md:px-3 max-md:text-[10px]"
              role="status" aria-label="相机参数条">
              <span>{ratio}</span>
              <span>{focal}</span>
              <span>{aperture}</span>
              <span>ISO Auto</span><span>{body.name}</span><span className="max-md:hidden">{lens.name}</span>
              <span>WB {body.wb}</span>
              <span>BAT 100%</span>
            </div>
          </div>
          <p className="mx-auto mt-2.5 max-w-[760px] text-center text-[12px] leading-5 text-[#9c9ca6]" role="status">{feedback}</p>
        </div>

        {/* 四列滚轮：相机/镜头/焦距/光圈全选项 */}
        <div className="grid grid-cols-4 gap-2 px-5 pb-2 pt-3 max-md:gap-1">
          <WheelColumn label="相机" options={CAMERA_BODIES.map((c) => c.name)} index={bodyIdx}
            icon={<Camera className="h-4 w-4" strokeWidth={1.5} />} onPick={(i) => setBodyIdx(i === bodyIdx ? 0 : i)} />
          <WheelColumn label="镜头" options={LENSES.map((l) => l.name)} index={lensIdx}
            icon={<CircleDot className="h-4 w-4" strokeWidth={1.5} />} onPick={(i) => setLensIdx(i === lensIdx ? 0 : i)} />
          <WheelColumn label="焦距" options={FOCALS} index={focalIdx}
            icon={<Focus className="h-4 w-4" strokeWidth={1.5} />} onPick={(i) => setFocalIdx(i === focalIdx ? 0 : i)} />
          <WheelColumn label="光圈" options={APERTURES} index={apIdx}
            icon={<Aperture className="h-4 w-4" strokeWidth={1.5} />} onPick={(i) => setApIdx(i === apIdx ? 0 : i)} />
        </div>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 bg-[#1b1b1e]/95 px-5 pb-5 pt-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.45)] backdrop-blur">
          <span className="min-w-0 flex-1 text-[12px] leading-5 text-[#9c9ca6]" role="status">
            确认后写入提示词与节点参数：{body.name} · {lens.name} · {focal} · {aperture}。再点已选参数回到 Auto；点「取消」不写入{hasCurrent ? "；「清除相机」摘掉已写入的相机设置" : ""}。
          </span>
          {hasCurrent && <button className={clearBtn} aria-label="清除相机" onClick={onClear}>清除相机</button>}
          <button className={cancelBtn} aria-label="取消相机设置" onClick={onClose}>取消</button>
          <button className={okBtn} aria-label="确认相机设置"
            onClick={() => onConfirm({ body: body.name, lens: lens.name, focal, aperture })}>
            确认
          </button>
        </div>
      </div>
    </div>
  );
}
