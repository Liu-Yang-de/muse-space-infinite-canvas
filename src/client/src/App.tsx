import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent as RCE, type PointerEvent as RPE, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { GEN_PRESETS, CAMERA_BODIES, LENSES, APERTURE_BLUR, type CameraSelection, type PresetItem } from "./presetData";
import { CameraModal, GridPresetModal, GuideOverlay, PaletteModal, StyleModal } from "./presetModals";
import { PRESET_IMG } from "./presetAssets";
import {
  MOVEMENTS_23, EFFECT_PROMPTS, ROLE_LIBRARY, ROLE_GENDERS, ROLE_AGES, ROLE_CULTURES,
  FEATURE_GROUPS, ALL_FEATURES, SHORTCUT_GROUPS, TUTORIALS, ADD_NODE_MENU, REF_MODES,
  type FeatureItem,
} from "./libtvData";
import {
  claimTitle, isHardBareTitle, isHashLikeTitle, isPlaceholderTitle, meaningfulName, mentionedNodeIds,
  mentionTokenOfTitle, normalizePurpose, numberedTitle, repairNodeTitles, rewriteMentionsForRename,
  stripMentionTokens, subjectNameOf, takenKeysOf, titleKey, uniqueTitle, TYPE_SHORT,
} from "./naming";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  Sparkles, FolderOpen, Wand2, Plus, CircleHelp,
  Undo2, Redo2, Minus, Maximize, Download, History, Paperclip, ArrowUp,
  Play, Image as ImageIcon, Video, Music, FileText, User, Mountain, Package, Palette,
  Captions, Scissors, Share, Lock, X, Copy, Trash2, Check, ChevronDown, Film, Mic,
  PenLine, SlidersHorizontal, LoaderCircle, Hand, MousePointer2,
  AlignStartVertical, AlignEndVertical, AlignStartHorizontal, AlignEndHorizontal,
  ListTree, Store, LayoutDashboard, Clapperboard as DirectorIcon, Keyboard, Volume2, VolumeX,
  Maximize2, Settings2, Bookmark, AtSign, SquareDashedMousePointer, LibraryBig, Search, ChevronRight,
  Camera, ChevronUp, ChevronLeft, Zap, RotateCcw, Pause, Images
} from "lucide-react";

const FIELDS = actionFields<typeof Actions>();

/* ================= 类型 ================= */
type NodeType = "script" | "character" | "scene" | "item" | "style" | "image" | "video" | "audio" | "subtitle" | "edit" | "export" | "director";
type Status = "草稿" | "待生成" | "已完成";
interface CNode {
  id: string; type: NodeType; title: string; x: number; y: number;
  locked: boolean; group: string; content: string; prompt: string; negative: string;
  model: string; ratio: string; duration: string; resolution: string; speed: string;
  shotSize: string; camera: string; movement: string; focal: string; aperture: string;
  lighting: string; colorTemp: string; style: string; firstFrame: string; lastFrame: string;
  refUrl: string; dialogue: string; order: number; status: Status; note: string;
  count?: string; sound?: boolean; refMode?: string; transition?: string; presets?: Record<string, string>;
  /** 时长被手动改过：以手动为准，不再按提示词时间轴自动识别 */
  durationManual?: boolean;
  videoUrl?: string; genError?: string; camBody?: string; lens?: string;
  w?: number; h?: number; rating?: number; tags?: string[]; fav?: boolean;
  rotate?: number; flipX?: boolean; annotations?: string[];
  history?: {
    at: number; label: string; url?: string; prompt?: string; seed?: number; variation?: string;
    /** 生成完回看当时文本：任务 id + 负面词/台词/补充要求/参数/参考清单 */
    jobId?: string; negative?: string; dialogue?: string; instruction?: string;
    paramsSummary?: string; refsLabel?: string;
  }[];
  /** 真换图：变化强度（微调/明显变化/大变）、每张参考图的锁定强度与停用清单 */
  variation?: string; refLocks?: Record<string, string>; disabledRefs?: string[];
  /** 最近一次已回填到本节点的生成任务 id：删图/恢复旧版后刷新不被旧任务贴回 */
  lastAppliedJobId?: string;
  /** 已处理过的生成任务 id 清单：一次生成多张时每张都要回填版本历史，
   *  不能只认最新一张；处理过的（含失败的）刷新后不再重复贴回/报错 */
  appliedJobIds?: string[];
  /** 当前卡面来自哪一批的第几张：同批第 2 张先完成时，第 1 张后完成
   *  只进版本历史，不把卡面换回去 */
  lastGenBatchId?: string; lastGenBatchIndex?: number;
  trimStart?: number; trimEnd?: number; filmGuide?: boolean;
}
/** 生成任务（LibTV 式队列）：点「Muse生成」→ 排队/生成中 → 成品回填节点 */
interface GenJob {
  id: string; projectId: string; nodeId: string; kind: "video" | "image";
  status: "queued" | "generating" | "done" | "failed";
  stage: string; resultUrl: string; error: string; createdAt: string; updatedAt: string;
  prompt: string; seed: number; variation: string;
  /** 同批多张位置：面板选 2个/4个 时每张独立任务，明示第几张/共几张 */
  batchId: string; batchIndex: number; batchTotal: number;
  refsUsed: { title: string; nodeId: string; source: string; lock: string; url: string; bytes: number; category: string; lockLevel: string }[];
  /** 当时给它的全部文本（旧任务 recordComplete=false，如实标注无记录） */
  negative: string; dialogue: string; instruction: string; contextUsed: string;
  paramsSummary: string; recordComplete: boolean;
  /** 每张参考图的传入结果（标题/字节/传入路径/是否真传进生成工具），旧任务为空 */
  refReport: string;
  textRefsUsed: { title: string; source: string; lock: string }[];
}
/** 每类参考图锁什么（发给模型时写清对应关系） */
const refLockOf = (n: CNode): string =>
  n.type === "character" ? "人物脸、发型、服装妆造与体型"
  : n.type === "scene" ? "场景空间、光线方向与氛围"
  : n.type === "style" ? "画风、色彩与质感"
  : n.type === "item" ? "物品外观与材质"
  : "主体形象、服装、动作与画风";
/* ================= 真换图：种子 + 变化强度 + 参考锁定 ================= */
const VARIATIONS = [
  { name: "微调", desc: "保留构图姿态，小幅改表情/光影/细节" },
  { name: "明显变化", desc: "换机位/姿态/构图，一眼看出不同" },
  { name: "大变", desc: "重新构思画面，只保留强锁维度" },
] as const;
const LOCK_LEVELS = ["强锁", "弱锁", "停用"] as const;
const newSeed = () => Math.floor(Math.random() * 900_000_000) + 100_000_000;
const variationOf = (n: CNode) => (VARIATIONS.some((v) => v.name === n.variation) ? n.variation! : "明显变化");
const lockLevelOf = (n: CNode, key: string) =>
  (n.disabledRefs ?? []).includes(key) ? "停用" : n.refLocks?.[key] === "弱锁" ? "弱锁" : "强锁";
/** 提示词助手常用模板：点选后填进大白话框，改掉【】里的空再扩写 */
const PROMPT_TEMPLATES = [
  { name: "人物特写", text: "【人物，如：女主侠女】的脸部特写，【表情，如：眼神坚定看向镜头】，【光线，如：左侧窗光】，背景虚化" },
  { name: "全身定妆", text: "【人物】全身定妆图，【服装】完整露出，纯色影棚背景，柔和侧光，站姿自然" },
  { name: "三视图", text: "【人物】角色设定三视图，正面、侧面、背面并排，同一服装妆造，纯色背景" },
  { name: "多角度", text: "【人物/场景】换一个角度看：【角度，如：左后方45度俯拍】，形象服装和场景不变" },
  { name: "场景空镜", text: "【场景，如：竹林深处】空镜，没有人物，【时间天气，如：清晨薄雾】，空间纵深明确" },
  { name: "打斗动作", text: "【人物A】和【人物B】在【场景】打斗，【关键动作，如：腾空拔剑下劈】，衣袂飞扬，动感强烈" },
];
/** 提示词助手选图：每张图标注锁什么，助手真看图后只取该维度结合文本扩写 */
const ASSISTANT_LOCKS = ["全图", "五官", "皮肤质感", "发型", "服装", "光影", "构图", "场景", "色调风格"] as const;
interface AssistantImage { key: string; title: string; source: string; lock: string; refUrl: string }
/** 提示词助手全部内容：点画布别处/选节点/拖画布都不关闭，收起后靠右侧常驻入口找回，
    内容还存 localStorage，刷新后以收起状态恢复，不会再找不到了 */
interface AssistantState {
  nodeId: string; nodeTitle: string; idea: string; detail: "简洁" | "详细"; busy: boolean; error: string;
  images: AssistantImage[];
  result: null | { prompt: string; negative: string; sections: { name: string; text: string }[]; tips: string; missing: string;
    imagesUsed: { title: string; source: string; lock: string; bytes: number; mimeType: string }[] };
  draftPrompt: string; draftNegative: string;
}
const ASSISTANT_CONTENT_KEY = "wu-xian-hua-bu:assistant-content";
function loadAssistantContent(): AssistantState | null {
  try {
    const raw = localStorage.getItem(ASSISTANT_CONTENT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<AssistantState>;
    if (!v || typeof v.nodeId !== "string" || !v.nodeId) return null;
    const str = (x: unknown) => (typeof x === "string" ? x : "");
    const images = Array.isArray(v.images)
      ? v.images.filter((im): im is AssistantImage => !!im && typeof im.key === "string" && typeof im.refUrl === "string" && !!im.refUrl)
        .map((im) => ({ key: im.key, title: str(im.title) || "参考图", source: str(im.source), lock: str(im.lock) || "全图", refUrl: im.refUrl }))
        .slice(0, 4)
      : [];
    const r = v.result;
    const result = r && typeof r.prompt === "string" ? {
      prompt: r.prompt, negative: str(r.negative),
      sections: Array.isArray(r.sections) ? r.sections.filter((s) => s && typeof s.name === "string").map((s) => ({ name: s.name, text: str(s.text) })) : [],
      tips: str(r.tips), missing: str(r.missing),
      imagesUsed: Array.isArray(r.imagesUsed) ? r.imagesUsed.filter((u) => u && typeof u.title === "string") : [],
    } : null;
    return {
      nodeId: v.nodeId, nodeTitle: str(v.nodeTitle), idea: str(v.idea),
      detail: v.detail === "简洁" ? "简洁" : "详细", busy: false, error: "",
      images, result, draftPrompt: str(v.draftPrompt), draftNegative: str(v.draftNegative),
    };
  } catch { return null; }
}
function saveAssistantContent(a: AssistantState | null) {
  try {
    if (!a) { localStorage.removeItem(ASSISTANT_CONTENT_KEY); return; }
    // 本地上传的大图 data URL 不进 localStorage（会撑爆配额），其余内容照常保留
    const slim: AssistantState = { ...a, busy: false, images: a.images.filter((im) => im.refUrl.length <= 120000) };
    let json = JSON.stringify(slim);
    if (json.length > 450000) json = JSON.stringify({ ...slim, images: [] });
    if (json.length <= 450000) localStorage.setItem(ASSISTANT_CONTENT_KEY, json);
  } catch { /* 存不下不影响当次使用 */ }
}
/** @标签 = 完整唯一标题去空格，解析精确绑定节点 id，不会串图 */
const mentionTokenOf = (n: CNode) => mentionTokenOfTitle(n.title);
/** 报错里给人看的名字：哈希名缩成「未命名素材（原名 916a61…7143d）」，不再整串糊脸 */
function friendlyRefName(title: string): string {
  const t = title.trim();
  if (!isHashLikeTitle(t)) return t || "未命名素材";
  const first = (t.split("·")[0] ?? t).trim();
  const rest = t.slice(first.length);
  return `未命名素材（原名 ${first.slice(0, 6)}…${first.slice(-4)}）${rest}`;
}
/** 把画布/视频帧画进 canvas 压成 JPEG（最长边 1536，像素够锁形象又不撑爆请求） */
function canvasToRefJpeg(src: CanvasImageSource, w: number, h: number, title: string) {
  const scale = Math.min(1, 1536 / Math.max(w, h, 1));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(w * scale));
  cv.height = Math.max(1, Math.round(h * scale));
  const cx = cv.getContext("2d");
  if (!cx) throw new Error("浏览器画不出这张图");
  cx.drawImage(src, 0, 0, cv.width, cv.height);
  const dataUrl = cv.toDataURL("image/jpeg", 0.92);
  const dataBase64 = dataUrl.split(",")[1] ?? "";
  if (!dataBase64) throw new Error("抽出的画面是空的");
  return { dataBase64, mimeType: "image/jpeg", filename: `${friendlyRefName(title)}.jpg` };
}
/** 上游是视频时自动抽一帧当参考图：跳到开头稍后一点（避开黑场首帧）截帧。
 *  这样视频节点连下游图片节点（高清/多角度等）也能真喂图，不再报「图片读不出」。 */
async function extractVideoFrame(url: string, title: string): Promise<{ dataBase64: string; mimeType: string; filename: string }> {
  const name = friendlyRefName(title);
  let objectUrl = "";
  if (url.startsWith("data:")) {
    const decoded = dataUrlToBlob(url);
    if (decoded) { objectUrl = URL.createObjectURL(decoded); url = objectUrl; }
  }
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("视频加载超时")), 20000);
      video.onloadedmetadata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(new Error("视频文件打不开（可能已损坏或格式不支持）")); };
      video.src = url;
    });
    if (!video.videoWidth || !video.videoHeight) throw new Error("视频没有画面尺寸");
    const dur = Number.isFinite(video.duration) ? video.duration : 0;
    const target = dur > 0.2 ? Math.min(0.5, dur * 0.25) : 0;
    if (target > 0.01) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("视频定位画面超时")), 15000);
        video.onseeked = () => { clearTimeout(timer); resolve(); };
        video.onerror = () => { clearTimeout(timer); reject(new Error("视频定位画面失败")); };
        video.currentTime = target;
      });
    } else {
      // 时长读不到就等第一帧数据到手再截
      await new Promise<void>((resolve) => {
        if (video.readyState >= 2) { resolve(); return; }
        const timer = setTimeout(resolve, 5000);
        video.onloadeddata = () => { clearTimeout(timer); resolve(); };
      });
    }
    try {
      return canvasToRefJpeg(video, video.videoWidth, video.videoHeight, title);
    } catch {
      throw new Error("视频画面截不出来（跨域视频不让截帧，或画面为空）");
    }
  } catch (e) {
    throw new Error(`参考图没喂进去：「${name}」是视频，自动抽一帧当参考图时失败了（${e instanceof Error ? e.message : "抽帧失败"}）。已停止生成，没有只按文字硬生成。怎么办：把这个视频重新上传到节点里，或先用「片段截图」截一张图节点再连过来生成。`);
  } finally {
    video.removeAttribute("src");
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
/** 节点当参考图：视频节点抽帧、图片节点用原图；都没有文件就人话报错停下 */
async function resolveRefImage(n: CNode): Promise<{ dataBase64: string; mimeType: string; filename: string }> {
  if (n.videoUrl) {
    try {
      return await extractVideoFrame(n.videoUrl, n.title);
    } catch (e) {
      // 抽帧失败但节点有封面图：用封面图兜底，仍是真像素喂模型
      if (n.refUrl) return resolveImageUrl(n.refUrl, n.title);
      throw e;
    }
  }
  return resolveImageUrl(n.refUrl, n.title);
}
/** data: URL 本地解码成 Blob，绝不走 fetch——沙盒 iframe 的 CSP 会拦
 *  fetch(data:…) 报 Failed to fetch，而 <img> 显示不受影响，这正是
 *  「画布能显示、下游生成却读不出」的根源（上传图以 data: 存节点时必现）。 */
function dataUrlToBlob(dataUrl: string): Blob | null {
  const m = dataUrl.match(/^data:([^;,]*)(;base64)?,([\s\S]*)$/);
  if (!m) return null;
  const mime = m[1] || "application/octet-stream";
  try {
    if (m[2]) {
      const bin = atob(m[3]!.replace(/\s/g, ""));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(m[3]!)], { type: mime });
  } catch { return null; }
}
/** 跨域外链图 fetch 被 CORS 拦时，再试 <img crossOrigin> + canvas 取像素 */
async function imageViaImgTag(url: string, title: string) {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("图片加载失败"));
    el.src = url;
  });
  return canvasToRefJpeg(img, img.naturalWidth, img.naturalHeight, title);
}
/** 按 URL 解析真像素（节点图/参考图库图/视频共用同一条链路）：
 *  图片直接用，视频自动抽一帧；文件没了/损坏/不是媒体就人话报错停下，
 *  绝不静默退化成纯文字生成。 */
async function resolveImageUrl(refUrl: string, title: string): Promise<{ dataBase64: string; mimeType: string; filename: string }> {
  const name = friendlyRefName(title);
  if (!refUrl) throw new Error(`参考图没喂进去：「${name}」还没有图片或视频文件，没法当参考。已停止生成，没有只按文字硬生成。怎么办：先给这个节点上传或生成一张图/一段视频，或把提示词里的 @引用和连线删掉再生成。`);
  let blob: Blob;
  if (refUrl.startsWith("data:")) {
    const decoded = dataUrlToBlob(refUrl);
    if (!decoded) throw new Error(`参考图没喂进去：「${name}」内嵌的图片数据损坏了，解不出来。已停止生成，没有只按文字硬生成。怎么办：把这张图重新上传到节点里再生成。`);
    blob = decoded;
  } else {
    try {
      const res = await fetch(refUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    } catch (e) {
      // fetch 失败可能是跨域外链被 CORS 拦（画布 <img> 能显示、像素取不到）：
      // 再试 img+canvas，取到就真喂，取不到才人话报错
      if (/^https?:\/\//i.test(refUrl)) {
        try { return await imageViaImgTag(refUrl, title); } catch { /* 落到下面报错 */ }
        throw new Error(`参考图没喂进去：「${name}」是外链图片，画布能显示，但对方站点不让取像素（跨域限制），模型喂不进去。已停止生成，没有只按文字硬生成。怎么办：把这张图下载下来重新上传到节点里，存成画布自己的文件后再生成。`);
      }
      const detail = e instanceof Error ? e.message : "读取失败";
      throw new Error(`参考图没喂进去：「${name}」的文件找不到了（${detail}，多半是文件已被删除或链接失效）。已停止生成，没有只按文字硬生成。怎么办：把这个素材重新上传到节点里，或删掉对它的 @引用/连线后再生成。`);
    }
  }
  if (blob.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(refUrl)) {
    const url = URL.createObjectURL(blob);
    try {
      return await extractVideoFrame(url, title);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (!blob.type.startsWith("image/") && blob.type !== "" && blob.type !== "application/octet-stream") {
    throw new Error(`参考图没喂进去：「${name}」是 ${blob.type} 文件，不是图片也不是视频，没法当参考图。已停止生成，没有只按文字硬生成。怎么办：换一张图片或一段视频素材再试。`);
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("图片解码失败"));
      el.src = url;
    });
    return canvasToRefJpeg(img, img.naturalWidth, img.naturalHeight, title);
  } catch {
    throw new Error(`参考图没喂进去：「${name}」的图片打不开（文件可能已损坏，或格式浏览器不支持）。已停止生成，没有只按文字硬生成。怎么办：换一张能打开的 JPG/PNG 重新上传后再试。`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const jobActive = (j?: GenJob) => !!j && (j.status === "queued" || j.status === "generating");
/** 同批多张的位置文案；单张返回空串不打扰 */
const batchLabelOf = (j?: GenJob) => (j && j.batchTotal > 1 ? `第 ${j.batchIndex} 张/共 ${j.batchTotal} 张` : "");
function fmtElapsed(iso: string): string {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
/** 提示词词元预估（按文本长度粗估，非精确计费）：中文约 1 字 1 词元，其余约 4 字符 1 词元 */
function estTokens(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff\u3000-\u30ff]/g) ?? []).length;
  return Math.max(0, Math.ceil(cjk + (text.length - cjk) / 4));
}
/** 提示词/内容统一上限 50000 字：生成面板、放大编辑器、节点详情、分镜表、提示词助手、反推、负面词/台词/备注、服务端校验与简报拼接同一上限；超限明确提醒超多少，绝不静默截断 */
const PROMPT_MAX = 50000;
const CONTEXT_MAX = 500000;
const overPromptMsg = (label: string, text: string) =>
  `${label}已 ${text.length} 字，超过上限 ${PROMPT_MAX} 字，已停止，没有截断发送。删掉 ${text.length - PROMPT_MAX} 字后再试（内容原样保留在节点里，不会丢）。`;
/** 粘贴超限拦截：浏览器 maxLength 会静默截掉尾巴，这里先算总长，超限整段拦下并明说，不让用户以为贴全了 */
function guardPromptPaste(e: RCE<HTMLTextAreaElement | HTMLInputElement>, current: string, label: string, notify: (m: string) => void) {
  const pasted = e.clipboardData.getData("text");
  const el = e.currentTarget;
  const selected = (el.selectionEnd ?? current.length) - (el.selectionStart ?? current.length);
  const total = current.length - selected + pasted.length;
  if (total > PROMPT_MAX) {
    e.preventDefault();
    notify(`${label}粘贴后会是 ${total} 字，超过上限 ${PROMPT_MAX} 字（超 ${total - PROMPT_MAX} 字），已拦下没有截断粘贴。先把文本删掉至少 ${total - PROMPT_MAX} 字、到 ${PROMPT_MAX} 字以内再粘贴。`);
  }
}
/** 生成前预估消耗（不编造精确额度，只给等级与区间说明） */
function genEstimate(node: CNode): { label: string; level: "低" | "中" | "高"; tokens: number } {
  const tokens = estTokens(node.prompt) + estTokens(node.negative) + estTokens(node.dialogue);
  if (node.type === "image") {
    const res = node.resolution.toUpperCase();
    const count = Math.min(4, Math.max(1, parseInt(node.count ?? "1") || 1));
    const resScore = res.includes("4K") ? 4 : res.includes("2K") ? 2.5 : res.includes("1080") ? 1.6 : 1;
    const score = resScore * count;
    // 选几张就真生成几张：预估词元与等级都按张数算，不再只写文案
    return {
      label: `图片 · ${node.ratio} · ${node.resolution} · ${count}个（真生成 ${count} 张）`,
      level: score >= 6 ? "高" : score >= 2.5 ? "中" : "低",
      tokens: tokens * count,
    };
  }
  if (node.type === "video") {
    const plan = videoPlan(effectiveDuration(node));
    const resF = node.resolution.includes("4") ? 3 : node.resolution.toUpperCase().includes("2K") ? 2.2 : node.resolution.includes("1080") ? 1.6 : 1;
    const count = Math.max(1, parseInt(node.count ?? "1") || 1);
    const score = plan.sec * resF * count;
    return { label: `视频 · ${fmtSec(plan.sec)}s${plan.segments.length > 1 ? `（分${plan.segments.length}段拼接：${plan.segments.map(fmtSec).join("+")}s）` : ""} · ${node.resolution} · ${node.count ?? "1个"}`, level: score <= 8 ? "低" : score <= 25 ? "中" : "高", tokens };
  }
  return { label: `${TYPE_META[node.type].label} · 文本生成`, level: tokens > 1500 ? "中" : "低", tokens };
}
/* ================= 视频时长：按提示词识别，不设最高时长 =================
   时长自动按提示词里的时间轴/总时长识别（20秒提示词就生成20秒），
   面板显示识别到的时长，可手动改（改后以手动为准）；识别不到才让
   用户选。底层视频模型单段最长 15 秒（历史成品全部是 5/10/15 秒
   整档），超过 15 秒不压缩不截断：生成简报要求自动分段逐段生成、
   后段承接前段尾帧、最后拼接成提示词总时长的成片，并明示分几段。 */
const VIDEO_SEGMENT_MAX_SEC = 15;
const VIDEO_DURATIONS = ["5s", "10s", "15s", "20s", "25s", "30s", "45s", "60s"];
const fmtSec = (v: number) => String(Math.round(v * 100) / 100);
/** 总时长拆段：每段 ≤15 秒、尽量均分（20→10+10，30→15+15，40→14+13+13） */
function videoPlan(duration: string): { sec: number; segments: number[] } {
  const sec = Math.max(1, parseFloat(duration) || 5);
  const n = Math.max(1, Math.ceil(sec / VIDEO_SEGMENT_MAX_SEC));
  const each = Math.round((sec / n) * 100) / 100;
  const segments = Array.from({ length: n }, (_, i) =>
    i === n - 1 ? Math.round((sec - each * (n - 1)) * 100) / 100 : each);
  return { sec, segments };
}
/** 读提示词里写明的时间轴总长：分段时间范围的最大终点 / 「时长X秒」/「X秒视频」 */
function promptTimelineSec(prompt: string): number | null {
  let best = 0;
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:s|秒)\s*(?:至|到|-|–|—|~)\s*(\d+(?:\.\d+)?)\s*(?:s|秒)/gi))
    best = Math.max(best, parseFloat(m[2] ?? "0") || 0);
  for (const m of prompt.matchAll(/(?:总时长|时长|duration)\s*[:：]?\s*(?:约|大约)?\s*(\d+(?:\.\d+)?)\s*(?:s|秒|seconds?)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:秒|s)\s*(?:左右|上下)?\s*的?\s*(?:视频|短片|影片|video)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  return best > 0 ? best : null;
}
/** 本次生成真正用的时长：视频节点没手动改过且提示词写了时间轴，就按
    提示词识别的总时长；手动改过以手动为准；识别不到用面板选的。 */
function effectiveDuration(n: CNode): string {
  if (n.type === "video" && !n.durationManual) {
    const pSec = promptTimelineSec(n.prompt);
    if (pSec !== null) return `${fmtSec(pSec)}s`;
  }
  return n.duration;
}
/** 节点卡面时长标注：与生成面板同一口径（按提示词识别/手动/分几段） */
function durationBadge(n: CNode): string {
  const plan = videoPlan(effectiveDuration(n));
  const pSec = promptTimelineSec(n.prompt);
  return `${fmtSec(plan.sec)}s${plan.segments.length > 1 ? ` · 分${plan.segments.length}段` : ""}${!n.durationManual && pSec !== null ? " · 按提示词" : ""}`;
}
interface CEdge { id: string; from: string; to: string }
interface Project { id: string; name: string; nodes: CNode[]; edges: CEdge[]; vx: number; vy: number; zoom: number; updatedAt: number; tabLabel?: string;
  shareScope?: string; collaborators?: { name: string; role: string }[]; publishCommunity?: boolean; publishedAt?: number;
  hideEdges?: boolean; snap?: boolean; showMinimap?: boolean }
interface Asset { id: string; category: string; name: string; desc: string; refUrl: string; lockWords: string; extra: string;
  gender?: string; age?: string; culture?: string; source?: string; createdAt?: number }
interface CustomSkill { id: string; name: string; desc: string; fav: boolean; nodes: CNode[]; edges: CEdge[] }
interface Snapshot { id: string; projectId: string; name: string; createdAt: number; data: Project }
interface ReverseResult {
  subject: string; face: string; skin: string; hair: string; clothing: string; pose: string;
  lighting: string; color: string; composition: string; background: string;
  promptZh: string; promptEn: string; negative: string; at: number;
}
interface RefLibCat { id: string; name: string; lock: string }
interface RefLibItem {
  id: string; catId: string; name: string; refUrl: string; tags: string[];
  pinned: boolean; source: string; createdAt: number; reverse?: ReverseResult;
}
interface RefLib { cats: RefLibCat[]; items: RefLibItem[] }
interface Doc { projects: Project[]; activeId: string; assets: Asset[]; skills: CustomSkill[]; favBuiltin: string[]; snapshots: Snapshot[]; wuxiaSeeded?: boolean; shotDefaultsMigrated?: boolean; myPresets?: Record<string, string[]>; myPalettes?: { name: string; colors: string[] }[]; favStyles?: string[]; recentStyles?: string[];
  favItems?: string[]; favMovements?: string[]; customMovements?: { name: string; desc: string }[];
  toolbarSlots?: string[]; agentHistory?: { at: number; idea: string; genre: string; shots: number }[]; refLib?: RefLib }

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const NODE_W = 340;
const NODE_H = 232;

const TYPE_META: Record<NodeType, { label: string; color: string; icon: string }> = {
  script: { label: "想法/剧本", color: "#b7a6e8", icon: "✎" },
  character: { label: "角色资产", color: "#e8a0a8", icon: "◉" },
  scene: { label: "场景资产", color: "#8fd0b2", icon: "⌂" },
  item: { label: "物品资产", color: "#e3c07a", icon: "◆" },
  style: { label: "风格", color: "#d9a3d9", icon: "✦" },
  image: { label: "图片生成", color: "#93b8e8", icon: "▣" },
  video: { label: "视频生成", color: "#e8c476", icon: "▶" },
  audio: { label: "音频/配音", color: "#93c4e8", icon: "♪" },
  subtitle: { label: "字幕", color: "#b8b8c0", icon: "T" },
  edit: { label: "剪辑/时间线", color: "#e0a37a", icon: "✂" },
  export: { label: "导出", color: "#9fd69f", icon: "⬆" },
  director: { label: "导演台", color: "#7dd3fc", icon: "◎" },
};
const NODE_TYPES = Object.keys(TYPE_META) as NodeType[];
/** 生成引擎只有Muse（Muse 本身）；外部模型名仅作提示词目标标注（可选），不链接。 */
const ENGINE = "Muse";
const TARGET_MODELS = [ENGINE, "Seedance 2.6", "Seedance 2.5", "Kling 4.5", "HappyWan", "PixVerse V7", "MAGI-2", "即梦 Seedream", "即梦 Seedance", "Seedaudio"];
const RATIOS = ["16:9", "9:16", "1:1", "4:5", "21:9", "3:4"];
const SHOT_SIZES = ["大远景", "远景", "全景", "中全景", "中景", "双人中景", "中近景", "双人近景", "近景", "特写", "大特写"];
const MOVEMENTS = MOVEMENTS_23.map((m) => m.name);
const ASSET_CATS = ["角色", "场景", "物品", "风格", "音效", "3D"];

/* ================= 参考图库（左侧栏导演台正下方，分类存放，@真喂图学习） ================= */
const REF_LIB_PRESETS: { name: string; lock: string }[] = [
  { name: "人物五官", lock: "五官细节：脸型、眼形眼神、眉形、鼻、唇、痣与标记位置" },
  { name: "皮肤质感", lock: "皮肤质感：肤色、毛孔、光泽、雀斑与妆感" },
  { name: "光影", lock: "光影逻辑：光源方向、硬光/柔光、阴影位置、明暗对比与轮廓光" },
  { name: "服装造型", lock: "服装造型：款式、材质、褶皱垂坠与配饰" },
  { name: "场景", lock: "场景空间：布局、陈设、氛围与纵深" },
  { name: "构图镜头", lock: "构图镜头：景别、角度、焦距感、景深与背景虚化" },
  { name: "色调风格", lock: "色调风格：色温、饱和度、主色调与画面质感" },
];
const REF_LIB_CAT_MAX = 3;
function defaultRefLib(): RefLib {
  return { cats: REF_LIB_PRESETS.map((c, i) => ({ id: `reflib-cat-${i}`, name: c.name, lock: c.lock })), items: [] };
}
function refLibOf(doc: Doc | null | undefined): RefLib {
  const lib = doc?.refLib;
  if (!lib || !Array.isArray(lib.cats) || lib.cats.length === 0) return defaultRefLib();
  return { cats: lib.cats, items: Array.isArray(lib.items) ? lib.items : [] };
}
/** @分类标签：@光影库（分类名本身带「库」就不再加） */
const libCatToken = (c: RefLibCat) => (c.name.endsWith("库") ? c.name : `${c.name}库`).replace(/\s+/g, "");
/** @单图标签：@库图·名称（名称在库内唯一，不串图） */
const libItemToken = (it: RefLibItem) => `库图·${it.name.replace(/\s+/g, "")}`;
/** @分类时真喂哪几张：置顶代表图优先（按置顶顺序），没置顶用最新存入的，最多 3 张 */
function libCatFeedItems(lib: RefLib, catId: string): RefLibItem[] {
  const items = lib.items.filter((i) => i.catId === catId);
  const pinned = items.filter((i) => i.pinned);
  const rest = items.filter((i) => !i.pinned).sort((a, b) => b.createdAt - a.createdAt);
  return (pinned.length ? pinned : rest).slice(0, REF_LIB_CAT_MAX);
}
interface LibMention { cat: RefLibCat; item: RefLibItem; via: string }
/** 解析提示词里的 @分类库 / @库图·名称，返回要真喂给模型的库图清单（去重） */
function parseLibMentions(prompt: string, lib: RefLib): LibMention[] {
  const out: LibMention[] = [];
  const seen = new Set<string>();
  const push = (cat: RefLibCat, item: RefLibItem, via: string) => {
    if (seen.has(item.id)) return;
    seen.add(item.id); out.push({ cat, item, via });
  };
  // 单图先解析（标签更长），再解析分类
  for (const item of [...lib.items].sort((a, b) => b.name.length - a.name.length)) {
    if (prompt.includes(`@${libItemToken(item)}`)) {
      const cat = lib.cats.find((c) => c.id === item.catId) ?? lib.cats[0]!;
      push(cat, item, `@${libItemToken(item)}`);
    }
  }
  for (const cat of [...lib.cats].sort((a, b) => b.name.length - a.name.length)) {
    if (prompt.includes(`@${libCatToken(cat)}`)) {
      for (const item of libCatFeedItems(lib, cat.id)) push(cat, item, `@${libCatToken(cat)}`);
    }
  }
  return out;
}
/** 提示词里 @了分类库但该分类是空的（没有可喂的图）→ 生成前明确报错 */
function emptyLibCatsMentioned(prompt: string, lib: RefLib): RefLibCat[] {
  return lib.cats.filter((c) => prompt.includes(`@${libCatToken(c)}`) && libCatFeedItems(lib, c.id).length === 0);
}
/** 把已解析的库 @标签从文本里摘掉，剩下的 @ 就是找不到的引用 */
function stripLibMentions(prompt: string, lib: RefLib): string {
  let out = prompt;
  for (const item of lib.items) out = out.split(`@${libItemToken(item)}`).join("");
  for (const cat of lib.cats) out = out.split(`@${libCatToken(cat)}`).join("");
  return out;
}
function reverseBreakdownText(r: ReverseResult): string {
  const rows: [string, string][] = [
    ["主体", r.subject], ["五官细节", r.face], ["皮肤质感", r.skin], ["头发", r.hair],
    ["服装", r.clothing], ["姿态表情", r.pose], ["光影逻辑", r.lighting], ["色调风格", r.color],
    ["构图镜头", r.composition], ["场景环境", r.background],
  ];
  return rows.filter(([, v]) => v.trim()).map(([k, v]) => `【${k}】${v}`).join("\n");
}
/** 提示词里的场景段：生成时场景就按这一段出。没有/太弱/纯色棚拍时，
 *  生成只会按参考图背景出图，不会自己长出真实场景——面板要明说并给补法。 */
function sceneSectionOf(prompt: string): { label: string; text: string; weak: boolean; pureStudio: boolean } {
  const m = prompt.match(/【(场景环境|场景|背景环境)】([\s\S]*?)(?=【(?:主体|皮肤质感|动作姿态|服装材质|场景环境|背景环境|光影逻辑|构图镜头|色调风格|运镜运动|连续性|画面布局|风格|配色|构图|相机|特效)】|\[负面提示词\]|$)/);
  const text = (m?.[2] ?? "").trim();
  const pureStudio = /纯色|影棚|棚拍|无背景|没有背景|画面未可见|不适用/.test(text)
    || (!m && /纯色背景|影棚背景|三视图|全身定妆/.test(prompt));
  const weak = !text || text.length < 18 || pureStudio;
  return { label: m?.[1] ?? "", text, weak, pureStudio };
}
/** 上传图压缩成 dataUrl 存进图库（最长边 1280 JPEG，控制存档体积，像素够模型学习） */
async function fileToLibDataUrl(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image(); el.onload = () => resolve(el); el.onerror = () => reject(new Error("图片读不出来")); el.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
    cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const cx = cv.getContext("2d"); if (!cx) throw new Error("图片处理失败");
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", 0.88);
  } finally { URL.revokeObjectURL(url); }
}
/** 参考图库图片一律存进 Space 自己的 blobs，文档只留 URL：
 *  节点图若是 data: 大图，复制进图库会把存档撑爆导致保存失败。 */
async function ownRefLibUrl(refUrl: string, title: string): Promise<string> {
  if (refUrl.startsWith("./blobs/") || refUrl.startsWith("/blobs/") || refUrl.includes("/blobs/")) return refUrl;
  const image = await resolveImageUrl(refUrl, title);
  const r = await api.storeRefImage({ image });
  if (!r.ok || !r.url) throw new Error(r.error || "存入参考图库失败，请重试");
  return r.url;
}
/** 上传图落盘到 Space 自己的 blobs 再进节点：显示与生成用同一份文件，
 *  不再把大图以 data: 塞进节点（data: 图生成时曾被 CSP 拦下读不出）。
 *  落盘失败才退回 data:，生成链路已能本地解码 data:，不会再读不出。 */
async function ownNodeImageUrl(dataUrl: string, title: string): Promise<string> {
  const m = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (!m) return dataUrl;
  try {
    const r = await api.storeRefImage({ image: { dataBase64: m[2]!, mimeType: m[1]!, filename: `${friendlyRefName(title)}.${m[1]!.split("/")[1] ?? "jpg"}` } });
    return r.ok && r.url ? r.url : dataUrl;
  } catch { return dataUrl; }
}
function normShotSize(v: string): string {
  if (SHOT_SIZES.includes(v)) return v;
  for (const k of ["大特写", "双人近景", "双人中景", "中全景", "中近景", "大远景", "特写", "近景", "中景", "全景", "远景"]) {
    if (v.includes(k)) return k;
  }
  return "";
}
function normMovement(v: string): string {
  if (MOVEMENTS.includes(v)) return v;
  for (const k of MOVEMENTS) if (v.includes(k)) return k;
  if (v.includes("推")) return "推近";
  if (v.includes("拉")) return "拉远";
  if (v.includes("摇")) return "右摇";
  if (v.includes("移")) return "右移";
  if (v.includes("跟")) return "跟拍";
  if (v.includes("升") || v.includes("降")) return "升降";
  if (v.includes("无人机航拍")) return "无人机航拍";
  if (v.includes("手持")) return "手持晃动";
  return "";
}
/* ---------- 预设可取消/可清除：写入与摘除提示词片段的统一工具 ---------- */
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function cleanPromptSpaces(p: string): string {
  return p.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
/** 删除提示词里的【组】片段（可指定只删某个名称）：
 *  结构化提示词里整段删到下一个【…】段之前（多句描述一并删干净，不留无标题残句）；
 *  片段在文末时只删第一句（我们追加的单句片段），保留用户自己写在后面的句子。 */
function stripPromptSegment(prompt: string, group: string, name?: string): string {
  const re = new RegExp(`【${group}】${name ? escapeRegExp(name) : ""}([^【]*?)(?=【[^】]+】|$)`, "g");
  return cleanPromptSpaces(prompt.replace(re, (whole, body: string, offset: number, full: string) => {
    const after = full.slice(offset + whole.length);
    if (after.startsWith("【")) return "";
    const idx = body.indexOf("。");
    if (idx === -1) return "";
    const rest = body.slice(idx + 1).trim();
    return rest ? `${rest} ` : "";
  }));
}
/** 删除运镜词：【运镜】片段、含该运镜的【运动】片段，以及「环绕运镜/运镜：环绕/镜头环绕，」等写法 */
function stripMovementWords(prompt: string, name?: string): string {
  let p = stripPromptSegment(prompt, "运镜");
  if (name) {
    const n = escapeRegExp(name);
    p = p.replace(/【运动】([^【]*?)(?=【[^】]+】|$)/g, (whole, body: string, offset: number, full: string) => {
      if (!whole.includes(name)) return whole;
      if (full.slice(offset + whole.length).startsWith("【")) return "";
      const idx = body.indexOf("。");
      if (idx === -1) return "";
      const rest = body.slice(idx + 1).trim();
      return rest ? `${rest} ` : "";
    });
    p = p.replace(new RegExp(`${n}运镜[，,、]?\\s*`, "g"), "");
    p = p.replace(new RegExp(`运镜[:：]?\\s*${n}[，,、]?\\s*`, "g"), "");
    p = p.replace(new RegExp(`${n}镜头`, "g"), "镜头");
    p = p.replace(new RegExp(`镜头${n}(?=${MOVEMENTS.map(escapeRegExp).join("|")}|[，,。；;])`, "g"), "镜头");
  }
  return cleanPromptSpaces(p);
}
/** 节点是否已选运镜：非空就是用户主动选的（含「固定」固定机位）。
 *  旧版新建节点默认带「固定」，迁移时已清成未选，所以现在非空必是真选。 */
const hasMovement = (n: CNode) => !!n.movement.trim();
/** 镜头参数铁律：没主动选的一律「未选/不指定」（空字符串），绝不注入
 *  生成简报、不覆盖提示词；只有主动选了才生效。legacyDefault 是旧版
 *  新建节点自动带上的系统默认值——用户没选却一直被塞进简报生效，
 *  迁移时把这类值清成未选。 */
const SHOT_PARAM_DEFS = [
  { key: "shotSize", label: "景别", legacyDefault: "中景" },
  { key: "movement", label: "运镜", legacyDefault: "固定" },
  { key: "camera", label: "机位", legacyDefault: "平视" },
  { key: "focal", label: "焦距", legacyDefault: "35mm" },
  { key: "aperture", label: "光圈", legacyDefault: "f4" },
  { key: "colorTemp", label: "色温", legacyDefault: "5600K" },
  { key: "lighting", label: "灯光", legacyDefault: "自然光" },
  { key: "style", label: "风格", legacyDefault: "电影感写实" },
  { key: "speed", label: "速度", legacyDefault: "标准" },
] as const;
type ShotParamKey = (typeof SHOT_PARAM_DEFS)[number]["key"];
const activeShotParams = (n: CNode) => SHOT_PARAM_DEFS
  .filter((d) => n[d.key].trim())
  .map((d) => ({ label: d.label, value: n[d.key].trim() }));
const unusedShotLabels = (n: CNode) => SHOT_PARAM_DEFS
  .filter((d) => !n[d.key].trim()).map((d) => d.label);
/** 面板卡片（风格/配色/构图/节奏/相机/运镜/特效）：选了才写进提示词并
 *  随任务发送，没选就是未用 */
function presetCardsOf(n: CNode): { group: string; value: string }[] {
  const groups = n.type === "video"
    ? ["风格", "配色", "构图", "节奏", "相机", "运镜", "特效"]
    : ["风格", "配色", "构图", "相机"];
  return groups.map((group) => ({
    group,
    value: group === "运镜" ? n.movement.trim()
      : group === "特效" ? effectNamesOf(n).join("、")
      : (n.presets?.[group] ?? "").trim(),
  }));
}
/** 一眼看懂本次到底用了什么：生效的逐项列出，没选的明说未用。
 *  生成面板常驻显示，生成前预览与任务记录同一口径。 */
function effectiveParamsText(n: CNode): string {
  const active = activeShotParams(n);
  const unused = unusedShotLabels(n);
  const cards = presetCardsOf(n);
  const activeCards = cards.filter((c) => c.value);
  const unusedCards = cards.filter((c) => !c.value).map((c) => c.group);
  // 同一个选择只列一次：运镜卡就是运镜参数、风格卡会同步风格参数、
  // 节奏卡会同步速度，重复列会让人误以为是两个独立生效参数
  const dedupedCards = activeCards.filter((c) =>
    c.group !== "运镜"
    && !(c.group === "风格" && n.style.trim() === c.value)
    && !(c.group === "节奏" && n.speed.trim()));
  const dedupedActive = active.filter((a) =>
    !(a.label === "速度" && (n.presets?.["节奏"] ?? "").trim()));
  const head = dedupedActive.length || dedupedCards.length
    ? `本次生效参数：${[
        ...dedupedActive.map((a) => `${a.label} ${a.value}`),
        ...dedupedCards.map((c) => `${c.group}卡=${c.value}`),
      ].join("，")}（只有这些是你选了才生效的，与提示词冲突时以提示词为准）`
    : "本次生效参数：无。镜头参数和面板卡片都没选，生成只按你的提示词，不会偷偷补默认镜头";
  const tail = [
    unused.length ? `未用（没选，不进简报）：${unused.join("、")}` : "",
    unusedCards.length ? `卡片未选：${unusedCards.join("、")}` : "",
  ].filter(Boolean).join("；");
  return tail ? `${head}。${tail}。` : `${head}。`;
}
/** 一次性迁移旧节点：值正好等于旧系统默认值的清成未选；有面板卡片
 *  记录证明真选过的保留（风格卡/相机卡/节奏卡/提示词里的运镜片段）。
 *  分不清是系统默认还是手动填了同一个值的，按未选处理——要用重新
 *  选一次即可，选完刷新也不会再被清（迁移只跑一次，见 Doc 标记）。 */
function migrateLegacyShotDefaults(n: CNode): CNode {
  const presets = n.presets ?? {};
  const camSeg = n.prompt.match(/【相机】[^【]*/)?.[0] ?? "";
  const proven: Partial<Record<ShotParamKey, boolean>> = {
    style: !!presets["风格"] && presets["风格"] === n.style,
    focal: !!presets["相机"] && (presets["相机"].includes(n.focal) || camSeg.includes(`焦距${n.focal}`)),
    aperture: !!presets["相机"] && (presets["相机"].includes(n.aperture) || camSeg.includes(`光圈${n.aperture}`)),
    colorTemp: !!presets["相机"] && camSeg.includes(`色温${n.colorTemp}`),
    speed: !!presets["节奏"],
    movement: /【运镜】\s*固定/.test(n.prompt) || n.prompt.includes("固定机位"),
  };
  let out = n;
  for (const d of SHOT_PARAM_DEFS) {
    if (out[d.key] === d.legacyDefault && !proven[d.key]) out = { ...out, [d.key]: "" };
  }
  return out;
}
/** 已写入的特效名：presets 记录 + 提示词里已有的【特效】片段（兼容旧数据） */
function effectNamesOf(node: CNode): string[] {
  const fromPresets = (node.presets?.["特效"] ?? "").split("、").map((s) => s.trim()).filter(Boolean);
  const fromPrompt = Array.from(node.prompt.matchAll(/【特效】([^：。【]+)：/g)).map((m) => (m[1] ?? "").trim()).filter(Boolean);
  return Array.from(new Set([...fromPresets, ...fromPrompt]));
}
const nodeW = (n: CNode) => n.w ?? NODE_W;
const nodeH = (n: CNode) => n.h ?? NODE_H;
function resolutionLabel(n: CNode): string {
  const r = n.resolution.toLowerCase();
  if (r.includes("720")) return n.ratio === "9:16" ? "720 × 1280" : "1280 × 720";
  if (r.includes("1080")) return n.ratio === "9:16" ? "1080 × 1920" : "1920 × 1080";
  if (r.includes("2k")) return n.ratio === "9:16" ? "1152 × 2048" : "2048 × 1152";
  if (r.includes("4k")) return n.ratio === "9:16" ? "2160 × 3840" : "3840 × 2160";
  return n.resolution;
}
const GENRES = ["短片", "漫剧", "短剧", "MV", "广告", "知识科普", "3D动画"];

function mkNode(type: NodeType, title: string, x: number, y: number, patch: Partial<CNode> = {}): CNode {
  return {
    id: uid(), type, title, x, y, locked: false, group: "", content: "", prompt: "",
    negative: "模糊，变形，多余手指，文字水印，低画质，面部崩坏",
    model: ENGINE,
    ratio: "16:9", duration: "5s", resolution: "1080p", speed: "",
    // 镜头参数一律未选：不预置任何默认值，用户没选就不生效、只按提示词生成
    shotSize: "", camera: "", movement: "", focal: "", aperture: "",
    lighting: "", colorTemp: "", style: "", firstFrame: "", lastFrame: "",
    refUrl: "", dialogue: "", order: 0, status: "草稿", note: "", ...patch,
  };
}
function mkEdge(from: string, to: string): CEdge { return { id: uid(), from, to }; }

/* ================= 提示词生成 ================= */
const SHOT_PLAN: { shot: string; move: string; focal: string; beat: string }[] = [
  { shot: "大远景", move: "无人机航拍", focal: "18mm", beat: "建立环境与氛围，交代故事发生的世界" },
  { shot: "全景", move: "右移", focal: "24mm", beat: "主角进入画面，动作带出人物状态" },
  { shot: "中景", move: "跟拍", focal: "35mm", beat: "主角推进目标，与环境或他人产生互动" },
  { shot: "近景", move: "推近", focal: "50mm", beat: "情绪转折点，表情与眼神成为焦点" },
  { shot: "特写", move: "推近", focal: "85mm", beat: "关键细节特写，埋下或回收伏笔" },
  { shot: "中近景", move: "环绕", focal: "35mm", beat: "冲突升级，空间关系发生变化" },
  { shot: "近景", move: "手持晃动", focal: "50mm", beat: "高潮瞬间，呼吸感与真实感拉满" },
  { shot: "全景", move: "拉远", focal: "24mm", beat: "收束情绪，留白与余韵" },
  { shot: "中景", move: "右摇", focal: "35mm", beat: "新信息出现，推动下一段剧情" },
  { shot: "大特写", move: "推近", focal: "100mm", beat: "决定性瞬间定格，情绪顶点" },
  { shot: "远景", move: "升降", focal: "18mm", beat: "格局打开，人物与世界的关系点题" },
  { shot: "中景", move: "跟拍", focal: "35mm", beat: "尾声行动，为结尾做铺垫" },
];
function shotPrompt(idea: string, genre: string, i: number, total: number): { title: string; prompt: string; plan: (typeof SHOT_PLAN)[number] } {
  const plan = SHOT_PLAN[i % SHOT_PLAN.length] ?? SHOT_PLAN[0]!;
  const pos = i === 0 ? "开场" : i === total - 1 ? "结尾" : `第${i + 1}幕推进`;
  return {
    title: `分镜${String(i + 1).padStart(2, "0")} · ${plan.shot}`,
    plan,
    prompt: `【主体】围绕「${idea}」的主角，形象与角色资产锁定词严格一致，服装妆造不变。\n【动作】${pos}：${plan.beat}，动作自然连贯，有明确的起势与落点。\n【景别/机位】${plan.shot}，${plan.focal}焦距，浅景深，主体位于画面三分线。\n【运镜】${plan.move}，速度均匀，起幅落幅稳定，时长5秒。\n【光影】${genre === "MV" ? "舞台感轮廓光与彩色氛围光" : "电影级布光，主体面部有柔和主光与轮廓光，背景层次分明"}。\n【氛围】${genre}质感，色彩统一，颗粒细腻，情绪饱满。\n【连续性】与上一镜光线方向、人物位置、道具状态保持一致，首帧承接上一镜尾帧。`,
  };
}

/** Agent / Skill 共用：生成完整节点链 */
function buildChain(idea: string, genre: string, shots: number, ox: number, oy: number, variant = "full"): { nodes: CNode[]; edges: CEdge[] } {
  const nodes: CNode[] = []; const edges: CEdge[] = [];
  const add = (n: CNode) => { nodes.push(n); return n; };
  const script = add(mkNode("script", `${genre}剧本 · ${idea.slice(0, 18)}`, ox, oy + 260, {
    content: `一句话想法：${idea}\n类型：${genre}\n结构：开场钩子（3秒抓住观众）→ 人物目标与阻碍 → 情绪转折 → 高潮 → 结尾余韵/反转。\n分镜数：${shots}。每镜5秒左右，总时长约${shots * 5}秒。`,
    prompt: `请把「${idea}」扩写成${genre}分镜脚本：每镜写清画面、台词、景别、运镜、时长，人物动机清晰，结尾有记忆点。`,
    status: "待生成",
  }));
  const character = add(mkNode("character", "主角 · 角色资产", ox + 390, oy + 60, {
    content: "三视图：正面/侧面/背面全身设定图，同一服装妆造。\n妆造：发型、服装、配饰固定，每镜复用锁定词保证一致性。",
    prompt: `角色设定图三视图（正面、侧面、背面），围绕「${idea}」的主角，面部特征清晰，服装妆造完整，纯色背景，电影级光影，超精细`,
    note: "一致性锁定词写在备注里，每镜提示词都带上",
  }));
  const scene = add(mkNode("scene", "主场景 · 场景资产", ox + 390, oy + 310, {
    content: "主场景概念图：空间布局、光源方向、标志性道具固定，后续分镜以此为环境参考。",
    prompt: `场景概念设计图：「${idea}」发生的主场景，空间纵深明确，标志性元素突出，电影氛围光，写实渲染，无人物`,
  }));
  const style = add(mkNode("style", "视觉风格", ox + 390, oy + 560, {
    content: genre === "漫剧" ? "国漫厚涂，线条干净，色彩明快" : genre === "3D动画" ? "3D动画渲染，柔和材质，体积光" : "电影感写实，胶片颗粒，青橙调色",
    prompt: genre === "漫剧" ? "国漫风格，厚涂质感，干净线条，明快色彩" : "cinematic, film grain, teal and orange, shallow depth of field, photorealistic",
    style: genre === "漫剧" ? "国漫厚涂" : "电影感写实",
  }));
  edges.push(mkEdge(script.id, character.id), mkEdge(script.id, scene.id), mkEdge(script.id, style.id));

  const shotNodes: CNode[] = [];
  for (let i = 0; i < shots; i++) {
    const sp = shotPrompt(idea, genre, i, shots);
    const colX = ox + 790 + Math.floor(i / 4) * 790;
    const rowY = oy + (i % 4) * 270;
    const img = add(mkNode("image", sp.title + " · 分镜图", colX, rowY, {
      prompt: sp.prompt, shotSize: sp.plan.shot, movement: sp.plan.move, focal: sp.plan.focal,
      order: i + 1, status: "待生成", ratio: genre === "漫剧" || genre === "短剧" ? "9:16" : "16:9",
      dialogue: i === 0 ? "（开场旁白/第一句台词）" : "",
      firstFrame: i === 0 ? "开场定格帧" : `承接分镜${i}尾帧`,
    }));
    const vid = add(mkNode("video", sp.title + " · 视频", colX + 390, rowY, {
      prompt: sp.prompt + `\n【运动】${sp.plan.move}运镜，人物动作与口型自然，物理真实。`,
      shotSize: sp.plan.shot, movement: sp.plan.move, focal: sp.plan.focal, order: i + 1,
      status: "待生成", model: ENGINE, ratio: img.ratio,
      firstFrame: "以左侧分镜图为首帧", lastFrame: i < shots - 1 ? `尾帧衔接分镜${i + 2}首帧` : "结尾定格，情绪收束",
    }));
    edges.push(mkEdge(character.id, img.id), mkEdge(scene.id, img.id), mkEdge(style.id, img.id), mkEdge(img.id, vid.id));
    if (shotNodes.length > 0) edges.push(mkEdge(shotNodes[shotNodes.length - 1]!.id, vid.id));
    shotNodes.push(vid);
  }
  const tailX = ox + 790 + Math.ceil(shots / 4) * 790 + 60;
  if (variant === "poster") {
    const poster = add(mkNode("image", "海报设计", tailX, oy + 200, {
      prompt: `电影海报：「${idea}」，主角居中，标题留白在上方三分之一，强视觉冲击，${genre}风格，竖版4:5`, ratio: "4:5", status: "待生成",
    }));
    edges.push(mkEdge(character.id, poster.id), mkEdge(style.id, poster.id));
    return { nodes, edges };
  }
  const audio = add(mkNode("audio", "配音/音乐", tailX, oy + 40, {
    content: "旁白/对白配音 + 背景音乐。语速、情绪随剧情起伏；音乐在高潮处抬升，结尾收束。",
    prompt: `为${genre}「${idea}」生成配音：自然口语，情绪贴合剧情；背景音乐与画面节奏同步`, status: "待生成",
  }));
  const subtitle = add(mkNode("subtitle", "字幕", tailX, oy + 280, {
    content: "逐句字幕与配音对齐，关键词放大强调；安全区避开平台按钮。", status: "草稿",
  }));
  const edit = add(mkNode("edit", "剪辑/时间线", tailX + 390, oy + 160, {
    content: `按分镜顺序拼接${shots}个镜头，卡点转场，统一调色，混音（人声优先，音乐垫底）。`, status: "草稿",
  }));
  const exp = add(mkNode("export", "导出成片", tailX + 780, oy + 160, {
    content: "导出规格：1080p，帧率25/30fps；竖屏版9:16与横屏版16:9各一份；封面图单独导出。", status: "草稿",
  }));
  shotNodes.forEach((v) => edges.push(mkEdge(v.id, edit.id)));
  edges.push(mkEdge(script.id, audio.id), mkEdge(audio.id, subtitle.id), mkEdge(audio.id, edit.id), mkEdge(subtitle.id, edit.id), mkEdge(edit.id, exp.id));
  return { nodes, edges };
}


void buildChain;
type GenChain = NonNullable<Awaited<ReturnType<typeof api.generateChain>>["chain"]>;

/** Muse生成的内容 → 节点链（布局与模板链一致，内容全部来自Muse） */
function buildChainAI(gen: GenChain, genre: string, shotsWanted: number, ox: number, oy: number, variant = "full", target = ENGINE): { nodes: CNode[]; edges: CEdge[] } {
  const nodes: CNode[] = []; const edges: CEdge[] = [];
  const add = (n: CNode) => { nodes.push(n); return n; };
  const ratio = genre === "漫剧" || genre === "短剧" ? "9:16" : "16:9";
  const script = add(mkNode("script", gen.scriptTitle || `${genre}剧本`, ox, oy + 260, {
    content: gen.scriptContent, prompt: gen.scriptPrompt, status: "已完成",
  }));
  const character = add(mkNode("character", gen.character.title || "主角 · 角色资产", ox + 390, oy + 60, {
    content: gen.character.content, prompt: gen.character.prompt,
    note: gen.character.lockWords ? `一致性锁定词：${gen.character.lockWords}` : "", status: "已完成",
  }));
  const scene = add(mkNode("scene", gen.scene.title || "主场景 · 场景资产", ox + 390, oy + 310, {
    content: gen.scene.content, prompt: gen.scene.prompt,
    note: gen.scene.lockWords ? `一致性锁定词：${gen.scene.lockWords}` : "", status: "已完成",
  }));
  const style = add(mkNode("style", gen.style.title || "视觉风格", ox + 390, oy + 560, {
    content: gen.style.content, prompt: gen.style.prompt, status: "已完成",
  }));
  edges.push(mkEdge(script.id, character.id), mkEdge(script.id, scene.id), mkEdge(script.id, style.id));

  const genShots = gen.shots.slice(0, shotsWanted);
  while (genShots.length < shotsWanted) {
    const sp = shotPrompt(gen.scriptTitle || genre, genre, genShots.length, shotsWanted);
    genShots.push({
      title: sp.title, imagePrompt: sp.prompt, videoPrompt: sp.prompt, dialogue: "",
      shotSize: sp.plan.shot, movement: sp.plan.move, focal: sp.plan.focal, duration: "5s",
      firstFrame: "", lastFrame: "", negative: "模糊，变形，多余手指，文字水印，低画质，面部崩坏",
    });
  }
  const shotNodes: CNode[] = [];
  genShots.forEach((g, i) => {
    const colX = ox + 790 + Math.floor(i / 4) * 790;
    const rowY = oy + (i % 4) * 270;
    const shotSize = normShotSize(g.shotSize);
    const movement = normMovement(g.movement);
    const img = add(mkNode("image", `${g.title || `分镜${i + 1}`} · 分镜图`, colX, rowY, {
      prompt: g.imagePrompt, negative: g.negative || undefined, shotSize, movement,
      focal: g.focal || "", duration: g.duration || "5s", order: i + 1,
      status: "待生成", ratio, model: target, dialogue: g.dialogue, firstFrame: g.firstFrame,
    }));
    const vid = add(mkNode("video", `${g.title || `分镜${i + 1}`} · 视频`, colX + 390, rowY, {
      prompt: g.videoPrompt, negative: g.negative || undefined, shotSize, movement,
      focal: g.focal || "", duration: g.duration || "5s", order: i + 1,
      status: "待生成", ratio, model: target, dialogue: g.dialogue,
      firstFrame: g.firstFrame || "以左侧分镜图为首帧", lastFrame: g.lastFrame,
    }));
    edges.push(mkEdge(character.id, img.id), mkEdge(scene.id, img.id), mkEdge(style.id, img.id), mkEdge(img.id, vid.id));
    if (shotNodes.length > 0) edges.push(mkEdge(shotNodes[shotNodes.length - 1]!.id, vid.id));
    shotNodes.push(vid);
  });
  const tailX = ox + 790 + Math.ceil(genShots.length / 4) * 790 + 60;
  if (variant === "poster") {
    const poster = add(mkNode("image", "海报设计", tailX, oy + 200, {
      prompt: genShots[0]?.imagePrompt ?? "", ratio: "4:5", status: "待生成", model: target,
      content: gen.scriptContent.slice(0, 400),
    }));
    edges.push(mkEdge(character.id, poster.id), mkEdge(style.id, poster.id));
    return { nodes, edges };
  }
  const audio = add(mkNode("audio", "配音/音乐", tailX, oy + 40, {
    content: gen.audio.content, prompt: gen.audio.prompt, dialogue: gen.audio.dialogue, status: "已完成",
  }));
  const subtitle = add(mkNode("subtitle", "字幕", tailX, oy + 280, {
    content: gen.subtitle.content, status: "已完成",
  }));
  const edit = add(mkNode("edit", "剪辑/时间线", tailX + 390, oy + 160, {
    content: gen.edit.content, status: "已完成",
  }));
  const exp = add(mkNode("export", "导出成片", tailX + 780, oy + 160, {
    content: gen.exportPlan.content, status: "已完成",
  }));
  shotNodes.forEach((v) => edges.push(mkEdge(v.id, edit.id)));
  edges.push(mkEdge(script.id, audio.id), mkEdge(audio.id, subtitle.id), mkEdge(audio.id, edit.id), mkEdge(subtitle.id, edit.id), mkEdge(edit.id, exp.id));
  return { nodes, edges };
}

/** 单节点生成上下文：只来自与本节点连线、或被提示词 @ 到的节点。
 *  没连线没 @ 的全新节点返回空——绝不参考画布上其他节点/角色资产/
 *  历史成品，只按用户给的提示词生成（此前无条件塞整个项目上下文，
 *  新节点也会被旧角色带偏、出图和原先一模一样）。 */
function connectedContext(project: Project, node: CNode, extraUpstream: CNode[] = [], excludeIds: string[] = []): string {
  const mentioned = mentionedNodeIds(node.prompt, project.nodes);
  const seen = new Set<string>();
  const ups: CNode[] = [];
  for (const n of [
    ...project.edges.filter((e) => e.to === node.id)
      .map((e) => project.nodes.find((x) => x.id === e.from))
      .filter((n): n is CNode => !!n),
    ...project.nodes.filter((n) => n.id !== node.id && mentioned.has(n.id)),
    ...extraUpstream,
  ]) {
    // 停用的参考这次不发送：连线/@/未连线 @ 一律不进上下文，与预览清单一致
    if (n.id === node.id || seen.has(n.id) || excludeIds.includes(n.id) || lockLevelOf(node, n.id) === "停用") continue;
    seen.add(n.id); ups.push(n);
  }
  if (!ups.length) return "";
  return ups.map((r) =>
    `「${r.title}」（${TYPE_META[r.type].label}，锁${refLockOf(r)}）：${[r.content, r.prompt, r.note].filter((s) => s.trim()).join("\n").slice(0, PROMPT_MAX)}`,
  ).join("\n");
}

/** 全项目上下文：只给用户明确点「优化全部提示词」这类全板动作用，
 *  单节点生成一律走 connectedContext，不许偷参考没连线的节点 */
function projectContext(project: Project, excludeId?: string): string {
  const pick = (t: NodeType) => project.nodes.find((n) => n.type === t && n.id !== excludeId);
  const parts: string[] = [`项目：${project.name}`];
  const script = pick("script");
  if (script) parts.push(`剧本「${script.title}」：${(script.content || script.prompt).slice(0, PROMPT_MAX)}`);
  const ch = pick("character");
  if (ch) parts.push(`角色「${ch.title}」：${(ch.content || ch.prompt).slice(0, PROMPT_MAX)}${ch.note ? `；${ch.note}` : ""}`);
  const sc = pick("scene");
  if (sc) parts.push(`场景「${sc.title}」：${(sc.content || sc.prompt).slice(0, PROMPT_MAX)}${sc.note ? `；${sc.note}` : ""}`);
  const st = pick("style");
  if (st) parts.push(`风格「${st.title}」：${(st.content || st.prompt).slice(0, PROMPT_MAX)}`);
  const shots = project.nodes.filter((n) => n.type === "video" && n.order > 0).sort((a, b) => a.order - b.order);
  if (shots.length) parts.push(`分镜清单：${shots.map((n) => `${n.order}.${n.title}（景别${n.shotSize || "未选"}/运镜${n.movement || "未选"}）`).join("；")}`);
  return parts.join("\n");
}

/** 旧数据迁移：模型「自动选择」→ Muse；存量重名/裸默认名（多个「图片生成」）
 *  按上游来源与提示词推断改成唯一有意义的名字，手动改过的唯一名字不覆盖 */
function normalizeDoc(d: Doc): Doc {
  // 一次性：旧节点系统默认镜头参数清成未选（真选过有卡片记录的保留）；
  // 迁移后打标记，之后用户真选的值（含 35mm 这类和旧默认同名的）永不再清
  const migrateShot = !d.shotDefaultsMigrated;
  const fix = (nodes: CNode[]) => nodes.map((n) => {
    let out = n.model === "自动选择" || !n.model ? { ...n, model: ENGINE } : n;
    if (migrateShot) out = migrateLegacyShotDefaults(out);
    // 旧版报错迁移：上传图以 data: 内嵌时生成取图被浏览器拦下（Failed to fetch），
    // 现在已修复（本地解码+自动落盘），旧错误改成人话并指明点重试即可
    if (out.genError && out.genError.includes("Failed to fetch")) {
      out = { ...out, genError: "上次生成没成功：参考图当时读不出来（旧版把上传图内嵌在节点里，生成取图时被浏览器拦下）。现在已修复，点「重试」会重新取这张图真喂给模型生成。" };
    } else if (out.genError && /[0-9a-f]{16,}/i.test(out.genError)) {
      out = { ...out, genError: out.genError.replace(/[0-9a-f]{16,}/gi, "未命名素材") };
    }
    return out;
  });
  let projects = d.projects.map((p) => ({ ...p, nodes: repairNodeTitles(fix(p.nodes), p.edges).nodes }));
  let activeId = d.activeId;
  if (!d.wuxiaSeeded) {
    // 一次性：示例换成截图式武侠示例（替换旧雨夜示例，其余项目原样保留），打开即选中视频节点
    const wx = exampleProject();
    const oldIdx = projects.findIndex((p) => p.name.startsWith("示例 · 雨夜车站"));
    if (oldIdx >= 0) projects = projects.map((p, i) => (i === oldIdx ? wx : p));
    else projects = [wx, ...projects];
    activeId = wx.id;
  }
  return {
    ...d, projects, activeId, wuxiaSeeded: true, shotDefaultsMigrated: true,
    skills: d.skills.map((sk) => ({ ...sk, nodes: repairNodeTitles(fix(sk.nodes), sk.edges).nodes })),
    snapshots: d.snapshots.map((sn) => ({ ...sn, data: { ...sn.data, nodes: repairNodeTitles(fix(sn.data.nodes), sn.data.edges).nodes } })),
    refLib: refLibOf(d),
  };
}

function exampleProject(): Project {
  const heroine = mkNode("image", "图片节点 5 · 女主侠女", 40, 30, {
    content: "女主定妆图：23岁侠女，清冷出尘，黛绿薄纱外衫，长发半束，一手反握剑鞘一手持长剑。点选后可在下方生成面板让Muse生成定妆图，或上传图片替换卡面。",
    prompt: "古风武侠电影定妆图，23岁侠女，清冷出尘，黛绿薄纱外衫，长发半束，一手反握剑鞘一手持长剑，灰色影棚背景，柔和侧光，35mm胶片质感，浅景深，电影感写实",
    note: "一致性锁定词：23岁侠女、黛绿薄纱外衫、长发半束、清冷出尘",
    ratio: "16:9", resolution: "2K", status: "待生成", order: 0,
  });
  const hero = mkNode("image", "图片节点 4 · 男主剑客", 40, 320, {
    content: "男主定妆图：28岁剑客，英气清俊，黑色面巾遮住口鼻只露眉眼，青灰宽袖劲装，腰间佩剑。点选后可在下方生成面板让Muse生成定妆图，或上传图片替换卡面。",
    prompt: "古风武侠电影定妆图，28岁剑客，英气清俊，黑色面巾遮住口鼻只露眉眼，青灰宽袖劲装，腰间佩剑，手握长剑，灰色影棚背景，柔和侧光，35mm胶片质感，浅景深，电影感写实",
    note: "一致性锁定词：28岁剑客、黑色面巾、青灰宽袖劲装、腰间佩剑",
    ratio: "16:9", resolution: "2K", status: "待生成", order: 0,
  });
  const video = mkNode("video", "视频节点 8", 560, 175, {
    content: "竹林对决：女主与男主在竹林间交手，竹叶纷飞。左侧两张定妆图已连线喂给本节点作参考，在下方生成面板用 @图片1 @图片2 引用角色，选风格/配色/构图/节奏/相机后点「Muse生成」。",
    prompt: "15秒古风武侠电影实拍，电影感写实，35mm胶片质感，浅景深，电影级宽银幕画幅。@图片1 女主23岁侠女，清冷出尘，黛绿薄纱外衫，长发半束，一手反握剑鞘一手持长剑；@图片2 男主28岁剑客，英气清俊，黑色面巾遮住口鼻只露眉眼，青灰宽袖劲装，腰间佩剑。竹林深处，薄雾与斜射晨光，竹叶纷飞：女主踏竹借力腾空，剑光如练直取男主面门；男主侧身避开，青灰衣袖翻卷，反手拔剑格挡，两剑相击火花四溅；镜头环绕跟拍，衣袂与竹叶同框飞舞；最后两人落在倾斜的竹竿上对峙，剑尖相抵，呼吸微喘，竹林归于寂静。动作连贯真实，武打设计干净利落，人物形象与参考图严格一致。",
    negative: "模糊，变形，多余手指，面部崩坏，服装变色，文字水印，字幕，低画质，动作僵硬",
    ratio: "16:9", resolution: "720P", duration: "15s", status: "待生成", order: 1,
    shotSize: "全景", movement: "环绕", focal: "35mm", lighting: "竹林晨光斜射", style: "古风武侠电影实拍",
    firstFrame: "竹林全景，女主踏竹腾空，男主立于竹竿之上", lastFrame: "两人落在倾斜竹竿上对峙，剑尖相抵",
    count: "1个", sound: true, refMode: "全能参考",
  });
  return {
    id: uid(), name: "未命名项目", tabLabel: "画布 1",
    nodes: [heroine, hero, video],
    edges: [mkEdge(heroine.id, video.id), mkEdge(hero.id, video.id)],
    vx: 70, vy: 90, zoom: 0.72, updatedAt: Date.now(),
  };
}

function seedDoc(): Doc {
  const p = exampleProject();
  return {
    projects: [p], activeId: p.id, favBuiltin: [], skills: [], snapshots: [], wuxiaSeeded: true, shotDefaultsMigrated: true, refLib: defaultRefLib(),
    assets: [
      { id: uid(), category: "角色", name: "女主侠女（示例）", desc: "23岁侠女，清冷出尘，黛绿薄纱外衫，长发半束", refUrl: "", lockWords: "23岁侠女、黛绿薄纱外衫、长发半束、清冷出尘", extra: "三视图：正/侧/背全身，同一妆造" },
      { id: uid(), category: "角色", name: "男主剑客（示例）", desc: "28岁剑客，黑色面巾，青灰宽袖劲装，腰间佩剑", refUrl: "", lockWords: "28岁剑客、黑色面巾、青灰宽袖劲装、腰间佩剑", extra: "三视图：正/侧/背全身，同一妆造" },
      { id: uid(), category: "场景", name: "竹林（示例）", desc: "竹林深处，薄雾，斜射晨光，竹叶纷飞", refUrl: "", lockWords: "竹林、薄雾、斜射晨光、竹叶纷飞", extra: "" },
      { id: uid(), category: "风格", name: "古风武侠电影实拍", desc: "35mm胶片质感，浅景深，电影级宽银幕画幅", refUrl: "", lockWords: "古风武侠电影实拍，35mm胶片质感，浅景深", extra: "" },
    ],
  };
}

interface BuiltinSkill { id: string; name: string; desc: string; genre: string; shots: number; variant: string; ideaHint: string }
const BUILTIN_SKILLS: BuiltinSkill[] = [
  { id: "sk-storyboard", name: "分镜图生成", desc: "一句话想法 → 剧本+角色+场景+批量分镜图节点", genre: "短片", shots: 6, variant: "full", ideaHint: "描述你的故事" },
  { id: "sk-script-film", name: "剧本转短片", desc: "剧本拆成完整短片生产链：分镜→视频→配音→剪辑→导出", genre: "短片", shots: 8, variant: "full", ideaHint: "粘贴或概括剧本" },
  { id: "sk-script-comic", name: "剧本转漫剧", desc: "竖屏漫剧链：国漫风格、9:16、批量分镜", genre: "漫剧", shots: 8, variant: "full", ideaHint: "漫剧故事梗概" },
  { id: "sk-character", name: "角色资产提取", desc: "从故事提取主角，做三视图与一致性锁定词", genre: "短片", shots: 2, variant: "full", ideaHint: "角色是什么样的人" },
  { id: "sk-scene", name: "场景概念设计", desc: "主场景概念图 + 氛围光影设定", genre: "短片", shots: 2, variant: "full", ideaHint: "场景在哪里、什么氛围" },
  { id: "sk-poster", name: "海报设计", desc: "角色+风格 → 电影海报节点（4:5竖版）", genre: "短片", shots: 1, variant: "poster", ideaHint: "海报主题" },
  { id: "sk-prompt", name: "电影感提示词生成", desc: "每镜自动写好主体/动作/景别/运镜/光影/连续性/负面词", genre: "短片", shots: 6, variant: "full", ideaHint: "你的画面想法" },
  { id: "sk-remotion", name: "代码成片 / Remotion", desc: "节点链末端改为代码成片思路：字幕动效、数据可视化、程序化剪辑", genre: "知识科普", shots: 4, variant: "full", ideaHint: "要程序化生成什么" },
  { id: "sk-knowledge", name: "知识科普", desc: "钩子提问→分步讲解→总结，适合口播+画面演示", genre: "知识科普", shots: 6, variant: "full", ideaHint: "要讲清什么知识点" },
  { id: "sk-mv", name: "MV", desc: "音乐驱动：舞台光、节奏卡点、情绪画面", genre: "MV", shots: 8, variant: "full", ideaHint: "歌曲情绪与画面" },
];

function download(name: string, text: string, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
/* 成品下载：旧做法是 <a href="./blobs/…" download> 直链——文件地址与页面不同源时
   浏览器会忽略 download 属性，点击变成跳转/被沙盒拦下，表现为「点了没反应」。
   改为先把文件真取回来（取不到当场报原因），再用本地 blob 地址保存：
   触屏设备优先系统保存面板（存到文件/相册），桌面走浏览器下载。 */
const dlSize = (n: number): string =>
  n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB`
  : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(2)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`;
async function downloadMedia(url: string, baseName: string, kind: "video" | "image", notify: (t: string) => void): Promise<boolean> {
  const label = kind === "video" ? "视频" : "图片";
  if (!url) { notify(`还没有${label}成品，先点Muse生成`); return false; }
  notify(`正在取「${baseName}」${label}文件…`);
  let blob: Blob;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`服务器返回 ${res.status}，文件可能已被删除或还没生成完`);
    blob = await res.blob();
  } catch (e) {
    notify(`下载失败：取不到${label}文件（${e instanceof Error ? e.message : "网络错误"}）。点下载可重试，或点「打开原文件」另存`);
    return false;
  }
  if (blob.size === 0) { notify(`下载失败：「${baseName}」文件是空的（0 字节），重新生成后再下载`); return false; }
  const ext = ({ "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
    "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" } as Record<string, string>)[blob.type]
    ?? (kind === "video" ? "mp4" : "png");
  const filename = `${baseName.replace(/[\\/:*?"<>|]/g, "_").trim() || "成品"}.${ext}`;
  const file = new File([blob], filename, { type: blob.type || (kind === "video" ? "video/mp4" : "image/png") });
  // 触屏（手机/平板）浏览器下载常被拦，优先系统保存面板
  if (window.matchMedia?.("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      notify(`已打开保存面板：${filename}（${dlSize(blob.size)}），选「存储到文件/相册」完成保存`);
      return true;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") { notify("已取消保存，点下载可重新保存"); return false; }
      // 保存面板不可用就落到下面的浏览器下载，不静默失败
    }
  }
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
  notify(`已开始下载 ${filename}（${dlSize(blob.size)}）。若没看到下载，点「打开原文件」后右键/长按另存`);
  return true;
}
async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta);
    ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}

const PROMPT_PRESETS = [
  { name: "电影级视频提示词", text: "【主体】【动作】起势-过程-落点【景别/机位】【运镜】【光影】【氛围】【连续性】，动作连贯真实，人物形象与参考图严格一致" },
  { name: "角色定妆图", text: "角色定妆图，纯色影棚背景，柔和侧光，服装妆造完整，面部特征清晰，电影感写实，35mm胶片质感，浅景深" },
  { name: "场景概念图", text: "场景概念设计图，空间纵深明确，标志性元素突出，电影氛围光，写实渲染，无人物" },
  { name: "产品广告镜头", text: "产品居中，缓慢环绕推近，柔和棚拍光，背景干净，质感细节拉满，结尾定格留白放标题" },
];

/* ================= 主组件 ================= */
type View = "canvas" | "board" | "assets" | "skills" | "director" | "reflib" | "editor";
const inp = "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[13px] text-[#f2f2f5] placeholder:text-[#6f6f79]";
const btn = "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[13px] text-[#d6d6dc] hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap";
const btnAccent = "inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#111113] hover:bg-[#e4e4e7] transition-colors whitespace-nowrap";
const glass = "border border-white/10 bg-[#17171a]/85 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl";
const TYPE_ICONS: Record<NodeType, typeof FileText> = {
  script: PenLine, character: User, scene: Mountain, item: Package, style: Palette,
  image: ImageIcon, video: Video, audio: Music, subtitle: Captions, edit: Scissors, export: Share, director: DirectorIcon,
};
const TYPE_GRADIENT: Record<NodeType, string> = {
  script: "linear-gradient(140deg,#2a2738,#17171f 60%,#101014)",
  character: "linear-gradient(140deg,#3a2730,#1d171c 60%,#121013)",
  scene: "linear-gradient(140deg,#1e332b,#141d1a 60%,#101312)",
  item: "linear-gradient(140deg,#38301e,#1f1b14 60%,#131210)",
  style: "linear-gradient(140deg,#352238,#1e1622 60%,#121014)",
  image: "linear-gradient(140deg,#22304a,#161c2a 55%,#101218)",
  video: "linear-gradient(140deg,#3d2f1a,#241c12 55%,#14110d)",
  audio: "linear-gradient(140deg,#1e3040,#151e28 60%,#101216)",
  subtitle: "linear-gradient(140deg,#2c2c30,#1a1a1e 60%,#111113)",
  edit: "linear-gradient(140deg,#3a2a1e,#211913 60%,#131110)",
  export: "linear-gradient(140deg,#213626,#161f19 60%,#101311)",
  director: "linear-gradient(140deg,#1e3448,#15222e 60%,#10151c)",
};

export function App() {
  const stateQuery = useQuery({ queryKey: ["workspace"], queryFn: () => api.getState({}) });
  const [doc, setDoc] = useState<Doc | null>(null);
  const [view, setView] = useState<View>("canvas");
  const [sel, setSel] = useState<string[]>([]);
  const [selEdge, setSelEdge] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"已保存" | "保存中…" | "未保存" | "保存失败">("已保存");
  const [toast, setToast] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [showSnap, setShowSnap] = useState(false);
  const [agentIdea, setAgentIdea] = useState("");
  const [agentGenre, setAgentGenre] = useState("短片");
  const [agentShots, setAgentShots] = useState(6);
  const [agentNewProject, setAgentNewProject] = useState(true);
  const [mode, setMode] = useState<"agent" | "manual">("agent");
  const [showProjects, setShowProjects] = useState(false);
  const [nodeMenu, setNodeMenu] = useState<null | { x: number; y: number; wx: number; wy: number }>(null);
  const [agentTarget, setAgentTarget] = useState(ENGINE);
  const [genState, setGenState] = useState<Record<string, { state: "loading" | "error"; msg?: string }>>({});
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState("");
  const [skillBusy, setSkillBusy] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [leftPanel, setLeftPanel] = useState<null | "nodes" | "all">(null);
  const [presetOpen, setPresetOpen] = useState<string | null>(null);
  const [atMenu, setAtMenu] = useState<null | { target: "panel" | "expand"; nodeId: string; atIndex: number; query: string; typedLen: number; cat: string | null; active: number }>(null);
  const panelPromptRef = useRef<HTMLTextAreaElement | null>(null);
  const expandPromptRef = useRef<HTMLTextAreaElement | null>(null);
  const [refPicker, setRefPicker] = useState<null | "canvas" | "roles" | "presets" | "more" | "effects">(null);
  const [refStripOpen, setRefStripOpen] = useState(true);
  const [roleGender, setRoleGender] = useState("全部");
  const [roleAge, setRoleAge] = useState("全部");
  const [roleCulture, setRoleCulture] = useState("全部");
  const [downstream, setDownstream] = useState<null | { nodeId: string; x: number; y: number }>(null);
  const [fullscreenId, setFullscreenId] = useState<string | null>(null);
  const [promptExpand, setPromptExpand] = useState<null | { nodeId: string; draft: string }>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<null | { kind: "blank" | "node"; nodeId?: string; x: number; y: number; wx: number; wy: number }>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [toolModal, setToolModal] = useState<null | { kind: string; nodeId: string }>(null);
  /* 存入参考图库弹窗：选分类后存（节点图/生成结果共用） */
  const [refLibSave, setRefLibSave] = useState<null | { name: string; refUrl: string; source: string; catId: string }>(null);
  const [reversingIds, setReversingIds] = useState<Record<string, boolean>>({});
  /* 真换图种子：每个节点一个待用种子，生成前预览显示的就是它，点生成用它、
     生成后自动换新种子——每次重新生成种子必然不同，不会再出同一张 */
  const seedRef = useRef<Record<string, number>>({});
  const [, setSeedTick] = useState(0);
  const peekSeed = (nodeId: string) => {
    if (!seedRef.current[nodeId]) seedRef.current[nodeId] = newSeed();
    return seedRef.current[nodeId]!;
  };
  const rollSeed = (nodeId: string) => { seedRef.current[nodeId] = newSeed(); setSeedTick((t) => t + 1); };
  const [previewOpenId, setPreviewOpenId] = useState<string | null>(null);
  /* 生成面板信息长条（本次参考/生效参数/时长）默认折成一行，点展开看全文，
     不再把提示词输入区挤出面板、不用把面板放到最大才够得着添加文本 */
  const [panelInfoOpen, setPanelInfoOpen] = useState<Record<string, boolean>>({});
  /* 提示词助手：大白话 → 结构化扩写 → 可编辑填回。内容持久保留（localStorage），
     点画布别处/选节点/拖画布都不关闭，只有浮窗自己的最小化/关闭才收起，
     收起后右侧常驻黄色入口一点就回来，文字/选图/结果都不丢 */
  const [assistant, setAssistant] = useState<AssistantState | null>(() => loadAssistantContent());
  /* 助手选图来源页签：节点图（含 @上游）/ 参考图库 / 资产库，本地上传走文件框 */
  const [assistantPicker, setAssistantPicker] = useState<null | "nodes" | "reflib" | "assets">(null);
  /* 提示词助手是浮窗不是弹窗：悬浮画布一侧，可拖标题栏移动、拖右下角调大小；
     打开时画布照常操作选节点选图，点别处不关闭。min=true 表示已收起，
     此时渲染右侧常驻黄色入口。位置/大小记住，异常值自动拉回可见区；
     刷新恢复了旧内容时先收起成入口，不突然弹窗挡画布 */
  const [assistantWin, setAssistantWin] = useState<{ x: number | null; y: number | null; w: number; h: number | null; min: boolean }>(() => {
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    try {
      const hasContent = !!localStorage.getItem(ASSISTANT_CONTENT_KEY);
      const raw = localStorage.getItem("wu-xian-hua-bu:assistant-win");
      if (raw) {
        const v = JSON.parse(raw) as { x?: unknown; y?: unknown; w?: unknown; h?: unknown; min?: boolean };
        const h = num(v.h);
        return {
          x: num(v.x), y: num(v.y),
          w: Math.min(720, Math.max(320, num(v.w) ?? 430)),
          h: h == null ? null : Math.min(4000, Math.max(240, h)),
          min: hasContent ? true : !!v.min,
        };
      }
      return { x: null, y: null, w: 430, h: null, min: hasContent };
    } catch { /* 读不到就用默认右上角 */ }
    return { x: null, y: null, w: 430, h: null, min: false };
  });
  const assistantWinRef = useRef(assistantWin);
  assistantWinRef.current = assistantWin;
  const persistAssistantWin = (win: typeof assistantWin) => {
    try { localStorage.setItem("wu-xian-hua-bu:assistant-win", JSON.stringify(win)); } catch { /* 存不下不影响使用 */ }
  };
  const assistantDragRef = useRef<null | { mode: "move" | "resize"; px: number; py: number; x: number; y: number; w: number; h: number }>(null);
  const startAssistantDrag = (e: RPE<HTMLDivElement>, mode: "move" | "resize", left: number, top: number, w: number, h: number) => {
    if (mode === "move" && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    assistantDragRef.current = { mode, px: e.clientX, py: e.clientY, x: left, y: top, w, h };
  };
  const moveAssistantDrag = (e: RPE<HTMLDivElement>) => {
    const d = assistantDragRef.current;
    if (!d) return;
    const dx = e.clientX - d.px; const dy = e.clientY - d.py;
    if (d.mode === "move") {
      const w = Math.min(assistantWinRef.current.w, window.innerWidth - 16);
      setAssistantWin((win) => ({
        ...win,
        x: Math.min(Math.max(8, d.x + dx), Math.max(8, window.innerWidth - w - 8)),
        // 标题栏永远完整留在视口内，拖不出去找不到
        y: Math.min(Math.max(8, d.y + dy), Math.max(8, window.innerHeight - 56)),
      }));
    } else {
      setAssistantWin((win) => ({
        ...win,
        w: Math.min(720, Math.max(320, d.w + dx)),
        h: Math.min(window.innerHeight - 24, Math.max(240, d.h + dy)),
      }));
    }
  };
  const endAssistantDrag = () => {
    if (!assistantDragRef.current) return;
    assistantDragRef.current = null;
    persistAssistantWin(assistantWinRef.current);
  };
  /* 收起 = 只藏浮窗、留右侧常驻入口，内容/位置/大小全保留；展开 = 原样回来 */
  const dockAssistant = () => setAssistantWin((win) => { const next = { ...win, min: true }; persistAssistantWin(next); return next; });
  const expandAssistant = () => setAssistantWin((win) => { const next = { ...win, min: false }; persistAssistantWin(next); return next; });
  /* 彻底关闭并清空（入口旁的小 ×）：之后黄色按钮重新打开是全新助手 */
  const discardAssistant = () => { setAssistant(null); setAssistantPicker(null); setAssistantError(""); };
  /* 助手内容随改随存，刷新后收起状态恢复，一点入口就回来 */
  useEffect(() => { saveAssistantContent(assistant); }, [assistant]);
  /* 窗口变小/刷新后位置异常：自动把浮窗拉回可见区并记住修正后的位置 */
  useEffect(() => {
    const clampToViewport = () => {
      setAssistantWin((win) => {
        const w = Math.min(win.w, Math.max(280, window.innerWidth - 16));
        const x = win.x == null ? null : Math.min(Math.max(8, win.x), Math.max(8, window.innerWidth - w - 8));
        const y = win.y == null ? null : Math.min(Math.max(8, win.y), Math.max(8, window.innerHeight - 56));
        if (x === win.x && y === win.y) return win;
        const next = { ...win, x, y };
        persistAssistantWin(next);
        return next;
      });
    };
    clampToViewport();
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [assistantError, setAssistantError] = useState("");
  /* 多开对比：最多并排 4 个图片/视频画面，底部抽屉可收起 */
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(true);
  const [compareSyncZoom, setCompareSyncZoom] = useState(true);
  const [compareGrid, setCompareGrid] = useState(false);
  /* 生成面板尺寸：拖边框调整，记住（localStorage），双击边框恢复默认。
     存储键升 v2：旧版警告整块展开时被迫放到最大的尺寸作废一次，回到合理默认大小，之后拖多大仍记住 */
  const [panelSize, setPanelSize] = useState<{ w: number | null; h: number | null }>(() => {
    try {
      const raw = localStorage.getItem("wu-xian-hua-bu:gen-panel-size-v2");
      if (raw) { const v = JSON.parse(raw) as { w?: number; h?: number }; return { w: v.w ?? null, h: v.h ?? null }; }
    } catch { /* 读不到就用默认 */ }
    return { w: null, h: null };
  });
  /* 生成面板位置：拖握把/空白处独立拖动（不动节点），相对节点的偏移量记住
     （localStorage），刷新后还在原位；切换节点时按同一偏移贴近新节点并钳制在可视区 */
  const [panelOffset, setPanelOffset] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem("wu-xian-hua-bu:gen-panel-pos");
      if (raw) { const v = JSON.parse(raw) as { x?: number; y?: number }; return { x: v.x ?? 0, y: v.y ?? 0 }; }
    } catch { /* 读不到就用默认位置 */ }
    return { x: 0, y: 0 };
  });
  const [panelDragging, setPanelDragging] = useState(false);
  const genPanelRef = useRef<HTMLDivElement | null>(null);
  const panelDragRef = useRef<null | { dir: string; x: number; y: number; w: number; h: number; ox: number; oy: number; top: number; left: number; baseLeft: number; baseTop: number }>(null);
  /* 拖动面板：握把按下即抓起；鼠标/笔按住空白处移动超过阈值即抓起（不用先长按）；
     触屏按住空白处长按 350ms 抓起，先移动则按面板内滚动处理 */
  const panelMoveRef = useRef<null | {
    pointerId: number; pointerType: string; el: HTMLDivElement;
    startX: number; startY: number;
    startLeft: number; startTop: number; baseLeft: number; baseTop: number;
    active: boolean; lastOffset: { x: number; y: number };
    timer: ReturnType<typeof setTimeout> | null;
  }>(null);
  const panelJustDraggedRef = useRef(0);
  const persistPanelSize = (w: number | null, h: number | null) => {
    try {
      if (w == null && h == null) localStorage.removeItem("wu-xian-hua-bu:gen-panel-size-v2");
      else localStorage.setItem("wu-xian-hua-bu:gen-panel-size-v2", JSON.stringify({ w, h }));
    } catch { /* 存不下不影响使用 */ }
  };
  const persistPanelPos = (x: number, y: number) => {
    try {
      if (x === 0 && y === 0) localStorage.removeItem("wu-xian-hua-bu:gen-panel-pos");
      else localStorage.setItem("wu-xian-hua-bu:gen-panel-pos", JSON.stringify({ x, y }));
    } catch { /* 存不下不影响使用 */ }
  };
  /* 提示词文本框高度：null = 自动（默认 188px 约 7 行，随内容增高到上限后框内滚动）；
     拖把手定高后记住（localStorage），双击把手恢复自动。不靠压缩文本框给警告/信息条腾地方 */
  const [promptBoxH, setPromptBoxH] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem("wu-xian-hua-bu:prompt-box-h");
      if (raw) { const v = JSON.parse(raw) as number; if (Number.isFinite(v)) return Math.min(560, Math.max(96, v)); }
    } catch { /* 读不到就用自动高度 */ }
    return null;
  });
  const [promptContentH, setPromptContentH] = useState(0);
  const promptBoxDragRef = useRef<null | { y: number; h: number }>(null);
  const persistPromptBoxH = (h: number | null) => {
    try {
      if (h == null) localStorage.removeItem("wu-xian-hua-bu:prompt-box-h");
      else localStorage.setItem("wu-xian-hua-bu:prompt-box-h", JSON.stringify(h));
    } catch { /* 存不下不影响使用 */ }
  };
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [agentReasoning, setAgentReasoning] = useState<"auto" | "manual">("manual");
  const [agentHistOpen, setAgentHistOpen] = useState(false);
  const [nodeQuery, setNodeQuery] = useState("");
  const [nodeTypeFilter, setNodeTypeFilter] = useState("全部");
  const [nodeRatingFilter, setNodeRatingFilter] = useState(0);
  const [nodeTagFilter, setNodeTagFilter] = useState("");
  const [nodeSort, setNodeSort] = useState("默认");
  const [nodeItemMenu, setNodeItemMenu] = useState<string | null>(null);
  const [featureQuery, setFeatureQuery] = useState("");
  const clipboardRef = useRef<CNode[]>([]);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetRef = useRef<string | null>(null);
  const [optimizeError, setOptimizeError] = useState("");
  const historyRef = useRef<{ undo: string[]; redo: string[] }>({ undo: [], redo: [] });
  const [, setHistTick] = useState(0);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [tool, setTool] = useState<"select" | "box" | "hand">("select");
  /* 根容器实际尺寸（已扣除安全区）：底部面板按它定位，避免按整窗高度算出界被裁 */
  const [rootSize, setRootSize] = useState({ w: 1280, h: 800, safeBottom: 0 });
  const rootObsRef = useRef<ResizeObserver | null>(null);
  const rootRefCb = (el: HTMLDivElement | null) => {
    rootObsRef.current?.disconnect(); rootObsRef.current = null;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      /* 底部悬浮控件用 bottom-safe-offset 浮在安全区上方，面板预留必须把这段算进去 */
      const safeBottom = parseFloat(getComputedStyle(el).getPropertyValue("--twsa-safe-area-inset-bottom")) || 0;
      setRootSize((prev) => (Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5 && Math.abs(prev.safeBottom - safeBottom) < 0.5
        ? prev : { w: r.width, h: r.height, safeBottom }));
    };
    update();
    const ro = new ResizeObserver(update); ro.observe(el); rootObsRef.current = ro;
  };
  const [toolbarMorePos, setToolbarMorePos] = useState<{ x: number; y: number } | null>(null);
  /* 打开右侧属性面板：先清掉可能残留的 presetOpen 透明遮罩，避免盖住面板吃掉关闭点击 */
  const openNodePanel = () => { setPresetOpen(null); setToolbarMorePos(null); setShowPanel(true); };
  const [spaceHeld, setSpaceHeld] = useState(false);
  const spaceRef = useRef(false);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragRef = useRef<null | {
    kind: "pan" | "node" | "box" | "connect" | "touch-pending" | "resize";
    startX: number; startY: number; moved: boolean;
    nodeId?: string; offsets?: Record<string, { dx: number; dy: number }>;
    fromId?: string; curX?: number; curY?: number; startW?: number; startH?: number;
    additive?: boolean; baseSel?: string[];
  }>(null);
  const [boxRect, setBoxRect] = useState<null | { x: number; y: number; w: number; h: number }>(null);
  const [tempLine, setTempLine] = useState<null | { x1: number; y1: number; x2: number; y2: number }>(null);
  const saveMut = useMutation({ mutationFn: (data: string) => api.saveState({ data }) });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstLoad = useRef(true);

  useEffect(() => {
    if (doc || stateQuery.isPending) return;
    if (stateQuery.data?.data) {
      try {
        const loaded = normalizeDoc(JSON.parse(stateQuery.data.data) as Doc);
        setDoc(loaded);
        const active = loaded.projects.find((p) => p.id === loaded.activeId);
        const vid = active?.nodes.find((n) => n.type === "video" && n.title.startsWith("视频节点"));
        if (vid && active?.tabLabel === "画布 1") setSel([vid.id]);
        return;
      } catch { /* fall through */ }
    }
    if (stateQuery.data || stateQuery.isError) {
      const seeded = seedDoc();
      setDoc(seeded);
      const vid = seeded.projects[0]?.nodes.find((n) => n.type === "video");
      if (vid) setSel([vid.id]);
    }
  }, [stateQuery.data, stateQuery.isPending, stateQuery.isError, doc]);

  const project = useMemo(() => doc?.projects.find((p) => p.id === doc.activeId) ?? doc?.projects[0] ?? null, [doc]);
  /* 提示词文本框自动增高：量内容真实高度（换行随面板宽度变），面板渲染时取
     max(默认 7 行, 内容高) 并封顶，超上限框内滚动；拖把手定高后以手动高度为准 */
  const selPromptText = sel.length === 1 ? project?.nodes.find((n) => n.id === sel[0])?.prompt ?? "" : "";
  useEffect(() => {
    const el = panelPromptRef.current;
    if (!el) return;
    const prev = el.style.height;
    el.style.height = "auto";
    const h = el.scrollHeight + 2;
    el.style.height = prev;
    setPromptContentH((cur) => (Math.abs(cur - h) > 1 ? h : cur));
  }, [selPromptText, sel, panelSize.w, rootSize.w, view]);
  const compareProjectRef = useRef<string | null>(null);
  useEffect(() => {
    if (!project) return;
    if (compareProjectRef.current && compareProjectRef.current !== project.id) setCompareIds([]);
    compareProjectRef.current = project.id;
  }, [project?.id]);

  const scheduleSave = useCallback((d: Doc) => {
    setSaveState("未保存");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaveState("保存中…");
      saveMut.mutate(JSON.stringify(d), {
        onSuccess: () => setSaveState("已保存"),
        onError: () => setSaveState("保存失败"),
      });
    }, 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateDoc = useCallback((fn: (d: Doc) => Doc) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      if (firstLoad.current) { firstLoad.current = false; }
      scheduleSave(next);
      return next;
    });
  }, [scheduleSave]);

  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };
  /* 切换画布工具并浮条提示当前模式（双击空白 / V / H / 左下图标共用） */
  const switchTool = (t: "select" | "box" | "hand") => {
    setTool(t);
    showToast(t === "hand"
      ? "手型模式：拖空白移动画布 · 双击空白切回选择"
      : t === "box"
        ? "框选模式：拖空白框选节点 · 双击空白切到手型"
        : "选择模式：点选节点，拖空白框选 · 双击空白切到手型");
  };

  /* ---------- 生成任务队列：轮询 + 成品回填节点 ---------- */
  const jobsQuery = useQuery({
    queryKey: ["genJobs", project?.id ?? ""],
    queryFn: () => api.listGenJobs({ projectId: project?.id ?? "" }),
    enabled: !!project,
    refetchInterval: (q) => ((q.state.data?.jobs ?? []).some(jobActive) ? 4000 : false),
  });
  const jobsByNode = useMemo(() => {
    // 同批多张时优先显示还在生成的那张（序号最小的先），全部结束才显示最新一张；
    // 只认最新一张会让「还有一张在生成」被误判成已完成、也能误点重新生成
    const map: Record<string, GenJob> = {};
    for (const j of jobsQuery.data?.jobs ?? []) {
      const cur = map[j.nodeId];
      if (!cur) { map[j.nodeId] = j; continue; }
      if (jobActive(j) && (!jobActive(cur) || j.batchIndex < cur.batchIndex)) map[j.nodeId] = j;
    }
    return map;
  }, [jobsQuery.data]);
  const anyJobActive = Object.values(jobsByNode).some(jobActive);
  const [, setJobTick] = useState(0);
  useEffect(() => {
    if (!anyJobActive) return;
    const t = setInterval(() => setJobTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [anyJobActive]);
  const appliedJobsRef = useRef<Set<string>>(new Set());
  const jobsFirstLoadRef = useRef(true);
  useEffect(() => {
    const jobs = jobsQuery.data?.jobs;
    if (!jobs || !doc) return;
    const silent = jobsFirstLoadRef.current;
    jobsFirstLoadRef.current = false;
    // 每张任务都要回填：此前只处理每个节点最新一张，选 2个 时另一张
    // 即使生成了也不会进节点历史/卡面。按创建时间+同批序号顺序逐张处理。
    const ordered = [...jobs].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.batchIndex - b.batchIndex);
    for (const job of ordered) {
      if (job.status !== "done" && job.status !== "failed") continue;
      const key = `${job.id}:${job.status}:${job.updatedAt}`;
      if (appliedJobsRef.current.has(key)) continue;
      appliedJobsRef.current.add(key);
      const proj = doc.projects.find((x) => x.id === job.projectId);
      const node = proj?.nodes.find((n) => n.id === job.nodeId);
      if (!proj || !node) continue;
      const alreadyApplied = node.lastAppliedJobId === job.id
        || (node.appliedJobIds ?? []).includes(job.id)
        || (!!job.resultUrl && (node.history ?? []).some((h) => h.url === job.resultUrl));
      const markApplied = (n: CNode): CNode => ({
        ...n,
        lastAppliedJobId: job.id,
        appliedJobIds: [job.id, ...(n.appliedJobIds ?? []).filter((x) => x !== job.id)].slice(0, 80),
      });
      const patchJobNode = (fn: (n: CNode) => CNode) => updateDoc((d) => ({
        ...d,
        projects: d.projects.map((x) => x.id !== job.projectId ? x : {
          ...x, nodes: x.nodes.map((n) => n.id !== job.nodeId ? n : fn(n)),
        }),
      }));
      const bl = batchLabelOf(job);
      if (job.status === "done" && job.resultUrl) {
        if (alreadyApplied) {
          // 这版早已回填过：用户可能已删图或恢复了旧版，绝不把旧成品贴回来
          if (!(node.appliedJobIds ?? []).includes(job.id)) patchJobNode(markApplied);
          continue;
        }
        patchJobNode((n) => {
          // 同批后序号先完成时卡面停在后序号；先序号后完成只进历史不换卡面。
          // 新的一批（batchId 不同）或单张生成则正常换卡面。
          const sameBatch = !!job.batchId && n.lastGenBatchId === job.batchId;
          const becomeCurrent = !sameBatch || job.batchIndex >= (n.lastGenBatchIndex ?? 0);
          const siblings = jobs.filter((j) => j.batchId && j.batchId === job.batchId);
          const siblingFailed = siblings.some((j) => j.status === "failed");
          return {
            ...markApplied(n),
            status: "已完成" as Status,
            // 同批有失败张时保留失败提示，不许用成功把失败静默盖掉
            genError: siblingFailed ? n.genError : "",
            history: [{
              at: Date.now(),
              label: `${job.kind === "video" ? "Muse生成视频" : "Muse生成图片"}${bl ? ` · ${bl}` : ""}`,
              url: job.resultUrl,
              prompt: job.prompt, seed: job.seed || undefined, variation: job.variation || undefined,
              jobId: job.id,
              negative: job.recordComplete ? job.negative : undefined,
              dialogue: job.recordComplete ? job.dialogue : undefined,
              instruction: job.instruction || undefined,
              paramsSummary: job.paramsSummary || undefined,
              refsLabel: job.refsUsed.length || job.textRefsUsed.length
                ? [...job.refsUsed.map((r) => `参考图「${r.title}」锁${r.lock}·${r.lockLevel}`),
                   ...job.textRefsUsed.map((r) => `文字参考「${r.title}」锁${r.lock}`)].join("；")
                : "无参考图，只按提示词生成",
            }, ...(n.history ?? [])].slice(0, 30),
            ...(becomeCurrent
              ? {
                  lastGenBatchId: job.batchId, lastGenBatchIndex: job.batchIndex,
                  ...(job.kind === "video" ? { videoUrl: job.resultUrl } : { refUrl: job.resultUrl }),
                }
              : {}),
          };
        });
        if (!silent) showToast(job.kind === "video"
          ? `「${node.title}」${bl ? `${bl} ` : ""}视频已生成（种子 #${job.seed}），点节点即可播放`
          : `「${node.title}」${bl ? `${bl} ` : ""}新图已生成（种子 #${job.seed} · ${job.variation || "明显变化"}），${job.batchTotal > 1 ? "每张都在版本历史里可切换恢复" : "旧版在版本历史里可恢复"}`);
      } else if (job.status === "failed") {
        if (alreadyApplied) continue;
        const siblings = job.batchId ? jobs.filter((j) => j.batchId === job.batchId) : [job];
        const siblingDone = siblings.some((j) => j.status === "done" && j.resultUrl);
        const siblingActive = siblings.some(jobActive);
        const msg = job.batchTotal > 1
          ? `${bl}生成失败：${job.error}${siblingDone ? "。同批其他张已保留在节点与版本历史里。" : siblingActive ? "。同批其他张还在生成，完成后会回填。" : "。同批没有一张成功。"}`
          : job.error;
        patchJobNode((n) => ({
          ...markApplied(n),
          // 一张失败不吞其他张：有成品/还有在生成的，状态与卡面不动，只明示哪张失败
          status: siblingDone || siblingActive || n.refUrl || n.videoUrl ? n.status : "待生成" as Status,
          genError: msg,
        }));
        if (!silent) showToast(`「${node.title}」${msg}`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsQuery.data, doc]);

  const recordHistory = useCallback(() => {
    if (!project) return;
    historyRef.current.undo.push(JSON.stringify(project));
    if (historyRef.current.undo.length > 60) historyRef.current.undo.shift();
    historyRef.current.redo = [];
    setHistTick((v) => v + 1);
  }, [project]);

  const updateProject = useCallback((fn: (p: Project) => Project) => {
    updateDoc((d) => ({ ...d, projects: d.projects.map((p) => (p.id === d.activeId ? { ...fn(p), updatedAt: Date.now() } : p)) }));
  }, [updateDoc]);

  const undo = () => {
    const prev = historyRef.current.undo.pop();
    if (!prev || !project) return;
    historyRef.current.redo.push(JSON.stringify(project));
    const parsed = JSON.parse(prev) as Project;
    const restored = { ...parsed, nodes: repairNodeTitles(parsed.nodes, parsed.edges).nodes };
    updateDoc((d) => ({ ...d, projects: d.projects.map((p) => (p.id === restored.id ? restored : p)) }));
    setSel([]); setHistTick((v) => v + 1); showToast("已撤销");
  };
  const redo = () => {
    const nxt = historyRef.current.redo.pop();
    if (!nxt || !project) return;
    historyRef.current.undo.push(JSON.stringify(project));
    const parsed = JSON.parse(nxt) as Project;
    const restored = { ...parsed, nodes: repairNodeTitles(parsed.nodes, parsed.edges).nodes };
    updateDoc((d) => ({ ...d, projects: d.projects.map((p) => (p.id === restored.id ? restored : p)) }));
    setSel([]); setHistTick((v) => v + 1); showToast("已重做");
  };

  /* ---------- 画布坐标 ---------- */
  const toWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !project) return { x: 0, y: 0 };
    return { x: (clientX - rect.left - project.vx) / project.zoom, y: (clientY - rect.top - project.vy) / project.zoom };
  };
  const fitView = useCallback(() => {
    const el = canvasRef.current; if (!el || !project || project.nodes.length === 0) return;
    const minX = Math.min(...project.nodes.map((n) => n.x)); const minY = Math.min(...project.nodes.map((n) => n.y));
    const maxX = Math.max(...project.nodes.map((n) => n.x + NODE_W)); const maxY = Math.max(...project.nodes.map((n) => n.y + NODE_H));
    const padL = el.clientWidth < 640 ? 72 : 104, padR = 120, padT = el.clientWidth < 640 ? 150 : 120, padB = el.clientWidth < 640 ? 360 : 400;
    const availW = Math.max(160, el.clientWidth - padL - padR);
    const availH = Math.max(160, el.clientHeight - padT - padB);
    const zoom = Math.max(0.08, Math.min(0.95, Math.min(availW / (maxX - minX), availH / (maxY - minY))));
    updateProject((p) => ({
      ...p, zoom,
      vx: padL + (availW - (maxX - minX) * zoom) / 2 - minX * zoom,
      vy: padT + (availH - (maxY - minY) * zoom) / 2 - minY * zoom,
    }));
  }, [project, updateProject]);
  const resetView = () => updateProject((p) => ({ ...p, vx: 40, vy: 40, zoom: 0.85 }));
  const setZoom = (z: number) => updateProject((p) => ({ ...p, zoom: Math.max(0.1, Math.min(2.5, z)) }));

  useEffect(() => {
    const el = canvasRef.current; if (!el || view !== "canvas") return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!project) return;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const zoom = Math.max(0.1, Math.min(2.5, project.zoom * factor));
      const wx = (mx - project.vx) / project.zoom; const wy = (my - project.vy) / project.zoom;
      updateProject((p) => ({ ...p, zoom, vx: mx - wx * zoom, vy: my - wy * zoom }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, project, updateProject]);

  const fittedFor = useRef<string>("");
  useEffect(() => {
    if (view !== "canvas" || !project) return;
    if (fittedFor.current === project.id) return;
    fittedFor.current = project.id;
    const t = setTimeout(fitView, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, project?.id]);

  /* ---------- 节点操作 ---------- */
  /** 所有新建入口统一走这里命名：项目内唯一、不用裸默认名。
   *  有明确标题（资产名/文件名）就保留并防重名；裸默认名（图片生成等）
   *  先按提示词推断有意义的名字，推断不出用带序号名（图片·1、图片·2…） */
  const claimNewTitle = (type: NodeType, patch: Partial<CNode>, taken: Set<string>): string => {
    const wanted = patch.title?.trim();
    // 916a61c5… 这类哈希文件名不当节点名：推断不出就 图片·1/视频·1 可读序号名
    if (wanted && !isHardBareTitle(wanted) && !isHashLikeTitle(wanted)) return claimTitle(wanted, taken);
    const m = meaningfulName(
      { id: "", type, title: wanted ?? "", prompt: patch.prompt ?? "", content: patch.content ?? "", note: patch.note ?? "" },
    );
    if (m?.strong) return claimTitle(m.base, taken);
    return numberedTitle(type, taken);
  };
  const addNode = (type: NodeType, at?: { x: number; y: number }, patch: Partial<CNode> = {}) => {
    if (!project) return;
    recordHistory();
    const el = canvasRef.current;
    const center = at ?? (el ? toWorld(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2) : { x: 200, y: 200 });
    const title = claimNewTitle(type, patch, takenKeysOf(project.nodes));
    const n = mkNode(type, title, center.x - NODE_W / 2 + (project.nodes.length % 5) * 24, center.y - 70 + (project.nodes.length % 5) * 24, { ...patch, title });
    updateProject((p) => ({ ...p, nodes: [...p.nodes, n] }));
    setSel([n.id]); setView("canvas");
    return n;
  };
  const patchNode = (id: string, patch: Partial<CNode>) =>
    updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
  /** 手动改名：撞名自动加 ·2、·3 保持唯一并提示；各节点提示词里指向它的
   *  旧 @标签同步改写成新标签，@绑定不丢、不串图 */
  const renameNode = (id: string, raw: string) => {
    if (!project) return;
    const node = project.nodes.find((n) => n.id === id);
    const wanted = raw.trim();
    if (!node || !wanted) return;
    const final = uniqueTitle(wanted, takenKeysOf(project.nodes.filter((n) => n.id !== id)));
    if (final === node.title) return;
    recordHistory();
    // wanted 与现标题相同却还要加序号 = 已撞名，只给本节点加后缀，
    // 不能改写其他提示词里的 @标签（那指向的是先叫这个名字的节点）
    const collisionOnly = wanted === node.title;
    updateProject((p) => ({
      ...p,
      nodes: p.nodes.map((n) => n.id === id
        ? { ...n, title: final }
        : collisionOnly ? n : { ...n, prompt: rewriteMentionsForRename(n.prompt, node, final, p.nodes) }),
    }));
    if (final !== wanted) showToast(`已有同名节点，已自动改名为「${final}」，@引用不会串图`);
  };
  const deleteNodes = (ids: string[]) => {
    if (ids.length === 0) return;
    recordHistory();
    updateProject((p) => ({
      ...p,
      nodes: p.nodes.filter((n) => !ids.includes(n.id)),
      edges: p.edges.filter((e) => !ids.includes(e.from) && !ids.includes(e.to)),
    }));
    setSel([]); showToast(`已删除 ${ids.length} 个节点`);
  };
  const duplicateNodes = (ids: string[]) => {
    if (!project || ids.length === 0) return;
    recordHistory();
    const idMap = new Map<string, string>();
    const taken = takenKeysOf(project.nodes);
    const copies = project.nodes.filter((n) => ids.includes(n.id)).map((n) => {
      const c = { ...n, id: uid(), x: n.x + 36, y: n.y + 36, title: claimTitle(`${n.title} 副本`, taken) };
      idMap.set(n.id, c.id); return c;
    });
    const newEdges = project.edges.filter((e) => idMap.has(e.from) && idMap.has(e.to))
      .map((e) => mkEdge(idMap.get(e.from)!, idMap.get(e.to)!));
    updateProject((p) => ({ ...p, nodes: [...p.nodes, ...copies], edges: [...p.edges, ...newEdges] }));
    setSel(copies.map((c) => c.id)); showToast("已复制节点");
  };

  const alignNodes = (mode: "left" | "right" | "top" | "bottom") => {
    if (!project || sel.length < 2) return;
    const nodes = project.nodes.filter((n) => sel.includes(n.id) && !n.locked);
    if (nodes.length < 2) { showToast("所选节点已锁定，无法对齐"); return; }
    recordHistory();
    const minX = Math.min(...nodes.map((n) => n.x));
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxY = Math.max(...nodes.map((n) => n.y + NODE_H));
    updateProject((p) => ({
      ...p,
      nodes: p.nodes.map((n) => {
        if (!sel.includes(n.id) || n.locked) return n;
        if (mode === "left") return { ...n, x: minX };
        if (mode === "right") return { ...n, x: maxX - NODE_W };
        if (mode === "top") return { ...n, y: minY };
        return { ...n, y: maxY - NODE_H };
      }),
    }));
    showToast(mode === "left" ? "已左对齐" : mode === "right" ? "已右对齐" : mode === "top" ? "已顶对齐" : "已底对齐");
  };

  /* ---------- 指针交互 ---------- */
  const onCanvasPointerDown = (e: RPE<HTMLDivElement>) => {
    if (!project) return;
    const target = e.target as HTMLElement;
    /* 画布内的悬浮控件（左下缩放胶囊/小地图/提示）自己处理点击：
       不能在这里捕获指针，否则 click 被改派到画布、按钮全部点不了 */
    if (target.closest("[data-canvas-ui]")) return;
    if (e.button === 1) e.preventDefault(); // 中键平移，阻止自动滚动
    if (target.closest("[data-resize]")) {
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      return;
    }
    const portOut = target.closest("[data-port-out]") as HTMLElement | null;
    const nodeEl = target.closest("[data-node-id]") as HTMLElement | null;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    if (portOut) {
      const fromId = portOut.dataset.portOut!;
      const n = project.nodes.find((x) => x.id === fromId);
      if (n) {
        dragRef.current = { kind: "connect", startX: e.clientX, startY: e.clientY, moved: false, fromId };
        setTempLine({ x1: n.x + NODE_W, y1: n.y + NODE_H / 2, x2: n.x + NODE_W, y2: n.y + NODE_H / 2 });
      }
      return;
    }
    if (nodeEl && (e.button === 1 || spaceRef.current || tool === "hand")) {
      dragRef.current = { kind: "pan", startX: e.clientX - project.vx, startY: e.clientY - project.vy, moved: false };
      return;
    }
    if (nodeEl) {
      const id = nodeEl.dataset.nodeId!;
      const node = project.nodes.find((n) => n.id === id);
      if (!node) return;
      const nextSel = e.shiftKey ? (sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]) : (sel.includes(id) ? sel : [id]);
      setSel(nextSel); setSelEdge(null);
      const w = toWorld(e.clientX, e.clientY);
      const offsets: Record<string, { dx: number; dy: number }> = {};
      project.nodes.filter((n) => nextSel.includes(n.id) && !n.locked).forEach((n) => { offsets[n.id] = { dx: n.x - w.x, dy: n.y - w.y }; });
      dragRef.current = { kind: "node", startX: e.clientX, startY: e.clientY, moved: false, nodeId: id, offsets };
      return;
    }
    // 背景：左键拖拽直接框选（Shift=加选）；空格/中键/手型工具=平移；触屏长按=框选、直接拖=平移
    const wantPan = e.button === 1 || spaceRef.current || tool === "hand";
    if (wantPan) {
      dragRef.current = { kind: "pan", startX: e.clientX - project.vx, startY: e.clientY - project.vy, moved: false };
    } else if (e.pointerType === "touch") {
      dragRef.current = { kind: "touch-pending", startX: e.clientX, startY: e.clientY, moved: false, additive: e.shiftKey, baseSel: sel };
      const sx = e.clientX, sy = e.clientY;
      if (longPressRef.current) clearTimeout(longPressRef.current);
      longPressRef.current = setTimeout(() => {
        const d = dragRef.current;
        if (!d || d.kind !== "touch-pending") return;
        dragRef.current = { ...d, kind: "box" };
        setBoxRect({ x: sx, y: sy, w: 0, h: 0 });
        if (navigator.vibrate) navigator.vibrate(15);
        showToast("框选模式：拖动选中多个节点");
      }, 450);
    } else {
      dragRef.current = { kind: "box", startX: e.clientX, startY: e.clientY, moved: false, additive: e.shiftKey, baseSel: sel };
      setBoxRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
    }
  };
  const onCanvasPointerMove = (e: RPE<HTMLDivElement>) => {
    const d = dragRef.current; if (!d || !project) return;
    if (d.kind === "touch-pending") {
      // 长按触发前先移动 → 判定为平移
      if (Math.abs(e.clientX - d.startX) + Math.abs(e.clientY - d.startY) > 10) {
        if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; }
        dragRef.current = { kind: "pan", startX: d.startX - project.vx, startY: d.startY - project.vy, moved: true };
      }
      return;
    }
    if (Math.abs(e.clientX - d.startX) + Math.abs(e.clientY - d.startY) > 3) d.moved = true;
    if (d.kind === "pan") {
      updateProject((p) => ({ ...p, vx: e.clientX - d.startX, vy: e.clientY - d.startY }));
    } else if (d.kind === "resize" && d.nodeId) {
      const w = toWorld(e.clientX, e.clientY);
      const node = project.nodes.find((n) => n.id === d.nodeId);
      if (node) {
        let nw = Math.max(220, Math.min(760, w.x - node.x));
        let nh = Math.max(150, Math.min(560, w.y - node.y));
        if (project.snap) { nw = Math.round(nw / 20) * 20; nh = Math.round(nh / 20) * 20; }
        updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => n.id === d.nodeId ? { ...n, w: nw, h: nh } : n) }));
      }
    } else if (d.kind === "node" && d.offsets) {
      const w = toWorld(e.clientX, e.clientY);
      const offsets = d.offsets;
      const snapV = (v: number) => project.snap ? Math.round(v / 20) * 20 : v;
      updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => offsets[n.id] ? { ...n, x: snapV(w.x + offsets[n.id]!.dx), y: snapV(w.y + offsets[n.id]!.dy) } : n) }));
    } else if (d.kind === "box") {
      const rect = { x: Math.min(d.startX, e.clientX), y: Math.min(d.startY, e.clientY), w: Math.abs(e.clientX - d.startX), h: Math.abs(e.clientY - d.startY) };
      setBoxRect(rect);
      const a = toWorld(rect.x, rect.y); const b = toWorld(rect.x + rect.w, rect.y + rect.h);
      const hit = project.nodes.filter((n) => n.x + NODE_W > a.x && n.x < b.x && n.y + NODE_H > a.y && n.y < b.y).map((n) => n.id);
      setSel(d.additive ? Array.from(new Set([...(d.baseSel ?? []), ...hit])) : hit);
      setSelEdge(null);
    } else if (d.kind === "connect") {
      const w = toWorld(e.clientX, e.clientY);
      setTempLine((t) => (t ? { ...t, x2: w.x, y2: w.y } : t));
    }
  };
  const onCanvasPointerUp = (e: RPE<HTMLDivElement>) => {
    const d = dragRef.current; dragRef.current = null;
    if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; }
    if (!d || !project) { setBoxRect(null); setTempLine(null); return; }
    if ((d.kind === "pan" || d.kind === "touch-pending") && !d.moved) { setSel([]); setSelEdge(null); }
    if (d.kind === "node" && d.moved) { /* 拖拽结束已自动保存 */ }
    if (d.kind === "box") {
      if (!d.moved) { if (!d.additive) { setSel([]); setSelEdge(null); } }
      else if (sel.length) showToast(`已框选 ${sel.length} 个节点，可整组拖动 / 复制 / 删除 / 对齐`);
      setBoxRect(null);
    }
    if (d.kind === "connect" && d.fromId) {
      const w = toWorld(e.clientX, e.clientY);
      const target = project.nodes.find((n) => n.id !== d.fromId && w.x >= n.x - 14 && w.x <= n.x + NODE_W && w.y >= n.y && w.y <= n.y + NODE_H + 10);
      if (target && !project.edges.some((ed) => ed.from === d.fromId && ed.to === target.id)) {
        recordHistory();
        updateProject((p) => ({ ...p, edges: [...p.edges, mkEdge(d.fromId!, target.id)] }));
        showToast("已连线");
      }
      setTempLine(null);
    }
  };
  const onCanvasDoubleClick = (e: React.MouseEvent) => {
    if (!project) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-canvas-ui]")) return;
    /* 双击节点 = 放大聚焦（按坐标命中，不依赖事件目标，指针捕获下也准） */
    const w = toWorld(e.clientX, e.clientY);
    const hit = [...project.nodes].reverse().find((n) =>
      w.x >= n.x && w.x <= n.x + nodeW(n) && w.y >= n.y && w.y <= n.y + nodeH(n));
    if (hit) {
      setSel([hit.id]); setSelEdge(null);
      if (hit.videoUrl || hit.refUrl) setFullscreenId(hit.id);
      else if (hit.type === "director") setView("director");
      else if (hit.type === "edit") setView("editor");
      else setPromptExpand({ nodeId: hit.id, draft: hit.prompt });
      return;
    }
    /* 双击空白 = 在手型 / 选择间切换（节点双击仍是聚焦/编辑；添加走右键/左栏） */
    switchTool(tool === "hand" ? "select" : "hand");
  };
  const onCanvasContextMenu = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-canvas-ui]")) return;
    e.preventDefault();
    const w = toWorld(e.clientX, e.clientY);
    const nodeEl = target.closest("[data-node-id]") as HTMLElement | null;
    if (nodeEl) {
      const id = nodeEl.dataset.nodeId!;
      setSel([id]); setSelEdge(null);
      setCtxMenu({ kind: "node", nodeId: id, x: e.clientX, y: e.clientY, wx: w.x, wy: w.y });
    } else {
      setCtxMenu({ kind: "blank", x: e.clientX, y: e.clientY, wx: w.x, wy: w.y });
    }
  };

  /* 空格按住 = 临时手型平移 */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
      if (e.code === "Space" && !e.repeat) { e.preventDefault(); spaceRef.current = true; setSpaceHeld(true); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") { spaceRef.current = false; setSpaceHeld(false); }
    };
    const blur = () => { spaceRef.current = false; setSpaceHeld(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, []);

  /* ---------- 快捷键 ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
      if ((e.key === "Delete" || e.key === "Backspace")) {
        if (selEdge) { recordHistory(); updateProject((p) => ({ ...p, edges: p.edges.filter((x) => x.id !== selEdge) })); setSelEdge(null); }
        else if (sel.length) deleteNodes(sel);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateNodes(sel); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); if (project) setSel(project.nodes.map((n) => n.id)); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") { if (project && sel.length) { clipboardRef.current = project.nodes.filter((n) => sel.includes(n.id)); showToast(`已复制 ${sel.length} 个节点`); } }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        if (project && clipboardRef.current.length) {
          recordHistory();
          const taken = takenKeysOf(project.nodes);
          const copies = clipboardRef.current.map((n) => ({ ...n, id: uid(), x: n.x + 44, y: n.y + 44, title: claimTitle(`${n.title} 副本`, taken) }));
          updateProject((p) => ({ ...p, nodes: [...p.nodes, ...copies] }));
          setSel(copies.map((c) => c.id)); showToast("已粘贴节点");
        }
      }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (project) {
          const snap: Snapshot = { id: uid(), projectId: project.id, name: `${project.name} · ${new Date().toLocaleString("zh-CN")}`, createdAt: Date.now(), data: JSON.parse(JSON.stringify(project)) as Project };
          updateDoc((d) => ({ ...d, snapshots: [snap, ...d.snapshots] })); showToast("版本快照已保存");
        }
      }
      else if (e.key === "Escape") { setCtxMenu(null); setNodeMenu(null); setLeftPanel(null); setPresetOpen(null); setShowHelp(false); setToolModal(null); if (showPanel) setShowPanel(false); else { setSel([]); setSelEdge(null); } }
      else if (e.key === "?") { setShowHelp(true); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "v") switchTool("select");
        else if (k === "h") switchTool("hand");
        else if (k === "b") switchTool("box");
        else if (k === "n") { const el = canvasRef.current; const w = el ? toWorld(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2) : { x: 300, y: 300 }; setNodeMenu({ x: window.innerWidth / 2 - 110, y: 120, wx: w.x, wy: w.y }); }
        else if (k === "g" && project) { updateProject((p) => ({ ...p, snap: !p.snap })); showToast(project.snap ? "网格吸附已关" : "网格吸附已开（20px）"); }
        else if (k === "l" && project) { updateProject((p) => ({ ...p, hideEdges: !p.hideEdges })); showToast(project.hideEdges ? `连线已显示（共 ${project.edges.length} 条）` : "连线已隐藏：点底部「连线：已隐藏」可恢复"); }
        else if (k === "m" && project) updateProject((p) => ({ ...p, showMinimap: p.showMinimap === false }));
        else if (k === "f" && sel.length === 1) setFullscreenId(sel[0]!);
        else if (e.key === "+" || e.key === "=") { if (project) setZoom(project.zoom * 1.18); }
        else if (e.key === "-") { if (project) setZoom(project.zoom * 0.85); }
        else if (e.key === "0") fitView();
        else if (e.key === "1") setZoom(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, selEdge, project, doc, showPanel]);

  /* ---------- 项目 / Agent / Skill ---------- */
  const newProject = (name = "未命名项目", chain?: { nodes: CNode[]; edges: CEdge[] }, tabLabel?: string) => {
    const nodes = chain ? repairNodeTitles(chain.nodes, chain.edges).nodes : [];
    const p: Project = { id: uid(), name, tabLabel, nodes, edges: chain?.edges ?? [], vx: 40, vy: 40, zoom: 0.7, updatedAt: Date.now() };
    updateDoc((d) => ({ ...d, projects: [...d.projects, p], activeId: p.id }));
    setSel([]); setView("canvas");
    setTimeout(fitView, 80);
    return p;
  };
  /* ---------- Muse生成 ---------- */
  const generateForNode = async (node: CNode, instruction = "", withPreview?: boolean) => {
    if (!project || genState[node.id]?.state === "loading" || jobActive(jobsByNode[node.id])) return;
    setGenState((g) => ({ ...g, [node.id]: { state: "loading" } }));
    const seed = peekSeed(node.id);
    try {
      if (node.prompt.length > PROMPT_MAX) throw new Error(overPromptMsg("提示词", node.prompt));
      if (node.content.length > PROMPT_MAX) throw new Error(overPromptMsg("节点内容", node.content));
      if (node.negative.length > PROMPT_MAX) throw new Error(overPromptMsg("负面词", node.negative));
      if (node.dialogue.length > PROMPT_MAX) throw new Error(overPromptMsg("台词", node.dialogue));
      if (node.note.length > PROMPT_MAX) throw new Error(overPromptMsg("备注/锁定词", node.note));
      const r = await api.generateNode({
        node: {
          type: node.type, title: node.title, content: node.content.slice(0, PROMPT_MAX),
          prompt: node.prompt.slice(0, PROMPT_MAX), negative: node.negative.slice(0, PROMPT_MAX),
          dialogue: node.dialogue.slice(0, PROMPT_MAX), note: node.note.slice(0, PROMPT_MAX),
          shotSize: node.shotSize, movement: node.movement, focal: node.focal,
          lighting: node.lighting, style: node.style, ratio: node.ratio, duration: node.duration,
          firstFrame: node.firstFrame.slice(0, PROMPT_MAX), lastFrame: node.lastFrame.slice(0, PROMPT_MAX),
          targetModel: node.model,
        },
        context: connectedContext(project, node),
        instruction,
        withPreview: withPreview ?? node.type === "image",
        seed,
      });
      rollSeed(node.id);
      if (!r.ok) throw new Error(r.error || "Muse生成失败");
      recordHistory();
      const patch: Partial<CNode> = { status: node.type === "video" || node.type === "image" ? "待生成" : "已完成" };
      if (r.title.trim() && !isHardBareTitle(r.title.trim())) {
        patch.title = uniqueTitle(r.title.trim(), takenKeysOf(project.nodes.filter((n) => n.id !== node.id)));
      } else if (isPlaceholderTitle(node.title)) {
        const m = meaningfulName({ ...node, prompt: r.prompt || node.prompt, content: r.content || node.content });
        if (m?.strong) patch.title = uniqueTitle(m.base, takenKeysOf(project.nodes.filter((n) => n.id !== node.id)));
      }
      if (r.content.trim()) patch.content = r.content;
      if (r.prompt.trim()) patch.prompt = r.prompt;
      if (r.negative.trim()) patch.negative = r.negative;
      if (r.dialogue.trim()) patch.dialogue = r.dialogue;
      if (r.note.trim()) patch.note = r.note;
      if (r.firstFrame.trim()) patch.firstFrame = r.firstFrame;
      if (r.lastFrame.trim()) patch.lastFrame = r.lastFrame;
      // 景别/运镜不回填参数：用户没主动选就不生效，Muse写进提示词的
      // 镜头语言在提示词文本里可见可改，不偷偷变成生效参数
      if (r.previewUrl) {
        patch.refUrl = r.previewUrl;
        patch.history = [{
          at: Date.now(), label: "Muse生成图片", url: r.previewUrl,
          prompt: r.prompt || node.prompt, seed, variation: variationOf(node),
        }, ...(node.history ?? [])].slice(0, 30);
      }
      patchNode(node.id, patch);
      setGenState((g) => { const next = { ...g }; delete next[node.id]; return next; });
      showToast(r.previewNote && !r.previewUrl ? r.previewNote : `Muse已生成「${patch.title ?? node.title}」，可继续编辑`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Muse生成失败，请重试";
      setGenState((g) => ({ ...g, [node.id]: { state: "error", msg } }));
      showToast(msg);
    }
  };

  /** 真生成（LibTV 式）：视频/图片节点点「Muse生成」→ 建生成任务 → 节点内排队/生成中 → 成品回填卡面 */
  const generateMediaForNode = async (node: CNode, instruction = "", explicitRefs?: CNode[]) => {
    if (!project) return;
    const kind = node.type === "video" ? "video" as const : "image" as const;
    if (jobActive(jobsByNode[node.id])) { showToast("这个节点正在生成中，成品会直接出现在节点里"); return; }
    if (genState[node.id]?.state === "loading") return;
    // 真换图：用预览里显示的待用种子生成，提交后立刻换新种子，下次必然不同
    const seed = peekSeed(node.id);
    const variation = variationOf(node);
    setGenState((g) => ({ ...g, [node.id]: { state: "loading", msg: "准备生成…" } }));
    try {
      let prompt = node.prompt.trim();
      let negative = node.negative;
      let dialogue = node.dialogue;
      if (prompt.length < 12) {
        setGenState((g) => ({ ...g, [node.id]: { state: "loading", msg: "Muse先写提示词…" } }));
        const r = await api.generateNode({
          node: {
            type: node.type, title: node.title, content: node.content.slice(0, PROMPT_MAX),
            prompt: node.prompt.slice(0, PROMPT_MAX), negative: node.negative.slice(0, PROMPT_MAX),
            dialogue: node.dialogue.slice(0, PROMPT_MAX), note: node.note.slice(0, PROMPT_MAX),
            shotSize: node.shotSize, movement: node.movement, focal: node.focal,
            lighting: node.lighting, style: node.style, ratio: node.ratio, duration: node.duration,
            firstFrame: node.firstFrame.slice(0, PROMPT_MAX), lastFrame: node.lastFrame.slice(0, PROMPT_MAX),
            targetModel: node.model,
          },
          context: connectedContext(project, node), instruction, withPreview: false,
        });
        if (!r.ok) throw new Error(r.error || "Muse写提示词失败");
        const patch: Partial<CNode> = {};
        if (r.content.trim()) patch.content = r.content;
        if (r.prompt.trim()) { patch.prompt = r.prompt; prompt = r.prompt.trim(); }
        if (r.negative.trim()) { patch.negative = r.negative; negative = r.negative; }
        if (r.dialogue.trim()) { patch.dialogue = r.dialogue; dialogue = r.dialogue; }
        if (r.firstFrame.trim()) patch.firstFrame = r.firstFrame;
        if (r.lastFrame.trim()) patch.lastFrame = r.lastFrame;
        patchNode(node.id, patch);
      }
      if (!prompt) throw new Error("提示词为空，先在生成面板写一句画面描述再生成");
      if (prompt.length > PROMPT_MAX) throw new Error(overPromptMsg("提示词", prompt));
      if (negative.length > PROMPT_MAX) throw new Error(overPromptMsg("负面词", negative));
      if (dialogue.length > PROMPT_MAX) throw new Error(overPromptMsg("台词", dialogue));
      setGenState((g) => ({ ...g, [node.id]: { state: "loading", msg: kind === "video" ? "提交生成队列…" : "Muse生成图片中…" } }));
      // @引用 + 连线喂入的上游节点：图片文件本身必须喂给模型。
      // 先校验提示词里的 @ 都连到了节点，再逐张解析像素，任何一张失败就停。
      // @ 本身就能建立引用：提示词里 @到的画布节点（哪怕没连线）自动加入
      // 参考图集合并补连线，@了就必须真用这张图。
      const linked = explicitRefs ?? upstreamRefs(node.id);
      // @标签是完整唯一名，按最长匹配精确解析回节点 id（兼容旧版 @图片节点5、
      // 手打 @女主侠女）；@后面直接跟中文不带空格也能认
      const mentionedIds = mentionedNodeIds(prompt, project.nodes);
      const mentionedNodes = project.nodes.filter((n) => n.id !== node.id
        && mentionedIds.has(n.id) && !linked.some((r) => r.id === n.id));
      if (mentionedNodes.length && !explicitRefs) {
        updateProject((p) => ({ ...p, edges: [...p.edges, ...mentionedNodes.map((n) => mkEdge(n.id, node.id))] }));
      }
      // 参考锁定强度：停用的参考这次不喂（@标签从发出的提示词里摘掉并注明），
      // 弱锁只借气质、强锁严格一致——不想被原图压住就调弱或停用
      const allUpstream = [...linked, ...mentionedNodes].slice(0, 8);
      const upstream = allUpstream.filter((r) => lockLevelOf(node, r.id) !== "停用");
      const disabledUpstream = allUpstream.filter((r) => lockLevelOf(node, r.id) === "停用");
      let sentPrompt = prompt;
      for (const r of disabledUpstream) {
        sentPrompt = sentPrompt.split(`@${mentionTokenOf(r)}`).join("").replace(/[ \t]{2,}/g, " ");
      }
      // @参考图库：@分类库（如 @光影库）喂该分类置顶代表图（最多3张），
      // @库图·名称 喂单张。库图与节点图走同一条真喂图链路：图片文件本身
      // 进模型输入，反推提示词随图一起进简报；取不到图明确报错停下。
      const lib = refLibOf(doc);
      const emptyCats = emptyLibCatsMentioned(prompt, lib);
      if (emptyCats.length) {
        throw new Error(`提示词里的 @${emptyCats.map((c) => libCatToken(c)).join("、@")} 分类里还没有图，参考图喂不进去，已停止生成。先去左侧栏「参考图库」往「${emptyCats[0]!.name}」分类存图（可置顶代表图），再回来生成。`);
      }
      const allLibMentions = parseLibMentions(prompt, lib);
      const libMentions = allLibMentions.filter((m) => lockLevelOf(node, `reflib:${m.item.id}`) !== "停用");
      const disabledLib = allLibMentions.filter((m) => lockLevelOf(node, `reflib:${m.item.id}`) === "停用");
      for (const m of disabledLib) {
        sentPrompt = sentPrompt.split(`@${libItemToken(m.item)}`).join("");
        if (!libMentions.some((x) => x.cat.id === m.cat.id)) {
          sentPrompt = sentPrompt.split(`@${libCatToken(m.cat)}`).join("");
        }
      }
      sentPrompt = sentPrompt.replace(/[ \t]{2,}/g, " ").trim();
      if (!sentPrompt) throw new Error("提示词只剩下被停用的 @引用了，先写一句画面描述再生成");
      if (sentPrompt.length > PROMPT_MAX) throw new Error(overPromptMsg("提示词", sentPrompt));
      // 占位名节点（图片·1、女主侠女·图片等）生成时按来源+用途自动改名，
      // 如 @女主侠女 生成全身图 → 节点改叫 女主侠女·全身图，之后 @不会重复
      let nodeTitle = node.title;
      if (isPlaceholderTitle(node.title)) {
        const m = meaningfulName({ ...node, prompt }, { upstreamTitles: upstream.map((r) => r.title) });
        if (m?.strong && titleKey(m.base) !== titleKey(node.title)) {
          nodeTitle = uniqueTitle(m.base, takenKeysOf(project.nodes.filter((n) => n.id !== node.id)));
          patchNode(node.id, { title: nodeTitle });
        }
      }
      const imgUpstream = upstream.filter((r) => r.refUrl || r.videoUrl);
      let stripped = stripLibMentions(stripMentionTokens(sentPrompt, project.nodes), lib);
      imgUpstream.forEach((_, i) => { stripped = stripped.replace(new RegExp(`@图片${i + 1}(?!\\d)`, "g"), ""); });
      const unknownMentions = [...stripped.matchAll(/@([^\s@，。；：、）)]+)/g)].map((m) => m[1] ?? "").filter(Boolean);
      if (unknownMentions.length) {
        throw new Error(`提示词里的 @${unknownMentions.join("、@")} 找不到对应节点或参考图库分类/库图（可能已被删除或改名），参考图喂不进去，已停止生成，没有退化成纯文字生成。在提示词里输入 @ 从菜单里重新选。`);
      }
      if (upstream.length + libMentions.length > 8) {
        throw new Error(`参考图太多了：节点参考 ${upstream.length} 张 + 参考图库 ${libMentions.length} 张，超过上限 8 张，已停止生成。删掉几个 @引用再试（@分类库最多喂 ${REF_LIB_CAT_MAX} 张代表图）。`);
      }
      setGenState((g) => ({ ...g, [node.id]: { state: "loading", msg: upstream.length + libMentions.length ? `正在取 ${upstream.length + libMentions.length} 张参考图真文件…` : "准备生成…" } }));
      const refs = [];
      for (let i = 0; i < upstream.length; i++) {
        const r = upstream[i]!;
        const imgIdx = imgUpstream.findIndex((x) => x.id === r.id);
        const mentioned = mentionedIds.has(r.id)
          || (imgIdx >= 0 && new RegExp(`@图片${imgIdx + 1}(?!\\d)`).test(prompt));
        const imageLike = ["image", "character", "scene", "item", "style", "video"].includes(r.type);
        // @了的、或连线喂入的图片/视频类节点：必须有真像素，取不到就停；
        // 视频上游自动抽一帧当参考图；只有纯文字上游（剧本/字幕等）才只作文字参考。
        const image = mentioned || imageLike ? await resolveRefImage(r) : null;
        // 自动修复落盘：上游图还是 data: 内嵌大图时，顺手存进 Space 自己的
        // blobs 并把节点改指新文件，之后显示与生成用同一份文件，不再读不出
        let ownedRefUrl = r.videoUrl || r.refUrl;
        if (image && r.refUrl.startsWith("data:") && !r.videoUrl) {
          const owned = await ownNodeImageUrl(r.refUrl, r.title);
          if (!owned.startsWith("data:")) {
            ownedRefUrl = owned;
            patchNode(r.id, { refUrl: owned });
          }
        }
        refs.push({
          nodeId: r.id, title: r.title, type: TYPE_META[r.type].label,
          refUrl: ownedRefUrl && !ownedRefUrl.startsWith("data:") ? ownedRefUrl.slice(0, 2000) : "",
          desc: [r.videoUrl ? "参考图取自这个视频节点的一帧画面（自动抽帧），按这帧的构图/场景/光影锁定。" : "",
            (r.content || r.prompt || r.note)].filter(Boolean).join("\n").slice(0, PROMPT_MAX),
          mentioned, source: `${mentioned ? "@引用+连线" : "连线喂入"}${r.videoUrl ? "（视频抽帧）" : ""}`,
          lock: refLockOf(r), image, category: "", token: mentionTokenOf(r),
          lockLevel: lockLevelOf(node, r.id),
        });
      }
      for (const m of libMentions) {
        const image = await resolveImageUrl(m.item.refUrl, `参考图库「${m.cat.name}」·${m.item.name}`);
        const rev = m.item.reverse;
        refs.push({
          nodeId: `reflib:${m.item.id}`,
          title: `${m.item.name}（参考图库·${m.cat.name}）`,
          type: "参考图库",
          refUrl: m.item.refUrl && !m.item.refUrl.startsWith("data:") ? m.item.refUrl.slice(0, 2000) : "",
          desc: [
            `用户从参考图库「${m.cat.name}」分类 ${m.via} 引用这张图让你学习，锁${m.cat.lock}。先真看图片文件，按分类维度把特征落进成品。`,
            m.item.tags.length ? `标签：${m.item.tags.join("、")}` : "",
            rev ? `这张图的反推提示词（对图本身的拆解，与图片文件对照学习）：\n${reverseBreakdownText(rev)}\n可复刻提示词：${rev.promptZh}` : "这张图还没有反推提示词，以图片文件本身为准学习。",
          ].filter(Boolean).join("\n").slice(0, PROMPT_MAX),
          mentioned: true,
          source: `参考图库·${m.cat.name} ${m.via}`,
          lock: m.cat.lock, image, category: m.cat.name,
          token: m.via.startsWith("@库图·") ? libItemToken(m.item) : libCatToken(m.cat),
          lockLevel: lockLevelOf(node, `reflib:${m.item.id}`),
        });
      }
      const imgRefCount = refs.filter((r) => r.image).length;
      // 时长按提示词识别（手动改过以手动为准），与面板显示/预估同一口径；
      // 不设最高时长，超过单段上限由简报自动分段衔接拼接
      const genDuration = node.type === "video" && !node.durationManual && promptTimelineSec(sentPrompt) !== null
        ? `${fmtSec(promptTimelineSec(sentPrompt)!)}s` : node.duration;
      const genPlan = videoPlan(genDuration);
      const disabledNote = [...disabledUpstream.map((r) => `「${r.title}」`), ...disabledLib.map((m) => `参考图库「${m.item.name}」`)];
      const res = await api.createGenJob({
        projectId: project.id, nodeId: node.id, kind, title: nodeTitle,
        prompt: sentPrompt.slice(0, PROMPT_MAX), negative: negative.slice(0, PROMPT_MAX),
        dialogue: dialogue.slice(0, PROMPT_MAX),
        instruction: [instruction, disabledNote.length ? `本次用户停用了参考 ${disabledNote.join("、")}，不要按这些参考的形象/构图生成。` : ""].filter(Boolean).join(" "),
        params: {
          ratio: node.ratio, duration: genDuration, resolution: node.resolution,
          shotSize: node.shotSize, movement: node.movement, focal: node.focal,
          aperture: node.aperture, camera: node.camera, lighting: node.lighting.slice(0, 200),
          colorTemp: node.colorTemp, style: node.style.slice(0, 200), speed: node.speed,
          count: node.count ?? "1个", refMode: node.refMode ?? "全能参考",
          firstFrame: node.firstFrame.slice(0, PROMPT_MAX), lastFrame: node.lastFrame.slice(0, PROMPT_MAX),
          sound: node.sound !== false, presets: node.presets ?? {},
          seed, variation,
        },
        // 上下文只来自本次真喂的连线/@上游（停用的不算）；无参考=空，
        // 服务端还会再截断一次，全新节点只按提示词生成
        refs, context: refs.length ? connectedContext(project, { ...node, prompt: sentPrompt }, upstream, disabledUpstream.map((r) => r.id)) : "",
      });
      // 数量真生效：服务端按面板选的个数展开独立任务，每张不同种子。
      // 一张失败要明说哪张失败、其他张保留，不许只给一张装作完成。
      patchNode(node.id, { genError: res.failed > 0 ? res.error : "", status: "待生成", ...(kind === "video" ? { duration: genDuration } : {}) });
      rollSeed(node.id);
      void jobsQuery.refetch();
      if (!res.ok) {
        setGenState((g) => ({ ...g, [node.id]: { state: "error", msg: res.error } }));
        showToast(res.error);
        return;
      }
      setGenState((g) => { const next = { ...g }; delete next[node.id]; return next; });
      const seedsText = res.jobs.map((j) => `#${j.seed}`).join("、");
      if (res.failed > 0) {
        showToast(res.error);
      } else if (res.requested > 1) {
        showToast(imgRefCount || kind === "video"
          ? `已按你选的 ${res.requested} 个派发 ${res.requested} 张生成任务（种子 ${seedsText} · ${variation}${imgRefCount ? ` · 每张带 ${imgRefCount} 张参考图真文件` : ""}），每张成品都会回填这个节点并进版本历史，可切换查看第几张`
          : `${res.requested} 张新图已全部生成（种子 ${seedsText} · ${variation}），卡面显示最后一张，版本历史里可切换恢复每一张`);
      } else {
        showToast(imgRefCount
          ? `已带 ${imgRefCount} 张参考图真文件进入生成队列（${kind === "video" ? `时长 ${fmtSec(genPlan.sec)} 秒${genPlan.segments.length > 1 ? `，自动分 ${genPlan.segments.length} 段 ${genPlan.segments.map(fmtSec).join("+")} 秒衔接拼接` : ""} · ` : ""}种子 #${seed} · ${variation}），成品会直接出现在这个节点里，旧版保留在版本历史`
          : kind === "video"
            ? `已进入生成队列（时长 ${fmtSec(genPlan.sec)} 秒${genPlan.segments.length > 1 ? `，自动分 ${genPlan.segments.length} 段 ${genPlan.segments.map(fmtSec).join("+")} 秒衔接拼接` : ""} · 种子 #${seed} · ${variation}${refs.length ? ` · 带 ${refs.length} 个文字参考` : " · 无参考，只按提示词生成"}），Muse后台生成中，成品会直接出现在这个节点里`
            : `新图已生成并回填卡面（种子 #${seed} · ${variation}${refs.length ? ` · 带 ${refs.length} 个文字参考` : " · 无参考，只按提示词生成"}），旧版在版本历史里可恢复、这次的文本可回看复制`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "生成失败，请重试";
      patchNode(node.id, { genError: msg });
      setGenState((g) => ({ ...g, [node.id]: { state: "error", msg } }));
      showToast(msg);
    }
  };
  /** 主生成入口：视频/图片真生成成品，其他节点生成文本/方案 */
  const generateMain = (node: CNode, instruction = "", explicitRefs?: CNode[]) => {
    if (node.type === "video" || node.type === "image") void generateMediaForNode(node, instruction, explicitRefs);
    else void generateForNode(node, instruction);
  };

  /* ---------- 反推提示词：真看图，只拆图里可见内容 ---------- */
  const callReverse = async (refUrl: string, title: string, category: string): Promise<ReverseResult> => {
    const image = await resolveImageUrl(refUrl, title);
    const r = await api.reversePrompt({ title, category, image });
    if (!r.ok) throw new Error(r.error || "反推失败，请重试");
    return {
      subject: r.subject, face: r.face, skin: r.skin, hair: r.hair, clothing: r.clothing,
      pose: r.pose, lighting: r.lighting, color: r.color, composition: r.composition,
      background: r.background, promptZh: r.promptZh, promptEn: r.promptEn,
      negative: r.negative, at: Date.now(),
    };
  };
  /** 节点「提示词反推」：把节点图片文件本身喂给模型，结果回填下游文本节点（可编辑复制） */
  const reverseNodePrompt = async (node: CNode) => {
    if (!project || reversingIds[node.id]) return;
    if (!node.refUrl && !node.videoUrl) {
      showToast(`反推没看成图：「${friendlyRefName(node.title)}」还没有图片或视频文件，先上传或生成素材再反推——没有按标题/旧提示词脑补`);
      return;
    }
    setReversingIds((m) => ({ ...m, [node.id]: true }));
    setGenState((g) => ({ ...g, [node.id]: { state: "loading", msg: "Muse正在真看这张图反推…" } }));
    try {
      const rev = await callReverse(node.videoUrl || node.refUrl, node.title, "");
      recordHistory();
      const taken = takenKeysOf(project.nodes);
      const subject = subjectNameOf(node.title);
      const title = claimTitle(subject ? `${subject}·反推提示词` : "反推提示词", taken);
      const n = mkNode("script", title, node.x + nodeW(node) + 90, node.y, {
        ratio: node.ratio, status: "已完成",
        content: `反推自「${node.title}」的图片本身，只拆图里真实可见内容：\n${reverseBreakdownText(rev)}\n\n【英文版提示词】${rev.promptEn}`,
        prompt: rev.promptZh,
        negative: rev.negative,
        note: `反推来源：「${node.title}」真图分析。中文提示词在提示词框、英文版在内容里，都可编辑复制；点「存入参考图库」可把原图+反推一起存进分类库。`,
        history: [{ at: Date.now(), label: `由「${node.title}」反推提示词` }],
      });
      updateProject((pr) => ({ ...pr, nodes: [...pr.nodes, n], edges: [...pr.edges, mkEdge(node.id, n.id)] }));
      setSel([n.id]); setView("canvas");
      setGenState((g) => { const next = { ...g }; delete next[node.id]; return next; });
      showToast(`反推完成：「${title}」已回填，五官/皮肤/光影/构图拆解在内容里，提示词可直接复制生成`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "反推失败，请重试";
      setGenState((g) => ({ ...g, [node.id]: { state: "error", msg } }));
      showToast(msg);
    } finally {
      setReversingIds((m) => { const next = { ...m }; delete next[node.id]; return next; });
    }
  };
  /** 参考图库单图一键反推，结果存到该图上 */
  const reverseLibItem = async (item: RefLibItem) => {
    if (reversingIds[item.id]) return;
    const lib = refLibOf(doc);
    const cat = lib.cats.find((c) => c.id === item.catId);
    setReversingIds((m) => ({ ...m, [item.id]: true }));
    try {
      const rev = await callReverse(item.refUrl, item.name, cat?.name ?? "");
      updateDoc((d) => {
        const l = refLibOf(d);
        return { ...d, refLib: { ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, reverse: rev } : i)) } };
      });
      showToast(`反推完成：「${item.name}」的五官/皮肤/光影拆解与复刻提示词已存到图上，@引用时一起喂给模型`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "反推失败，请重试");
    } finally {
      setReversingIds((m) => { const next = { ...m }; delete next[item.id]; return next; });
    }
  };
  /* ---------- 提示词助手：大白话 → 结构化专业提示词（模型原生） ---------- */
  /** 助手上下文：只认节点连线、提示词 @ 到的节点、@参考图库。
   *  没连线没 @ 的全新节点不带任何项目资产，只按用户文本扩写。 */
  const assistantRefContext = (node: CNode): string => {
    if (!project) return "";
    const lines: string[] = [];
    const upstream = upstreamRefs(node.id);
    const mentioned = mentionedNodeIds(node.prompt, project.nodes);
    const fed = [...upstream, ...project.nodes.filter((n) => n.id !== node.id && mentioned.has(n.id) && !upstream.some((r) => r.id === n.id))]
      .filter((r) => lockLevelOf(node, r.id) !== "停用");
    for (const r of fed) {
      lines.push(`@${mentionTokenOf(r)}「${r.title}」（${TYPE_META[r.type].label}，锁${refLockOf(r)}，锁定强度${lockLevelOf(node, r.id)}）：${(r.note || r.content || r.prompt).slice(0, PROMPT_MAX)}`);
    }
    const lib = refLibOf(doc);
    for (const m of parseLibMentions(node.prompt, lib).filter((m) => lockLevelOf(node, `reflib:${m.item.id}`) !== "停用")) {
      lines.push(`${m.via} 参考图库「${m.cat.name}」·${m.item.name}（锁${m.cat.lock}，锁定强度${lockLevelOf(node, `reflib:${m.item.id}`)}）${m.item.reverse ? `，反推提示词：${m.item.reverse.promptZh.slice(0, PROMPT_MAX)}` : "，未反推"}`);
    }
    return lines.join("\n");
  };
  const openAssistant = (node: CNode, presetIdea?: string) => {
    setAssistantError("");
    expandAssistant();
    /* 已有内容时点黄色按钮只是找回/展开，绝不清空重来——
       这正是以前「一点别处就找不到、再打开内容也没了」的原因 */
    if (assistant && !presetIdea) {
      if (assistant.nodeId !== node.id) {
        setAssistant({ ...assistant, nodeId: node.id, nodeTitle: node.title });
        showToast(`提示词助手已切到「${node.title}」，刚才的文字、选图和结果都保留`);
      }
      return;
    }
    if (assistant && presetIdea) {
      setAssistant({ ...assistant, nodeId: node.id, nodeTitle: node.title, idea: presetIdea });
      return;
    }
    setAssistantPicker(null);
    setAssistant({
      nodeId: node.id, nodeTitle: node.title,
      idea: presetIdea ?? (node.prompt.trim().length <= 160 ? node.prompt.trim() : ""),
      detail: "详细", busy: false, error: "", result: null, draftPrompt: "", draftNegative: "",
      // 当前节点已有图就自动带入让助手真看（可移除/改锁什么），没图则纯文字
      images: node.videoUrl || node.refUrl
        ? [{ key: `node:${node.id}`, title: node.title, source: node.videoUrl && !node.refUrl ? "当前节点视频（抽一帧看）" : "当前节点图", lock: "全图", refUrl: node.videoUrl || node.refUrl }]
        : [],
    });
  };
  const runAssistant = async () => {
    if (!assistant || !project || assistant.busy) return;
    const node = project.nodes.find((n) => n.id === assistant.nodeId);
    if (!node) return;
    if (assistant.idea.trim().length > PROMPT_MAX) { setAssistantError(overPromptMsg("大白话描述", assistant.idea.trim())); return; }
    if (node.prompt.length > PROMPT_MAX) { setAssistantError(overPromptMsg("节点现有提示词", node.prompt)); return; }
    if (!assistant.idea.trim()) {
      setAssistantError("先用大白话写一句你想要的画面，如：女主在竹林里拔剑，晨光从左边照过来");
      return;
    }
    setAssistantError("");
    setAssistant({ ...assistant, busy: true, error: "" });
    try {
      // 选了图就把图片文件本身解析出来真喂给模型；任何一张读不出（已删除/损坏）
      // 明确报错停下，绝不只看标题或旧提示词装作看图、也不退化成纯文字扩写
      const images = [];
      for (const im of assistant.images) {
        let file: { dataBase64: string; mimeType: string; filename: string };
        try {
          file = await resolveImageUrl(im.refUrl, im.title);
        } catch (e) {
          throw new Error(`提示词助手没看成图，已停止扩写，没有只看标题或旧提示词装作看图。${e instanceof Error ? e.message : `「${friendlyRefName(im.title)}」的图片读不出来，把这张图移除或重新上传后再试。`}`);
        }
        images.push({ title: im.title, source: im.source, lock: im.lock, image: file });
      }
      const r = await api.promptAssistant({
        idea: assistant.idea.trim().slice(0, PROMPT_MAX),
        detail: assistant.detail,
        kind: node.type === "video" ? "video" : "image",
        nodeTitle: node.title,
        currentPrompt: node.prompt.slice(0, PROMPT_MAX),
        refContext: assistantRefContext(node),
        ratio: node.ratio, shotSize: node.shotSize, style: node.style.slice(0, 200),
        images,
      });
      if (!r.ok) throw new Error(r.error || "提示词助手扩写失败，请重试");
      // 留痕进节点历史：这次助手真看了哪几张图、各多少字节
      if (r.imagesUsed.length) {
        pushHistory(node.id, `提示词助手看图扩写：真看了 ${r.imagesUsed.length} 张图（${r.imagesUsed.map((u) => `「${u.title}」锁${u.lock}·${Math.max(1, Math.round(u.bytes / 1024))}KB`).join("、")}），结合文本「${assistant.idea.trim().slice(0, 40)}」`);
      }
      setAssistant((a) => a && a.nodeId === node.id ? {
        ...a, busy: false, error: "",
        result: { prompt: r.prompt, negative: r.negative, sections: r.sections, tips: r.tips, missing: r.missing, imagesUsed: r.imagesUsed },
        draftPrompt: r.prompt, draftNegative: r.negative,
      } : a);
    } catch (e) {
      setAssistant((a) => a ? { ...a, busy: false } : a);
      setAssistantError(e instanceof Error ? e.message : "提示词助手扩写失败，请重试");
    }
  };
  /** 把一张图存入参考图库（名称库内唯一，@单图不串图） */
  const saveToRefLib = async (name: string, refUrl: string, source: string, catId: string, reverse?: ReverseResult) => {
    const lib = refLibOf(doc);
    const cat = lib.cats.find((c) => c.id === catId) ?? lib.cats[0]!;
    const base = (name.trim() || "参考图").replace(/\s+/g, "").slice(0, 40);
    const taken = new Set(lib.items.map((i) => i.name));
    let final = base; let k = 2;
    while (taken.has(final)) { final = `${base}${k}`; k += 1; }
    const ownedUrl = await ownRefLibUrl(refUrl, final);
    const item: RefLibItem = {
      id: uid(), catId: cat.id, name: final, refUrl: ownedUrl, tags: [], pinned: false,
      source, createdAt: Date.now(), reverse,
    };
    updateDoc((d) => {
      const l = refLibOf(d);
      return { ...d, refLib: { ...l, items: [item, ...l.items] } };
    });
    return { item, cat };
  };

  const runAgent = async () => {
    const idea = agentIdea.trim();
    if (!idea) { showToast("先写一句想法，再让Muse生成节点链"); return; }
    if (idea.length > PROMPT_MAX) { showToast(overPromptMsg("想法", idea)); return; }
    if (agentBusy) return;
    setAgentBusy(true); setAgentError("");
    updateDoc((d) => ({ ...d, agentHistory: [{ at: Date.now(), idea, genre: agentGenre, shots: agentShots }, ...(d.agentHistory ?? [])].slice(0, 30) }));
    try {
      const r = await api.generateChain({
        idea, genre: agentGenre, shots: agentReasoning === "auto" ? 6 : agentShots,
        skillName: "", skillDesc: "", targetModel: agentTarget,
      });
      if (!r.ok || !r.chain) throw new Error(r.error || "Muse生成失败");
      const chain = buildChainAI(r.chain, agentGenre, agentReasoning === "auto" ? 6 : agentShots, 40, 40, "full", agentTarget);
      if (agentNewProject || !project || project.nodes.length === 0) {
        newProject(r.chain.projectTitle || `${agentGenre} · ${idea.slice(0, 16)}`, chain);
      } else {
        recordHistory();
        const maxY = Math.max(...project.nodes.map((n) => n.y + 220));
        const shifted = repairNodeTitles(
          chain.nodes.map((n) => ({ ...n, y: n.y + maxY })),
          chain.edges,
          takenKeysOf(project.nodes),
        ).nodes;
        updateProject((p) => ({ ...p, nodes: [...p.nodes, ...shifted], edges: [...p.edges, ...chain.edges] }));
        setView("canvas");
      }
      showToast(`Muse已生成 ${agentShots} 个分镜的完整节点链，可逐个编辑`);
    } catch (e) {
      setAgentError(e instanceof Error ? e.message : "Muse生成失败，请重试");
    } finally {
      setAgentBusy(false);
    }
  };

  const applyBuiltinSkill = async (s: BuiltinSkill, ideaOverride?: string) => {
    if (skillBusy) return;
    const idea = (ideaOverride ?? agentIdea.trim()) || s.ideaHint;
    setSkillBusy(s.id); setAgentError("");
    try {
      const r = await api.generateChain({
        idea, genre: s.genre, shots: s.shots,
        skillName: s.name, skillDesc: s.desc, targetModel: agentTarget,
      });
      if (!r.ok || !r.chain) throw new Error(r.error || "Muse生成失败");
      const chain = buildChainAI(r.chain, s.genre, s.shots, 40, 40, s.variant, agentTarget);
      if (s.id === "sk-remotion") {
        chain.nodes.filter((n) => n.type === "edit").forEach((n) => {
          n.title = "代码成片 / Remotion";
          n.content = `${n.content}\n\nRemotion 执行：把分镜参数写成 props，字幕动效、转场、数据图表程序化生成，一键批量渲染多版本。`;
        });
      }
      newProject(`${s.name} · ${idea.slice(0, 14)}`, chain);
      showToast(`Muse已按 Skill「${s.name}」生成内容并填入节点`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Muse生成失败，请重试";
      setAgentError(msg); showToast(msg);
    } finally {
      setSkillBusy(null);
    }
  };

  const applyCustomSkill = async (s: CustomSkill) => {
    if (skillBusy) return;
    const idea = agentIdea.trim() || s.desc || s.name;
    const idMap = new Map<string, string>();
    const nodes = s.nodes.map((n) => { const c = { ...n, id: uid() }; idMap.set(n.id, c.id); return c; });
    const edges = s.edges.filter((e) => idMap.has(e.from) && idMap.has(e.to)).map((e) => mkEdge(idMap.get(e.from)!, idMap.get(e.to)!));
    setSkillBusy(s.id); setAgentError("");
    try {
      const r = await api.fillSkillNodes({
        idea, skillName: s.name,
        nodes: nodes.slice(0, 40).map((n) => ({
          id: n.id, type: n.type, title: n.title,
          content: n.content.slice(0, PROMPT_MAX), prompt: n.prompt.slice(0, PROMPT_MAX),
        })),
      });
      if (!r.ok) throw new Error(r.error || "Muse生成失败");
      const byId = new Map(r.items.map((it) => [it.id, it]));
      nodes.forEach((n) => {
        const it = byId.get(n.id); if (!it) return;
        if (it.content.trim()) n.content = it.content;
        if (it.prompt.trim()) n.prompt = it.prompt;
        if (it.negative.trim()) n.negative = it.negative;
        if (it.dialogue.trim()) n.dialogue = it.dialogue;
        if (it.note.trim()) n.note = it.note;
        n.status = n.type === "video" || n.type === "image" ? "待生成" : "已完成";
      });
      newProject(s.name, { nodes, edges });
      showToast(`Muse已按我的 Skill「${s.name}」生成内容并填入节点`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Muse生成失败，请重试";
      setAgentError(msg); showToast(msg);
    } finally {
      setSkillBusy(null);
    }
  };

  const optimizeAllPrompts = async () => {
    if (!project || optimizing) return;
    const rows = project.nodes
      .filter((n) => (n.type === "video" || n.type === "image") && n.order > 0)
      .sort((a, b) => a.order - b.order || (a.type === "video" ? -1 : 1));
    const videoRows = rows.filter((n) => n.type === "video");
    const target = (videoRows.length ? videoRows : rows).slice(0, 16);
    if (target.length === 0) { showToast("还没有分镜，先让Muse生成节点链"); return; }
    const overRow = target.find((n) => n.prompt.length > PROMPT_MAX);
    if (overRow) { showToast(overPromptMsg(`「${overRow.title}」提示词`, overRow.prompt)); return; }
    setOptimizing(true); setOptimizeError("");
    try {
      const r = await api.optimizePrompts({
        projectName: project.name,
        context: projectContext(project),
        rows: target.map((n) => ({
          id: n.id, title: n.title, prompt: n.prompt.slice(0, PROMPT_MAX),
          negative: n.negative.slice(0, PROMPT_MAX), dialogue: n.dialogue.slice(0, PROMPT_MAX),
          shotSize: n.shotSize, movement: n.movement, duration: n.duration,
        })),
      });
      if (!r.ok) throw new Error(r.error || "Muse优化失败");
      recordHistory();
      const byId = new Map(r.items.map((it) => [it.id, it]));
      updateProject((p) => ({
        ...p,
        nodes: p.nodes.map((n) => {
          const it = byId.get(n.id); if (!it) return n;
          return {
            ...n,
            prompt: it.prompt.trim() ? it.prompt : n.prompt,
            negative: it.negative.trim() ? it.negative : n.negative,
            dialogue: it.dialogue,
          };
        }),
      }));
      showToast(`Muse已优化 ${r.items.length} 镜提示词，连续性已对齐`);
    } catch (e) {
      setOptimizeError(e instanceof Error ? e.message : "Muse优化失败，请重试");
    } finally {
      setOptimizing(false);
    }
  };

  if (!doc || !project) {
    return <div className="flex h-screen items-center justify-center bg-[#0a0a0c] text-[#9c9ca6]">正在打开无限画布…</div>;
  }
  const selectedNode = sel.length === 1 ? project.nodes.find((n) => n.id === sel[0]) ?? null : null;
  const shots = project.nodes.filter((n) => (n.type === "image" || n.type === "video") && n.order > 0)
    .sort((a, b) => a.order - b.order || (a.type === "image" ? -1 : 1));
  const boardRows = shots.filter((n) => n.type === "video").length ? shots.filter((n) => n.type === "video") : shots;

  const slashQuery = agentIdea.startsWith("/") ? agentIdea.slice(1).trim() : null;
  const slashSkills = slashQuery !== null
    ? BUILTIN_SKILLS.filter((s) => !slashQuery || s.name.includes(slashQuery) || s.desc.includes(slashQuery))
    : [];
  const quickAdd = (type: NodeType, title: string) => { setMode("manual"); addNode(type, undefined, { title }); };
  const locateNode = (id: string) => {
    const n = project.nodes.find((x) => x.id === id); if (!n) return;
    setSel([id]); setView("canvas"); setLeftPanel(null);
    const el = canvasRef.current;
    if (el) updateProject((p) => ({ ...p, vx: el.clientWidth / 2 - (n.x + NODE_W / 2) * p.zoom, vy: el.clientHeight / 2 - (n.y + NODE_H / 2) * p.zoom }));
  };
  /** 从资产库等页面把图片/视频放到画布：真建节点（唯一命名、图片文件真带入），
   *  切回画布居中选中，并告诉用户 @哪个名字能引用它 */
  const placeNodeOnCanvas = (type: NodeType, patch: Partial<CNode>) => {
    const n = addNode(type, undefined, patch);
    if (!n) return;
    setLeftPanel(null);
    setTimeout(() => {
      const el = canvasRef.current;
      if (el) updateProject((p) => ({ ...p, vx: el.clientWidth / 2 - (n.x + NODE_W / 2) * p.zoom, vy: el.clientHeight / 2 - (n.y + NODE_H / 2) * p.zoom }));
    }, 80);
    showToast(`已放到画布：「${n.title}」已选中，在任意节点提示词里打 @${mentionTokenOfTitle(n.title)} 就能引用它`);
  };
  /** 把某次生成的文本填回一个全新节点复用：只带提示词/负面词/台词，
   *  不连线、不带参考图，想参考什么由用户自己再 @/连线 */
  const reuseGenText = (d: GenTextData, fromTitle?: string) => {
    const n = addNode(d.kind === "video" ? "video" : "image", undefined, {
      title: fromTitle ? `${fromTitle} · 复用文本` : undefined,
      prompt: d.prompt,
      ...(d.negative !== undefined ? { negative: d.negative } : {}),
      ...(d.dialogue !== undefined ? { dialogue: d.dialogue } : {}),
      status: "待生成",
    });
    if (n) showToast(`已填回新节点「${n.title}」：只带了文本，没连线没带参考图，点「Muse生成」就只按这条提示词生成`);
  };
  const upstreamRefs = (nodeId: string) =>
    project.edges.filter((e) => e.to === nodeId)
      .map((e) => project.nodes.find((n) => n.id === e.from))
      .filter((n): n is CNode => !!n);
  const appendPrompt = (node: CNode, segment: string) => {
    if (node.prompt.includes(segment)) { showToast("提示词里已经有了"); return; }
    patchNode(node.id, { prompt: node.prompt.trim() ? `${node.prompt.trim()} ${segment}` : segment });
  };
  const applyGenPreset = (node: CNode, group: string, item: PresetItem) => {
    const colorText = item.colors?.length ? `，色值 ${item.colors.join(" ")}` : "";
    const paceText = item.pace ? `，${item.pace}` : "";
    const segment = `【${group}】${item.name}：${item.desc}${colorText}${paceText}。`;
    const cleaned = stripPromptSegment(node.prompt, group);
    const patch: Partial<CNode> = {
      prompt: cleaned ? `${cleaned} ${segment}` : segment,
      presets: { ...(node.presets ?? {}), [group]: item.name },
    };
    if (group === "风格") {
      patch.style = item.name;
      updateDoc((d) => ({ ...d, recentStyles: [item.name, ...(d.recentStyles ?? []).filter((x) => x !== item.name)].slice(0, 12) }));
    }
    if (group === "节奏" && item.pace) patch.speed = item.pace.slice(0, 40);
    if (group === "构图") patch.note = node.note.includes("构图：") ? node.note.replace(/构图：[^；]*/, `构图：${item.name}`) : `${node.note ? `${node.note}；` : ""}构图：${item.name}`;
    recordHistory();
    patchNode(node.id, patch);
    setPresetOpen(null);
    showToast(`已写入提示词：${group} · ${item.name}（再点胶囊 × 或弹窗里取消可摘掉）`);
  };
  /** 清除已写入的预设：胶囊 × / 弹窗「清除X」/ 弹窗取消选中后确定，都走这里，同步删提示词片段 */
  const clearGenPreset = (node: CNode, group: string, closeModal = true) => {
    if (group === "相机") { clearCameraPreset(node, closeModal); return; }
    if (group === "特效") { clearEffects(node); if (closeModal) setPresetOpen(null); return; }
    const chosen = node.presets?.[group];
    const presets = { ...(node.presets ?? {}) };
    delete presets[group];
    const patch: Partial<CNode> = { prompt: stripPromptSegment(node.prompt, group), presets };
    if (group === "风格" && chosen && node.style === chosen) patch.style = "";
    if (group === "节奏") patch.speed = "";
    if (group === "构图") patch.note = cleanPromptSpaces(node.note.replace(/构图：[^；]*；?/g, "").replace(/；$/, ""));
    recordHistory();
    patchNode(node.id, patch);
    if (closeModal) setPresetOpen(null);
    showToast(chosen ? `已清除${group}「${chosen}」，提示词里的${group}词已删除` : `已清除${group}`);
  };
  const applyCameraPreset = (node: CNode, sel: CameraSelection) => {
    const body = CAMERA_BODIES.find((c) => c.name === sel.body);
    const lens = LENSES.find((l) => l.name === sel.lens);
    const summary = `${sel.body} · ${sel.lens} · ${sel.focal} · ${sel.aperture}`;
    // Auto = 未选：不写进提示词片段，也不保留节点上原有的焦距/光圈/色温
    const segment = `【相机】${summary}：${body?.desc ?? sel.body}，${lens?.desc ?? sel.lens}${sel.focal !== "Auto" ? `，焦距${sel.focal}` : ""}${sel.aperture !== "Auto" ? `，光圈${sel.aperture}（${APERTURE_BLUR[sel.aperture]?.feel ?? ""}）` : ""}${body && sel.body !== "Auto" ? `，色温${body.wb}` : ""}。`;
    const cleaned = stripPromptSegment(node.prompt, "相机");
    recordHistory();
    patchNode(node.id, {
      prompt: cleaned ? `${cleaned} ${segment}` : segment,
      presets: { ...(node.presets ?? {}), "相机": summary },
      camBody: sel.body, lens: sel.lens,
      focal: sel.focal === "Auto" ? "" : sel.focal,
      aperture: sel.aperture === "Auto" ? "" : sel.aperture,
      colorTemp: body && sel.body !== "Auto" ? body.wb : "",
    });
    setPresetOpen(null);
    showToast(`相机设置已写入：${summary}（胶囊 × 可清除）`);
  };
  const clearCameraPreset = (node: CNode, closeModal = true) => {
    const presets = { ...(node.presets ?? {}) };
    const summaryParts = (presets["相机"] ?? "").split(" · ");
    delete presets["相机"];
    recordHistory();
    patchNode(node.id, {
      prompt: stripPromptSegment(node.prompt, "相机"),
      presets, camBody: "Auto", lens: "Auto",
      // 相机卡带进来的焦距/光圈/色温一并清成未选，不留残留继续生效；
      // 与卡片记录对不上的（用户后来手动改的）不动
      ...(summaryParts[2] && node.focal === summaryParts[2] ? { focal: "" } : {}),
      ...(summaryParts[3] && node.aperture === summaryParts[3] ? { aperture: "" } : {}),
      ...(node.colorTemp && node.prompt.includes(`色温${node.colorTemp}`) ? { colorTemp: "" } : {}),
    });
    if (closeModal) setPresetOpen(null);
    showToast("已清除相机设置，提示词里的相机词已删除");
  };
  /** 运镜写入：先摘掉旧运镜词再写新片段，不叠加 */
  const applyMovement = (node: CNode, name: string, desc: string) => {
    const cleaned = stripMovementWords(node.prompt, hasMovement(node) ? node.movement : undefined);
    const segment = `【运镜】${name}：${desc}。`;
    recordHistory();
    patchNode(node.id, { movement: name, prompt: cleaned ? `${cleaned} ${segment}` : segment });
    showToast(`运镜「${name}」已写入提示词（胶囊 × 可移除）`);
  };
  /** 运镜清除：胶囊 × / 弹窗「清除运镜」/ 取消选中后确定，同步删提示词里的运镜词 */
  const clearMovement = (node: CNode) => {
    const old = hasMovement(node) ? node.movement : "";
    recordHistory();
    patchNode(node.id, { movement: "", prompt: stripMovementWords(node.prompt, old || undefined) });
    showToast(old ? `已清除运镜「${old}」，提示词里的运镜词已删除` : "已清除运镜");
  };
  /** 特效开关式选择：已写入再点一次取消，只删该特效片段 */
  const toggleEffect = (node: CNode, name: string, desc: string) => {
    const names = effectNamesOf(node);
    recordHistory();
    if (names.includes(name)) {
      const rest = names.filter((x) => x !== name);
      const presets = { ...(node.presets ?? {}) };
      if (rest.length) presets["特效"] = rest.join("、"); else delete presets["特效"];
      patchNode(node.id, { prompt: stripPromptSegment(node.prompt, "特效", name), presets });
      showToast(`已取消特效「${name}」，提示词里的特效词已删除`);
    } else {
      const segment = `【特效】${name}：${desc}。`;
      patchNode(node.id, {
        prompt: node.prompt.trim() ? `${node.prompt.trim()} ${segment}` : segment,
        presets: { ...(node.presets ?? {}), "特效": [...names, name].join("、") },
      });
      showToast(`特效「${name}」已写入提示词（再点一次取消）`);
    }
  };
  const clearEffects = (node: CNode) => {
    const names = effectNamesOf(node);
    const presets = { ...(node.presets ?? {}) };
    delete presets["特效"];
    recordHistory();
    patchNode(node.id, { prompt: stripPromptSegment(node.prompt, "特效"), presets });
    showToast(names.length ? `已清除全部特效（${names.join("、")}），提示词里的特效词已删除` : "已清除特效");
  };
  /** 预设提示词开关式插入：已插入再点一次摘掉 */
  const togglePromptText = (node: CNode, name: string, text: string) => {
    recordHistory();
    if (node.prompt.includes(text)) {
      patchNode(node.id, { prompt: cleanPromptSpaces(node.prompt.replace(text, "")) });
      showToast(`已取消预设提示词「${name}」`);
    } else {
      patchNode(node.id, { prompt: node.prompt.trim() ? `${node.prompt.trim()} ${text}` : text });
      showToast(`预设提示词「${name}」已插入（再点一次取消）`);
    }
  };

  /* ---------- @ 引用菜单（照截图：输入 @ 弹链接节点菜单） ---------- */
  const mentionToken = mentionTokenOf;
  const syncMentionRemoval = (node: CNode, oldText: string, newText: string) => {
    const refs = upstreamRefs(node.id);
    const oldIds = mentionedNodeIds(oldText, project.nodes);
    const newIds = mentionedNodeIds(newText, project.nodes);
    const removed = refs.filter((r) => {
      const legacy = `@图片${refs.indexOf(r) + 1}`;
      const had = oldIds.has(r.id) || new RegExp(`${legacy}(?!\\d)`).test(oldText);
      const has = newIds.has(r.id) || new RegExp(`${legacy}(?!\\d)`).test(newText);
      return had && !has;
    });
    if (removed.length) {
      updateProject((p) => ({ ...p, edges: p.edges.filter((e) => !(e.to === node.id && removed.some((r) => r.id === e.from))) }));
      showToast(`已移除参考：${removed.map((r) => r.title).join("、")}`);
    }
  };
  type AtItem =
    | { kind: "node"; node: CNode }
    | { kind: "asset"; asset: Asset }
    | { kind: "libCat"; cat: RefLibCat }
    | { kind: "libItem"; item: RefLibItem }
    | { kind: "cat"; cat: string };
  const AT_CATS: { key: string; types: NodeType[] }[] = [
    { key: "图片", types: ["image", "character", "scene", "item", "style"] },
    { key: "视频", types: ["video"] },
    { key: "音频", types: ["audio"] },
    { key: "文本", types: ["script", "subtitle", "edit", "export"] },
    { key: "资产", types: [] },
    { key: "参考图库", types: [] },
  ];
  const atCatNodes = (node: CNode, cat: string) => {
    const def = AT_CATS.find((c) => c.key === cat);
    if (!def) return [];
    return project.nodes.filter((n) => n.id !== node.id && def.types.includes(n.type));
  };
  const atFlatItems = (node: CNode): AtItem[] => {
    if (!atMenu) return [];
    const q = atMenu.query.trim();
    const refs = upstreamRefs(node.id);
    const matchQ = (n: CNode) => !q || n.title.includes(q) || mentionToken(n).includes(q) || subjectNameOf(n.title).includes(q);
    const refItems: AtItem[] = refs.filter(matchQ)
      .map((r) => ({ kind: "node" as const, node: r }));
    const lib = refLibOf(doc);
    if (q) {
      const nodes: AtItem[] = project.nodes
        .filter((n) => n.id !== node.id && !refs.some((r) => r.id === n.id) && matchQ(n))
        .map((n) => ({ kind: "node" as const, node: n }));
      const assets: AtItem[] = doc.assets.filter((a) => a.name.includes(q)).map((a) => ({ kind: "asset" as const, asset: a }));
      const libCats: AtItem[] = lib.cats
        .filter((c) => c.name.includes(q) || libCatToken(c).includes(q))
        .map((c) => ({ kind: "libCat" as const, cat: c }));
      const libItems: AtItem[] = lib.items
        .filter((i) => i.name.includes(q) || i.tags.some((t) => t.includes(q)))
        .map((i) => ({ kind: "libItem" as const, item: i }));
      return [...refItems, ...libCats, ...libItems, ...nodes, ...assets];
    }
    if (atMenu.cat === "资产") {
      return [...refItems, ...doc.assets.map((a) => ({ kind: "asset" as const, asset: a }))];
    }
    if (atMenu.cat === "参考图库") {
      return [...refItems,
        ...lib.cats.map((c) => ({ kind: "libCat" as const, cat: c })),
        ...lib.items.map((i) => ({ kind: "libItem" as const, item: i }))];
    }
    if (atMenu.cat) {
      return [...refItems, ...atCatNodes(node, atMenu.cat)
        .filter((n) => !refs.some((r) => r.id === n.id))
        .map((n) => ({ kind: "node" as const, node: n }))];
    }
    return [...refItems, ...AT_CATS.map((c) => ({ kind: "cat" as const, cat: c.key }))];
  };
  const handlePromptInput = (
    target: "panel" | "expand", node: CNode, value: string, cursor: number,
    setValue: (v: string) => void,
  ) => {
    if (target === "panel") syncMentionRemoval(node, node.prompt, value);
    setValue(value);
    const before = value.slice(0, cursor);
    const m = before.match(/@([^\s@]*)$/);
    if (m) {
      setAtMenu({
        target, nodeId: node.id, atIndex: cursor - m[0].length,
        query: m[1] ?? "", typedLen: (m[1] ?? "").length,
        cat: atMenu?.target === target && atMenu.nodeId === node.id ? atMenu.cat : null, active: 0,
      });
    } else if (atMenu?.target === target) {
      setAtMenu(null);
    }
  };
  const pickAtItem = (
    target: "panel" | "expand", node: CNode, value: string,
    setValue: (v: string) => void, item: AtItem,
    textareaRef: React.RefObject<HTMLTextAreaElement | null>,
  ) => {
    if (!atMenu) return;
    if (item.kind === "cat") {
      setAtMenu({ ...atMenu, cat: atMenu.cat === item.cat ? null : item.cat, active: 0 });
      return;
    }
    let token = "";
    let refNo = 0;
    let linked = false;
    if (item.kind === "node") {
      if (downstreamIds(node.id).has(item.node.id) && !upstreamRefs(node.id).some((r) => r.id === item.node.id)) {
        showToast("该节点在下游，引用会形成循环，已阻止"); return;
      }
      token = mentionToken(item.node);
      const refs = upstreamRefs(node.id);
      const idx = refs.findIndex((r) => r.id === item.node.id);
      linked = idx >= 0;
      refNo = linked ? idx + 1 : refs.length + 1;
      if (!linked) {
        recordHistory();
        updateProject((p) => ({ ...p, edges: [...p.edges, mkEdge(item.node.id, node.id)] }));
      }
    } else if (item.kind === "libCat") {
      const lib = refLibOf(doc);
      const feed = libCatFeedItems(lib, item.cat.id);
      if (!feed.length) {
        showToast(`「${item.cat.name}」分类还是空的：先去左侧栏「参考图库」往这个分类存图，再 @${libCatToken(item.cat)}`);
        return;
      }
      token = libCatToken(item.cat);
      refNo = feed.length;
      const insertCat = `@${token} `;
      const nextCat = value.slice(0, atMenu.atIndex) + insertCat + value.slice(atMenu.atIndex + 1 + atMenu.typedLen);
      setValue(nextCat);
      setAtMenu(null);
      showToast(`已引用 @${token}：生成时真喂这 ${feed.length} 张代表图（${feed.map((i) => i.name).join("、")}，最多 ${REF_LIB_CAT_MAX} 张，置顶优先），锁${item.cat.lock}`);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) { el.focus(); const pos = atMenu.atIndex + insertCat.length; el.setSelectionRange(pos, pos); }
      });
      return;
    } else if (item.kind === "libItem") {
      const lib = refLibOf(doc);
      const cat = lib.cats.find((c) => c.id === item.item.catId);
      token = libItemToken(item.item);
      const insertItem = `@${token} `;
      const nextItem = value.slice(0, atMenu.atIndex) + insertItem + value.slice(atMenu.atIndex + 1 + atMenu.typedLen);
      setValue(nextItem);
      setAtMenu(null);
      showToast(`已引用 @${token}（参考图库·${cat?.name ?? ""}）：生成时这张图的真文件${item.item.reverse ? "+反推提示词" : ""}一起喂给模型，锁${cat?.lock ?? ""}`);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) { el.focus(); const pos = atMenu.atIndex + insertItem.length; el.setSelectionRange(pos, pos); }
      });
      return;
    } else {
      const a = item.asset;
      const refs = upstreamRefs(node.id);
      refNo = refs.length + 1;
      recordHistory();
      const typeMap: Record<string, NodeType> = { 角色: "character", 场景: "scene", 物品: "item", 风格: "style", 音效: "audio", "3D": "item" };
      const imgType = typeMap[a.category] ?? "image";
      const imgTitle = claimNewTitle(imgType, { title: a.name, prompt: a.lockWords || a.desc, content: a.desc }, takenKeysOf(project.nodes));
      const img = mkNode(imgType, imgTitle, node.x - NODE_W - 90, node.y + (refs.length % 3) * 60, {
        content: a.desc, prompt: a.lockWords || a.desc, refUrl: a.refUrl,
        note: a.lockWords ? `一致性锁定词：${a.lockWords}` : "", status: "待生成",
      });
      token = mentionToken(img);
      updateProject((p) => ({ ...p, nodes: [...p.nodes, img], edges: [...p.edges, mkEdge(img.id, node.id)] }));
    }
    const insert = `@${token} `;
    const next = value.slice(0, atMenu.atIndex) + insert + value.slice(atMenu.atIndex + 1 + atMenu.typedLen);
    setValue(next);
    setAtMenu(null);
    showToast(linked
      ? `已引用 @${token}（参考图 ${refNo}）`
      : `已引用 @${token}，已自动连线并加入参考图 ${refNo}`);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const pos = atMenu.atIndex + insert.length;
        el.setSelectionRange(pos, pos);
      }
    });
    void target;
  };
  const handleAtKeyDown = (
    e: React.KeyboardEvent, target: "panel" | "expand", node: CNode, value: string,
    setValue: (v: string) => void, textareaRef: React.RefObject<HTMLTextAreaElement | null>,
  ) => {
    if (!atMenu || atMenu.target !== target || atMenu.nodeId !== node.id) return;
    const items = atFlatItems(node);
    if (e.key === "Escape") { e.preventDefault(); setAtMenu(null); }
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length) setAtMenu({ ...atMenu, active: (atMenu.active + 1) % items.length });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setAtMenu({ ...atMenu, active: (atMenu.active - 1 + items.length) % items.length });
    } else if (e.key === "Enter") {
      const item = items[Math.min(atMenu.active, items.length - 1)];
      if (item) { e.preventDefault(); pickAtItem(target, node, value, setValue, item, textareaRef); }
    }
  };
  const renderAtMenu = (
    target: "panel" | "expand", node: CNode, value: string,
    setValue: (v: string) => void, textareaRef: React.RefObject<HTMLTextAreaElement | null>,
  ) => {
    if (!atMenu || atMenu.target !== target || atMenu.nodeId !== node.id) return null;
    const refs = upstreamRefs(node.id);
    const items = atFlatItems(node);
    const q = atMenu.query.trim();
    const activeKey = (it: AtItem) => it.kind === "node" ? `n-${it.node.id}` : it.kind === "asset" ? `a-${it.asset.id}` : it.kind === "libCat" ? `lc-${it.cat.id}` : it.kind === "libItem" ? `li-${it.item.id}` : `c-${it.cat}`;
    const activeItem = items[Math.min(atMenu.active, Math.max(0, items.length - 1))];
    const rowCls = (it: AtItem) =>
      `flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors ${activeItem && activeKey(activeItem) === activeKey(it) ? "bg-white/[0.12] text-white" : "text-[#e8e8ec] hover:bg-white/[0.08]"}`;
    const thumb = (n: CNode) => (
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg ring-1 ring-white/15" style={{ background: TYPE_GRADIENT[n.type] }}>
        {n.refUrl
          ? <img src={n.refUrl} alt="" className="h-full w-full object-cover" draggable={false} />
          : <span className="flex h-full items-center justify-center text-[13px] text-white/85">{TYPE_META[n.type].icon}</span>}
      </span>
    );
    const nodeRow = (n: CNode) => {
      const idx = refs.findIndex((r) => r.id === n.id);
      const isDown = idx < 0 && downstreamIds(node.id).has(n.id);
      const it: AtItem = { kind: "node", node: n };
      return (
        <button key={n.id} aria-label={`引用节点 ${n.title}${isDown ? "（下游，防循环不可引用）" : ""}`} disabled={isDown}
          title={isDown ? "该节点在下游，引用会形成循环" : undefined}
          className={`${rowCls(it)} ${isDown ? "cursor-not-allowed opacity-40" : ""}`}
          onMouseEnter={() => { const i = items.findIndex((x) => activeKey(x) === activeKey(it)); if (i >= 0) setAtMenu({ ...atMenu, active: i }); }}
          onClick={() => pickAtItem(target, node, value, setValue, it, textareaRef)}>
          {thumb(n)}
          <span className="min-w-0 flex-1">
            <span className="block truncate">{n.title}</span>
            <span className="block truncate text-[11px] text-[#8a8a94]">{TYPE_META[n.type].label} · @{mentionToken(n)}</span>
          </span>
          {idx >= 0
            ? <span className="shrink-0 rounded-full bg-cyan-300/15 px-2 py-0.5 text-[10.5px] text-cyan-100">参考图 {idx + 1}</span>
            : isDown
              ? <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] text-[#8a8a94]">下游 · 防循环</span>
              : <span className="shrink-0 text-[10.5px] text-[#8a8a94]">点选自动连线</span>}
        </button>
      );
    };
    const assetRow = (a: Asset) => {
      const it: AtItem = { kind: "asset", asset: a };
      return (
        <button key={a.id} aria-label={`引用资产 ${a.name}`} className={rowCls(it)}
          onMouseEnter={() => { const i = items.findIndex((x) => activeKey(x) === activeKey(it)); if (i >= 0) setAtMenu({ ...atMenu, active: i }); }}
          onClick={() => pickAtItem(target, node, value, setValue, it, textareaRef)}>
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-white/[0.07] ring-1 ring-white/15">
            {a.refUrl
              ? <img src={a.refUrl} alt="" className="h-full w-full object-cover" draggable={false} />
              : <span className="flex h-full items-center justify-center text-[13px] text-white/85">◆</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{a.name}</span>
            <span className="block truncate text-[11px] text-[#8a8a94]">资产库 · {a.category}</span>
          </span>
          <span className="shrink-0 text-[10.5px] text-[#8a8a94]">插入并连线</span>
        </button>
      );
    };
    const lib = refLibOf(doc);
    const libCatRow = (c: RefLibCat) => {
      const it: AtItem = { kind: "libCat", cat: c };
      const feed = libCatFeedItems(lib, c.id);
      const total = lib.items.filter((i) => i.catId === c.id).length;
      return (
        <button key={c.id} aria-label={`引用参考图库分类 ${c.name} @${libCatToken(c)}`} className={rowCls(it)}
          onMouseEnter={() => { const i = items.findIndex((x) => activeKey(x) === activeKey(it)); if (i >= 0) setAtMenu({ ...atMenu, active: i }); }}
          onClick={() => pickAtItem(target, node, value, setValue, it, textareaRef)}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-300/15 text-cyan-100"><LibraryBig className="h-4 w-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">@{libCatToken(c)} · 整库引用</span>
            <span className="block truncate text-[11px] text-[#8a8a94]">
              {feed.length ? `真喂 ${feed.length} 张：${feed.map((i) => i.name).join("、")}（共 ${total} 张，置顶优先，最多 ${REF_LIB_CAT_MAX} 张）· 锁${c.lock}` : "分类是空的，先去左侧栏「参考图库」存图"}
            </span>
          </span>
          <span className="mono shrink-0 text-[11px] text-[#8a8a94]">{total}</span>
        </button>
      );
    };
    const libItemRow = (item: RefLibItem) => {
      const it: AtItem = { kind: "libItem", item };
      const cat = lib.cats.find((c) => c.id === item.catId);
      return (
        <button key={item.id} aria-label={`引用参考图库单图 ${item.name}`} className={rowCls(it)}
          onMouseEnter={() => { const i = items.findIndex((x) => activeKey(x) === activeKey(it)); if (i >= 0) setAtMenu({ ...atMenu, active: i }); }}
          onClick={() => pickAtItem(target, node, value, setValue, it, textareaRef)}>
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg ring-1 ring-cyan-200/40">
            <img src={item.refUrl} alt="" className="h-full w-full object-cover" draggable={false} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{item.name}{item.pinned ? " · 代表图" : ""}</span>
            <span className="block truncate text-[11px] text-[#8a8a94]">参考图库·{cat?.name ?? ""} · @{libItemToken(item)}{item.reverse ? " · 已反推" : ""}</span>
          </span>
          <span className="shrink-0 text-[10.5px] text-cyan-100">真喂图</span>
        </button>
      );
    };
    const catIcon: Record<string, React.ReactNode> = {
      "图片": <ImageIcon className="h-4 w-4" />, "视频": <Video className="h-4 w-4" />,
      "音频": <Music className="h-4 w-4" />, "文本": <FileText className="h-4 w-4" />,
      "资产": <LibraryBig className="h-4 w-4" />,
      "参考图库": <LibraryBig className="h-4 w-4" />,
    };
    return createPortal(
      <div role="menu" aria-label="引用节点菜单"
        className="fixed z-[90] flex max-h-[calc(100dvh-16px)] w-[272px] max-w-[88vw] flex-col rounded-2xl border border-white/12 bg-[#232327] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        style={(() => { const r = textareaRef.current?.getBoundingClientRect(); if (!r) return { right: 12, bottom: 120 };
          const left = Math.max(8, Math.min(r.right - 272, window.innerWidth - 280));
          return r.top > 540
            ? { left, bottom: Math.max(8, window.innerHeight - r.top + 8) }
            : { left, top: Math.max(8, Math.min(r.top + 8, window.innerHeight - 536)) }; })()}
        onPointerDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 rounded-xl border border-white/15 px-2.5 py-2">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#8a8a94]" />
          <input aria-label="搜索要引用的节点" className="w-full bg-transparent text-[13px] text-white placeholder:text-[#6f6f79]"
            placeholder="搜索" value={atMenu.query}
            onChange={(e) => setAtMenu({ ...atMenu, query: e.target.value, active: 0 })}
            onKeyDown={(e) => handleAtKeyDown(e, target, node, value, setValue, textareaRef)} />
        </div>
        <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
          <p className="px-2.5 pb-1 pt-2 text-[11px] text-[#8a8a94]">已引用</p>
          {refs.filter((r) => !q || r.title.includes(q) || mentionToken(r).includes(q) || subjectNameOf(r.title).includes(q)).map(nodeRow)}
          {refs.length === 0 && <p className="px-2.5 pb-1 text-[12px] text-[#8a8a94]">还没有连线引用的节点，从下面素材引用里选。</p>}
          {q ? (
            <>
              <p className="px-2.5 pb-1 pt-2 text-[11px] text-[#8a8a94]">匹配的节点、参考图库与资产</p>
              {project.nodes
                .filter((n) => n.id !== node.id && !refs.some((r) => r.id === n.id) && (n.title.includes(q) || mentionToken(n).includes(q) || subjectNameOf(n.title).includes(q)))
                .map(nodeRow)}
              {lib.cats.filter((c) => c.name.includes(q) || libCatToken(c).includes(q)).map(libCatRow)}
              {lib.items.filter((i) => i.name.includes(q) || i.tags.some((t) => t.includes(q))).map(libItemRow)}
              {doc.assets.filter((a) => a.name.includes(q)).map(assetRow)}
              {items.length === 0 && <p className="px-2.5 pb-2 text-[12px] text-[#8a8a94]">没有匹配的节点或库图，换个关键词。</p>}
            </>
          ) : (
            <>
              <p className="px-2.5 pb-1 pt-2 text-[11px] text-[#8a8a94]">素材引用</p>
              {AT_CATS.map((c) => {
                const count = c.key === "资产" ? doc.assets.length : c.key === "参考图库" ? lib.items.length : atCatNodes(node, c.key).length;
                const open = atMenu.cat === c.key;
                const it: AtItem = { kind: "cat", cat: c.key };
                return (
                  <div key={c.key}>
                    <button aria-label={`展开${c.key}引用列表`} aria-expanded={open} className={rowCls(it)}
                      onMouseEnter={() => { const i = items.findIndex((x) => activeKey(x) === activeKey(it)); if (i >= 0) setAtMenu({ ...atMenu, active: i }); }}
                      onClick={() => pickAtItem(target, node, value, setValue, it, textareaRef)}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-[#d6d6dc]">{catIcon[c.key]}</span>
                      <span className="min-w-0 flex-1">{c.key}</span>
                      <span className="mono shrink-0 text-[11px] text-[#8a8a94]">{count}</span>
                      <ChevronRight className={`h-4 w-4 shrink-0 text-[#8a8a94] transition-transform ${open ? "rotate-90" : ""}`} />
                    </button>
                    {open && (
                      <div className="mb-1 ml-3 border-l border-white/10 pl-1.5">
                        {c.key === "参考图库"
                          ? (<>
                              <p className="px-2.5 py-1 text-[11px] leading-4 text-[#8a8a94]">@分类库（如 @光影库）真喂该分类代表图（置顶优先，最多 {REF_LIB_CAT_MAX} 张）；@单图只喂那一张。都在左侧栏「参考图库」管理。</p>
                              {lib.cats.map(libCatRow)}
                              {lib.items.length ? lib.items.map(libItemRow)
                                : <p className="px-2.5 py-1.5 text-[12px] text-[#8a8a94]">参考图库是空的，去左侧栏「参考图库」上传或从画布节点存图。</p>}
                            </>)
                          : c.key === "资产"
                          ? (doc.assets.length ? doc.assets.map(assetRow)
                            : <p className="px-2.5 py-1.5 text-[12px] text-[#8a8a94]">资产库是空的，去左侧「资产库」添加。</p>)
                          : (atCatNodes(node, c.key).filter((n) => !refs.some((r) => r.id === n.id)).length
                            ? atCatNodes(node, c.key).filter((n) => !refs.some((r) => r.id === n.id)).map(nodeRow)
                            : <p className="px-2.5 py-1.5 text-[12px] text-[#8a8a94]">画布上还没有{c.key}节点，或都已引用。</p>)}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
        <p className="px-2.5 pb-1 pt-1.5 text-[10.5px] text-[#6f6f79]">↑↓ 选择 · 回车确认 · Esc 关闭 · 删除 @标签同步移除参考</p>
      </div>,
      document.body,
    );
  };
  const addDownstream = (fromId: string, type: NodeType) => {
    const from = project.nodes.find((n) => n.id === fromId); if (!from) return;
    recordHistory();
    const taken = takenKeysOf(project.nodes);
    const subject = subjectNameOf(from.title);
    const title = subject
      ? claimTitle(`${subject}·${TYPE_SHORT[type]}`, taken)
      : numberedTitle(type, taken);
    const n = mkNode(type, title, from.x + NODE_W + 90, from.y, {
      ratio: from.ratio, order: type === "video" || type === "image" ? Math.max(0, ...project.nodes.map((x) => x.order)) + 1 : 0,
    });
    updateProject((p) => ({ ...p, nodes: [...p.nodes, n], edges: [...p.edges, mkEdge(fromId, n.id)] }));
    setSel([n.id]); setDownstream(null);
    showToast(`已添加下游「${title}」并连线，生成时按用途自动改名`);
  };

  /* ---------- LibTV 补齐：全部功能 / 工具条 / 右键 / 历史 ---------- */
  const pushHistory = (id: string, label: string, url?: string) => {
    const n = project.nodes.find((x) => x.id === id); if (!n) return;
    patchNode(id, { history: [{ at: Date.now(), label, url: url ?? (n.videoUrl || n.refUrl || undefined) }, ...(n.history ?? [])].slice(0, 30) });
  };
  const downstreamIds = (id: string): Set<string> => {
    const out = new Set<string>(); const queue = [id];
    while (queue.length) {
      const cur = queue.pop()!;
      for (const e of project.edges) if (e.from === cur && !out.has(e.to)) { out.add(e.to); queue.push(e.to); }
    }
    return out;
  };
  /* ---------- 多开对比 ---------- */
  const toggleCompare = (node: CNode) => {
    if (compareIds.includes(node.id)) {
      setCompareIds((ids) => ids.filter((x) => x !== node.id));
      showToast(`已把「${node.title}」移出对比`);
      return;
    }
    if (compareIds.length >= 4) { showToast("对比最多并排 4 个画面，先移除一个再加入"); return; }
    setCompareIds((ids) => [...ids, node.id]);
    setCompareOpen(true);
    showToast(`已加入对比（${compareIds.length + 1}/4）：「${node.title}」，在底部对比栏并排看`);
  };
  /** 对比格「设为参考」：连线到当前选中节点并在提示词插入 @引用 */
  const setCompareAsReference = (node: CNode) => {
    const target = selectedNode;
    if (!target) { showToast("先在画布上选中要引用它的节点，再点设为参考"); return; }
    if (target.id === node.id) { showToast("不能把节点设为自己的参考，先选中另一个节点"); return; }
    if (downstreamIds(node.id).has(target.id)) { showToast("这样连线会形成循环，已阻止：换一个目标节点"); return; }
    recordHistory();
    const token = `@${mentionToken(node)}`;
    const hasEdge = project.edges.some((e) => e.from === node.id && e.to === target.id);
    updateProject((pr) => ({
      ...pr,
      edges: hasEdge ? pr.edges : [...pr.edges, mkEdge(node.id, target.id)],
      nodes: pr.nodes.map((n) => n.id !== target.id ? n : {
        ...n,
        prompt: n.prompt.includes(token) ? n.prompt : (n.prompt.trim() ? `${n.prompt.trim()} ${token} ` : `${token} `),
      }),
    }));
    showToast(`已把「${node.title}」设为「${target.title}」的参考（已连线并插入 ${token}）`);
  };
  const organizeCanvas = () => {
    recordHistory();
    const cols: Record<string, number> = { script: 0, character: 1, scene: 1, item: 1, style: 1, director: 1, image: 2, video: 3, audio: 4, subtitle: 4, edit: 5, export: 6 };
    const counters: Record<number, number> = {};
    const sorted = [...project.nodes].sort((a, b) => (cols[a.type] ?? 2) - (cols[b.type] ?? 2) || a.order - b.order || a.y - b.y);
    const pos = new Map<string, { x: number; y: number }>();
    for (const n of sorted) {
      const c = cols[n.type] ?? 2; const r = counters[c] ?? 0; counters[c] = r + 1;
      pos.set(n.id, { x: 40 + c * 430, y: 40 + r * 280 });
    }
    updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, ...(pos.get(n.id) ?? {}) })) }));
    setTimeout(fitView, 60); showToast("已整理画布：按生产链分列排布");
  };
  const createDownstreamGen = (from: CNode, type: NodeType, title: string, instruction: string, patch: Partial<CNode> = {}) => {
    recordHistory();
    // 下游按「来源主体·用途」命名：女主侠女·全身图、猴妖·三视图、男主剑客·多角度
    const taken = takenKeysOf(project.nodes);
    const purpose = normalizePurpose(title);
    const subject = subjectNameOf(from.title)
      || meaningfulName(from)?.base.split("·")[0]
      || "";
    const nodeTitle = patch.title?.trim() && !isHardBareTitle(patch.title.trim())
      ? claimTitle(patch.title.trim(), taken)
      : subject
        ? claimTitle(`${subject}·${purpose}`, taken)
        : numberedTitle(type, taken);
    const n = mkNode(type, nodeTitle, from.x + nodeW(from) + 90, from.y + (project.nodes.length % 3) * 40, {
      ratio: from.ratio, resolution: from.resolution, duration: from.duration, model: from.model,
      prompt: `@${mentionTokenOf(from)} 【${title}】${instruction}。以参考图为底编辑式生成，保持角色形象、服装妆造、场景空间与光线方向与参考图严格一致，只按要求改变角度/画面，不要纯文字重画。`,
      negative: from.negative, dialogue: from.dialogue, shotSize: from.shotSize, movement: from.movement,
      focal: from.focal, aperture: from.aperture, lighting: from.lighting, style: from.style,
      refUrl: type === "image" ? "" : from.refUrl, order: from.order, status: "待生成",
      history: [{ at: Date.now(), label: `由「${from.title}」经${title}创建` }],
      ...patch, title: nodeTitle,
    });
    updateProject((p) => ({ ...p, nodes: [...p.nodes, n], edges: [...p.edges, mkEdge(from.id, n.id)] }));
    setSel([n.id]); setView("canvas"); setLeftPanel(null); setCtxMenu(null);
    showToast(`已建下游「${nodeTitle}」，Muse生成中，成品回填该节点`);
    setTimeout(() => generateMain(n, instruction, [from]), 80);
    return n;
  };
  const gridSplit = (node: CNode) => {
    recordHistory();
    const cells: CNode[] = []; const edges: CEdge[] = [];
    const taken = takenKeysOf(project.nodes);
    const subject = subjectNameOf(node.title) || TYPE_SHORT[node.type];
    for (let i = 0; i < 9; i++) {
      const c = mkNode("image", claimTitle(`${subject}·宫格${i + 1}`, taken), node.x + nodeW(node) + 90 + (i % 3) * 370, node.y + Math.floor(i / 3) * 280, {
        ratio: node.ratio, resolution: node.resolution, status: "待生成",
        prompt: `宫格切分第${i + 1}格（3×3第${Math.floor(i / 3) + 1}行第${(i % 3) + 1}列）：承接上游画面同一场景同一角色，${node.prompt}`,
        negative: node.negative, style: node.style,
      });
      cells.push(c); edges.push(mkEdge(node.id, c.id));
    }
    // 若卡面是可读图片，真切分像素回填九格
    if (node.refUrl) {
      const img = new Image();
      img.onload = () => {
        cells.forEach((c, i) => {
          try {
            const cv = document.createElement("canvas");
            cv.width = Math.floor(img.naturalWidth / 3); cv.height = Math.floor(img.naturalHeight / 3);
            const cx = cv.getContext("2d"); if (!cx) return;
            cx.drawImage(img, (i % 3) * cv.width, Math.floor(i / 3) * cv.height, cv.width, cv.height, 0, 0, cv.width, cv.height);
            patchNode(c.id, { refUrl: cv.toDataURL("image/jpeg", 0.88), status: "已完成" });
          } catch { /* 跨域图切不了像素，保留提示词格 */ }
        });
      };
      img.src = node.refUrl;
    }
    updateProject((p) => ({ ...p, nodes: [...p.nodes, ...cells], edges: [...p.edges, ...edges] }));
    setSel(cells.map((c) => c.id)); setView("canvas");
    showToast(node.refUrl ? "已宫格切分九格并连线" : "已建九宫格节点，逐格点Muse生成");
  };
  const screenshotNode = (node: CNode) => {
    const v = document.querySelector<HTMLVideoElement>(`video[data-node-video="${node.id}"]`);
    if (!v || !v.videoWidth) { showToast("视频还没生成或未加载，先生成视频再截图"); return; }
    try {
      const cv = document.createElement("canvas"); cv.width = v.videoWidth; cv.height = v.videoHeight;
      cv.getContext("2d")?.drawImage(v, 0, 0);
      recordHistory();
      const img = mkNode("image", claimTitle(`${subjectNameOf(node.title) || TYPE_SHORT[node.type]}·片段截图`, takenKeysOf(project.nodes)), node.x + nodeW(node) + 90, node.y, {
        refUrl: cv.toDataURL("image/jpeg", 0.9), ratio: node.ratio, status: "已完成",
        content: `截自「${node.title}」${v.currentTime.toFixed(1)}s 处画面`, prompt: node.prompt,
      });
      updateProject((p) => ({ ...p, nodes: [...p.nodes, img], edges: [...p.edges, mkEdge(node.id, img.id)] }));
      setSel([img.id]); showToast("片段截图已生成图片节点");
    } catch { showToast("截图失败：视频帧不可读，换已生成的视频再试"); }
  };
  const runFeature = (f: FeatureItem, node: CNode | null) => {
    if (!node) { showToast("先在画布上选中一个节点，再用全部功能"); return; }
    if (f.types && !f.types.includes(node.type)) { showToast(`「${f.name}」不适用于${TYPE_META[node.type].label}节点`); return; }
    setLeftPanel(null); setCtxMenu(null);
    if (f.kind === "preset" && f.preset) { setSel([node.id]); setPresetOpen(f.preset); return; }
    if (f.kind.startsWith("downstream")) {
      const type: NodeType = f.kind === "downstream-video" ? "video" : f.kind === "downstream-text" ? "script" : "image";
      createDownstreamGen(node, type, f.name, f.instruction ?? f.desc);
      return;
    }
    switch (f.action) {
      case "duplicate": duplicateNodes([node.id]); break;
      case "rename": setSel([node.id]); setRenameId(node.id); setView("canvas"); break;
      case "lock": patchNode(node.id, { locked: !node.locked }); showToast(node.locked ? "已解锁位置" : "已锁定位置"); break;
      case "delete": deleteNodes([node.id]); break;
      case "copyPrompt": void copyText(node.prompt || node.content).then((ok) => showToast(ok ? "提示词已复制" : "复制失败")); break;
      case "download":
        if (node.videoUrl || node.refUrl) void downloadMedia(node.videoUrl || node.refUrl, node.title, node.videoUrl ? "video" : "image", showToast);
        else showToast("还没有成品，先点Muse生成");
        break;
      case "saveAsset":
        updateDoc((d) => ({ ...d, assets: [{ id: uid(), category: node.type === "character" ? "角色" : node.type === "scene" ? "场景" : node.type === "style" ? "风格" : node.type === "audio" ? "音效" : "物品", name: node.title, desc: node.content || node.prompt, refUrl: node.refUrl, lockWords: node.note.replace(/^一致性锁定词：/, ""), extra: "", source: "我保存的", createdAt: Date.now() }, ...d.assets] }));
        showToast("已保存到资产库「我保存的」"); break;
      case "replace": replaceTargetRef.current = node.id; replaceInputRef.current?.click(); break;
      case "generate": generateMain(node); break;
      case "reversePrompt": void reverseNodePrompt(node); break;
      case "saveRefLib":
        if (!node.refUrl && !node.videoUrl) { showToast(`「${friendlyRefName(node.title)}」还没有图片或视频，先上传或生成素材再存入参考图库`); break; }
        setRefLibSave({ name: friendlyRefName(node.title), refUrl: node.videoUrl || node.refUrl, source: `画布节点「${friendlyRefName(node.title)}」${node.videoUrl && !node.refUrl ? "（视频抽帧）" : ""}`, catId: refLibOf(doc).cats[0]!.id });
        break;
      case "grid": gridSplit(node); break;
      case "movements": setSel([node.id]); setToolModal({ kind: "movements", nodeId: node.id }); break;
      case "noSubtitle":
        patchNode(node.id, { negative: Array.from(new Set([...node.negative.split(/[，,]/).map((x) => x.trim()).filter(Boolean), "字幕", "文字", "水印", "logo"])).join("，") });
        appendPrompt(node, "画面无字幕、无文字、无水印。"); showToast("已加入去字幕要求"); break;
      case "retake": generateMain(node, "片段重拍：保持剧情、角色与场景不变，只重做这一片段，换一个更有表现力的机位、动作设计与光影"); break;
      case "screenshot": screenshotNode(node); break;
      case "history": setToolModal({ kind: "history", nodeId: node.id }); break;
      case "annotate": setToolModal({ kind: "annotate", nodeId: node.id }); break;
      case "fav": patchNode(node.id, { fav: !node.fav }); showToast(node.fav ? "已取消收藏节点" : "已收藏节点"); break;
      case "rate": setToolModal({ kind: "rate", nodeId: node.id }); break;
      case "tags": setToolModal({ kind: "tags", nodeId: node.id }); break;
      case "exportPrompt": download(`${node.title}-提示词.txt`, `${node.title}\n\n${node.prompt}\n\n负面词：${node.negative}\n台词：${node.dialogue}`, "text/plain"); break;
      case "director": setView("director"); break;
      case "editor": setView("editor"); break;
      default: showToast(f.name);
    }
  };
  const railBtn = (active: boolean) =>
    `flex w-[54px] flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-[10px] leading-3 transition-colors ${active ? "bg-white/12 text-white" : "text-[#9c9ca6] hover:bg-white/[0.06] hover:text-white"}`;

  return (
    <div ref={rootRefCb} className="relative h-dvh-safe overflow-hidden bg-[#0a0a0c] text-[13px] text-[#f2f2f5]">
      {/* ===== 全屏画布 / 视图 ===== */}
      {view === "canvas" ? (
        <div ref={canvasRef} className={`absolute inset-0 touch-none overflow-hidden ${tool === "hand" || spaceHeld ? "cursor-grab active:cursor-grabbing" : tool === "box" ? "cursor-crosshair" : "cursor-default"}`}
          style={{
            backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1.3px)",
            backgroundSize: `${Math.max(15, 26 * project.zoom)}px ${Math.max(15, 26 * project.zoom)}px`,
            backgroundPosition: `${project.vx}px ${project.vy}px`,
          }}
          onPointerDown={onCanvasPointerDown} onPointerMove={onCanvasPointerMove}
          onPointerUp={onCanvasPointerUp} onPointerCancel={onCanvasPointerUp} onDoubleClick={onCanvasDoubleClick} onContextMenu={onCanvasContextMenu}>
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            <g transform={`translate(${project.vx},${project.vy}) scale(${project.zoom})`}>
              {!project.hideEdges && project.edges.map((e) => {
                const a = project.nodes.find((n) => n.id === e.from); const b = project.nodes.find((n) => n.id === e.to);
                if (!a || !b) return null;
                const x1 = a.x + nodeW(a), y1 = a.y + nodeH(a) / 2 + 11, x2 = b.x, y2 = b.y + nodeH(b) / 2 + 11;
                const dx = Math.max(56, Math.abs(x2 - x1) / 2);
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                /* 选中节点：它的上下游连线高亮+流动动效，无关连线变淡；无选中时全部低调半透明 */
                const hasSel = sel.length > 0 || !!selEdge;
                const linked = selEdge === e.id || sel.includes(e.from) || sel.includes(e.to);
                const active = hasSel && linked;
                const faded = hasSel && !linked;
                const edgeColor = active ? "#38bdf8" : faded ? "rgba(125,211,252,0.10)" : "rgba(125,211,252,0.45)";
                return (
                  <g key={e.id}>
                    <path d={d} fill="none" stroke={edgeColor}
                      strokeWidth={2.2} strokeLinecap="round" />
                    {active && <path d={d} fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth={2.2} strokeLinecap="round"
                      strokeDasharray="8 12" className="edge-flow" />}
                    <circle cx={x1} cy={y1} r={3.5} fill={active ? "#7dd3fc" : edgeColor} />
                    <circle cx={x2} cy={y2} r={3.5} fill={active ? "#7dd3fc" : edgeColor} />
                    <path d={d} fill="none" stroke="transparent" strokeWidth={18} className="pointer-events-auto cursor-pointer"
                      onPointerDown={(ev) => { ev.stopPropagation(); setSelEdge(e.id); setSel([]); }} />
                  </g>
                );
              })}
              {tempLine && <path d={`M ${tempLine.x1} ${tempLine.y1} C ${tempLine.x1 + 64} ${tempLine.y1}, ${tempLine.x2 - 64} ${tempLine.y2}, ${tempLine.x2} ${tempLine.y2}`}
                fill="none" stroke="#7dd3fc" strokeWidth={2.4} strokeDasharray="6 5" strokeLinecap="round" />}
            </g>
          </svg>

          <div className="absolute left-0 top-0" style={{ transform: `translate(${project.vx}px,${project.vy}px) scale(${project.zoom})`, transformOrigin: "0 0" }}>
            {project.nodes.map((n) => {
              const meta = TYPE_META[n.type];
              const Icon = TYPE_ICONS[n.type];
              const isSel = sel.includes(n.id);
              const summary = (n.prompt || n.content || "").replace(/\s+/g, " ").trim();
              const isMedia = ["image", "video", "character", "scene", "item", "style"].includes(n.type);
              const job = jobsByNode[n.id];
              const jobBusy = jobActive(job);
              const busy = jobBusy || genState[n.id]?.state === "loading";
              return (
                <div key={n.id} data-node-id={n.id}
                  className="group absolute select-none"
                  style={{ left: n.x, top: n.y, width: nodeW(n), height: nodeH(n) }}
                  onDoubleClick={(e) => {
                    e.stopPropagation(); setSel([n.id]);
                    if (n.videoUrl || n.refUrl) setFullscreenId(n.id);
                    else if (n.type === "director") setView("director");
                    else if (n.type === "edit") setView("editor");
                    else setPromptExpand({ nodeId: n.id, draft: n.prompt });
                  }}>
                  {/* 标题在卡上方，分辨率在右上（LibTV 式） */}
                  <div className="flex h-[22px] items-center gap-1.5 px-0.5 text-[12px]">
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: meta.color }} />
                    {renameId === n.id ? (
                      <input {...FIELDS.generateNode.node.title} aria-label={`重命名节点 ${n.title}`} autoFocus
                        className="min-w-0 flex-1 rounded-md border border-[#2f7bff] bg-black/60 px-1.5 py-0.5 text-[12px] text-white"
                        defaultValue={n.title}
                        onPointerDown={(e) => e.stopPropagation()}
                        onBlur={(e) => { renameNode(n.id, e.target.value); setRenameId(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setRenameId(null); }} />
                    ) : (
                      <span className="min-w-0 flex-1 truncate font-medium text-[#e8e8ec]" title="双击改名"
                        onDoubleClick={(e) => { e.stopPropagation(); setSel([n.id]); setRenameId(n.id); }}>{n.title}</span>
                    )}
                    {n.fav && <span className="shrink-0 text-[11px] text-amber-300" title="已收藏">★</span>}
                    {(n.rating ?? 0) > 0 && <span className="shrink-0 text-[10px] text-amber-200" title={`评级 ${n.rating} 星`}>{"★".repeat(n.rating!)}</span>}
                    <span title={jobBusy ? (job?.stage || "生成中") : `由Muse生成 · ${n.status}`} className={`h-1.5 w-1.5 shrink-0 rounded-full ${jobBusy ? "animate-pulse bg-cyan-300" : genState[n.id]?.state === "error" || n.genError ? "bg-rose-400" : n.status === "已完成" ? "bg-emerald-400" : n.status === "待生成" ? "bg-amber-300" : "bg-white/35"}`} />
                    {n.locked && <Lock className="h-3 w-3 shrink-0 text-[#9c9ca6]" aria-label="已锁定" />}
                    {isMedia && <span className="mono shrink-0 text-[11px] text-[#8a8a94]">{resolutionLabel(n)}</span>}
                  </div>
                  {/* 卡面纯媒体预览 */}
                  <div className={`relative overflow-hidden rounded-[14px] border-2 bg-[#17171a] transition-shadow ${isSel ? "border-[#2f7bff] shadow-[0_0_24px_rgba(47,123,255,0.45),0_18px_50px_rgba(0,0,0,0.65)]" : "border-white/12 shadow-[0_10px_32px_rgba(0,0,0,0.5)] group-hover:border-white/30"}`}
                    style={{ background: TYPE_GRADIENT[n.type], height: nodeH(n) - 22 }}>
                    {n.type === "video" && n.videoUrl ? (
                      <video key={n.videoUrl} data-node-video={n.id} src={n.videoUrl} poster={n.refUrl || undefined}
                        controls playsInline preload="metadata" aria-label={`${n.title} 视频播放`}
                        className="h-full w-full bg-black object-cover" style={{ transform: `rotate(${n.rotate ?? 0}deg) scaleX(${n.flipX ? -1 : 1})` }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => { e.stopPropagation(); setFullscreenId(n.id); }} />
                    ) : n.refUrl ? (
                      <img src={n.refUrl} alt={`${n.title} 预览图`} className="h-full w-full cursor-zoom-in object-cover" draggable={false}
                        style={{ transform: `rotate(${n.rotate ?? 0}deg) scaleX(${n.flipX ? -1 : 1})` }}
                        onDoubleClick={(e) => { e.stopPropagation(); setFullscreenId(n.id); }} />
                    ) : n.type === "video" ? (
                      <>
                        <Icon className="absolute -right-4 -top-4 h-28 w-28 text-white/[0.07]" strokeWidth={1} />
                        <span className="absolute left-1/2 top-[42%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm">
                            <Play className="ml-0.5 h-5 w-5 fill-white/60 text-white/60" />
                          </span>
                          <span className="whitespace-nowrap text-[11px] text-white/60">未生成 · 点「Muse生成」生成视频</span>
                        </span>
                      </>
                    ) : n.type === "character" ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.08]">
                          <User className="h-7 w-7 text-white/80" strokeWidth={1.4} />
                        </span>
                        <p className="text-[14px] font-medium text-white/92">{n.title.replace(/^.*?·\s*/, "")}</p>
                        <div className="flex gap-1">
                          {["正面", "侧面", "背面"].map((v) => (
                            <span key={v} className="rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] text-white/70">{v}</span>
                          ))}
                        </div>
                      </div>
                    ) : n.type === "audio" ? (
                      <div className="flex h-full flex-col justify-center px-4">
                        <div className="flex h-10 items-center gap-[3px]">
                          {Array.from({ length: 30 }).map((_, i) => (
                            <span key={i} className="w-[3px] rounded-full bg-white/55"
                              style={{ height: `${8 + Math.abs(Math.sin(i * 1.7)) * 30}px` }} />
                          ))}
                        </div>
                        <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-white/70">{n.dialogue || summary}</p>
                      </div>
                    ) : n.type === "edit" ? (
                      <div className="flex h-full flex-col justify-center gap-1.5 px-3">
                        {[0.92, 0.68, 0.8].map((w, i) => (
                          <div key={i} className="flex gap-1">
                            <span className="h-4 rounded bg-white/25" style={{ width: `${w * 55}%` }} />
                            <span className="h-4 rounded bg-white/12" style={{ width: `${w * 30}%` }} />
                            <span className="h-4 flex-1 rounded bg-white/[0.07]" />
                          </div>
                        ))}
                        <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-white/70">{summary}</p>
                      </div>
                    ) : n.type === "director" ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                        <DirectorIcon className="h-10 w-10 text-sky-300/80" strokeWidth={1.3} />
                        <p className="text-[14px] font-medium text-white/92">导演台</p>
                        <div className="flex gap-1">
                          <span className="rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] text-white/70">场景</span>
                          <span className="rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] text-white/70">角色</span>
                          <span className="rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] text-white/70">机位</span>
                        </div>
                        <p className="line-clamp-2 text-[11px] leading-4 text-white/60">{summary || "双击进入导演台调度场景与角色"}</p>
                      </div>
                    ) : n.type === "script" || n.type === "subtitle" || n.type === "export" ? (
                      <p className="line-clamp-7 whitespace-pre-line px-3.5 py-3 text-[12px] leading-5 text-white/85">
                        {n.content || n.prompt || "（点选后在下方生成面板让Muse生成）"}
                      </p>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                        <Icon className="h-10 w-10 text-white/45" strokeWidth={1.2} />
                        <p className="text-[14px] font-medium text-white/92">{n.title.replace(/^图片节点\s*\d*\s*·?\s*/, "") || meta.label}</p>
                        <p className="text-[11px] text-white/55">{n.type === "image" ? "点选后让Muse生成定妆图，或上传替换" : meta.label}</p>
                      </div>
                    )}
                    {n.type === "video" && !n.videoUrl && (
                      <div className="absolute inset-x-0 bottom-0 flex h-8 items-center gap-2 bg-gradient-to-t from-black/75 to-transparent px-3 pt-2 text-[10px] text-white/85">
                        <span className="rounded bg-white/15 px-1.5 py-0.5">{jobBusy ? (job?.status === "queued" ? "排队中" : "生成中") : n.genError ? "生成失败" : "未生成"}</span>
                        <span className="flex-1" />
                        <span className="mono">{durationBadge(n)}</span>
                        {n.sound === false ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      </div>
                    )}
                    {n.order > 0 && n.type !== "video" && (
                      <span className="mono absolute left-2.5 top-2.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white/90">镜 {n.order}</span>
                    )}
                    {((n.tags?.length ?? 0) > 0 || (n.annotations?.length ?? 0) > 0) && (
                      <span className="absolute bottom-2 left-2 z-10 flex max-w-[70%] flex-wrap gap-1">
                        {(n.tags ?? []).map((t) => <span key={t} className="rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] text-cyan-100">{t}</span>)}
                        {(n.annotations ?? []).slice(0, 1).map((t) => <span key={t} className="truncate rounded-full bg-amber-300/85 px-1.5 py-0.5 text-[10px] font-medium text-black">{t}</span>)}
                      </span>
                    )}
                    {(n.videoUrl || n.refUrl) && (
                      <span className="absolute left-2 top-2 z-10 flex gap-1">
                        <button aria-label={`放大预览 ${n.title}`} title="放大预览"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform hover:scale-110"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); setSel([n.id]); setFullscreenId(n.id); }}>
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                        <button aria-label={`下载 ${n.title} 成品`} title="下载成品到本地"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform hover:scale-110"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); void downloadMedia(n.videoUrl || n.refUrl, n.title, n.videoUrl ? "video" : "image", showToast); }}>
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    )}
                    <button aria-label={`让Muse生成 ${n.title}`} title={n.type === "video" ? "真生成视频，成品回填本节点" : n.type === "image" ? "真生成图片，成品回填本节点" : "让Muse生成/重写这个节点"}
                      className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[11px] font-medium text-[#111113] shadow transition-transform hover:scale-105 disabled:opacity-50"
                      disabled={busy}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); setSel([n.id]); generateMain(n); }}>
                      {busy
                        ? <LoaderCircle className="h-3 w-3 animate-spin" />
                        : <Sparkles className="h-3 w-3" />}
                      {jobBusy ? (job?.status === "queued" ? "排队中" : "生成中") : genState[n.id]?.state === "error" || n.genError ? "重试" : (n.videoUrl || (n.type === "image" && n.refUrl)) ? "重新生成" : "Muse生成"}
                    </button>
                    {n.genError && !busy && (
                      <div role="alert" className="absolute inset-x-2 top-11 z-10 flex items-start gap-2 rounded-xl bg-rose-950/90 px-2.5 py-2 text-[11px] leading-4 text-rose-100 backdrop-blur-sm">
                        <span className="max-h-[132px] min-w-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words">{n.genError}</span>
                        <button aria-label={`重试生成 ${n.title}`} className="shrink-0 rounded-full bg-white px-2 py-0.5 font-medium text-[#111113]"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); setSel([n.id]); generateMain(n); }}>重试</button>
                      </div>
                    )}
                    {busy && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/55 px-4 text-center backdrop-blur-[2px]">
                        <LoaderCircle className="h-6 w-6 animate-spin text-white" />
                        <span className="text-[12px] font-medium text-white">
                          {jobBusy ? `${job?.status === "queued" ? "排队中" : "生成中"} · ${job?.stage || "Muse生成中…"}` : genState[n.id]?.msg || "Muse生成中…"}
                        </span>
                        {jobBusy && job && (
                          <>
                            <span className="h-1 w-44 overflow-hidden rounded-full bg-white/20">
                              <span className="block h-full rounded-full bg-cyan-300 transition-all duration-1000"
                                style={{ width: `${job.status === "queued" ? 8 : Math.min(92, 18 + (Date.now() - new Date(job.createdAt).getTime()) / 2400)}%` }} />
                            </span>
                            <span className="mono text-[11px] text-white/70">已等待 {fmtElapsed(job.createdAt)} · 成品会直接出现在这里</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div data-port-out={n.id} title="拖到目标节点连线"
                    className={`absolute -right-[7px] top-[calc(50%+11px)] z-10 h-3.5 w-3.5 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-[#0a0a0c] transition-transform hover:scale-150 ${isSel ? "bg-[#2f7bff]" : "bg-white/85"}`} />
                  <div className={`absolute -left-[7px] top-[calc(50%+11px)] h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-[#0a0a0c] ${isSel ? "bg-[#2f7bff]" : "bg-white/40"}`} />
                  {isSel && !n.locked && (
                    <div data-resize={n.id} title="拖拽缩放节点" aria-label={`缩放节点 ${n.title}`} role="button"
                      className="absolute -bottom-1.5 -right-1.5 z-20 h-4 w-4 cursor-nwse-resize rounded-[4px] border-2 border-[#0a0a0c] bg-[#2f7bff]"
                      onPointerDown={(e) => {
                        dragRef.current = { kind: "resize", startX: e.clientX, startY: e.clientY, moved: false, nodeId: n.id, startW: nodeW(n), startH: nodeH(n) };
                      }} />
                  )}
                  <button aria-label={`为 ${n.title} 添加下游节点`} title="快速添加下游节点"
                    className={`absolute -right-10 top-[calc(50%+11px)] z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#26262c] text-white shadow-lg transition-all hover:scale-110 hover:bg-[#33333b] ${isSel ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-md:opacity-70"}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); setSel([n.id]); setDownstream({ nodeId: n.id, x: e.clientX, y: e.clientY }); }}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {project.nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
              <Sparkles className="h-8 w-8 text-white/40" strokeWidth={1.4} />
              <p className="text-[16px] font-medium text-white/90">从一句话开始创作</p>
              <p className="max-w-sm text-[13px] leading-6 text-[#9c9ca6]">在下方告诉Muse你的想法，Muse生成剧本、角色、场景与分镜节点链；或右键画布 / 点左栏手动添加节点。</p>
            </div>
          )}
          {boxRect && <div className="pointer-events-none fixed z-40 rounded-lg border border-white/60 bg-white/10"
            style={{ left: boxRect.x, top: boxRect.y, width: boxRect.w, height: boxRect.h }} />}

          {/* 操作提示（画布角落；面板/Agent 打开时让位，不挡底部控件） */}
          {!selectedNode && !agentOpen && (
            <div data-canvas-ui className={`${glass} pointer-events-none absolute bottom-[64px] left-[74px] z-20 max-w-[640px] rounded-full px-3 py-1.5 text-[11px] leading-4 text-[#c9c9d1] max-xl:hidden`}>
              {tool === "hand" ? "手型中：拖空白移动画布" : tool === "box" ? "框选中：拖空白框选节点" : "选择中：点选节点，拖空白框选"} · 双击空白=手型/选择切换 · 空格+拖/中键=平移 · 滚轮=缩放 · 右键=添加节点 · 拖端口=连线 · 点节点=高亮它的连线{project.hideEdges && <span className="font-medium text-rose-300"> · 连线已隐藏，点底部「连线：已隐藏」恢复</span>}
            </div>
          )}
          {/* 缩放胶囊（Agent 胶囊打开时上移让位，始终可点） */}
          <div data-canvas-ui className={`${glass} absolute left-[74px] z-40 flex items-center gap-0.5 rounded-full px-1.5 py-1 transition-[bottom] duration-200 max-md:left-[68px] max-md:max-w-[calc(100vw-140px)] max-md:overflow-x-auto ${agentOpen ? "bottom-safe-offset-66 max-md:bottom-safe-offset-84" : "bottom-safe-offset-4"}`}
            title={`${project.nodes.length} 节点 · ${project.edges.length} 连线`}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}>
            <button className={`flex h-7 items-center gap-1 rounded-full px-2 text-[11px] transition-colors ${tool === "select" && !spaceHeld ? "bg-white font-medium text-[#111113]" : "text-[#c9c9d1] hover:bg-white/10"}`}
              aria-label="选择工具" aria-pressed={tool === "select"} title="选择工具（V）：点选节点，左键拖空白也可框选；双击空白切到手型"
              onClick={() => switchTool("select")}><MousePointer2 className="h-3.5 w-3.5" /><span className="max-md:hidden">选择</span></button>
            <button className={`flex h-7 items-center gap-1 rounded-full px-2 text-[11px] transition-colors ${tool === "box" && !spaceHeld ? "bg-white font-medium text-[#111113]" : "text-[#c9c9d1] hover:bg-white/10"}`}
              aria-label="框选工具" aria-pressed={tool === "box"} title="框选工具（B）：左键拖空白框选多个节点；双击空白切到手型"
              onClick={() => switchTool("box")}><SquareDashedMousePointer className="h-3.5 w-3.5" /><span className="max-md:hidden">框选</span></button>
            <button className={`flex h-7 items-center gap-1 rounded-full px-2 text-[11px] transition-colors ${tool === "hand" || spaceHeld ? "bg-white font-medium text-[#111113]" : "text-[#c9c9d1] hover:bg-white/10"}`}
              aria-label="手型工具（拖拽平移画布）" aria-pressed={tool === "hand"} title="手型工具（H）：拖拽平移画布（或按住空格 / 中键）；双击空白切回选择"
              onClick={() => switchTool("hand")}><Hand className="h-3.5 w-3.5" /><span className="max-md:hidden">手型</span></button>
            <span className="mx-0.5 h-4 w-px bg-white/12" />
            <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="缩小" onClick={() => setZoom(project.zoom * 0.85)}><Minus className="h-4 w-4" /></button>
            <select aria-label="缩放百分比" title="缩放百分比"
              className="mono h-7 rounded-full bg-transparent px-1 text-center text-[11px] text-[#c9c9d1] hover:bg-white/10"
              value={[25, 50, 59, 75, 100, 150].includes(Math.round(project.zoom * 100)) ? String(Math.round(project.zoom * 100)) : "custom"}
              onChange={(e) => { if (e.target.value !== "custom") setZoom(Number(e.target.value) / 100); }}>
              <option value="custom" className="bg-[#1c1c20]">{Math.round(project.zoom * 100)}%</option>
              {[25, 50, 59, 75, 100, 150].map((z) => <option key={z} value={z} className="bg-[#1c1c20]">{z}%</option>)}
            </select>
            <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="放大" onClick={() => setZoom(project.zoom * 1.18)}><Plus className="h-4 w-4" /></button>
            <span className="mx-0.5 h-4 w-px bg-white/12" />
            <button className="flex h-7 items-center gap-1 rounded-full px-2 text-[11px] text-[#c9c9d1] hover:bg-white/10" aria-label="适应全图" onClick={fitView}>
              <Maximize className="h-3.5 w-3.5" /><span className="max-lg:hidden">适应全图</span>
            </button>
            <button className="flex h-7 items-center rounded-full px-2 text-[11px] text-[#c9c9d1] hover:bg-white/10 max-md:hidden" aria-label="重置视图" onClick={resetView}>重置</button>
            <span className="mx-0.5 h-4 w-px bg-white/12" />
            <button className="flex h-7 items-center rounded-full px-2 text-[11px] text-[#c9c9d1] hover:bg-white/10" aria-label="整理画布" title="按生产链分列整理画布" onClick={organizeCanvas}>整理画布</button>
            <button className={`flex h-7 shrink-0 items-center rounded-full px-2 text-[11px] ${!project.hideEdges ? "bg-white font-medium text-[#111113]" : "bg-rose-500/20 font-medium text-rose-200 ring-1 ring-rose-400/60 hover:bg-rose-500/30"}`} aria-label="连线显示开关" aria-pressed={!project.hideEdges}
              title={project.hideEdges ? "连线已隐藏，点击显示节点之间的连线（快捷键 L）" : "连线显示中，点击隐藏（快捷键 L）"}
              onClick={() => { const next = !project.hideEdges; updateProject((p) => ({ ...p, hideEdges: next })); showToast(next ? "连线已隐藏：点底部「连线：已隐藏」可恢复" : `连线已显示（共 ${project.edges.length} 条）`); }}>{project.hideEdges ? "连线：已隐藏" : "连线：显示中"}</button>
            <button className={`flex h-7 items-center rounded-full px-2 text-[11px] max-md:hidden ${project.snap ? "bg-white font-medium text-[#111113]" : "text-[#c9c9d1] hover:bg-white/10"}`} aria-label="网格吸附" aria-pressed={!!project.snap} title="拖动节点吸附 20px 网格" onClick={() => updateProject((p) => ({ ...p, snap: !p.snap }))}>网格吸附</button>
            <button className={`flex h-7 items-center rounded-full px-2 text-[11px] max-md:hidden ${project.showMinimap !== false ? "bg-white/14 text-white" : "text-[#c9c9d1] hover:bg-white/10"}`} aria-label="小地图开关" aria-pressed={project.showMinimap !== false} onClick={() => updateProject((p) => ({ ...p, showMinimap: p.showMinimap === false }))}>小地图</button>
            <span className="flex items-center gap-0.5 max-lg:hidden" role="group" aria-label="视图切换">
              {([["canvas", "画布"], ["board", "分镜表"], ["director", "导演台"], ["reflib", "参考图库"], ["editor", "剪辑器"]] as [View, string][]).map(([v, label]) => (
                <button key={v} aria-label={`切换到${label}视图`} aria-pressed={view === v}
                  className={`flex h-7 items-center rounded-full px-2 text-[11px] ${view === v ? "bg-white font-medium text-[#111113]" : "text-[#c9c9d1] hover:bg-white/10"}`}
                  onClick={() => setView(v)}>{label}</button>
              ))}
            </span>
          </div>
          {project.showMinimap !== false && !selectedNode && !agentOpen && <Minimap project={project} onJump={(wx, wy) => {
            const el = canvasRef.current; if (!el) return;
            updateProject((p) => ({ ...p, vx: el.clientWidth / 2 - wx * p.zoom, vy: el.clientHeight / 2 - wy * p.zoom }));
          }} />}
        </div>
      ) : (
        <div className="absolute inset-0 overflow-y-auto"
          style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1.3px)", backgroundSize: "26px 26px" }}>
          <div className="ml-[62px] px-4 pb-[120px] pt-[64px] max-md:px-3">
            {view === "board" && (
              <Storyboard rows={boardRows} projectName={project.name} showToast={showToast} onRenameTitle={renameNode}
                optimizing={optimizing} optimizeError={optimizeError}
                onOptimize={() => void optimizeAllPrompts()}
                onPatch={patchNode}
                onMove={(id, dir) => {
                  const idx = boardRows.findIndex((r) => r.id === id);
                  const other = boardRows[idx + dir]; const cur = boardRows[idx];
                  if (!other || !cur) return;
                  recordHistory();
                  updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => n.id === cur.id ? { ...n, order: other.order } : n.id === other.id ? { ...n, order: cur.order } : n) }));
                }}
                onSelect={(id) => { setSel([id]); setView("canvas"); }} />
            )}
            {view === "assets" && (
              <AssetsView doc={doc} updateDoc={updateDoc} showToast={showToast}
                jobs={jobsQuery.data?.jobs ?? []} project={project} onLocate={locateNode}
                onJobsChanged={() => void jobsQuery.refetch()}
                onDeleteNode={(id) => deleteNodes([id])}
                onReuseText={(d, fromTitle) => reuseGenText(d, fromTitle)}
                onSaveRefLib={(name, refUrl, source) => setRefLibSave({ name, refUrl, source, catId: refLibOf(doc).cats[0]!.id })}
                onInsertMedia={(m) => placeNodeOnCanvas(m.kind === "video" ? "video" : "image", {
                  title: m.title, prompt: m.prompt, status: "已完成",
                  ...(m.kind === "video" ? { videoUrl: m.url } : { refUrl: m.url }),
                })}
                onInsert={(a) => {
                  const videoUrl = a.extra.match(/^视频成品：(\S+)$/)?.[1];
                  if (videoUrl && !a.refUrl) {
                    placeNodeOnCanvas("video", { title: a.name, content: a.desc, prompt: a.lockWords || a.desc, videoUrl, status: "已完成" });
                    return;
                  }
                  const typeMap: Record<string, NodeType> = { 角色: "character", 场景: "scene", 物品: "item", 风格: "style", 音效: "audio", "3D": "item" };
                  placeNodeOnCanvas(typeMap[a.category] ?? "image", {
                    title: a.name, content: a.desc + (a.extra ? `\n${a.extra}` : ""), prompt: a.lockWords || a.desc,
                    refUrl: a.refUrl, note: a.lockWords ? `一致性锁定词：${a.lockWords}` : "",
                    ...(a.refUrl ? { status: "已完成" as Status } : {}),
                  });
                }} />
            )}
            {view === "skills" && (
              <SkillsView doc={doc} updateDoc={updateDoc} showToast={showToast} project={project}
                skillBusy={skillBusy}
                onApplyPreset={(group, item) => {
                  if (!selectedNode) { showToast("先回画布选中一个节点，再应用素材"); setView("canvas"); return; }
                  if (group === "特效") toggleEffect(selectedNode, item.name, item.desc);
                  else if (group === "提示词") togglePromptText(selectedNode, item.name, item.desc);
                  else if (selectedNode.presets?.[group] === item.name) clearGenPreset(selectedNode, group);
                  else applyGenPreset(selectedNode, group, item);
                  setView("canvas");
                }}
                onInsertRole={(r) => {
                  addNode("character", undefined, {
                    title: r.name, content: r.desc, prompt: r.lock, refUrl: r.img,
                    note: `一致性锁定词：${r.lock}`, status: "待生成",
                  });
                  showToast(`角色「${r.name}」已插入画布`);
                }}
                onApplyBuiltin={(sk) => void applyBuiltinSkill(sk)} onApplyCustom={(sk) => void applyCustomSkill(sk)} />
            )}
            {view === "director" && (
              <DirectorView project={project} onPatch={patchNode} onLocate={locateNode}
                genState={genState} jobsByNode={jobsByNode} onGenerate={(n) => generateMain(n)} />
            )}
            {view === "reflib" && (
              <RefLibraryView doc={doc} updateDoc={updateDoc} showToast={showToast} project={project}
                reversingIds={reversingIds} onReverse={reverseLibItem} />
            )}
            {view === "editor" && (
              <EditorView project={project} onPatch={patchNode} onLocate={locateNode} showToast={showToast}
                onSwap={(a, b) => {
                  recordHistory();
                  updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => n.id === a.id ? { ...n, order: b.order } : n.id === b.id ? { ...n, order: a.order } : n) }));
                }} />
            )}
          </div>
        </div>
      )}

      {/* ===== 左侧窄栏（LibTV 式） ===== */}
      <nav aria-label="主导航" className="absolute bottom-0 left-0 top-12 z-30 flex w-[62px] flex-col items-center gap-0.5 border-r border-white/[0.06] bg-[#101012]/85 px-1 py-2 pb-safe backdrop-blur-xl">
        <button className={railBtn(leftPanel === "nodes")} aria-label="节点列表" onClick={() => { setView("canvas"); setLeftPanel(leftPanel === "nodes" ? null : "nodes"); }}>
          <ListTree className="h-5 w-5" strokeWidth={1.7} />节点列表
        </button>
        <button className={railBtn(view === "skills")} aria-label="素材广场" onClick={() => { setView("skills"); setLeftPanel(null); }}>
          <Store className="h-5 w-5" strokeWidth={1.7} />素材广场
        </button>
        <button className={railBtn(view === "assets")} aria-label="资产库" onClick={() => { setView("assets"); setLeftPanel(null); }}>
          <LibraryBig className="h-5 w-5" strokeWidth={1.7} />资产库
        </button>
        <button className={railBtn(false)} aria-label="添加节点" onClick={() => {
          const el = canvasRef.current;
          const w = el ? toWorld(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2) : { x: 300, y: 300 };
          setView("canvas"); setNodeMenu({ x: 72, y: Math.max(90, window.innerHeight / 2 - 180), wx: w.x, wy: w.y });
        }}>
          <Plus className="h-5 w-5" strokeWidth={1.7} />添加节点
        </button>
        <button className={railBtn(leftPanel === "all" || view === "board")} aria-label="全部功能" onClick={() => setLeftPanel(leftPanel === "all" ? null : "all")}>
          <LayoutDashboard className="h-5 w-5" strokeWidth={1.7} />全部功能
        </button>
        <button className={railBtn(view === "director")} aria-label="导演台" onClick={() => { setView("director"); setLeftPanel(null); }}>
          <DirectorIcon className="h-5 w-5" strokeWidth={1.7} />导演台
        </button>
        <button className={railBtn(view === "reflib")} aria-label="参考图库" onClick={() => { setView("reflib"); setLeftPanel(null); }}>
          <Images className="h-5 w-5" strokeWidth={1.7} />参考图库
        </button>
        <button className={railBtn(view === "editor")} aria-label="剪辑器" onClick={() => { setView("editor"); setLeftPanel(null); }}>
          <Scissors className="h-5 w-5" strokeWidth={1.7} />剪辑器
        </button>
        <span className="flex-1" />
        <button className={railBtn(false)} aria-label="键盘快捷键" title="键盘快捷键" onClick={() => setShowHelp(true)}>
          <Keyboard className="h-5 w-5" strokeWidth={1.7} />
        </button>
        <button className={railBtn(false)} aria-label="帮助" title="帮助" onClick={() => setShowHelp(true)}>
          <CircleHelp className="h-5 w-5" strokeWidth={1.7} />
        </button>
      </nav>

      {/* 节点列表 / 全部功能面板 */}
      {leftPanel && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setLeftPanel(null)} />
          <div className={`${glass} absolute bottom-3 left-[70px] top-[60px] z-40 flex w-[300px] max-w-[calc(100vw-84px)] flex-col rounded-3xl p-2`}>
            {leftPanel === "nodes" ? (() => {
              const allTags = Array.from(new Set(project.nodes.flatMap((n) => n.tags ?? [])));
              let list = project.nodes.filter((n) =>
                (!nodeQuery || n.title.includes(nodeQuery) || n.prompt.includes(nodeQuery)) &&
                (nodeTypeFilter === "全部" || TYPE_META[n.type].label === nodeTypeFilter) &&
                (nodeRatingFilter === 0 || (n.rating ?? 0) >= nodeRatingFilter) &&
                (!nodeTagFilter || (n.tags ?? []).includes(nodeTagFilter)));
              if (nodeSort === "名称") list = [...list].sort((a, b) => a.title.localeCompare(b.title, "zh"));
              if (nodeSort === "评级") list = [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
              if (nodeSort === "镜号") list = [...list].sort((a, b) => a.order - b.order);
              if (nodeSort === "状态") list = [...list].sort((a, b) => a.status.localeCompare(b.status, "zh"));
              return (
              <>
                <p className="px-2.5 pb-1.5 pt-1 text-[12px] font-medium text-white">节点列表 <span className="font-normal text-[#9c9ca6]">· {list.length}/{project.nodes.length} 个，点击定位</span></p>
                <div className="space-y-1.5 px-1 pb-2">
                  <div className="flex items-center gap-2 rounded-xl border border-white/12 px-2.5 py-1.5">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#8a8a94]" />
                    <input aria-label="搜索节点" className="w-full bg-transparent text-[13px] text-white placeholder:text-[#6f6f79]" placeholder="搜索节点" value={nodeQuery} onChange={(e) => setNodeQuery(e.target.value)} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <select aria-label="按类型筛选节点" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={nodeTypeFilter} onChange={(e) => setNodeTypeFilter(e.target.value)}>
                      {["全部", ...NODE_TYPES.map((t) => TYPE_META[t].label)].map((t) => <option key={t} className="bg-[#1c1c20]">{t}</option>)}
                    </select>
                    <select aria-label="按评级筛选节点" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={nodeRatingFilter} onChange={(e) => setNodeRatingFilter(Number(e.target.value))}>
                      <option value={0} className="bg-[#1c1c20]">评级不限</option>
                      {[1, 2, 3, 4, 5].map((r) => <option key={r} value={r} className="bg-[#1c1c20]">{"★".repeat(r)}以上</option>)}
                    </select>
                    <select aria-label="节点排序" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={nodeSort} onChange={(e) => setNodeSort(e.target.value)}>
                      {["默认", "名称", "评级", "镜号", "状态"].map((t) => <option key={t} className="bg-[#1c1c20]">排序：{t}</option>)}
                    </select>
                  </div>
                  {allTags.length > 0 && (
                    <div className="flex flex-wrap gap-1" role="group" aria-label="按标签筛选节点">
                      <button aria-label="全部标签" className={`rounded-full px-2 py-0.5 text-[11px] ${!nodeTagFilter ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc]"}`} onClick={() => setNodeTagFilter("")}>全部标签</button>
                      {allTags.map((t) => (
                        <button key={t} aria-label={`标签 ${t}`} className={`rounded-full px-2 py-0.5 text-[11px] ${nodeTagFilter === t ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc]"}`} onClick={() => setNodeTagFilter(nodeTagFilter === t ? "" : t)}>{t}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {list.length === 0 && <p className="px-2.5 py-4 text-[12px] text-[#9c9ca6]">没有匹配的节点，换个搜索或筛选。</p>}
                  {list.map((n) => {
                    const Icon = TYPE_ICONS[n.type];
                    return (
                      <div key={n.id} className={`relative flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 hover:bg-white/[0.07] ${sel.includes(n.id) ? "bg-white/[0.09]" : ""}`}>
                        <button aria-label={`定位节点 ${n.title}`} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => locateNode(n.id)}>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.06]">
                            {n.videoUrl
                              ? <video src={n.videoUrl} muted playsInline preload="metadata" aria-label={`${n.title} 视频缩略`} className="pointer-events-none h-full w-full object-cover" />
                              : n.refUrl
                                ? <img src={n.refUrl} alt="" className="h-full w-full object-cover" />
                                : <Icon className="h-4 w-4" style={{ color: TYPE_META[n.type].color }} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] text-white">{n.fav ? "★ " : ""}{n.title}</span>
                            <span className="block truncate text-[11px] text-[#9c9ca6]">{TYPE_META[n.type].label} · {n.status}{n.order > 0 ? ` · 镜${n.order}` : ""}{(n.rating ?? 0) > 0 ? ` · ${"★".repeat(n.rating!)}` : ""}{(n.tags?.length ?? 0) > 0 ? ` · ${n.tags!.join("/")}` : ""}</span>
                          </span>
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${n.status === "已完成" ? "bg-emerald-400" : n.status === "待生成" ? "bg-amber-300" : "bg-white/35"}`} />
                        </button>
                        <button aria-label={`节点更多操作 ${n.title}`} aria-expanded={nodeItemMenu === n.id}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
                          onClick={() => setNodeItemMenu(nodeItemMenu === n.id ? null : n.id)}>···</button>
                        {nodeItemMenu === n.id && (
                          <span className={`${glass} absolute right-2 top-[calc(100%-4px)] z-50 block w-40 rounded-2xl p-1.5`}>
                            <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label={`定位 ${n.title}`} onClick={() => { setNodeItemMenu(null); locateNode(n.id); }}>定位</button>
                            <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label={`重命名 ${n.title}`} onClick={() => { setNodeItemMenu(null); setLeftPanel(null); setView("canvas"); setSel([n.id]); setRenameId(n.id); }}>重命名</button>
                            <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label={`复制副本 ${n.title}`} onClick={() => { setNodeItemMenu(null); duplicateNodes([n.id]); }}>复制副本</button>
                            <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-rose-300 hover:bg-white/[0.08]" aria-label={`删除 ${n.title}`} onClick={() => { setNodeItemMenu(null); deleteNodes([n.id]); }}>删除</button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
              );
            })() : (
              <>
                <p className="px-2.5 pb-1 pt-1 text-[12px] font-medium text-white">全部功能 {selectedNode
                  ? <span className="font-normal text-[#9c9ca6]">· 选中「{selectedNode.title}」（{TYPE_META[selectedNode.type].label}），不适用项已禁用</span>
                  : <span className="font-normal text-amber-200">· 先选中一个节点</span>}</p>
                <div className="px-1 pb-2">
                  <div className="flex items-center gap-2 rounded-xl border border-white/12 px-2.5 py-1.5">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#8a8a94]" />
                    <input aria-label="搜索全部功能" className="w-full bg-transparent text-[13px] text-white placeholder:text-[#6f6f79]" placeholder="搜索功能" value={featureQuery} onChange={(e) => setFeatureQuery(e.target.value)} />
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {FEATURE_GROUPS.map((g) => {
                    const items = ALL_FEATURES.filter((f) => f.group === g && (!featureQuery || f.name.includes(featureQuery) || f.desc.includes(featureQuery)));
                    if (!items.length) return null;
                    return (
                      <div key={g} className="mb-1">
                        <p className="px-2.5 pb-0.5 pt-2 text-[11px] font-medium text-[#8a8a94]">{g}</p>
                        {items.map((f) => {
                          const disabled = !selectedNode || (!!f.types && !f.types.includes(selectedNode.type));
                          return (
                            <button key={f.name} aria-label={`全部功能 ${f.name}`} disabled={disabled} title={disabled ? (selectedNode ? `不适用于${TYPE_META[selectedNode.type].label}节点` : "先选中节点") : f.desc}
                              className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-35"
                              onClick={() => runFeature(f, selectedNode)}>
                              <span className="min-w-0 flex-1">
                                <span className="block">{f.name}</span>
                                <span className="block truncate text-[11px] text-[#8a8a94]">{f.desc}</span>
                              </span>
                              <span className="shrink-0 text-[10px] text-[#6f6f79]">{f.kind === "local" ? "直接执行" : f.kind === "preset" ? "打开面板" : "建下游生成"}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                  <div className="mt-1.5 border-t border-white/10 px-2.5 pb-1 pt-2.5 text-[11px] leading-5 text-[#8a8a94]">
                    每项真执行，或建下游节点由Muse生成回填；生成前在节点面板标预估消耗。快捷入口：
                    <span className="mt-1 flex flex-wrap gap-1">
                      {([["分镜表", () => setView("board")], ["导演台", () => setView("director")], ["参考图库", () => setView("reflib")], ["剪辑器", () => setView("editor")], ["素材广场", () => setView("skills")], ["资产库", () => setView("assets")], ["项目管理", () => setShowProjects(true)], ["版本快照", () => setShowSnap(true)], ["创作 Agent", () => { setView("canvas"); setAgentOpen(true); }]] as [string, () => void][]).map(([label, fn]) => (
                        <button key={label} aria-label={label} className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] text-[#d6d6dc] hover:bg-white/12" onClick={() => { fn(); setLeftPanel(null); }}>{label}</button>
                      ))}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ===== 顶部：项目名 + 画布标签页 + 发布与分享 ===== */}
      <div className="absolute inset-x-0 top-0 z-30 flex h-12 items-center gap-1.5 border-b border-white/[0.06] bg-[#101012]/92 px-2.5 backdrop-blur-xl pt-safe">
        <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
          aria-label="项目菜单（全部画布）" title="项目菜单 / 全部画布" onClick={() => setShowProjects((v) => !v)}>
          <FolderOpen className="h-4 w-4" />
        </button>
        <input {...FIELDS.optimizePrompts.projectName} aria-label="项目名"
          className="w-[104px] shrink-0 bg-transparent px-1 py-1 text-[13px] font-medium text-white max-md:w-[72px]"
          value={project.name} onChange={(e) => updateProject((p) => ({ ...p, name: e.target.value }))} />
        <span className="flex shrink-0 items-center gap-1 text-[11px] text-[#9c9ca6]" title={saveState}>
          <span className={`h-1.5 w-1.5 rounded-full ${saveState === "已保存" ? "bg-emerald-400" : saveState === "保存失败" ? "bg-rose-400" : "bg-amber-300"}`} />
          <span className="max-lg:hidden">{saveState}</span>
        </span>
        <span className="mx-1 h-5 w-px shrink-0 bg-white/12" />
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" role="tablist" aria-label="画布标签页">
          {doc.projects.map((p) => {
            const active = p.id === project.id;
            const label = p.tabLabel ?? p.name;
            return (
              <span key={p.id} className={`group/tab flex shrink-0 items-center gap-1 rounded-lg py-1 pl-2.5 pr-1 text-[13px] transition-colors ${active ? "bg-white/[0.12] text-white" : "text-[#9c9ca6] hover:bg-white/[0.06] hover:text-white"}`}>
                <button role="tab" aria-selected={active} aria-label={`切换到${label}`}
                  className="flex max-w-[150px] items-center gap-1.5"
                  onClick={() => { updateDoc((d) => ({ ...d, activeId: p.id })); setSel([]); setView("canvas"); }}>
                  <Film className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="truncate">{label}</span>
                </button>
                <button aria-label={`关闭${label}`} title="关闭画布页（删除该项目）"
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#8a8a94] opacity-50 transition-opacity hover:bg-white/12 hover:text-white group-hover/tab:opacity-100"
                  onClick={() => {
                    if (doc.projects.length <= 1) { showToast("至少保留一个画布页"); return; }
                    const rest = doc.projects.filter((x) => x.id !== p.id);
                    updateDoc((d) => ({ ...d, projects: rest, activeId: p.id === d.activeId ? rest[0]!.id : d.activeId }));
                    setSel([]); showToast(`已关闭「${label}」`);
                  }}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
          <button className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#c9c9d1] hover:bg-white/10"
            aria-label="新建画布页" title="新建画布页"
            onClick={() => { newProject("未命名项目", undefined, `画布 ${doc.projects.length + 1}`); showToast("已新建画布页"); }}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10 disabled:opacity-30 max-md:hidden" aria-label="撤销" title="撤销" disabled={historyRef.current.undo.length === 0} onClick={undo}><Undo2 className="h-4 w-4" /></button>
        <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10 disabled:opacity-30 max-md:hidden" aria-label="重做" title="重做" disabled={historyRef.current.redo.length === 0} onClick={redo}><Redo2 className="h-4 w-4" /></button>
        <span className="relative shrink-0 max-md:hidden">
          <button className="flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] text-[#c9c9d1] hover:bg-white/10"
            aria-label="教程菜单" aria-expanded={tutorialOpen} onClick={() => setTutorialOpen((v) => !v)}>
            <CircleHelp className="h-4 w-4" />教程
          </button>
          {tutorialOpen && (
            <>
              <span className="fixed inset-0 z-30 block" onClick={() => setTutorialOpen(false)} />
              <span className={`${glass} absolute right-0 top-[calc(100%+8px)] z-40 block max-h-[70dvh] w-80 overflow-y-auto rounded-3xl p-2`}>
                {TUTORIALS.map((t) => (
                  <span key={t.title} className="block rounded-2xl px-2.5 py-2 hover:bg-white/[0.06]">
                    <span className="block text-[13px] font-medium text-white">{t.title}</span>
                    <span className="mt-0.5 block text-[12px] leading-5 text-[#b8b8c0]">{t.body}</span>
                  </span>
                ))}
                <button className="block w-full rounded-2xl px-2.5 py-2 text-left text-[13px] text-white hover:bg-white/[0.08]" aria-label="打开快捷键弹窗"
                  onClick={() => { setTutorialOpen(false); setShowHelp(true); }}>键盘快捷键（分组）</button>
              </span>
            </>
          )}
        </span>
        <span className="relative shrink-0">
          <button className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#111113] hover:bg-[#e4e4e7]"
            aria-label="发布与分享" aria-expanded={publishOpen} onClick={() => setPublishOpen((v) => !v)}>
            发布与分享
          </button>
          {publishOpen && (
            <>
              <span className="fixed inset-0 z-30 block" onClick={() => setPublishOpen(false)} />
              <span className={`${glass} absolute right-0 top-[calc(100%+8px)] z-40 block max-h-[78dvh] w-[320px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-3xl p-2`}>
                <span className="block px-2 pb-1 pt-1 text-[12px] font-medium text-white">发布与分享</span>
                <span className="block px-2 pb-2 text-[11px] leading-4 text-[#9c9ca6]">画布「{project.tabLabel ?? project.name}」· {project.nodes.length} 节点{project.publishedAt ? ` · 已发布 ${new Date(project.publishedAt).toLocaleString("zh-CN")}` : " · 未发布"}</span>
                <span className="block px-2 pb-1 text-[11px] text-[#8a8a94]">访问范围</span>
                <span className="flex gap-1 px-2 pb-2" role="group" aria-label="访问范围">
                  {["仅自己", "协作者可编辑", "所有人可查看"].map((scope) => (
                    <button key={scope} aria-label={`访问范围 ${scope}`} aria-pressed={(project.shareScope ?? "仅自己") === scope}
                      className={`rounded-full px-2.5 py-1 text-[11px] ${(project.shareScope ?? "仅自己") === scope ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                      onClick={() => { updateProject((p) => ({ ...p, shareScope: scope })); showToast(`访问范围：${scope}`); }}>{scope}</button>
                  ))}
                </span>
                <span className="block px-2 pb-1 text-[11px] text-[#8a8a94]">协作者</span>
                <span className="block px-2 pb-1">
                  {(project.collaborators ?? []).length === 0 && <span className="block py-1 text-[12px] text-[#8a8a94]">还没有协作者</span>}
                  {(project.collaborators ?? []).map((c) => (
                    <span key={c.name} className="flex items-center gap-2 py-1 text-[12px] text-[#e8e8ec]">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/12 text-[11px]">{c.name.slice(0, 1)}</span>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <select aria-label={`协作者 ${c.name} 权限`} className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={c.role}
                        onChange={(e) => updateProject((p) => ({ ...p, collaborators: (p.collaborators ?? []).map((x) => x.name === c.name ? { ...x, role: e.target.value } : x) }))}>
                        {["可编辑", "可查看"].map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                      </select>
                      <button aria-label={`移除协作者 ${c.name}`} className="text-rose-300 hover:underline"
                        onClick={() => updateProject((p) => ({ ...p, collaborators: (p.collaborators ?? []).filter((x) => x.name !== c.name) }))}>移除</button>
                    </span>
                  ))}
                  <span className="mt-1 flex gap-1.5">
                    <input aria-label="协作者名称" id="collab-name" className="min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[12px] text-white placeholder:text-[#6f6f79]" placeholder="输入协作者名称" />
                    <button className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#111113]" aria-label="添加协作者"
                      onClick={() => {
                        const el = document.getElementById("collab-name") as HTMLInputElement | null;
                        const name = el?.value.trim(); if (!name) { showToast("先输入协作者名称"); return; }
                        if ((project.collaborators ?? []).some((c) => c.name === name)) { showToast("这位协作者已在名单里"); return; }
                        updateProject((p) => ({ ...p, collaborators: [...(p.collaborators ?? []), { name, role: "可编辑" }] }));
                        if (el) el.value = ""; showToast(`已添加协作者 ${name}`);
                      }}>添加</button>
                  </span>
                </span>
                <span className="mt-1 flex items-center gap-2 px-2 py-1.5 text-[12px] text-[#e8e8ec]">
                  <span className="flex-1">发布到画布社区</span>
                  <button aria-label="发布到画布社区开关" aria-pressed={!!project.publishCommunity}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${project.publishCommunity ? "bg-emerald-400" : "bg-white/15"}`}
                    onClick={() => updateProject((p) => ({ ...p, publishCommunity: !p.publishCommunity }))}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${project.publishCommunity ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </span>
                <span className="block px-2 pb-1 text-[11px] text-[#8a8a94]">发布选画布</span>
                <span className="flex flex-wrap gap-1 px-2 pb-2">
                  {doc.projects.map((p) => (
                    <button key={p.id} aria-label={`发布画布 ${p.tabLabel ?? p.name}`} aria-pressed={p.id === project.id}
                      className={`rounded-full px-2.5 py-1 text-[11px] ${p.id === project.id ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                      onClick={() => updateDoc((d) => ({ ...d, activeId: p.id }))}>{p.tabLabel ?? p.name}</button>
                  ))}
                </span>
                <span className="flex gap-1.5 px-2 pb-2">
                  <button className="flex-1 rounded-full bg-white px-3 py-2 text-[12px] font-medium text-[#111113]" aria-label="发布画布"
                    onClick={() => { updateProject((p) => ({ ...p, publishedAt: Date.now() })); showToast(project.publishCommunity ? "已发布到画布社区" : "已发布（访问范围按上方设置）"); }}>发布</button>
                  <button className="flex-1 rounded-full bg-white/[0.08] px-3 py-2 text-[12px] text-[#e8e8ec] hover:bg-white/[0.14]" aria-label="复制分享文本"
                    onClick={async () => showToast(await copyText(`无限画布「${project.name}」· ${project.tabLabel ?? "画布"} · ${project.nodes.length} 节点 · 访问范围：${project.shareScope ?? "仅自己"}${project.publishCommunity ? " · 已发布到画布社区" : ""}`) ? "分享文本已复制" : "复制失败")}>复制分享文本</button>
                </span>
                <span className="mx-2 mb-1 block border-t border-white/10" />
                <button className="block w-full rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="导出项目JSON"
                  onClick={() => { setPublishOpen(false); download(`${project.name}.json`, JSON.stringify(project, null, 2)); }}>导出项目 JSON</button>
                <button className="block w-full rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="复制全部提示词"
                  onClick={async () => {
                    setPublishOpen(false);
                    const text = project.nodes.filter((n) => n.prompt.trim())
                      .map((n) => `【${n.title}】
${n.prompt}
负面词：${n.negative}`).join("\n\n");
                    showToast(text && await copyText(text) ? "全部提示词已复制，可粘贴到外部平台或交剪刀手" : "没有可复制的提示词");
                  }}>复制全部提示词</button>
                <button className="block w-full rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="打开分镜表导出"
                  onClick={() => { setPublishOpen(false); setView("board"); }}>分镜表 / 导出文本</button>
                <label className="block w-full cursor-pointer rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]">
                  导入项目 JSON
                  <input type="file" accept=".json,application/json" className="hidden" aria-label="导入项目JSON"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      try {
                        const parsed = JSON.parse(await f.text()) as Project;
                        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error("bad");
                        newProject(parsed.name || "导入的项目", { nodes: parsed.nodes.map(migrateLegacyShotDefaults), edges: parsed.edges });
                        showToast("项目导入成功（旧版系统默认镜头参数已清成未选，真选过有卡片记录的保留；要用某个参数重新选一次即可）");
                      } catch { showToast("导入失败：不是有效的项目 JSON"); }
                      e.target.value = ""; setPublishOpen(false);
                    }} />
                </label>
                <button className="block w-full rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="版本快照"
                  onClick={() => { setPublishOpen(false); setShowSnap(true); }}>版本快照</button>
                <span className="block px-2.5 pb-1.5 pt-2 text-[11px] leading-4 text-[#8a8a94]">由Muse生成：视频/图片点「Muse生成」在画布内排队生成，成品直接回填节点可播放、可放大。</span>
              </span>
            </>
          )}
        </span>
      </div>

      {/* 项目面板 */}
      {showProjects && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setShowProjects(false)} />
          <div className={`${glass} absolute left-[70px] top-[56px] z-40 w-[300px] max-w-[calc(100vw-84px)] rounded-3xl p-2`}>
            <p className="px-2.5 pb-1.5 pt-1 text-[11px] text-[#9c9ca6]">全部项目</p>
            <div className="max-h-[46dvh] overflow-y-auto">
              {doc.projects.map((p) => (
                <button key={p.id} aria-label={`打开项目 ${p.name}`}
                  className={`flex w-full items-center gap-2 rounded-2xl px-2.5 py-2 text-left hover:bg-white/[0.07] ${p.id === project.id ? "bg-white/[0.08]" : ""}`}
                  onClick={() => { updateDoc((d) => ({ ...d, activeId: p.id })); setSel([]); setView("canvas"); setShowProjects(false); }}>
                  <Film className="h-4 w-4 shrink-0 text-white/60" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-white">{p.name}</span>
                    <span className="block text-[11px] text-[#9c9ca6]">{p.nodes.length} 节点 · {new Date(p.updatedAt).toLocaleDateString("zh-CN")}</span>
                  </span>
                  {p.id === project.id && <Check className="h-4 w-4 shrink-0 text-white" />}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 border-t border-white/10 px-1.5 pb-1 pt-2.5">
              <button className={btnAccent} onClick={() => { newProject(); setShowProjects(false); }}><Plus className="h-3.5 w-3.5" />空白项目</button>
              <button className={btn} onClick={() => download(`${project.name}.json`, JSON.stringify(project, null, 2))}>导出</button>
              <button className={`${btn} !text-rose-300`} aria-label="删除当前项目" onClick={() => {
                if (doc.projects.length <= 1) { showToast("至少保留一个项目"); return; }
                const rest = doc.projects.filter((p) => p.id !== project.id);
                updateDoc((d) => ({ ...d, projects: rest, activeId: rest[0]!.id })); setSel([]); setShowProjects(false); showToast("项目已删除");
              }}>删除当前</button>
            </div>
          </div>
        </>
      )}

      {/* 快照面板 */}
      {showSnap && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setShowSnap(false)} />
          <div className={`${glass} absolute right-3 top-[56px] z-40 w-[320px] max-w-[calc(100vw-84px)] rounded-3xl p-3`}>
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-white">版本快照</p>
              <button className={btnAccent} onClick={() => {
                const snap: Snapshot = { id: uid(), projectId: project.id, name: `${project.name} · ${new Date().toLocaleString("zh-CN")}`, createdAt: Date.now(), data: JSON.parse(JSON.stringify(project)) as Project };
                updateDoc((d) => ({ ...d, snapshots: [snap, ...d.snapshots] })); showToast("版本快照已保存");
              }}>保存当前</button>
            </div>
            <div className="mt-2 max-h-[40dvh] space-y-1 overflow-y-auto">
              {doc.snapshots.filter((s) => s.projectId === project.id).length === 0 &&
                <p className="py-3 text-center text-[12px] text-[#9c9ca6]">暂无快照，保存一版随时可恢复</p>}
              {doc.snapshots.filter((s) => s.projectId === project.id).map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-2xl bg-white/[0.04] px-2.5 py-2">
                  <span className="min-w-0 flex-1 truncate text-[12px] text-[#d6d6dc]">{s.name}</span>
                  <button className="shrink-0 text-[12px] text-white hover:underline" aria-label={`恢复快照 ${s.name}`}
                    onClick={() => { recordHistory(); const parsed = JSON.parse(JSON.stringify(s.data)) as Project; updateProject(() => ({ ...parsed, nodes: repairNodeTitles(parsed.nodes, parsed.edges).nodes })); setShowSnap(false); showToast("已恢复快照"); }}>恢复</button>
                  <button className="shrink-0 text-[12px] text-rose-300 hover:underline" aria-label={`删除快照 ${s.name}`}
                    onClick={() => updateDoc((d) => ({ ...d, snapshots: d.snapshots.filter((x) => x.id !== s.id) }))}>删除</button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* 选中操作胶囊 */}
      {view === "canvas" && (sel.length > 1 || selEdge) && (
        <div className={`${glass} absolute left-1/2 top-[62px] z-30 flex -translate-x-1/2 items-center gap-1 rounded-full p-1 max-md:left-auto max-md:right-3 max-md:translate-x-0`}>
          {sel.length > 1 && <>
            <span className="px-2 text-[12px] text-[#c9c9d1]">已选 {sel.length}</span>
            <span className="flex items-center gap-0.5" role="group" aria-label="对齐所选节点">
              <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="左对齐" title="左对齐" onClick={() => alignNodes("left")}><AlignStartVertical className="h-4 w-4" /></button>
              <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="右对齐" title="右对齐" onClick={() => alignNodes("right")}><AlignEndVertical className="h-4 w-4" /></button>
              <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="顶对齐" title="顶对齐" onClick={() => alignNodes("top")}><AlignStartHorizontal className="h-4 w-4" /></button>
              <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="底对齐" title="底对齐" onClick={() => alignNodes("bottom")}><AlignEndHorizontal className="h-4 w-4" /></button>
            </span>
            <button className={btn} onClick={() => duplicateNodes(sel)}><Copy className="h-3.5 w-3.5" />复制</button>
            <button className={btn} onClick={() => { recordHistory(); sel.forEach((id) => patchNode(id, { locked: true })); showToast("已锁定所选"); }}>锁定</button>
            <button className={btn} onClick={() => { recordHistory(); sel.forEach((id) => patchNode(id, { locked: false })); showToast("已解锁所选"); }}>解锁</button>
            <button className={`${btn} !text-rose-300`} onClick={() => deleteNodes(sel)}><Trash2 className="h-3.5 w-3.5" />删除</button>
            <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="取消选择" onClick={() => setSel([])}><X className="h-4 w-4" /></button>
          </>}
          {selEdge && <>
            <span className="px-2 text-[12px] text-[#c9c9d1]">已选连线</span>
            <button className={`${btn} !text-rose-300`} onClick={() => { recordHistory(); updateProject((p) => ({ ...p, edges: p.edges.filter((x) => x.id !== selEdge) })); setSelEdge(null); }}>删除连线</button>
            <button className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="取消选择连线" onClick={() => setSelEdge(null)}><X className="h-4 w-4" /></button>
          </>}
        </div>
      )}

      {/* 右侧属性面板 */}
      {view === "canvas" && selectedNode && showPanel && (
        <NodePanel key={selectedNode.id} node={selectedNode} onPatch={(patch) => patchNode(selectedNode.id, patch)}
          onRenameTitle={(t) => renameNode(selectedNode.id, t)}
          onClose={() => setShowPanel(false)} onDuplicate={() => duplicateNodes([selectedNode.id])}
          onDelete={() => deleteNodes([selectedNode.id])} showToast={showToast}
          gen={genState[selectedNode.id]} job={jobsByNode[selectedNode.id]}
          onGenerate={(instruction, withPreview) => {
            if (selectedNode.type === "video" || selectedNode.type === "image") void generateMediaForNode(selectedNode, instruction);
            else void generateForNode(selectedNode, instruction, withPreview);
          }} />
      )}

      {/* ===== 选中节点：上方工具条 + 下方生成面板（LibTV 式） ===== */}
      {view === "canvas" && selectedNode && (() => {
        const node = selectedNode;
        const nx = project.vx + node.x * project.zoom;
        const ny = project.vy + node.y * project.zoom;
        const nh = NODE_H * project.zoom;
        /* 按根容器实际尺寸定位（已扣除安全区），不用整窗尺寸，避免面板底部溢出被裁 */
        const vw = rootSize.w;
        const vh = rootSize.h;
        /* 生成面板可拖边框调大小：默认 700 宽，拖过后记住尺寸（localStorage），双击边框恢复 */
        const minPanelW = Math.min(320, Math.max(240, vw - 84));
        const maxPanelW = Math.max(minPanelW, vw - 80);
        const panelW = Math.max(minPanelW, Math.min(maxPanelW, panelSize.w ?? Math.min(700, Math.max(260, vw - 84))));
        const panelLeft = Math.max(70, Math.min(nx - 40 + panelOffset.x, vw - panelW - 10));
        /* 底部预留：缩放胶囊 + Agent 按钮一行；Agent 胶囊打开时再让出胶囊与上移的缩放行，
           面板底边永远停在预留区上方，生成按钮不被压住、面板内可滚动到达 */
        const bottomReserve = (agentOpen ? (vw < 768 ? 384 : 312) : 76) + rootSize.safeBottom;
        /* 面板至少要放得下：预设行+上方滚动区+提示词输入区+信息区+底部工具栏。
           节点靠下时面板整体上移腾高度，不把提示词输入区挤没、不用放到最大才够得着 */
        const minPanelH = vw < 768 ? 560 : 640;
        let baseTop = Math.min(ny + nh + 12, vh - bottomReserve - minPanelH);
        baseTop = Math.max(vw < 768 ? 104 : 58, baseTop);
        if (vh - baseTop - bottomReserve < 180) baseTop = Math.max(58, vh - bottomReserve - 180);
        /* 面板最小高度保底：文本框默认 7 行 + 信息条 + 底部工具栏都放得下，工具栏不被裁 */
        const minPanelResizeH = Math.min(440, Math.max(320, vh - bottomReserve - 58));
        const panelH = panelSize.h == null ? null
          : Math.max(minPanelResizeH, Math.min(Math.max(minPanelResizeH, vh - bottomReserve - 58), panelSize.h));
        const panelTop = Math.max(58, Math.min(baseTop + panelOffset.y, vh - bottomReserve - (panelH ?? 180)));
        /* 默认高度封顶约屏高 74%，面板不再占满整屏；内容区内部滚动，
           提示词输入区和底部工具栏始终在面板内可见可点。手动拖高后按拖的高度走 */
        const panelMaxH = panelSize.h == null
          ? Math.min(Math.max(140, vh - panelTop - bottomReserve), Math.max(400, Math.round(vh * 0.74)))
          : Math.max(140, vh - panelTop - bottomReserve);
        /* 提示词文本框：默认 188px（约 7 行），随内容自动增高，上限按面板可用高算
           （给预设行/握把/字数行/信息条/底部工具栏留位），超上限框内滚动；
           拖把手定高后以手动高度为准（仍受屏高上限钳制，工具栏始终可见）。
           信息条限高随文本框高度反算：文本框变高时信息条内部滚动，不压缩文本框 */
        const panelAvailH = panelH ?? panelMaxH;
        const promptBoxCap = Math.max(96, Math.min(360, panelAvailH - 302));
        const promptBoxEffH = promptBoxH == null
          ? Math.min(promptBoxCap, Math.max(188, promptContentH))
          : Math.min(promptBoxCap, Math.max(96, promptBoxH));
        const infoScrollMaxH = Math.max(56, Math.min(
          previewOpenId === node.id ? 240 : 196,
          panelAvailH - 84 - promptBoxEffH - 106,
        ));
        /* 拖拽边框/边角：四边四角，光标双向箭头，悬停高亮；双击恢复默认 */
        const startPanelResize = (dir: string) => (e: RPE<HTMLDivElement>) => {
          e.preventDefault(); e.stopPropagation();
          const el = genPanelRef.current;
          panelDragRef.current = {
            dir, x: e.clientX, y: e.clientY,
            w: el?.offsetWidth ?? panelW, h: el?.offsetHeight ?? panelH ?? 320,
            ox: panelOffset.x, oy: panelOffset.y, top: panelTop, left: panelLeft,
            baseLeft: nx - 40, baseTop,
          };
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        };
        const movePanelResize = (e: RPE<HTMLDivElement>) => {
          const d = panelDragRef.current; if (!d) return;
          const dx = e.clientX - d.x; const dy = e.clientY - d.y;
          let w = d.w; let h = d.h;
          if (d.dir.includes("e")) w = d.w + dx;
          if (d.dir.includes("w")) w = d.w - dx;
          if (d.dir.includes("s")) h = d.h + dy;
          if (d.dir.includes("n")) h = d.h - dy;
          /* 尺寸上限按锚定边算：被拖的边跟随光标、对边不动；到上限就停，绝不靠平移面板抵消拖动 */
          const maxW = d.dir.includes("e")
            ? Math.max(minPanelW, Math.min(maxPanelW, vw - 10 - d.left))
            : d.dir.includes("w")
              ? Math.max(minPanelW, Math.min(maxPanelW, d.left + d.w - 70))
              : maxPanelW;
          w = Math.max(minPanelW, Math.min(maxW, Math.round(w)));
          const maxH = d.dir.includes("n")
            ? Math.max(minPanelResizeH, d.top + d.h - 58)
            : Math.max(minPanelResizeH, vh - bottomReserve - d.top);
          h = Math.max(minPanelResizeH, Math.min(maxH, Math.round(h)));
          const left = d.dir.includes("w") ? d.left + d.w - w : d.left;
          const top = d.dir.includes("n") ? d.top + d.h - h : d.top;
          setPanelSize({ w, h });
          setPanelOffset({ x: left - d.baseLeft, y: top - d.baseTop });
        };
        const endPanelResize = () => {
          if (!panelDragRef.current) return;
          panelDragRef.current = null;
          setPanelSize((cur) => { persistPanelSize(cur.w, cur.h); return cur; });
          setPanelOffset((cur) => { persistPanelPos(cur.x, cur.y); return cur; });
        };
        const resetPanelSize = () => {
          setPanelSize({ w: null, h: null }); setPanelOffset({ x: 0, y: 0 });
          persistPanelSize(null, null); persistPanelPos(0, 0);
          setPromptBoxH(null); persistPromptBoxH(null);
          showToast("生成面板已恢复默认大小和位置，提示词文本框恢复自动高度");
        };
        /* 独立拖动整个面板（只动面板、不动节点）：握把按下即抓起；鼠标/笔按住面板
           空白区/标题区/说明文字区移动超过 5px 即抓起，不用先长按——以前必须按住不动
           满 350ms，一按下就拖会被取消，所以面板像拖不动。触屏空白区仍长按 350ms 抓起，
           先移动按面板内滚动。按钮、输入、文本域、下拉、链接、边框缩放句柄上不触发，
           不误触控件；拖动钳制在可视区内，松手记住位置（localStorage 偏移量）。 */
        const clampPanelLeft = (v: number) => Math.max(70, Math.min(v, vw - panelW - 10));
        const clampPanelTop = (v: number) => Math.max(58, Math.min(v, vh - bottomReserve - (panelH ?? 180)));
        const cancelPanelLongPress = () => {
          const m = panelMoveRef.current;
          if (m?.timer) clearTimeout(m.timer);
          if (m && !m.active) panelMoveRef.current = null;
        };
        const activatePanelDrag = (m: NonNullable<typeof panelMoveRef.current>) => {
          if (m.timer) { clearTimeout(m.timer); m.timer = null; }
          m.active = true;
          setPanelDragging(true);
          try { m.el.setPointerCapture(m.pointerId); } catch { /* 指针已释放则忽略 */ }
          if (m.pointerType === "touch") { try { navigator.vibrate?.(12); } catch { /* 不支持震动忽略 */ } }
          window.getSelection()?.removeAllRanges();
        };
        const onPanelPointerDown = (e: RPE<HTMLDivElement>) => {
          e.stopPropagation();
          if (e.pointerType === "mouse" && e.button !== 0) return;
          const target = e.target as HTMLElement;
          const gripEl = target.closest<HTMLElement>("[data-panel-grip]");
          const isGrip = !!gripEl;
          if (!isGrip && target.closest("button, input, textarea, select, a, label, summary, [contenteditable='true'], [role='separator'], [role='button']")) return;
          /* 按在面板滚动条上：让给滚动，不抓面板 */
          const scroller = target.closest<HTMLElement>("[data-panel-scroll]");
          if (!isGrip && scroller && target === scroller
            && (e.nativeEvent.offsetX > scroller.clientWidth || e.nativeEvent.offsetY > scroller.clientHeight)) return;
          cancelPanelLongPress();
          const m: NonNullable<typeof panelMoveRef.current> = {
            /* 握把拖动时把指针捕获在握把本身上，双击握把恢复默认的 dblclick 才能落回握把 */
            pointerId: e.pointerId, pointerType: e.pointerType, el: (gripEl ?? e.currentTarget) as HTMLDivElement,
            startX: e.clientX, startY: e.clientY,
            startLeft: panelLeft, startTop: panelTop,
            baseLeft: nx - 40, baseTop, active: false,
            lastOffset: { x: panelOffset.x, y: panelOffset.y }, timer: null,
          };
          panelMoveRef.current = m;
          if (isGrip) {
            /* 握把：按下立即抓起，拖动直接跟手 */
            e.preventDefault();
            activatePanelDrag(m);
          } else if (e.pointerType === "touch") {
            /* 触屏空白区：长按 350ms 抓起，先移动按滚动处理 */
            m.timer = setTimeout(() => {
              if (panelMoveRef.current === m && !m.active) activatePanelDrag(m);
            }, 350);
          }
          /* 鼠标/笔空白区：等移动超过阈值在 move 里抓起，按下不移动仍是普通点击 */
        };
        const onPanelPointerMove = (e: RPE<HTMLDivElement>) => {
          const m = panelMoveRef.current;
          if (!m || e.pointerId !== m.pointerId) return;
          if (!m.active) {
            const dx = e.clientX - m.startX; const dy = e.clientY - m.startY;
            const dist = Math.hypot(dx, dy);
            if (m.pointerType === "touch") {
              /* 长按未满先移动 → 面板内滚动，取消抓起 */
              if (dist > 8) cancelPanelLongPress();
              return;
            }
            if (dist <= 5) return;
            /* 鼠标/笔拖过阈值即抓起；起点沿拖动方向挪过阈值，面板不跳 */
            m.startX += (dx / dist) * 5; m.startY += (dy / dist) * 5;
            activatePanelDrag(m);
          }
          e.preventDefault(); e.stopPropagation();
          const left = clampPanelLeft(m.startLeft + (e.clientX - m.startX));
          const top = clampPanelTop(m.startTop + (e.clientY - m.startY));
          m.lastOffset = { x: left - m.baseLeft, y: top - m.baseTop };
          setPanelOffset(m.lastOffset);
        };
        const onPanelPointerUp = (e: RPE<HTMLDivElement>) => {
          const m = panelMoveRef.current;
          if (!m || e.pointerId !== m.pointerId) return;
          if (m.timer) clearTimeout(m.timer);
          panelMoveRef.current = null;
          if (m.active) {
            setPanelDragging(false);
            persistPanelPos(m.lastOffset.x, m.lastOffset.y);
            panelJustDraggedRef.current = Date.now();
          }
        };
        const panelHandle = (dir: string, label: string, cls: string) => (
          <div key={dir} role="separator" aria-label={label} title="拖拽调整生成面板大小 · 双击恢复默认" tabIndex={0}
            className={`pointer-events-auto absolute z-50 touch-none rounded-full transition-colors hover:bg-cyan-300/50 focus:bg-cyan-300/50 ${cls}`}
            onPointerDown={startPanelResize(dir)} onPointerMove={movePanelResize}
            onPointerUp={endPanelResize} onPointerCancel={endPanelResize}
            onDoubleClick={(e) => { e.stopPropagation(); resetPanelSize(); }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 48 : 16;
              const el = genPanelRef.current;
              const curW = el?.offsetWidth ?? panelW; const curH = el?.offsetHeight ?? panelH ?? 320;
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const w = Math.max(minPanelW, Math.min(Math.max(minPanelW, vw - 10 - panelLeft), curW + (e.key === "ArrowRight" ? step : -step)));
                setPanelOffset({ x: panelLeft - (nx - 40), y: panelTop - baseTop }); persistPanelPos(panelLeft - (nx - 40), panelTop - baseTop);
                setPanelSize({ w, h: panelSize.h ?? curH }); persistPanelSize(w, panelSize.h ?? curH);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const h = Math.max(minPanelResizeH, Math.min(Math.max(minPanelResizeH, vh - bottomReserve - panelTop), curH + (e.key === "ArrowDown" ? step : -step)));
                setPanelOffset({ x: panelLeft - (nx - 40), y: panelTop - baseTop }); persistPanelPos(panelLeft - (nx - 40), panelTop - baseTop);
                setPanelSize({ w: panelSize.w ?? curW, h }); persistPanelSize(panelSize.w ?? curW, h);
              }
            }} />
        );
        const refs = upstreamRefs(node.id);
        const nodeJob = jobsByNode[node.id];
        const generating = genState[node.id]?.state === "loading" || jobActive(nodeJob);
        const toolBtn = "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10 disabled:opacity-50";
        return (
          <>
            {/* 上方工具条：图片/视频各一套（LibTV 式） */}
            <div className="pointer-events-none absolute left-[70px] right-2 z-30 flex justify-center max-md:left-[68px] max-md:!top-[56px]"
              style={{ top: Math.max(58, ny - 48) }}>
            <div className={`${glass} pointer-events-auto flex max-w-full flex-nowrap items-center justify-start gap-0.5 overflow-x-auto rounded-full p-1`}
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}>
              <button className={`${toolBtn} font-medium`} aria-label="Agent辅助创作" disabled={generating}
                onClick={() => void generateForNode(node)}>
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-300" />
                {generating ? "Muse生成中…" : "Agent辅助"}
              </button>
              {node.type === "image" || ["character", "scene", "item", "style"].includes(node.type) ? (<>
                <button className={toolBtn} aria-label="元素编辑" onClick={() => setToolModal({ kind: "element", nodeId: node.id })}>元素编辑</button>
                <button className={toolBtn} aria-label="全屏编辑器" onClick={() => setToolModal({ kind: "editor-full", nodeId: node.id })}>全屏编辑器</button>
                <button className={toolBtn} aria-label="高清" disabled={generating}
                  onClick={() => createDownstreamGen(node, "image", "高清", "高清放大：保持构图主体不变，提升分辨率、材质纹理与细节清晰度")}>高清</button>
                <button className={toolBtn} aria-label="多角度" onClick={() => setToolModal({ kind: "multi-angle", nodeId: node.id })}>多角度</button>
                <button className={toolBtn} aria-label={compareIds.includes(node.id) ? "移出对比" : "加入对比"} aria-pressed={compareIds.includes(node.id)}
                  onClick={() => toggleCompare(node)}>{compareIds.includes(node.id) ? "移出对比" : "加入对比"}</button>
                <button className={toolBtn} aria-label="宫格切分" onClick={() => gridSplit(node)}>宫格切分</button>
              </>) : node.type === "video" ? (<>
                <button className={toolBtn} aria-label="深度动作捕捉" disabled={generating}
                  onClick={() => createDownstreamGen(node, "video", "深度动作捕捉", "深度动作捕捉：精确复刻参考动作起势过程落点、重心与衣物动态")}>深度动作捕捉</button>
                <button className={toolBtn} aria-label="高清" disabled={generating}
                  onClick={() => createDownstreamGen(node, "video", "高清", "高清：保持剧情机位动作不变，提升清晰度、材质纹理与光影层次")}>高清</button>
                <button className={toolBtn} aria-label="去字幕"
                  onClick={() => runFeature(ALL_FEATURES.find((f) => f.name === "去字幕")!, node)}>去字幕</button>
                <button className={toolBtn} aria-label="片段重拍" disabled={generating}
                  onClick={() => generateMain(node, "片段重拍：保持剧情、角色与场景不变，只重做这一片段，换一个更有表现力的机位、动作设计与光影")}>片段重拍</button>
                <button className={toolBtn} aria-label="多角度" onClick={() => setToolModal({ kind: "multi-angle", nodeId: node.id })}>多角度</button>
                <button className={toolBtn} aria-label={compareIds.includes(node.id) ? "移出对比" : "加入对比"} aria-pressed={compareIds.includes(node.id)}
                  onClick={() => toggleCompare(node)}>{compareIds.includes(node.id) ? "移出对比" : "加入对比"}</button>
              </>) : (<>
                <button className={toolBtn} aria-label="动作参考" disabled={generating}
                  onClick={() => void generateForNode(node, "强化动作设计与动作参考：写清主体动作的起势、过程、落点、身体重心与衣物动态")}>动作参考</button>
                <button className={toolBtn} aria-label="高清提示词" disabled={generating}
                  onClick={() => void generateForNode(node, "提升为高清提示词：补充材质纹理、光影层次、细节清晰度与画面质感描述")}>高清</button>
              </>)}
              {/* 自定义工具栏 5 槽（可拖拽排序） */}
              {(() => {
                const defaults = node.type === "video"
                  ? ["分离提取", "主体替换", "续写", "动作捕捉", "片段截图"]
                  : ["扩图", "抠图", "擦除", "人像质感", "提示词反推"];
                const chosen = (doc.toolbarSlots ?? defaults).filter((name) => {
                  const f = ALL_FEATURES.find((x) => x.name === name);
                  return f && (!f.types || f.types.includes(node.type));
                });
                const slots = Array.from(new Set([...chosen, ...defaults])).slice(0, 5);
                return slots.map((name, i) => {
                const f = ALL_FEATURES.find((x) => x.name === name);
                if (!f) return null;
                const dis = !!f.types && !f.types.includes(node.type);
                return (
                  <button key={`${name}-${i}`} className={toolBtn} aria-label={`自定义工具 ${name}`} disabled={dis}
                    title={`${f.desc}（拖拽可排序）`} draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = Number(e.dataTransfer.getData("text/plain"));
                      const slots = [...(doc.toolbarSlots ?? ["扩图", "抠图", "擦除", "人像质感", "提示词反推"])];
                      const [moved] = slots.splice(from, 1); slots.splice(i, 0, moved!);
                      updateDoc((d) => ({ ...d, toolbarSlots: slots }));
                      showToast("自定义工具栏已排序");
                    }}
                    onClick={() => runFeature(f, node)}>{name}</button>
                );
                });
              })()}
              <button className={toolBtn} aria-label="更多操作" aria-expanded={presetOpen === "toolbar-more"}
                onClick={(e) => {
                  if (presetOpen === "toolbar-more") { setPresetOpen(null); setToolbarMorePos(null); }
                  else { const r = e.currentTarget.getBoundingClientRect(); setToolbarMorePos({ x: r.right, y: r.bottom }); setPresetOpen("toolbar-more"); }
                }}>
                更多<ChevronDown className="h-3.5 w-3.5" />
              </button>
              <span className="mx-0.5 h-4 w-px shrink-0 bg-white/12" />
              {node.videoUrl || node.refUrl ? (
                <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="下载节点成品" title="下载成品到本地"
                  onClick={() => void downloadMedia(node.videoUrl || node.refUrl, node.title, node.videoUrl ? "video" : "image", showToast)}>
                  <Download className="h-4 w-4" />
                </button>
              ) : (
                <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="导出节点提示词" title="导出提示词"
                  onClick={() => download(`${node.title}-提示词.txt`, `${node.title}\n\n${node.prompt}\n\n负面词：${node.negative}`, "text/plain")}>
                  <Download className="h-4 w-4" />
                </button>
              )}
              <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="预览放大" title="预览放大"
                onClick={() => setFullscreenId(node.id)}>
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
            </div>
            {presetOpen === "toolbar-more" && toolbarMorePos && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => { setPresetOpen(null); setToolbarMorePos(null); }} />
                <div className={`${glass} fixed z-50 w-52 overflow-y-auto rounded-2xl p-1.5`}
                  style={{ left: Math.max(70, Math.min(toolbarMorePos.x - 208, vw - 218)), top: toolbarMorePos.y + 8, maxHeight: Math.max(180, vh - toolbarMorePos.y - 24) }}
                  onPointerDown={(e) => e.stopPropagation()}>

                {(node.type === "video"
                  ? ["分离提取", "主体替换", "续写", "动作捕捉", "片段截图", "首尾帧生成"]
                  : ["图层分离", "720全景", "人像质感", "扩图", "九宫格打光", "抠图", "擦除", "局部重绘", "宫格切分", "提示词反推", "存入参考图库"]
                ).map((name) => {
                  const f = ALL_FEATURES.find((x) => x.name === name)!;
                  return (
                    <button key={name} className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label={`更多 ${name}`}
                      onClick={() => { setPresetOpen(null); runFeature(f, node); }}>{name}</button>
                  );
                })}
                <span className="mx-2 my-1 block border-t border-white/10" />
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="旋转节点画面"
                  onClick={() => { patchNode(node.id, { rotate: ((node.rotate ?? 0) + 90) % 360 }); showToast("画面已旋转 90°"); }}>旋转</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="镜像节点画面"
                  onClick={() => { patchNode(node.id, { flipX: !node.flipX }); showToast(node.flipX ? "已取消镜像" : "画面已镜像"); }}>镜像</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="标注节点"
                  onClick={() => { setPresetOpen(null); setToolModal({ kind: "annotate", nodeId: node.id }); }}>标注</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="自定义工具栏"
                  onClick={() => { setPresetOpen(null); setToolModal({ kind: "toolbar-custom", nodeId: node.id }); }}>自定义工具栏（5槽）</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="替换素材"
                  onClick={() => { setPresetOpen(null); replaceTargetRef.current = node.id; replaceInputRef.current?.click(); }}>替换素材</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="节点历史"
                  onClick={() => { setPresetOpen(null); setToolModal({ kind: "history", nodeId: node.id }); }}>节点历史</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="复制提示词"
                  onClick={async () => { setPresetOpen(null); showToast(await copyText(node.prompt || node.content) ? "提示词已复制" : "复制失败"); }}>复制提示词</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="复制节点"
                  onClick={() => { setPresetOpen(null); duplicateNodes([node.id]); }}>复制节点</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label={node.locked ? "解锁节点" : "锁定节点"}
                  onClick={() => { setPresetOpen(null); patchNode(node.id, { locked: !node.locked }); }}>{node.locked ? "解锁位置" : "锁定位置"}</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]" aria-label="编辑节点参数"
                  onClick={() => { setPresetOpen(null); openNodePanel(); }}>编辑参数</button>
                <button className="block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-rose-300 hover:bg-white/[0.08]" aria-label="删除节点"
                  onClick={() => { setPresetOpen(null); deleteNodes([node.id]); }}>删除节点</button>
                              </div>
              </>
            )}

            {/* 下方生成面板：限高在底部预留区上方，内部滚动到预估消耗/生成按钮 */}
            <div ref={genPanelRef} data-gen-panel
              className={`pointer-events-auto absolute z-30 flex flex-col ${panelDragging ? "cursor-grabbing select-none" : "cursor-grab"}`}
              style={{
                left: panelLeft, top: panelTop, width: panelW, height: panelH ?? undefined, maxHeight: panelMaxH,
                filter: panelDragging ? "drop-shadow(0 22px 44px rgba(0,0,0,0.6))" : undefined,
                WebkitTouchCallout: "none",
              }}
              onPointerDown={onPanelPointerDown}
              onPointerMove={onPanelPointerMove}
              onPointerUp={onPanelPointerUp}
              onPointerCancel={onPanelPointerUp}
              onClickCapture={(e) => { if (Date.now() - panelJustDraggedRef.current < 250) { e.preventDefault(); e.stopPropagation(); } }}
              onContextMenu={(e) => { if (!(e.target as HTMLElement).closest("textarea, input")) e.preventDefault(); }}
              onDoubleClick={(e) => e.stopPropagation()}>
              <div className={`pointer-events-auto grid shrink-0 gap-2 max-md:gap-1 ${node.type === "video" ? "grid-cols-7 max-md:flex max-md:overflow-x-auto max-md:pb-1" : "grid-cols-4"}`}>
                {Object.keys(GEN_PRESETS).filter((g) => node.type === "video" || g !== "节奏").map((group) => {
                  const chosen = node.presets?.[group];
                  const item = (GEN_PRESETS[group] ?? []).find((it) => it.name === chosen) ?? (GEN_PRESETS[group] ?? [])[0];
                  return (
                    <div key={group} className="relative min-w-0 max-md:shrink-0">
                      <button aria-label={`选择${group}${chosen ? `，已选${chosen}` : "，未选"}`}
                        className={`${glass} flex w-full min-w-0 items-center gap-2 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-white/[0.1] max-md:px-1.5`}
                        onClick={() => setPresetOpen(group)}>
                        <span className="relative h-7 w-8 shrink-0 overflow-hidden rounded-lg max-md:hidden"
                          style={{ background: item?.bg ?? "linear-gradient(140deg,#3a3a40,#1c1c20)" }}>
                          {(item?.img || group === "相机") && (
                            <img src={item?.img ?? PRESET_IMG.cameraPreview} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                          )}
                          {item?.colors && (
                            <span className="absolute inset-x-0 bottom-0 flex h-[5px]">
                              {item.colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
                            </span>
                          )}
                          {item && <GuideOverlay guide={item.guide} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-medium text-white">{group}</span>
                          <span className={`block truncate text-[10px] ${chosen ? "text-cyan-200" : "text-[#8a8a94]"}`}>{chosen ?? "未选"}</span>
                        </span>
                      </button>
                      {chosen && (
                        <button aria-label={`清除${group} ${chosen}`} title={`清除${group}（同步删提示词）`}
                          className="absolute right-0.5 top-0.5 z-10 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black/55 text-white/90 shadow transition-colors hover:bg-rose-400/70 hover:text-white"
                          onClick={() => clearGenPreset(node, group)}>
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {node.type === "video" && (<>
                  <div className="relative min-w-0 max-md:shrink-0">
                    <button aria-label={`打开运镜广场${hasMovement(node) ? `，已选${node.movement}` : "，未选"}`} className={`${glass} flex w-full min-w-0 items-center gap-2 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-white/[0.1] max-md:px-1.5`}
                      onClick={() => setToolModal({ kind: "movements", nodeId: node.id })}>
                      <span className="relative h-7 w-8 shrink-0 overflow-hidden rounded-lg max-md:hidden"><img src={PRESET_IMG.rhythmOnetake} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} /></span>
                      <span className="min-w-0"><span className="block truncate text-[12px] font-medium text-white">运镜</span>
                      <span className={`block truncate text-[10px] ${hasMovement(node) ? "text-cyan-200" : "text-[#8a8a94]"}`}>{hasMovement(node) ? node.movement : "未选"}</span></span>
                    </button>
                    {hasMovement(node) && (
                      <button aria-label={`清除运镜 ${node.movement}`} title="清除运镜（同步删提示词里的运镜词）"
                        className="absolute right-0.5 top-0.5 z-10 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black/55 text-white/90 shadow transition-colors hover:bg-rose-400/70 hover:text-white"
                        onClick={() => clearMovement(node)}>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="relative min-w-0 max-md:shrink-0">
                    <button aria-label={`选择特效提示词${effectNamesOf(node).length ? `，已选${effectNamesOf(node).join("、")}` : "，未选"}`} className={`${glass} flex w-full min-w-0 items-center gap-2 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-white/[0.1] max-md:px-1.5`}
                      onClick={() => setRefPicker(refPicker === "effects" ? null : "effects")}>
                      <span className="relative h-7 w-8 shrink-0 overflow-hidden rounded-lg max-md:hidden"><img src={PRESET_IMG.palNeonhaze} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} /></span>
                      <span className="min-w-0"><span className="block truncate text-[12px] font-medium text-white">特效</span>
                      <span className={`block truncate text-[10px] ${effectNamesOf(node).length ? "text-cyan-200" : "text-[#8a8a94]"}`}>
                        {effectNamesOf(node).length === 0 ? "未选" : effectNamesOf(node).length === 1 ? effectNamesOf(node)[0] : `${effectNamesOf(node)[0]} 等${effectNamesOf(node).length}个`}
                      </span></span>
                    </button>
                    {effectNamesOf(node).length > 0 && (
                      <button aria-label="清除全部特效" title="清除全部特效（同步删提示词）"
                        className="absolute right-0.5 top-0.5 z-10 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black/55 text-white/90 shadow transition-colors hover:bg-rose-400/70 hover:text-white"
                        onClick={() => clearEffects(node)}>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </>)}
              </div>
              {/* 拖拽握把：按住此处（或面板空白处）直接拖动整个面板位置，只动面板不动节点 */}
              <div data-panel-grip role="button" tabIndex={0} aria-label="拖动生成面板位置" title="按住拖动面板 · 双击恢复默认位置"
                onDoubleClick={(e) => { e.stopPropagation(); resetPanelSize(); }}
                className={`pointer-events-auto flex h-6 shrink-0 touch-none items-center justify-center gap-2 rounded-full ${panelDragging ? "cursor-grabbing" : "cursor-grab hover:bg-white/[0.06]"}`}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 48 : 16;
                  const dx = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
                  const dy = e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
                  if (!dx && !dy) return;
                  e.preventDefault();
                  const off = { x: clampPanelLeft(panelLeft + dx) - (nx - 40), y: clampPanelTop(panelTop + dy) - baseTop };
                  setPanelOffset(off); persistPanelPos(off.x, off.y);
                }}>
                <span aria-hidden="true" className={`h-[5px] w-12 rounded-full transition-colors ${panelDragging ? "bg-cyan-300" : "bg-white/45"}`} />
                <span aria-hidden="true" className={`text-[11px] leading-none ${panelDragging ? "text-cyan-200" : "text-[#9c9ca6]"}`}>拖动面板</span>
              </div>
              <div className={`${glass} pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] ${panelDragging ? "ring-2 ring-cyan-300/80" : ""}`}>
                <div data-panel-scroll className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10">
                    <Plus className="h-3.5 w-3.5" />上传
                    <input type="file" accept="image/*" className="hidden" aria-label="上传参考图并连线"
                      onChange={(e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        const reader = new FileReader();
                        reader.onload = async () => {
                          recordHistory();
                          const img = mkNode("image", claimNewTitle("image", { title: f.name.replace(/\.[^.]+$/, "").slice(0, 24) }, takenKeysOf(project.nodes)),
                            node.x - NODE_W - 90, node.y + (refs.length % 3) * 60,
                            { refUrl: await ownNodeImageUrl(String(reader.result), f.name), content: "上传的参考图，已连线喂给右侧节点。", status: "已完成" });
                          updateProject((p) => ({ ...p, nodes: [...p.nodes, img], edges: [...p.edges, mkEdge(img.id, node.id)] }));
                          showToast("参考图已上传并连线，可在提示词里 @引用");
                        };
                        reader.readAsDataURL(f); e.target.value = "";
                      }} />
                  </label>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="画布参考" onClick={() => setRefPicker(refPicker === "canvas" ? null : "canvas")}>
                    <ImageIcon className="h-3.5 w-3.5" />画布参考
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="标记节点"
                    onClick={() => {
                      const marked = node.group === "重点标记";
                      patchNode(node.id, { group: marked ? "" : "重点标记" });
                      showToast(marked ? "已取消标记" : "已标记为重点节点");
                    }}>
                    <Bookmark className={`h-3.5 w-3.5 ${node.group === "重点标记" ? "fill-amber-300 text-amber-300" : ""}`} />标记
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="角色库" onClick={() => setRefPicker(refPicker === "roles" ? null : "roles")}>
                    <User className="h-3.5 w-3.5" />角色库
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="预设提示词" onClick={() => setRefPicker(refPicker === "presets" ? null : "presets")}>
                    <FileText className="h-3.5 w-3.5" />预设提示词
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="更多生成选项" onClick={() => openNodePanel()}>
                    … 更多
                  </button>
                  <button className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[12px] ${node.filmGuide ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#e8e8ec] hover:bg-white/10"}`}
                    aria-label="影视指导开关" aria-pressed={!!node.filmGuide}
                    onClick={() => {
                      const on = !node.filmGuide;
                      recordHistory();
                      if (on) {
                        const segment = "【影视指导】电影级构图与布光，景别运镜服务叙事，色彩统一，质感写实。";
                        patchNode(node.id, { filmGuide: true, prompt: node.prompt.includes(segment) ? node.prompt : node.prompt.trim() ? `${node.prompt.trim()} ${segment}` : segment });
                      } else {
                        patchNode(node.id, { filmGuide: false, prompt: stripPromptSegment(node.prompt, "影视指导") });
                      }
                      showToast(on ? "影视指导已开，已写入提示词" : "影视指导已关，提示词里的影视指导词已删除");
                    }}>影视指导</button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="展开参考条开关" aria-pressed={refStripOpen} onClick={() => setRefStripOpen((v) => !v)}>
                    {refStripOpen ? "收起参考条" : "展开参考条"}
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="智能引用" title="自动把角色/场景/风格节点连为参考并插入@引用"
                    onClick={() => {
                      const cands = project.nodes.filter((n) => n.id !== node.id && ["character", "scene", "style", "image"].includes(n.type) && !refs.some((r) => r.id === n.id) && !downstreamIds(node.id).has(n.id)).slice(0, 4);
                      if (!cands.length) { showToast("没有可智能引用的上游素材，或都已引用"); return; }
                      recordHistory();
                      updateProject((p) => ({ ...p, edges: [...p.edges, ...cands.map((c) => mkEdge(c.id, node.id))] }));
                      const tokens = cands.map((c) => `@${mentionToken(c)}`).join(" ");
                      patchNode(node.id, { prompt: node.prompt.trim() ? `${tokens} ${node.prompt}` : tokens });
                      showToast(`智能引用 ${cands.length} 个素材并自动连线`);
                    }}>智能引用</button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="翻译提示词" disabled={generating}
                    onClick={() => void generateForNode(node, "把提示词翻译成英文（保留 @引用标签与【】分段结构不变），prompt 字段只放译文，不要解释")}>翻译</button>
                  <button className="flex items-center gap-1 rounded-full bg-cyan-300/15 px-2.5 py-1.5 text-[12px] text-cyan-100 hover:bg-cyan-300/25 disabled:opacity-50"
                    aria-label="反推提示词" title="真看本节点图片，拆五官/皮肤/光影/构图，生成可复刻这张图的提示词（消耗：低）"
                    disabled={!!reversingIds[node.id]}
                    onClick={() => void reverseNodePrompt(node)}>
                    {reversingIds[node.id] ? "反推中…" : "反推提示词"}
                  </button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="存入参考图库" title="把本节点图片存进左侧栏导演台下方的分类参考图库"
                    onClick={() => {
                      if (!node.refUrl) { showToast(`「${node.title}」还没有图片，先上传或生成一张图再存入参考图库`); return; }
                      setRefLibSave({ name: node.title, refUrl: node.refUrl, source: `画布节点「${node.title}」`, catId: refLibOf(doc).cats[0]!.id });
                    }}>存入参考图库</button>
                  <button className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="高级设置" onClick={() => openNodePanel()}>高级</button>
                  <span className="ml-auto text-[11px] text-[#8a8a94]">由Muse生成</span>
                </div>

                {refPicker === "canvas" && (
                  <div className="mt-2 flex flex-wrap gap-1.5 rounded-2xl bg-white/[0.04] p-2">
                    {project.nodes.filter((n) => n.id !== node.id && ["image", "character", "scene", "item", "style"].includes(n.type)).length === 0 &&
                      <span className="px-1 py-1 text-[12px] text-[#9c9ca6]">画布上还没有可参考的图片/角色/场景节点，先添加或上传。</span>}
                    {project.nodes.filter((n) => n.id !== node.id && ["image", "character", "scene", "item", "style"].includes(n.type)).map((n) => {
                      const linked = refs.some((r) => r.id === n.id);
                      return (
                        <button key={n.id} aria-label={`${linked ? "取消参考" : "参考"} ${n.title}`}
                          className={`rounded-full px-2.5 py-1.5 text-[12px] ${linked ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#e8e8ec] hover:bg-white/12"}`}
                          onClick={() => {
                            recordHistory();
                            if (linked) updateProject((p) => ({ ...p, edges: p.edges.filter((e) => !(e.from === n.id && e.to === node.id)) }));
                            else updateProject((p) => ({ ...p, edges: [...p.edges, mkEdge(n.id, node.id)] }));
                          }}>
                          {linked ? "✓ " : ""}{n.title}
                        </button>
                      );
                    })}
                  </div>
                )}
                {refPicker === "roles" && (
                  <div className="mt-2 rounded-2xl bg-white/[0.04] p-2">
                    <div className="flex flex-wrap items-center gap-1.5 pb-2">
                      <span className="text-[11px] text-[#8a8a94]">角色库筛选</span>
                      <select aria-label="角色库性别筛选" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={roleGender} onChange={(e) => setRoleGender(e.target.value)}>
                        {ROLE_GENDERS.map((g) => <option key={g} className="bg-[#1c1c20]">性别：{g}</option>)}
                      </select>
                      <select aria-label="角色库年龄筛选" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={roleAge} onChange={(e) => setRoleAge(e.target.value)}>
                        {ROLE_AGES.map((g) => <option key={g} className="bg-[#1c1c20]">年龄：{g}</option>)}
                      </select>
                      <select aria-label="角色库文化筛选" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={roleCulture} onChange={(e) => setRoleCulture(e.target.value)}>
                        {ROLE_CULTURES.map((g) => <option key={g} className="bg-[#1c1c20]">文化：{g}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ROLE_LIBRARY.filter((r) => (roleGender === "全部" || r.gender === roleGender) && (roleAge === "全部" || r.age === roleAge) && (roleCulture === "全部" || r.culture === roleCulture)).map((r) => (
                        <button key={r.name} aria-label={`插入角色 ${r.name} 并连线`} title={r.desc}
                          className="flex items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pl-1 pr-2.5 text-[12px] text-[#e8e8ec] hover:bg-white/12"
                          onClick={() => {
                            recordHistory();
                            const img = mkNode("character", claimNewTitle("character", { title: r.name, prompt: r.lock, content: r.desc }, takenKeysOf(project.nodes)), node.x - NODE_W - 90, node.y + (refs.length % 3) * 60, {
                              content: r.desc, prompt: r.lock, refUrl: r.img,
                              note: `一致性锁定词：${r.lock}`, status: "待生成",
                            });
                            updateProject((p) => ({ ...p, nodes: [...p.nodes, img], edges: [...p.edges, mkEdge(img.id, node.id)] }));
                            appendPrompt(node, `@${mentionToken(img)}`);
                            setRefPicker(null);
                            showToast(`角色「${r.name}」已插入并连线`);
                          }}>
                          <img src={r.img} alt="" className="h-6 w-6 rounded-full object-cover" draggable={false} />
                          {r.name}<span className="text-[10px] text-[#8a8a94]">{r.gender}·{r.age}·{r.culture}</span>
                        </button>
                      ))}
                      {doc.assets.filter((a) => a.category === "角色").map((a) => (
                        <button key={a.id} aria-label={`插入我的角色 ${a.name} 并连线`}
                          className="rounded-full bg-cyan-300/15 px-2.5 py-1.5 text-[12px] text-cyan-100 hover:bg-cyan-300/25"
                          onClick={() => {
                            recordHistory();
                            const img = mkNode("image", claimNewTitle("image", { title: a.name, prompt: a.lockWords || a.desc, content: a.desc }, takenKeysOf(project.nodes)), node.x - NODE_W - 90, node.y + (refs.length % 3) * 60, {
                              content: a.desc, prompt: a.lockWords || a.desc, refUrl: a.refUrl,
                              note: a.lockWords ? `一致性锁定词：${a.lockWords}` : "", status: "待生成",
                            });
                            updateProject((p) => ({ ...p, nodes: [...p.nodes, img], edges: [...p.edges, mkEdge(img.id, node.id)] }));
                            setRefPicker(null);
                            showToast(`我的角色「${a.name}」已插入并连线`);
                          }}>
                          我的 · {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {refPicker === "presets" && (
                  <div className="mt-2 rounded-2xl bg-white/[0.04] p-2">
                    <div className="grid grid-cols-2 gap-1.5 max-md:grid-cols-1">
                      {PROMPT_PRESETS.map((pp, i) => {
                        const active = node.prompt.includes(pp.text);
                        return (
                          <button key={pp.name} aria-label={`${active ? "取消" : "插入"}预设提示词 ${pp.name}`} aria-pressed={active}
                            className={`flex items-start gap-2 rounded-2xl p-2 text-left ${active ? "bg-cyan-300/[0.14] ring-1 ring-cyan-200/60" : "bg-white/[0.05] hover:bg-white/[0.1]"}`}
                            onClick={() => togglePromptText(node, pp.name, pp.text)}>
                            <img src={[PRESET_IMG.styleWuxia, PRESET_IMG.cameraPreview, PRESET_IMG.compFrame, PRESET_IMG.palWarmgold][i % 4]} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" draggable={false} />
                            <span className="min-w-0">
                              <span className="block text-[12px] font-medium text-white">{pp.name}{active ? " · 已插入，再点取消" : ""}</span>
                              <span className="line-clamp-2 block text-[11px] leading-4 text-[#9c9ca6]">{pp.text}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11px] text-[#8a8a94]">点一次插入，再点一次取消并从提示词删除</span>
                      <button className="shrink-0 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/[0.14]"
                        aria-label="关闭预设提示词选择" onClick={() => setRefPicker(null)}>取消</button>
                    </div>
                  </div>
                )}
                {refPicker === "effects" && (
                  <div className="mt-2 rounded-2xl bg-white/[0.04] p-2">
                    <div className="grid grid-cols-3 gap-1.5 max-md:grid-cols-2">
                      {EFFECT_PROMPTS.map((ef) => {
                        const active = effectNamesOf(node).includes(ef.name);
                        return (
                          <button key={ef.name} aria-label={`${active ? "取消" : "插入"}特效提示词 ${ef.name}`} aria-pressed={active} title={ef.desc}
                            className={`relative overflow-hidden rounded-2xl text-left ${active ? "ring-2 ring-cyan-200" : "bg-white/[0.05] hover:bg-white/[0.1]"}`}
                            onClick={() => toggleEffect(node, ef.name, ef.desc)}>
                            <img src={ef.img} alt={`${ef.name} 特效预览`} className="h-14 w-full object-cover" draggable={false} />
                            {active && (
                              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-cyan-200 text-[#0b2b33]">
                                <Check className="h-3 w-3" strokeWidth={3} />
                              </span>
                            )}
                            <span className="block px-2 py-1.5 text-[12px] text-white">{ef.name}{active ? " · 已选，再点取消" : ""}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11px] text-[#8a8a94]">
                        {effectNamesOf(node).length ? `已选特效：${effectNamesOf(node).join("、")}` : "未选特效，点卡片写入，再点一次取消"}
                      </span>
                      <button className="shrink-0 rounded-full bg-rose-400/[0.14] px-3.5 py-1.5 text-[12px] text-rose-200 hover:bg-rose-400/25 disabled:opacity-40"
                        aria-label="清除特效" disabled={effectNamesOf(node).length === 0}
                        onClick={() => clearEffects(node)}>清除特效</button>
                      <button className="shrink-0 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/[0.14]"
                        aria-label="取消选择特效" onClick={() => setRefPicker(null)}>取消</button>
                    </div>
                  </div>
                )}
                {(() => {
                  const libMentionsPanel = parseLibMentions(node.prompt, refLibOf(doc));
                  const emptyCatsPanel = emptyLibCatsMentioned(node.prompt, refLibOf(doc));
                  if (!libMentionsPanel.length && !emptyCatsPanel.length) return null;
                  return (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl bg-cyan-300/[0.07] p-2 ring-1 ring-cyan-200/25">
                      {libMentionsPanel.map((m, i) => (
                        <span key={m.item.id} className="relative block h-12 w-12 overflow-hidden rounded-xl ring-1 ring-cyan-200/50"
                          title={`参考图库·${m.cat.name}「${m.item.name}」${m.via} 引用，锁${m.cat.lock}`}>
                          <img src={m.item.refUrl} alt={`参考图库 ${m.cat.name} ${m.item.name}`} className="h-full w-full object-cover" draggable={false} />
                          <span className="absolute left-1 top-1 flex h-4 items-center justify-center rounded bg-cyan-300 px-1 text-[9px] font-medium text-[#0b2b33]">库{refs.filter((r) => r.refUrl || r.videoUrl).length + i + 1}</span>
                        </span>
                      ))}
                      <span className="max-h-[52px] min-w-[180px] flex-1 overflow-y-auto pr-1 text-[11px] leading-4 text-cyan-100/90">
                        {libMentionsPanel.length > 0 && <>参考图库真喂 {libMentionsPanel.length} 张：{libMentionsPanel.map((m) => `「${m.item.name}」（${m.cat.name}分类，${m.via}，锁${m.cat.lock}${m.item.reverse ? "，带反推提示词" : "，未反推"}）`).join("；")}。图片文件本身进模型学习，取不到图会报错停止。</>}
                        {emptyCatsPanel.length > 0 && <span className="text-rose-300">@{emptyCatsPanel.map((c) => libCatToken(c)).join("、@")} 分类是空的，生成时会报错停止——先去左侧栏「参考图库」存图。</span>}
                      </span>
                    </div>
                  );
                })()}
                {refs.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {refs.map((r, i) => (
                      <span key={r.id} className="group/ref relative">
                        <button aria-label={`在提示词中引用 ${r.title}`} title={`点击插入 @${mentionToken(r)}（参考图 ${i + 1}）`}
                          className="relative block h-12 w-12 overflow-hidden rounded-xl ring-1 ring-white/20 transition-transform hover:scale-105"
                          style={{ background: TYPE_GRADIENT[r.type] }}
                          onClick={() => appendPrompt(node, `@${mentionToken(r)}`)}>
                          {r.refUrl
                            ? <img src={r.refUrl} alt={`${r.title} 参考图`} className="h-full w-full object-cover" draggable={false} />
                            : r.videoUrl
                              ? <video src={r.videoUrl} muted playsInline preload="metadata" aria-label={`${r.title} 视频参考（生成时抽一帧）`} className="pointer-events-none h-full w-full object-cover" />
                              : <span className="flex h-full items-center justify-center px-1 text-center text-[9px] leading-3 text-white/85">{r.title.replace(/^图片节点\s*\d*\s*·?\s*/, "")}</span>}
                          <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded bg-black/70 text-[10px] font-medium text-white">{i + 1}</span>
                        </button>
                        <button aria-label={`断开参考 ${r.title}`} title="断开连线"
                          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#33333b] text-white opacity-0 shadow group-hover/ref:opacity-100 max-md:opacity-80"
                          onClick={() => { recordHistory(); updateProject((p) => ({ ...p, edges: p.edges.filter((e) => !(e.from === r.id && e.to === node.id)) })); }}>
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))}
                    <span className="max-h-[52px] min-w-[180px] flex-1 overflow-y-auto pr-1 text-[11px] leading-4 text-[#a9a9b4]">
                      本次生成真正会喂给模型的参考图 {refs.filter((r) => r.refUrl || r.videoUrl).length} 张：
                      {refs.map((r) => { const ii = refs.filter((x) => x.refUrl || x.videoUrl).findIndex((x) => x.id === r.id); return `${ii >= 0 ? `参考图${ii + 1}` : "文字参考"}「${r.title}」${mentionedNodeIds(node.prompt, project.nodes).has(r.id) ? "（@引用+连线" : "（连线喂入"}，锁${refLockOf(r)}${r.videoUrl && !r.refUrl ? "，视频自动抽一帧）" : r.refUrl || r.videoUrl ? "）" : "，还没有图片/视频文件——生成时会报错停止）"}`; }).join("；")}
                      。@了就是真用这张图；取不到图会明确报错，不会偷偷纯文字生成。
                    </span>
                  </div>
                )}

                {(node.type === "image" || node.type === "video") && (() => {
                  const sceneSec = sceneSectionOf(node.prompt);
                  const lib = refLibOf(doc);
                  const sceneCat = lib.cats.find((c) => c.name === "场景" || c.name === "场景库");
                  const sceneFeed = sceneCat ? libCatFeedItems(lib, sceneCat.id) : [];
                  const sceneLibMentioned = !!sceneCat && node.prompt.includes(`@${libCatToken(sceneCat)}`);
                  // 只认真正会喂进去的场景图：分类有图、图有文件、且没被设为停用；空分类/无图/停用不算锁场景
                  const sceneFeedLive = sceneLibMentioned
                    ? sceneFeed.filter((i) => i.refUrl && lockLevelOf(node, `reflib:${i.id}`) !== "停用")
                    : [];
                  const sceneNodeRefs = refs.filter((r) => r.type === "scene" && r.refUrl && lockLevelOf(node, r.id) !== "停用");
                  const sceneLocked = sceneFeedLive.length > 0 || sceneNodeRefs.length > 0;
                  if (!sceneSec.weak || sceneLocked) {
                    return (
                      <div className="mt-1.5 max-h-[88px] overflow-y-auto rounded-2xl bg-emerald-300/[0.08] p-2.5 ring-1 ring-emerald-200/25" role="status" aria-label="场景段状态">
                        <p className="text-[11.5px] leading-5 text-emerald-100/95">
                          <span className="font-medium text-emerald-200">场景就按这一段生成：</span>
                          {!sceneSec.weak
                            ? <>【{sceneSec.label}】{sceneSec.text}</>
                            : <>提示词里场景段较弱，但已用参考图锁场景。</>}
                          {sceneFeedLive.length > 0 && <> 另已 @{sceneCat ? libCatToken(sceneCat) : "场景库"}，生成时真喂 {sceneFeedLive.length} 张场景图锁空间与陈设。</>}
                          {sceneNodeRefs.length > 0 && <> 另有场景节点参考「{sceneNodeRefs.map((r) => r.title).join("、")}」锁场景空间。</>}
                          <span className="text-emerald-100/70"> 改场景就改这一段的地点/时间/天气/背景元素/空间层次（前景·中景·背景）。</span>
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div className="mt-1.5 max-h-[112px] overflow-y-auto rounded-2xl bg-amber-300/[0.09] p-2.5 ring-1 ring-amber-200/30" role="status" aria-label="场景段状态">
                      <p className="text-[11.5px] leading-5 text-amber-100/95">
                        <span className="font-medium text-amber-200">
                          {sceneSec.pureStudio ? "这条是棚拍/定妆类提示词，没有真实场景段。" : "这条提示词还没有能生成场景的【场景环境】段。"}
                        </span>
                        {sceneSec.text
                          ? <>现在写的是【{sceneSec.label}】{sceneSec.text}，</>
                          : <>现在主要写的是人物五官、服装、动作，</>}
                        生成时只会按参考图背景出图（多半纯色棚拍），不会自己长出竹林、街道等场景。想生成场景，三选一：让提示词助手补场景、插入场景段模板自己填、或 @场景库用场景图锁场景。
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button aria-label="让提示词助手补场景段"
                          className="rounded-full bg-amber-300 px-3 py-1.5 text-[12px] font-medium text-[#231a05] hover:bg-amber-200"
                          onClick={() => openAssistant(node, "保留人物形象、服装和动作不变，把场景换成【地点，如：夜晚竹林】，【时间天气，如：月光薄雾】，背景有【背景元素】，空间层次分明")}>
                          提示词助手补场景
                        </button>
                        <button aria-label="插入场景段模板"
                          className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/15"
                          onClick={() => {
                            const cleaned = stripPromptSegment(stripPromptSegment(stripPromptSegment(node.prompt, "场景环境"), "背景环境"), "场景");
                            patchNode(node.id, { prompt: `${cleaned ? `${cleaned} ` : ""}【场景环境】地点：竹林深处（改成你要的地点）；时间：清晨；天气：薄雾微雨；背景元素：竹林、石径、远山；空间层次：前景虚化竹叶、中景主体、背景层层竹影纵深。` });
                            showToast("已插入【场景环境】模板，把地点/时间/天气改成你要的场景再生成");
                          }}>
                          插入场景段模板
                        </button>
                        <button aria-label="引用场景库锁场景"
                          className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/15"
                          onClick={() => {
                            if (!sceneCat) { showToast("参考图库里没有「场景」分类，先去左侧栏「参考图库」新建分类存场景图"); return; }
                            if (!sceneFeed.length) { showToast(`「${sceneCat.name}」分类还是空的：先去左侧栏「参考图库」往场景分类存一张场景图，再回来 @${libCatToken(sceneCat)} 锁场景`); return; }
                            appendPrompt(node, `@${libCatToken(sceneCat)}`);
                            showToast(`已引用 @${libCatToken(sceneCat)}：生成时真喂 ${sceneFeed.length} 张场景图（${sceneFeed.map((i) => i.name).join("、")}）锁场景空间与陈设`);
                          }}>
                          @场景库锁场景{sceneFeed.length ? `（${sceneFeed.length} 张）` : "（分类为空）"}
                        </button>
                      </div>
                    </div>
                  );
                })()}
                {/* 真换图控制：变化强度 + 随机种子 + 参考锁定 + 生成前预览 */}
                {(node.type === "image" || node.type === "video") && (() => {
                  const variation = variationOf(node);
                  const seed = peekSeed(node.id);
                  const libMentionsPanel = parseLibMentions(node.prompt, refLibOf(doc));
                  // @了但还没连线的节点生成时也会真喂（并自动补连线），面板必须明示，
                  // 不能让预览说「无参考」实际却带了图
                  const mentionedPanel = project.nodes.filter((n) => n.id !== node.id
                    && mentionedNodeIds(node.prompt, project.nodes).has(n.id)
                    && !refs.some((r) => r.id === n.id));
                  const lockRows = [
                    ...refs.map((r) => ({ key: r.id, name: `${r.title}（连线喂入）`, lock: refLockOf(r), thumb: r.refUrl })),
                    ...mentionedPanel.map((r) => ({ key: r.id, name: `${r.title}（@引用，未连线，生成时自动连线真喂）`, lock: refLockOf(r), thumb: r.refUrl })),
                    ...libMentionsPanel.map((m) => ({
                      key: `reflib:${m.item.id}`, name: `${m.item.name}（参考图库·${m.cat.name}）`,
                      lock: m.cat.lock, thumb: m.item.refUrl,
                    })),
                  ];
                  const setLock = (key: string, level: string) => {
                    const disabled = new Set(node.disabledRefs ?? []);
                    const locks = { ...(node.refLocks ?? {}) };
                    if (level === "停用") disabled.add(key);
                    else { disabled.delete(key); locks[key] = level; }
                    patchNode(node.id, { disabledRefs: [...disabled], refLocks: locks });
                  };
                  let sentPreview = node.prompt;
                  for (const r of refs) if (lockLevelOf(node, r.id) === "停用") sentPreview = sentPreview.split(`@${mentionTokenOf(r)}`).join("");
                  for (const m of libMentionsPanel) if (lockLevelOf(node, `reflib:${m.item.id}`) === "停用") {
                    sentPreview = sentPreview.split(`@${libItemToken(m.item)}`).join("");
                    if (!libMentionsPanel.some((x) => x.cat.id === m.cat.id && lockLevelOf(node, `reflib:${x.item.id}`) !== "停用")) {
                      sentPreview = sentPreview.split(`@${libCatToken(m.cat)}`).join("");
                    }
                  }
                  sentPreview = sentPreview.replace(/[ \t]{2,}/g, " ").trim();
                  if (!lockRows.length) return null;
                  return (
                    <div className="mt-1.5 max-h-[132px] overflow-y-auto rounded-2xl bg-white/[0.04] p-2.5">
                      {lockRows.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          <p className="text-[11px] text-[#8a8a94]">参考图锁定强度：强锁=该维度严格一致，弱锁=只借气质可明显改变，停用=这次不喂这张图</p>
                          {lockRows.map((row) => {
                            const level = lockLevelOf(node, row.key);
                            return (
                              <div key={row.key} className="flex flex-wrap items-center gap-2">
                                {row.thumb
                                  ? <img src={row.thumb} alt={`${row.name} 参考图`} className={`h-8 w-8 shrink-0 rounded-lg object-cover ${level === "停用" ? "opacity-35 grayscale" : ""}`} draggable={false} />
                                  : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.07] text-[10px] text-[#8a8a94]">无图</span>}
                                <span className="min-w-[140px] flex-1 text-[11px] leading-4 text-[#c9c9d1]">
                                  <span className="text-white">{row.name}</span> · 锁{row.lock}
                                </span>
                                <span className="flex shrink-0 gap-1" role="group" aria-label={`${row.name} 锁定强度`}>
                                  {LOCK_LEVELS.map((lv) => (
                                    <button key={lv} aria-label={`${row.name} ${lv}`} aria-pressed={level === lv}
                                      className={`rounded-full px-2 py-1 text-[11px] ${level === lv
                                        ? lv === "停用" ? "bg-rose-400 font-medium text-[#2b0d12]" : lv === "弱锁" ? "bg-amber-300 font-medium text-[#2b1f05]" : "bg-white font-medium text-[#111113]"
                                        : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                                      onClick={() => setLock(row.key, lv)}>{lv}</button>
                                  ))}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {jobActive(nodeJob) && nodeJob && (
                  <p role="status" className="mt-1 flex items-center gap-2 text-[12px] text-cyan-200">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    {nodeJob.status === "queued" ? "排队中" : "生成中"} · {batchLabelOf(nodeJob) && !(nodeJob.stage || "").includes(batchLabelOf(nodeJob)) ? `${batchLabelOf(nodeJob)} · ` : ""}{nodeJob.stage || "Muse生成中…"}
                    <span className="mono text-cyan-200/70">已等待 {fmtElapsed(nodeJob.createdAt)}</span>
                  </p>
                )}
                {!jobActive(nodeJob) && (node.genError || genState[node.id]?.state === "error") && (
                  <p role="alert" className="mt-1 text-[12px] text-rose-300">{node.genError || genState[node.id]?.msg}，点「Muse生成」重试。</p>
                )}

                </div>
                <div className="shrink-0 border-t border-white/[0.08] px-3 pb-3 pt-1">
                {/* 提示词输入区固定在面板底部区、信息区上方：不进滚动区，
                    警告/长条再多也挤不走它。默认约 7 行高、随内容自动增高到上限后框内滚动，
                    下方把手可拖拽定高并记住，双击把手恢复自动高度 */}
                <div className="relative mt-1 flex shrink-0 flex-col">
                  <textarea {...FIELDS.generateNode.node.prompt} aria-label="生成提示词" onPaste={(e) => guardPromptPaste(e, node.prompt, "提示词", showToast)} ref={panelPromptRef}
                    style={{ height: promptBoxEffH }}
                    className="w-full shrink-0 resize-none overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-black/25 px-3 py-2.5 pr-10 text-[14px] leading-6 text-white placeholder:text-[#6f6f79]"
                    placeholder={node.type === "video"
                      ? "描述这个镜头：主体动作、景别运镜、光影氛围…输入 @ 引用节点，或 @光影库 等参考图库分类"
                      : "描述要生成的内容…输入 @ 引用节点，或 @光影库 等参考图库分类"}
                    value={node.prompt}
                    onChange={(e) => handlePromptInput("panel", node, e.target.value, e.target.selectionStart ?? e.target.value.length,
                      (v) => patchNode(node.id, { prompt: v }))}
                    onKeyDown={(e) => handleAtKeyDown(e, "panel", node, node.prompt,
                      (v) => patchNode(node.id, { prompt: v }), panelPromptRef)} />
                  {renderAtMenu("panel", node, node.prompt, (v) => patchNode(node.id, { prompt: v }), panelPromptRef)}
                  <button aria-label="放大编辑提示词" title="放大编辑提示词"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-[#d6d6dc] transition-transform hover:scale-110 hover:bg-white/[0.16]"
                    onClick={() => setPromptExpand({ nodeId: node.id, draft: node.prompt })}>
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <div role="separator" aria-label="拖拽调整提示词文本框高度" aria-orientation="horizontal"
                    aria-valuemin={96} aria-valuemax={560} aria-valuenow={Math.round(promptBoxEffH)} tabIndex={0}
                    title={promptBoxH == null
                      ? "文本框自动增高中：按住上下拖可定高并记住 · 双击恢复自动"
                      : "已定高并记住：按住上下拖调整 · 双击恢复自动增高"}
                    className="flex h-4 shrink-0 cursor-ns-resize touch-none items-center justify-center gap-1.5 rounded-full hover:bg-white/[0.06] focus:bg-white/[0.08]"
                    onPointerDown={(e) => {
                      e.preventDefault(); e.stopPropagation();
                      promptBoxDragRef.current = { y: e.clientY, h: promptBoxEffH };
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      const d = promptBoxDragRef.current;
                      if (!d) return;
                      e.preventDefault(); e.stopPropagation();
                      setPromptBoxH(Math.min(560, Math.max(96, Math.round(d.h + (e.clientY - d.y)))));
                    }}
                    onPointerUp={(e) => {
                      if (!promptBoxDragRef.current) return;
                      promptBoxDragRef.current = null;
                      e.stopPropagation();
                      setPromptBoxH((cur) => { persistPromptBoxH(cur); return cur; });
                    }}
                    onPointerCancel={() => {
                      if (!promptBoxDragRef.current) return;
                      promptBoxDragRef.current = null;
                      setPromptBoxH((cur) => { persistPromptBoxH(cur); return cur; });
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setPromptBoxH(null); persistPromptBoxH(null);
                      showToast("提示词文本框已恢复自动增高");
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                      e.preventDefault();
                      const step = (e.shiftKey ? 48 : 16) * (e.key === "ArrowDown" ? 1 : -1);
                      const next = Math.min(560, Math.max(96, Math.round(promptBoxEffH) + step));
                      setPromptBoxH(next); persistPromptBoxH(next);
                    }}>
                    <span aria-hidden="true" className="h-[3px] w-10 rounded-full bg-white/35" />
                    <span aria-hidden="true" className="text-[10px] leading-none text-[#8a8a94]">拖拽调高文本框{promptBoxH == null ? " · 自动增高" : ""}</span>
                  </div>
                </div>
                <p className={`mt-0.5 truncate text-right text-[11px] ${node.prompt.length > PROMPT_MAX ? "font-medium text-rose-300" : "text-[#8a8a94]"}`} role={node.prompt.length > PROMPT_MAX ? "alert" : undefined}>
                  总字数 {node.prompt.length} / {PROMPT_MAX} 字 · 约 {estTokens(node.prompt)} 词元（预估）{node.prompt.length > PROMPT_MAX ? ` · 超限 ${node.prompt.length - PROMPT_MAX} 字，生成会停止提醒，不会截断发送，删掉超出的部分再生成` : ""}
                </p>
                {/* 信息区（变化强度/本次参考/生效参数/重复警告/预估）限高内部滚动：
                    再长也只占这一小块，提示词输入区不被挤走，下方工具栏始终可见可点 */}
                <div data-panel-info-scroll style={{ maxHeight: infoScrollMaxH }}
                  className="overflow-y-auto overscroll-contain pr-0.5">
                {(node.type === "image" || node.type === "video") && (() => {
                  const variation = variationOf(node);
                  const seed = peekSeed(node.id);
                  const libMentionsPanel = parseLibMentions(node.prompt, refLibOf(doc));
                  const mentionedPanel = project.nodes.filter((n) => n.id !== node.id
                    && mentionedNodeIds(node.prompt, project.nodes).has(n.id)
                    && !refs.some((r) => r.id === n.id));
                  const fedNodes = [...refs, ...mentionedPanel];
                  let sentPreview = node.prompt;
                  for (const r of fedNodes) if (lockLevelOf(node, r.id) === "停用") sentPreview = sentPreview.split(`@${mentionTokenOf(r)}`).join("");
                  for (const m of libMentionsPanel) if (lockLevelOf(node, `reflib:${m.item.id}`) === "停用") {
                    sentPreview = sentPreview.split(`@${libItemToken(m.item)}`).join("");
                    if (!libMentionsPanel.some((x) => x.cat.id === m.cat.id && lockLevelOf(node, `reflib:${x.item.id}`) !== "停用")) {
                      sentPreview = sentPreview.split(`@${libCatToken(m.cat)}`).join("");
                    }
                  }
                  sentPreview = sentPreview.replace(/[ \t]{2,}/g, " ").trim();
                  const lockSummary = [
                    ...refs.map((r) => `「${r.title}」（连线喂入）锁${refLockOf(r)}·${lockLevelOf(node, r.id)}${lockLevelOf(node, r.id) === "停用" ? "（不发送）" : "（图片真文件发送）"}`),
                    ...mentionedPanel.map((r) => `「${r.title}」（@引用，未连线，生成时自动连线）锁${refLockOf(r)}·${lockLevelOf(node, r.id)}${lockLevelOf(node, r.id) === "停用" ? "（不发送）" : "（图片真文件发送）"}`),
                    ...libMentionsPanel.map((m) => `「${m.item.name}（参考图库·${m.cat.name}）」锁${m.cat.lock}·${lockLevelOf(node, `reflib:${m.item.id}`)}${lockLevelOf(node, `reflib:${m.item.id}`) === "停用" ? "（不发送）" : "（图片真文件发送）"}`),
                  ];
                  const refsInfoOpen = !!panelInfoOpen[`${node.id}:refs`];
                  const paramsInfoOpen = !!panelInfoOpen[`${node.id}:params`];
                  const durationInfoOpen = !!panelInfoOpen[`${node.id}:duration`];
                  const togglePanelInfo = (key: string) =>
                    setPanelInfoOpen((cur) => ({ ...cur, [`${node.id}:${key}`]: !cur[`${node.id}:${key}`] }));
                  const infoToggleBtn = "shrink-0 rounded-full bg-white/[0.09] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/[0.18]";
                  const fedLive = [
                    ...fedNodes.filter((r) => lockLevelOf(node, r.id) !== "停用").map((r) => r.title),
                    ...libMentionsPanel.filter((m) => lockLevelOf(node, `reflib:${m.item.id}`) !== "停用").map((m) => `${m.item.name}（参考图库）`),
                  ];
                  return (
                    <div className="mt-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="flex items-center gap-1.5" role="group" aria-label="变化强度">
                          <span className="text-[12px] font-medium text-white">变化强度</span>
                          {VARIATIONS.map((v) => (
                            <button key={v.name} aria-label={`变化强度 ${v.name}`} aria-pressed={variation === v.name} title={v.desc}
                              className={`rounded-full px-2.5 py-1 text-[12px] ${variation === v.name ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                              onClick={() => patchNode(node.id, { variation: v.name })}>{v.name}</button>
                          ))}
                        </span>
                        <span className="flex items-center gap-1.5 text-[12px] text-[#c9c9d1]">
                          随机种子 <span className="mono text-white">#{seed}</span>
                          <button aria-label="换一个随机种子" title="换种子 = 换一张新图的随机源；每次生成后也会自动换新"
                            className="flex items-center gap-1 rounded-full bg-white/[0.07] px-2 py-1 text-[11px] text-[#e8e8ec] hover:bg-white/12"
                            onClick={() => { rollSeed(node.id); showToast("已换新种子，下次生成是全新采样"); }}>
                            <RotateCcw className="h-3 w-3" />换种子
                          </button>
                        </span>
                        <button aria-label="生成前预览开关" aria-expanded={previewOpenId === node.id}
                          className={`rounded-full px-2.5 py-1 text-[12px] ${previewOpenId === node.id ? "bg-cyan-300 font-medium text-[#0b2b33]" : "bg-white/[0.07] text-[#e8e8ec] hover:bg-white/12"}`}
                          onClick={() => setPreviewOpenId(previewOpenId === node.id ? null : node.id)}>
                          生成前预览
                        </button>
                        {(node.refUrl || node.videoUrl) && (
                          <button aria-label="清除当前成品图" title="只清当前卡面，版本历史里的旧版都还在，可随时恢复"
                            className="rounded-full bg-rose-400/[0.12] px-2.5 py-1 text-[12px] text-rose-200 hover:bg-rose-400/25"
                            onClick={() => {
                              recordHistory();
                              patchNode(node.id, node.type === "video" ? { videoUrl: "", status: "待生成" } : { refUrl: "", status: "待生成" });
                              showToast("当前图已清除，旧版都在「版本历史」里，点恢复就能找回");
                            }}>
                            清除当前图
                          </button>
                        )}
                      </div>
                      <div className={`mt-2 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11.5px] leading-4 ${fedLive.length ? "bg-cyan-300/[0.08] text-cyan-100" : "bg-emerald-300/[0.08] text-emerald-100"}`}
                        role="status" aria-label="本次生成参考清单">
                        <span className={`min-w-0 flex-1 ${refsInfoOpen ? "max-h-[72px] overflow-y-auto pr-1" : "truncate"}`}>
                          {fedLive.length
                            ? <>本次参考 {fedLive.length} 个：{fedLive.join("、")}（连线/@/参考图库真喂，清单外的一律不参考）</>
                            : <>本次参考：无。这个节点没连线、没 @任何东西，生成只按你的提示词，不参考其他节点、角色资产和以前的成品。</>}
                        </span>
                        <button className={infoToggleBtn} aria-label={refsInfoOpen ? "收起本次参考详情" : "展开本次参考详情"}
                          aria-expanded={refsInfoOpen} onClick={() => togglePanelInfo("refs")}>{refsInfoOpen ? "收起" : "展开"}</button>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-amber-300/[0.07] px-2.5 py-1.5 text-[11.5px] leading-4 text-amber-100"
                        role="status" aria-label="本次生效参数">
                        <span className={`min-w-0 flex-1 ${paramsInfoOpen ? "max-h-[72px] overflow-y-auto pr-1" : "truncate"}`}>{effectiveParamsText(node)}</span>
                        <button className={infoToggleBtn} aria-label={paramsInfoOpen ? "收起本次生效参数详情" : "展开本次生效参数详情"}
                          aria-expanded={paramsInfoOpen} onClick={() => togglePanelInfo("params")}>{paramsInfoOpen ? "收起" : "展开"}</button>
                      </div>
                      {node.type === "video" && (() => {
                        const pSec = promptTimelineSec(node.prompt);
                        const eff = effectiveDuration(node);
                        const plan = videoPlan(eff);
                        const manualMismatch = !!node.durationManual && pSec !== null && Math.abs(pSec - plan.sec) > 0.5;
                        const segText = plan.segments.length > 1
                          ? `单段真实上限 ${VIDEO_SEGMENT_MAX_SEC} 秒，自动分 ${plan.segments.length} 段（${plan.segments.map(fmtSec).join("+")} 秒）逐段生成、后段承接前段尾帧、拼接成一条 ${fmtSec(plan.sec)} 秒，不压缩不截断动作`
                          : `单段生成 ${fmtSec(plan.sec)} 秒`;
                        return (
                          <div role={manualMismatch ? "alert" : "status"} aria-label="视频时长提示"
                            className={`mt-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] leading-4 ${manualMismatch ? "max-h-[96px] overflow-y-auto bg-rose-400/[0.12] text-rose-100" : "flex items-center gap-2 bg-cyan-300/[0.08] text-cyan-100"}`}>
                            {manualMismatch && pSec !== null ? (
                              <>
                                <p>⚠ 时长不匹配：提示词时间轴约 {fmtSec(pSec)} 秒，你手动选了 {fmtSec(plan.sec)} 秒。直接生成会{pSec > plan.sec
                                  ? `把动作压缩赶完，结尾 ${fmtSec(plan.sec)}–${fmtSec(pSec)} 秒部分可能被截断`
                                  : "把动作拉长补演，节奏变拖"}。</p>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  <button className="rounded-full bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#111113] hover:bg-white/85"
                                    aria-label={`恢复按提示词时长${fmtSec(pSec)}秒`}
                                    onClick={() => { patchNode(node.id, { duration: `${fmtSec(pSec)}s`, durationManual: false }); showToast(`已恢复按提示词时长 ${fmtSec(pSec)} 秒生成`); }}>
                                    恢复按提示词 {fmtSec(pSec)} 秒
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <p className={`min-w-0 flex-1 ${durationInfoOpen ? "max-h-[72px] overflow-y-auto pr-1" : "truncate"}`}>{pSec !== null
                                  ? `已按提示词识别时长：${fmtSec(pSec)} 秒，就生成 ${fmtSec(pSec)} 秒，不设最高时长。${segText}。时长可手动改（改后以手动为准）。预估消耗已按总时长 ${fmtSec(plan.sec)} 秒计算。`
                                  : `提示词里没写时间轴/总时长，请在下面选时长（不设最高时长）。${segText}。预估消耗已按总时长 ${fmtSec(plan.sec)} 秒计算。`}</p>
                                <button className={infoToggleBtn} aria-label={durationInfoOpen ? "收起视频时长详情" : "展开视频时长详情"}
                                  aria-expanded={durationInfoOpen} onClick={() => togglePanelInfo("duration")}>{durationInfoOpen ? "收起" : "展开"}</button>
                              </>
                            )}
                          </div>
                        );
                      })()}
                      {(() => {
                        const ev = mostSimilarJob(sentPreview, jobsQuery.data?.jobs ?? [], {
                          kind: node.type === "video" ? "video" : "image", currentNodeId: node.id,
                          titleOf: (id) => project.nodes.find((n) => n.id === id)?.title,
                        });
                        return ev ? (
                          <SimilarityEvidence ev={ev} panel thisSeed={seed}
                            thisRefsLabel={fedLive.length ? fedLive.join("、") : "无参考图，只按提示词生成"} />
                        ) : null;
                      })()}
                      {previewOpenId === node.id && (
                        <div className="mt-2 max-h-40 overflow-y-auto rounded-xl bg-black/30 p-2.5 text-[12px] leading-5 text-[#d6d6dc]" aria-label="生成前预览内容">
                          <p className="font-medium text-white">这次点生成，实际发给模型的是这些：</p>
                          <p className="mt-1 whitespace-pre-wrap break-words"><span className="text-[#8a8a94]">提示词全文：</span>{sentPreview || "（空——先写一句或用提示词助手扩写）"}</p>
                          <p className="mt-1 whitespace-pre-wrap break-words"><span className="text-[#8a8a94]">负面词：</span>{node.negative || "（无）"}</p>
                          <p className="mt-1"><span className="text-[#8a8a94]">参考清单：</span>{lockSummary.length ? lockSummary.join("；") : "无参考图、无文字参考、无项目上下文，只按提示词生成"}</p>
                          <p className="mt-1"><span className="text-[#8a8a94]">变化强度：</span>{variation}（{VARIATIONS.find((v) => v.name === variation)?.desc}）
                            <span className="text-[#8a8a94]"> · 随机种子：</span><span className="mono">#{seed}</span>
                            <span className="text-[#8a8a94]"> · 画幅：</span>{node.ratio} · {node.resolution}{node.type === "video" ? ` · 时长 ${fmtSec(videoPlan(effectiveDuration(node)).sec)}s${node.durationManual ? "（手动）" : promptTimelineSec(node.prompt) !== null ? "（按提示词识别）" : ""}${videoPlan(effectiveDuration(node)).segments.length > 1 ? `（单段上限 ${VIDEO_SEGMENT_MAX_SEC}s，自动分 ${videoPlan(effectiveDuration(node)).segments.length} 段 ${videoPlan(effectiveDuration(node)).segments.map(fmtSec).join("+")}s 拼接）` : ""}` : ""}</p>
                          <p className="mt-1"><span className="text-[#8a8a94]">生效参数清单：</span>{effectiveParamsText(node)}</p>
                          <p className="mt-1 text-[11px] text-[#8a8a94]">每次重新生成自动换新种子真换一张；种子和提示词记进版本历史，生成完能对账。生成数量选 {node.count ?? "1个"} 就真生成 {Math.min(4, Math.max(1, parseInt(node.count ?? "1") || 1))} 张（每张种子不同、独立任务），全部回填版本历史，一张失败会明说哪张失败、其他张保留。</p>
                        </div>
                      )}
                    </div>
                  );
                })()}
                {previewOpenId !== node.id && (() => { const est = genEstimate(node); return (
                  <div className="mt-1.5 flex max-h-[34px] flex-wrap items-center gap-x-2 gap-y-0.5 overflow-y-auto rounded-xl bg-white/[0.04] px-2.5 py-1.5 text-[11px] leading-4 text-[#c9c9d1]" role="status" aria-label="本次生成预估消耗">
                    <span className="font-medium text-white">预估消耗</span>
                    <span>{est.label}</span>
                    <span>提示词约 {est.tokens} 词元（预估）</span>
                    <span className={`rounded-full px-1.5 py-px font-medium ${est.level === "高" ? "bg-rose-400/20 text-rose-200" : est.level === "中" ? "bg-amber-300/20 text-amber-100" : "bg-emerald-400/20 text-emerald-100"}`}>Muse 用量等级：{est.level}</span>
                    <span className="text-[#8a8a94]">不消耗 LibTV/即梦积分，消耗 Muse 额度，实际以生成后为准</span>
                  </div>
                ); })()}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:pb-1">
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111113]" title="唯一生成引擎">
                    <Sparkles className="h-3.5 w-3.5" />Muse
                  </span>
                  <select aria-label="提示词目标标注" title="提示词目标（可选标注，不链接外部模型）"
                    className="h-8 max-w-[104px] rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                    value={TARGET_MODELS.includes(node.model) ? node.model : ENGINE}
                    onChange={(e) => patchNode(node.id, { model: e.target.value })}>
                    {TARGET_MODELS.map((m) => (
                      <option key={m} value={m} className="bg-[#1c1c20]">{m === ENGINE ? "目标：Muse" : `目标：${m}`}</option>
                    ))}
                  </select>
                  <select aria-label="参考模式" className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                    value={node.refMode ?? "全能参考"} onChange={(e) => patchNode(node.id, { refMode: e.target.value })}>
                    {REF_MODES.map((m) => <option key={m} className="bg-[#1c1c20]">{m}</option>)}
                  </select>
                  <select aria-label="比例" className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                    value={node.ratio} onChange={(e) => patchNode(node.id, { ratio: e.target.value })}>
                    {RATIOS.map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                  </select>
                  <select aria-label="分辨率" className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                    value={["720P", "1080P", "2K", "4K"].find((r) => r.toLowerCase() === node.resolution.toLowerCase()) ?? "720P"}
                    onChange={(e) => patchNode(node.id, { resolution: e.target.value })}>
                    {["720P", "1080P", "2K", "4K"].map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                  </select>
                  {node.type === "video" ? (
                    <span className="flex h-8 items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 text-[12px] text-[#d6d6dc]"
                      title={`时长自动按提示词时间轴识别，不设最高时长；单段真实上限 ${VIDEO_SEGMENT_MAX_SEC} 秒，超过自动分段衔接拼接。手动输入任意秒数后以手动为准`}>
                      时长
                      <input key={effectiveDuration(node)} aria-label="时长秒数" type="number" min={1} step={1} list="video-duration-options"
                        className="h-7 w-14 rounded-full bg-transparent px-1 text-center text-[12px] text-[#d6d6dc]"
                        defaultValue={fmtSec(videoPlan(effectiveDuration(node)).sec)}
                        onBlur={(e) => { const v = parseFloat(e.target.value); if (v > 0) patchNode(node.id, { duration: `${fmtSec(v)}s`, durationManual: true }); }}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
                      <datalist id="video-duration-options">
                        {VIDEO_DURATIONS.map((r) => <option key={r} value={parseFloat(r)} label={r} />)}
                      </datalist>
                      <span className="text-[#8a8a94]">秒 · {node.durationManual ? "手动" : promptTimelineSec(node.prompt) !== null ? "按提示词" : "请选择"}</span>
                    </span>
                  ) : (
                    <select aria-label="时长" className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                      value={VIDEO_DURATIONS.includes(node.duration) ? node.duration : "15s"}
                      onChange={(e) => patchNode(node.id, { duration: e.target.value })}>
                      {VIDEO_DURATIONS.map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                    </select>
                  )}
                  <select aria-label="生成数量" title="一次生成几张：选 2个 就真生成 2 张不同种子，全部回填版本历史可切换"
                    className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                    value={node.count ?? "1个"} onChange={(e) => patchNode(node.id, { count: e.target.value })}>
                    {["1个", "2个", "4个"].map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                  </select>
                  <button aria-label={node.sound === false ? "开启声音" : "关闭声音"} aria-pressed={node.sound !== false}
                    title={node.sound === false ? "声音已关" : "声音已开"}
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${node.sound === false ? "bg-white/[0.06] text-[#8a8a94]" : "bg-white/[0.12] text-white"}`}
                    onClick={() => patchNode(node.id, { sound: node.sound === false })}>
                    {node.sound === false ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button className={`flex h-8 items-center gap-1 rounded-full bg-amber-300 px-3 text-[12px] font-medium text-[#231a05] hover:bg-amber-200 ${assistant?.nodeId === node.id ? "ring-2 ring-white/85" : assistant ? "ring-1 ring-amber-100/70" : ""}`}
                    aria-label="提示词助手" aria-pressed={!!assistant && assistant.nodeId === node.id && !assistantWin.min}
                    title={assistant?.nodeId === node.id
                      ? (assistantWin.min ? "助手已收起，点此找回，文字/选图/结果都保留" : "助手已打开，点画布别处也不会关，内容保留")
                      : assistant
                        ? "助手还有未用完的内容，点此切到本节点，内容保留不清空"
                        : "写一句大白话，也可以选图片让Muse真看图，结合文本按五官/皮肤/光影/构图细拆扩成专业提示词（消耗：低）"}
                    onClick={() => openAssistant(node)}>
                    <Wand2 className="h-3.5 w-3.5" />提示词助手{assistant?.nodeId === node.id ? (assistantWin.min ? "·点此找回" : "·已打开") : assistant ? "·有内容" : ""}
                  </button>
                  <button className="flex h-8 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="版本历史" title="每次生成的图+提示词+种子都在这里，可恢复、可对比，不用删了重来"
                    onClick={() => setToolModal({ kind: "history", nodeId: node.id })}>
                    <History className="h-3.5 w-3.5" />版本历史{(node.history?.length ?? 0) > 0 ? ` ${node.history!.length}` : ""}
                  </button>
                  <button className="flex h-8 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-[12px] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="编辑节点" onClick={() => openNodePanel()}>
                    <PenLine className="h-3.5 w-3.5" />编辑
                  </button>
                  <button className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-[#e8e8ec] hover:bg-white/10"
                    aria-label="生成设置" title="生成设置（镜头/负面词/首尾帧）" onClick={() => openNodePanel()}>
                    <Settings2 className="h-4 w-4" />
                  </button>
                  <button className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-medium text-[#111113] shadow-[0_0_0_4px_rgba(23,23,26,0.9)] transition-transform hover:scale-[1.03] disabled:opacity-60 max-md:sticky max-md:right-0"
                    aria-label={`Muse生成 ${node.title}`} disabled={generating}
                    onClick={() => generateMain(node)}>
                    {generating
                      ? <><LoaderCircle className="h-4 w-4 animate-spin" />{nodeJob?.status === "queued" ? "排队中…" : "生成中…"}</>
                      : <><Sparkles className="h-4 w-4" />{(node.videoUrl || (node.type === "image" && node.refUrl)) ? "重新生成" : "Muse生成"}</>}
                  </button>
                </div>
                </div>
              </div>
              {/* 拖拽边框：四边 + 四角，渲染在内容之后、z-50 最高层，热区≥16px 跨在边框上，悬停高亮+双向箭头 */}
              {panelHandle("n", "拖拽调整生成面板上边缘（调高）", "-top-2 left-4 right-4 h-4 cursor-ns-resize")}
              {panelHandle("s", "拖拽调整生成面板下边缘（调高）", "-bottom-2 left-4 right-4 h-4 cursor-ns-resize")}
              {panelHandle("w", "拖拽调整生成面板左边缘（调宽）", "-left-2 bottom-4 top-4 w-4 cursor-ew-resize")}
              {panelHandle("e", "拖拽调整生成面板右边缘（调宽）", "-right-2 bottom-4 top-4 w-4 cursor-ew-resize")}
              {panelHandle("nw", "拖拽调整生成面板左上角", "-left-2 -top-2 h-6 w-6 cursor-nwse-resize")}
              {panelHandle("ne", "拖拽调整生成面板右上角", "-right-2 -top-2 h-6 w-6 cursor-nesw-resize")}
              {panelHandle("sw", "拖拽调整生成面板左下角", "-bottom-2 -left-2 h-6 w-6 cursor-nesw-resize")}
              {panelHandle("se", "拖拽调整生成面板右下角", "-bottom-2 -right-2 h-7 w-7 cursor-nwse-resize")}
              <span className="pointer-events-none absolute bottom-1 right-1 z-50 grid grid-cols-2 gap-[3px] opacity-80" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <span key={i} className="h-1 w-1 rounded-full bg-cyan-200/90" />)}
              </span>
            </div>

            {presetOpen === "风格" && (
              <StyleModal current={node.presets?.["风格"]}
                myNames={doc.myPresets?.["风格"] ?? []}
                favNames={doc.favStyles ?? []}
                recentNames={doc.recentStyles ?? []}
                refThumb={refs.find((r) => r.refUrl)?.refUrl || node.refUrl || undefined}
                refLabel={refs.find((r) => r.refUrl)?.title || (node.refUrl ? node.title : undefined)}
                onClose={() => setPresetOpen(null)}
                onConfirm={(item) => applyGenPreset(node, "风格", item)}
                onClear={() => clearGenPreset(node, "风格")}
                onToggleFav={(name) => {
                  const fav = (doc.favStyles ?? []).includes(name);
                  updateDoc((d) => ({
                    ...d,
                    favStyles: fav ? (d.favStyles ?? []).filter((x) => x !== name) : Array.from(new Set([...(d.favStyles ?? []), name])),
                  }));
                  showToast(fav ? `已取消收藏风格：${name}` : `已收藏到我的风格：${name}`);
                }} />
            )}
            {presetOpen === "配色" && (
              <PaletteModal current={node.presets?.["配色"]}
                savedNames={doc.myPresets?.["配色"] ?? []}
                custom={doc.myPalettes ?? []}
                onClose={() => setPresetOpen(null)}
                onConfirm={(item) => applyGenPreset(node, "配色", item)}
                onClear={() => clearGenPreset(node, "配色")}
                onToggleSave={(name) => {
                  const saved = (doc.myPresets?.["配色"] ?? []).includes(name);
                  updateDoc((d) => ({
                    ...d,
                    myPresets: { ...(d.myPresets ?? {}), "配色": saved
                      ? (d.myPresets?.["配色"] ?? []).filter((x) => x !== name)
                      : Array.from(new Set([...(d.myPresets?.["配色"] ?? []), name])) },
                  }));
                  showToast(saved ? `已取消收藏配色：${name}` : `已收藏到我的配色：${name}`);
                }}
                onCreate={(name, colors) => {
                  updateDoc((d) => ({ ...d, myPalettes: [...(d.myPalettes ?? []), { name, colors }] }));
                  showToast(`配色「${name}」已保存到我的配色`);
                }}
                onDeleteCustom={(name) => {
                  updateDoc((d) => ({ ...d, myPalettes: (d.myPalettes ?? []).filter((c) => c.name !== name) }));
                  showToast(`已删除我的配色：${name}`);
                }} />
            )}
            {(presetOpen === "构图" || presetOpen === "节奏") && (
              <GridPresetModal group={presetOpen} current={node.presets?.[presetOpen]}
                myNames={doc.myPresets?.[presetOpen] ?? []}
                onClose={() => setPresetOpen(null)}
                onConfirm={(item) => applyGenPreset(node, presetOpen, item)}
                onClear={() => clearGenPreset(node, presetOpen)}
                onSaveMine={(name) => {
                  updateDoc((d) => ({
                    ...d,
                    myPresets: { ...(d.myPresets ?? {}), [presetOpen]: Array.from(new Set([...(d.myPresets?.[presetOpen] ?? []), name])) },
                  }));
                  showToast(`已保存为我的${presetOpen}`);
                }}
                onDeleteMine={(name) => updateDoc((d) => ({
                  ...d,
                  myPresets: { ...(d.myPresets ?? {}), [presetOpen]: (d.myPresets?.[presetOpen] ?? []).filter((x) => x !== name) },
                }))} />
            )}
            {presetOpen === "相机" && (
              <CameraModal ratio={node.ratio}
                previewImg={node.refUrl || refs.find((r) => r.refUrl)?.refUrl || undefined}
                previewLabel={node.refUrl ? node.title : refs.find((r) => r.refUrl)?.title}
                initial={{
                  body: node.presets?.["相机"] ? node.camBody ?? "Auto" : "Auto",
                  lens: node.presets?.["相机"] ? node.lens ?? "Auto" : "Auto",
                  focal: node.presets?.["相机"] ? (["14mm", "21mm", "28mm", "35mm", "50mm", "85mm", "125mm"].find((f) => node.presets?.["相机"]?.includes(f)) ?? "Auto") : "Auto",
                  aperture: node.presets?.["相机"] ? (["f1.4", "f4", "f11"].find((f) => node.presets?.["相机"]?.includes(f)) ?? "Auto") : "Auto",
                }}
                onClose={() => setPresetOpen(null)}
                hasCurrent={!!node.presets?.["相机"]}
                onClear={() => clearCameraPreset(node)}
                onConfirm={(sel) => applyCameraPreset(node, sel)} />
            )}
          </>
        );
      })()}

      {/* 下游快速添加菜单 */}
      {downstream && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setDownstream(null)} />
          <div className={`${glass} fixed z-50 w-[190px] rounded-3xl p-1.5`}
            style={{ left: Math.min(downstream.x + 8, window.innerWidth - 204), top: Math.min(downstream.y - 20, window.innerHeight - 300) }}>
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-[#9c9ca6]">添加下游节点（自动连线）</p>
            {(() => {
              const src = project.nodes.find((n) => n.id === downstream.nodeId);
              if (!src || !["image", "video", "character", "scene", "item", "style"].includes(src.type)) return null;
              return (
                <button aria-label="添加下游多角度节点"
                  className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]"
                  onClick={() => { setDownstream(null); setToolModal({ kind: "multi-angle", nodeId: src.id }); }}>
                  <Camera className="h-4 w-4" style={{ color: TYPE_META.image.color }} />多角度
                  <span className="min-w-0 flex-1 truncate text-[11px] text-[#8a8a94]">首帧图换机位生成</span>
                </button>
              );
            })()}
            {(["video", "image", "audio", "subtitle", "director", "edit", "export"] as NodeType[]).map((t) => {
              const Icon = TYPE_ICONS[t];
              return (
                <button key={t} aria-label={`添加下游${TYPE_META[t].label}节点`}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]"
                  onClick={() => addDownstream(downstream.nodeId, t)}>
                  <Icon className="h-4 w-4" style={{ color: TYPE_META[t].color }} />{TYPE_META[t].label}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* 灯箱：成品放大看（图片缩放拖拽 / 视频全屏播放） */}
      {fullscreenId && (() => {
        const n = project.nodes.find((x) => x.id === fullscreenId);
        if (!n) return null;
        return <Lightbox key={n.id} node={n} jobs={jobsQuery.data?.jobs ?? []} nodes={project.nodes}
          onClose={() => setFullscreenId(null)}
          onReuse={(d) => reuseGenText(d, n.title)} />;
      })()}

      {/* 提示词放大编辑弹窗 */}
      {promptExpand && (() => {
        const node = project.nodes.find((x) => x.id === promptExpand.nodeId);
        if (!node) return null;
        const refs = upstreamRefs(node.id);
        const est = genEstimate({ ...node, prompt: promptExpand.draft });
        const draft = promptExpand.draft;
        const setDraft = (v: string) => setPromptExpand({ nodeId: node.id, draft: v });
        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
            role="dialog" aria-label={`放大编辑提示词 ${node.title}`} onClick={() => { setAtMenu(null); setPromptExpand(null); }}>
            <div className={`${glass} flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-[24px] p-4 sm:p-5`}
              onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-white">编辑提示词 · {node.title}</span>
                <span className={`mono shrink-0 text-[12px] ${draft.length > PROMPT_MAX ? "font-medium text-rose-300" : "text-[#9c9ca6]"}`} role={draft.length > PROMPT_MAX ? "alert" : undefined}>{draft.length} / {PROMPT_MAX} 字 · 约 {estTokens(draft)} 词元（预估）{draft.length > PROMPT_MAX ? ` · 超限 ${draft.length - PROMPT_MAX} 字，不会截断，删掉超出的部分才能生成` : ""}</span>
                <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#d6d6dc] hover:bg-white/[0.16]"
                  aria-label="关闭提示词编辑" onClick={() => setPromptExpand(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                {Object.keys(GEN_PRESETS).map((group) => (
                  <span key={group} className={`flex items-center gap-1 rounded-full py-1 pl-2 ${node.presets?.[group] ? "bg-cyan-300/15 pr-1 text-cyan-100" : "bg-white/[0.05] pr-2 text-[#8a8a94]"}`}>
                    {group}：{node.presets?.[group] ?? "未选"}
                    {node.presets?.[group] && (
                      <button aria-label={`清除${group} ${node.presets[group]}`} title={`清除${group}`}
                        className="flex h-4 w-4 items-center justify-center rounded-full bg-white/[0.14] text-cyan-50 hover:bg-rose-400/40"
                        onClick={() => { clearGenPreset(node, group, false); setDraft(stripPromptSegment(draft, group)); }}>
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                ))}
                <span className={`flex items-center gap-1 rounded-full py-1 pl-2 ${hasMovement(node) ? "bg-cyan-300/15 pr-1 text-cyan-100" : "bg-white/[0.05] pr-2 text-[#8a8a94]"}`}>
                  运镜：{hasMovement(node) ? node.movement : "未选"}
                  {hasMovement(node) && (
                    <button aria-label={`清除运镜 ${node.movement}`} title="清除运镜"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-white/[0.14] text-cyan-50 hover:bg-rose-400/40"
                      onClick={() => { const old = node.movement; clearMovement(node); setDraft(stripMovementWords(draft, old)); }}>
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </span>
                <span className={`flex items-center gap-1 rounded-full py-1 pl-2 ${effectNamesOf(node).length ? "bg-cyan-300/15 pr-1 text-cyan-100" : "bg-white/[0.05] pr-2 text-[#8a8a94]"}`}>
                  特效：{effectNamesOf(node).length ? effectNamesOf(node).join("、") : "未选"}
                  {effectNamesOf(node).length > 0 && (
                    <button aria-label="清除全部特效" title="清除全部特效"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-white/[0.14] text-cyan-50 hover:bg-rose-400/40"
                      onClick={() => { clearEffects(node); setDraft(stripPromptSegment(draft, "特效")); }}>
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </span>
                <span className="text-[#8a8a94]">在生成面板上方按钮里选择，自动写进提示词；胶囊 × 可摘掉</span>
              </div>

              {refs.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#9c9ca6]">插入参考引用：</span>
                  {refs.map((r, i) => (
                    <button key={r.id} aria-label={`插入引用 ${r.title}`}
                      className="flex items-center gap-1 rounded-full bg-cyan-300/15 px-2.5 py-1 text-[12px] text-cyan-100 hover:bg-cyan-300/25"
                      onClick={() => setDraft(draft.trim() ? `${draft.trim()} @${mentionToken(r)} ` : `@${mentionToken(r)} `)}>
                      <AtSign className="h-3 w-3" />{r.title} · 参考图{i + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative mt-3 flex min-h-0 flex-1 flex-col">
                <textarea {...FIELDS.generateNode.node.prompt} aria-label="放大编辑生成提示词" onPaste={(e) => guardPromptPaste(e, draft, "提示词", showToast)} autoFocus ref={expandPromptRef}
                  className="min-h-[46dvh] w-full flex-1 resize-y rounded-2xl border border-white/10 bg-black/30 px-3.5 py-3 text-[15px] leading-7 text-white placeholder:text-[#6f6f79]"
                  placeholder="描述这个镜头：主体动作、景别运镜、光影氛围…输入 @ 弹出引用菜单，点选已连线节点"
                  value={draft}
                  onChange={(e) => handlePromptInput("expand", node, e.target.value, e.target.selectionStart ?? e.target.value.length, setDraft)}
                  onKeyDown={(e) => handleAtKeyDown(e, "expand", node, draft, setDraft, expandPromptRef)} />
                {renderAtMenu("expand", node, draft, setDraft, expandPromptRef)}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-4 text-[#c9c9d1]">
                <span className="font-medium text-white">预估消耗</span>
                <span>{est.label}</span>
                <span>提示词约 {est.tokens} 词元（预估）</span>
                <span className={`rounded-full px-1.5 py-px font-medium ${est.level === "高" ? "bg-rose-400/20 text-rose-200" : est.level === "中" ? "bg-amber-300/20 text-amber-100" : "bg-emerald-400/20 text-emerald-100"}`}>Muse 用量等级：{est.level}</span>
                <span className="text-[#8a8a94]">不消耗 LibTV/即梦积分，消耗 Muse 额度，实际以生成后为准</span>
              </div>

              <div className="mt-3.5 flex items-center justify-end gap-2">
                <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec] hover:bg-white/[0.14]"
                  aria-label="取消编辑提示词" onClick={() => setPromptExpand(null)}>取消</button>
                <button className="rounded-full bg-white px-5 py-2 text-[13px] font-medium text-[#111113] transition-transform hover:scale-[1.03]"
                  aria-label="确定写回提示词"
                  onClick={() => { syncMentionRemoval(node, node.prompt, draft); patchNode(node.id, { prompt: draft }); setAtMenu(null); setPromptExpand(null); showToast("提示词已写回节点"); }}>
                  确定
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 添加节点菜单：文本/脚本/图片/视频/导演台/剪辑器/音频… */}
      {nodeMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setNodeMenu(null)} onContextMenu={(e) => { e.preventDefault(); setNodeMenu(null); }} />
          <div className={`${glass} fixed z-50 w-[238px] rounded-3xl p-1.5`}
            style={{ left: Math.min(nodeMenu.x, window.innerWidth - 252), top: Math.min(nodeMenu.y, Math.max(56, window.innerHeight - 470)) }}>
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-[#9c9ca6]">添加节点</p>
            <div className="max-h-[400px] overflow-y-auto">
              {ADD_NODE_MENU.map((item) => {
                const t = item.type as NodeType;
                const Icon = TYPE_ICONS[t];
                return (
                  <button key={item.key} aria-label={`添加${item.label}节点`}
                    className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]"
                    onClick={() => {
                      const n = addNode(t, { x: nodeMenu.wx, y: nodeMenu.wy }, {
                        title: item.label === "导演台" ? "导演台" : item.label === "剪辑器" ? "剪辑器" : TYPE_META[t].label,
                        content: item.key === "director" ? "导演台：场景布局、角色站位、机位调度。双击进入导演台。" : item.key === "editor" ? "剪辑器：时间线片段、裁剪、转场、字幕、音频与导出。双击进入剪辑器。" : "",
                      });
                      setNodeMenu(null);
                      if (item.key === "director") setView("director");
                      if (item.key === "editor") setView("editor");
                      void n;
                    }}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06]">
                      <Icon className="h-4 w-4" style={{ color: TYPE_META[t].color }} />
                    </span>
                    <span className="min-w-0 flex-1">{item.label}<span className="block truncate text-[11px] text-[#8a8a94]">{item.desc}</span></span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 右键菜单：空白 / 节点全菜单 */}
      {ctxMenu && (() => {
        const node = ctxMenu.nodeId ? project.nodes.find((n) => n.id === ctxMenu.nodeId) : null;
        const itemCls = "block w-full rounded-xl px-2.5 py-2 text-left text-[13px] text-[#e8e8ec] hover:bg-white/[0.08]";
        return (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setCtxMenu(null)} onContextMenu={(e) => { e.preventDefault(); setCtxMenu(null); }} />
            <div className={`${glass} fixed z-50 max-h-[76dvh] w-[228px] overflow-y-auto rounded-3xl p-1.5`}
              style={{ left: Math.min(ctxMenu.x, window.innerWidth - 242), top: Math.min(ctxMenu.y, Math.max(56, window.innerHeight - 520)) }}>
              {ctxMenu.kind === "blank" ? (<>
                <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-[#9c9ca6]">画布菜单</p>
                <button className={itemCls} aria-label="右键添加节点" onClick={() => { setNodeMenu({ x: ctxMenu.x, y: ctxMenu.y, wx: ctxMenu.wx, wy: ctxMenu.wy }); setCtxMenu(null); }}>添加节点…</button>
                <button className={itemCls} aria-label="右键粘贴节点" disabled={!clipboardRef.current.length}
                  onClick={() => {
                    recordHistory();
                    const taken = takenKeysOf(project.nodes);
                    const copies = clipboardRef.current.map((n) => ({ ...n, id: uid(), x: ctxMenu.wx, y: ctxMenu.wy, title: claimTitle(`${n.title} 副本`, taken) }));
                    updateProject((p) => ({ ...p, nodes: [...p.nodes, ...copies] }));
                    setSel(copies.map((c) => c.id)); setCtxMenu(null); showToast("已粘贴节点");
                  }}>粘贴节点{clipboardRef.current.length ? `（${clipboardRef.current.length}）` : ""}</button>
                <button className={itemCls} aria-label="右键整理画布" onClick={() => { setCtxMenu(null); organizeCanvas(); }}>整理画布</button>
                <button className={itemCls} aria-label="右键适应全图" onClick={() => { setCtxMenu(null); fitView(); }}>适应全图</button>
                <button className={itemCls} aria-label="右键全选" onClick={() => { setSel(project.nodes.map((n) => n.id)); setCtxMenu(null); }}>全选节点</button>
                <button className={itemCls} aria-label="右键连线显示开关" onClick={() => { const next = !project.hideEdges; updateProject((p) => ({ ...p, hideEdges: next })); setCtxMenu(null); showToast(next ? "连线已隐藏：点底部「连线：已隐藏」可恢复" : `连线已显示（共 ${project.edges.length} 条）`); }}>{project.hideEdges ? "显示连线（当前已隐藏）" : "隐藏连线（当前显示中）"}</button>
                <button className={itemCls} aria-label="右键网格吸附" onClick={() => { updateProject((p) => ({ ...p, snap: !p.snap })); setCtxMenu(null); }}>网格吸附{project.snap ? "（开）" : "（关）"}</button>
                <button className={itemCls} aria-label="右键打开创作Agent" onClick={() => { setCtxMenu(null); setAgentOpen(true); }}>创作 Agent</button>
              </>) : node ? (<>
                <p className="truncate px-2.5 pb-1 pt-1.5 text-[11px] text-[#9c9ca6]">{node.title} · {TYPE_META[node.type].label}</p>
                <button className={itemCls} aria-label="右键Muse生成" onClick={() => { setCtxMenu(null); generateMain(node); }}>Muse生成</button>
                <button className={itemCls} aria-label="右键放大预览" onClick={() => { setCtxMenu(null); setFullscreenId(node.id); }}>放大预览</button>
                {(node.type === "image" || node.type === "video") && (<>
                  <button className={itemCls} aria-label={compareIds.includes(node.id) ? "右键移出对比" : "右键加入对比"}
                    onClick={() => { setCtxMenu(null); toggleCompare(node); }}>{compareIds.includes(node.id) ? "移出对比" : "加入对比"}</button>
                  <button className={itemCls} aria-label="右键多角度编辑器"
                    onClick={() => { setCtxMenu(null); setToolModal({ kind: "multi-angle", nodeId: node.id }); }}>多角度编辑器</button>
                </>)}
                <button className={itemCls} aria-label="右键重命名" onClick={() => { setCtxMenu(null); setRenameId(node.id); }}>重命名</button>
                <button className={itemCls} aria-label="右键复制节点" onClick={() => { setCtxMenu(null); duplicateNodes([node.id]); }}>复制副本</button>
                <button className={itemCls} aria-label="右键复制提示词" onClick={async () => { setCtxMenu(null); showToast(await copyText(node.prompt || node.content) ? "提示词已复制" : "复制失败"); }}>复制提示词</button>
                <button className={itemCls} aria-label="右键替换素材" onClick={() => { setCtxMenu(null); replaceTargetRef.current = node.id; replaceInputRef.current?.click(); }}>替换素材</button>
                <button className={itemCls} aria-label="右键节点历史" onClick={() => { setCtxMenu(null); setToolModal({ kind: "history", nodeId: node.id }); }}>节点历史</button>
                {(node.type === "image" || node.type === "video") && (
                  <button className={itemCls} aria-label="右键看生成文本" onClick={() => { setCtxMenu(null); setToolModal({ kind: "history", nodeId: node.id }); }}>看生成文本（版本历史里）</button>
                )}
                <button className={itemCls} aria-label="右键收藏节点" onClick={() => { patchNode(node.id, { fav: !node.fav }); setCtxMenu(null); }}>{node.fav ? "取消收藏" : "收藏节点"}</button>
                <button className={itemCls} aria-label="右键评级标签" onClick={() => { setCtxMenu(null); setToolModal({ kind: "rate", nodeId: node.id }); }}>评级 / 标签</button>
                <button className={itemCls} aria-label="右键锁定节点" onClick={() => { patchNode(node.id, { locked: !node.locked }); setCtxMenu(null); }}>{node.locked ? "解锁位置" : "锁定位置"}</button>
                <button className={itemCls} aria-label="右键编辑参数" onClick={() => { setCtxMenu(null); openNodePanel(); }}>编辑参数</button>
                <button className={itemCls} aria-label="右键添加下游" onClick={() => { setCtxMenu(null); setDownstream({ nodeId: node.id, x: ctxMenu.x, y: ctxMenu.y }); }}>添加下游节点…</button>
                <button className={`${itemCls} !text-rose-300`} aria-label="右键删除节点" onClick={() => { setCtxMenu(null); deleteNodes([node.id]); }}>删除节点</button>
              </>) : null}
            </div>
          </>
        );
      })()}

      {/* 替换素材（隐藏文件输入） */}
      <input ref={replaceInputRef} type="file" accept="image/*,video/*" className="hidden" aria-label="替换素材文件"
        onChange={(e) => {
          const f = e.target.files?.[0]; const id = replaceTargetRef.current;
          e.target.value = "";
          if (!f || !id) return;
          const reader = new FileReader();
          reader.onload = async () => {
            const raw = String(reader.result);
            const node = project.nodes.find((n) => n.id === id);
            const url = f.type.startsWith("video/") ? raw : await ownNodeImageUrl(raw, f.name);
            const rename = node && isHashLikeTitle(node.title)
              ? { title: claimNewTitle(node.type, { title: f.name.replace(/\.[^.]+$/, "").slice(0, 24) }, takenKeysOf(project.nodes.filter((n) => n.id !== id))) }
              : {};
            patchNode(id, f.type.startsWith("video/")
              ? { videoUrl: url, status: "已完成", genError: "", ...rename }
              : { refUrl: url, status: "已完成", genError: "", ...rename });
            pushHistory(id, `替换素材：${f.name}`, url.startsWith("data:") ? undefined : url);
            showToast(`已替换「${node?.title ?? "节点"}」素材`);
          };
          reader.readAsDataURL(f);
        }} />

      {/* 提示词助手浮窗：可拖动/调大小，不挡画布，点画布别处/选节点/拖画布都不关闭；
          只有浮窗自己的最小化/关闭才收起，收起后右侧常驻黄色入口一点就回来，
          位置/大小/文字/选图/结果全保留。看图+大白话 → 细拆扩写 → 可编辑填回 */}
      {assistant && (() => {
        const node = project.nodes.find((n) => n.id === assistant.nodeId);
        /* 已收起，或原节点被删/切了项目找不到：渲染右侧常驻入口，绝不整窗消失 */
        if (assistantWin.min || !node) {
          const title = node?.title ?? assistant.nodeTitle ?? "节点";
          const hasContent = !!(assistant.idea.trim() || assistant.result || assistant.images.length);
          return (
            <div className="fixed right-3 top-[118px] z-[85] flex items-center gap-1.5">
              <button aria-label={`找回提示词助手 ${title}`} title="点此展开提示词助手，文字、选图、结果都保留"
                className="flex items-center gap-1.5 rounded-full bg-amber-300 py-2 pl-3 pr-2.5 text-[13px] font-medium text-[#231a05] shadow-[0_10px_30px_rgba(0,0,0,0.55)] ring-2 ring-amber-100/70 hover:bg-amber-200"
                onClick={() => {
                  if (node) { expandAssistant(); return; }
                  const target = selectedNode ?? project.nodes[0];
                  if (!target) { showToast("画布上还没有节点，先添加一个节点再展开助手，内容已保留"); return; }
                  setAssistant({ ...assistant, nodeId: target.id, nodeTitle: target.title });
                  expandAssistant();
                  showToast(`原来的节点不在了，助手已切到「${target.title}」，内容保留`);
                }}>
                <Wand2 className="h-4 w-4 shrink-0" />
                <span>提示词助手</span>
                <span className="max-w-[110px] truncate text-[11px] font-normal opacity-75">· {title}</span>
                {hasContent && <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />}
                <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
              </button>
              <button aria-label="彻底关闭提示词助手并清空内容" title="彻底关闭并清空助手内容"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#26262c]/95 text-[#d6d6dc] ring-1 ring-white/15 hover:bg-rose-500/80 hover:text-white"
                onClick={discardAssistant}><X className="h-3.5 w-3.5" /></button>
            </div>
          );
        }
        const upstreamIds = new Set(upstreamRefs(node.id).map((n) => n.id));
        const libItems = refLibOf(doc).items;
        const libCats = refLibOf(doc).cats;
        const pickableNodes = project.nodes.filter((n) => n.refUrl || n.videoUrl);
        const pickableAssets = doc.assets.filter((a) => a.refUrl);
        const toggleAssistantImage = (im: AssistantImage) => {
          setAssistantError("");
          if (assistant.images.some((x) => x.key === im.key)) {
            setAssistant({ ...assistant, images: assistant.images.filter((x) => x.key !== im.key) });
          } else if (assistant.images.length >= 4) {
            setAssistantError("一次最多让助手看 4 张图，先移除一张再选。");
          } else {
            setAssistant({ ...assistant, images: [...assistant.images, im] });
          }
        };
        const fillBack = (mode: "replace" | "append" | "generate") => {
          const draft = assistant.draftPrompt.trim();
          if (!draft) { showToast("扩写结果是空的，先点「扩写成专业提示词」"); return; }
          recordHistory();
          const prompt = mode === "append" && node.prompt.trim() ? `${node.prompt.trim()}\n${draft}` : draft;
          const negative = assistant.draftNegative.trim() || node.negative;
          patchNode(node.id, { prompt, negative });
          /* 填回后只收起不销毁：右侧入口一点就回来，内容保留可再改再填 */
          dockAssistant();
          if (mode === "generate") {
            showToast("已填回提示词，开始生成（新种子真换图）；助手收在右侧黄色入口，内容保留");
            generateMain({ ...node, prompt, negative });
          } else if (prompt.length > PROMPT_MAX) {
            showToast(`已填回，但${overPromptMsg("提示词", prompt)}`);
          } else {
            showToast(mode === "append" ? "已追加到提示词框，可继续改；助手收在右侧黄色入口" : "已填回提示词框，可继续改再生成；助手收在右侧黄色入口");
          }
        };
        // 浮窗几何：默认右上角（不压底部生成面板），拖动/调大小后记住位置
        const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
        const vh = typeof window !== "undefined" ? window.innerHeight : 800;
        const winW = Math.max(280, Math.min(assistantWin.w, vw - 16));
        const winLeft = Math.min(Math.max(8, assistantWin.x ?? vw - winW - 16), Math.max(8, vw - winW - 8));
        const winTop = Math.min(Math.max(8, assistantWin.y ?? 84), Math.max(8, vh - 56));
        return (
          <div role="dialog" aria-label={`提示词助手浮窗 ${node.title}`}
            className={`${glass} fixed z-[85] flex flex-col overflow-hidden rounded-[20px]`}
            style={{
              left: winLeft, top: winTop, width: winW,
              height: assistantWin.h ?? undefined,
              // 默认不压底部生成面板关键按钮：未手动调高时最高占屏高 64%，内部滚动
              maxHeight: assistantWin.h ? Math.max(240, vh - winTop - 12)
                : Math.max(320, Math.min(vh - winTop - 12, Math.round(vh * 0.64))),
            }}>
            <div className="flex shrink-0 cursor-move touch-none select-none items-center gap-2 px-4 pt-3 pb-1"
              title="拖动标题栏移动浮窗，打开时画布照常操作，点别处不会关闭"
              onPointerDown={(e) => startAssistantDrag(e, "move", winLeft, winTop, winW, assistantWin.h ?? 480)}
              onPointerMove={moveAssistantDrag} onPointerUp={endAssistantDrag} onPointerCancel={endAssistantDrag}>
              <Wand2 className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium text-white">
                提示词助手 <span className="text-[12px] font-normal text-[#8a8a94]">· {node.title}</span>
              </span>
              <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#d6d6dc] hover:bg-white/[0.16]"
                aria-label="最小化提示词助手浮窗"
                title="最小化：收起浮窗，内容保留，点右侧黄色入口找回"
                onClick={dockAssistant}>
                <Minus className="h-4 w-4" />
              </button>
              <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#d6d6dc] hover:bg-white/[0.16]"
                aria-label="关闭提示词助手（收起，内容保留）" title="关闭：收起浮窗，内容保留，点右侧黄色入口找回"
                onClick={dockAssistant}><X className="h-4 w-4" /></button>
            </div>
            {(
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
              <p className="mt-2 text-[12.5px] leading-5 text-[#9c9ca6]">
                你只管用大白话说想要什么画面，也可以选图片让Muse真看图：图里真实的五官、皮肤、服装、光影、构图会写进提示词，
                你文本里要求改的按文本改、没提的保持图片原样。Muse按细拆模板逐项补专业，不会替你编剧情。
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="常用提示词模板">
                {PROMPT_TEMPLATES.map((t) => (
                  <button key={t.name} aria-label={`模板 ${t.name}`} title={t.text}
                    className="rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-[#e8e8ec] hover:bg-white/12"
                    onClick={() => { setAssistantError(""); setAssistant({ ...assistant, idea: t.text }); }}>
                    {t.name}
                  </button>
                ))}
                <span className="self-center text-[11px] text-[#8a8a94]">点模板填空，改掉【】里的内容</span>
              </div>
              <textarea {...FIELDS.promptAssistant.idea} aria-label="大白话描述画面" onPaste={(e) => guardPromptPaste(e, assistant.idea, "大白话描述", (m) => setAssistantError(m))} rows={3} autoFocus
                className="mt-3 w-full resize-y rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-[14px] leading-6 text-white placeholder:text-[#6f6f79]"
                placeholder="如：女主在竹林里拔剑，晨光从左边照过来，表情很冷"
                value={assistant.idea}
                onChange={(e) => { setAssistantError(""); setAssistant({ ...assistant, idea: e.target.value }); }} />
              <p className={`mt-1 text-right text-[11px] ${assistant.idea.length > PROMPT_MAX ? "font-medium text-rose-300" : "text-[#8a8a94]"}`} role={assistant.idea.length > PROMPT_MAX ? "alert" : undefined}>
                {assistant.idea.length} / {PROMPT_MAX} 字 · 约 {estTokens(assistant.idea)} 词元（预估）{assistant.idea.length > PROMPT_MAX ? ` · 超限 ${assistant.idea.length - PROMPT_MAX} 字，不会截断发送` : ""}
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-[#8a8a94]">
                场景怎么生成：扩写结果里独立一段<span className="text-amber-200">【场景环境】</span>（地点/时间/天气/背景元素/空间层次），生成时场景就按这一段出；你没说场景、又不是定妆/三视图时，助手会主动补一段并在说明里告诉你补了什么，想换地点就改这一段。也可以选一张场景图并标「锁场景」，或在提示词里 @场景库。
              </p>
              <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="flex items-center gap-1 text-[12.5px] font-medium text-white">
                    <Images className="h-3.5 w-3.5 text-amber-300" />让助手看图（{assistant.images.length}/4）
                  </span>
                  <span className="text-[11px] text-[#8a8a94]">图片文件本身真喂给Muse看，不是只看标题</span>
                  <span className="ml-auto flex flex-wrap gap-1.5">
                    {([["nodes", "节点图/@图"], ["reflib", "参考图库"], ["assets", "资产库"]] as const).map(([k, label]) => (
                      <button key={k} aria-label={`从${label}选图给助手`} aria-pressed={assistantPicker === k}
                        className={`rounded-full px-2.5 py-1 text-[11.5px] ${assistantPicker === k ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                        onClick={() => setAssistantPicker(assistantPicker === k ? null : k)}>{label}</button>
                    ))}
                    <label className="cursor-pointer rounded-full bg-white/[0.07] px-2.5 py-1 text-[11.5px] text-[#d6d6dc] hover:bg-white/12">
                      本地上传
                      <input type="file" accept="image/*" multiple className="hidden" aria-label="本地上传图片给助手看"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          e.target.value = "";
                          if (!files.length) return;
                          const room = 4 - assistant.images.length;
                          if (room <= 0) { setAssistantError("一次最多让助手看 4 张图，先移除一张再选。"); return; }
                          void Promise.all(files.slice(0, room).map((f) => new Promise<AssistantImage>((resolve) => {
                            const reader = new FileReader();
                            reader.onload = () => resolve({
                              key: `upload:${uid()}`, title: isHashLikeTitle(f.name.replace(/\.[^.]+$/, "")) ? "本地上传图" : f.name.replace(/\.[^.]+$/, "") || "本地上传图",
                              source: "本地上传", lock: "全图", refUrl: String(reader.result ?? ""),
                            });
                            reader.onerror = () => resolve({ key: `upload:${uid()}`, title: f.name, source: "本地上传", lock: "全图", refUrl: "" });
                            reader.readAsDataURL(f);
                          }))).then((added) => {
                            setAssistantError("");
                            setAssistant((a) => a ? { ...a, images: [...a.images, ...added].slice(0, 4) } : a);
                          });
                        }} />
                    </label>
                  </span>
                </div>
                {assistant.images.length === 0 && (
                  <p className="mt-2 text-[11.5px] leading-5 text-[#8a8a94]">还没选图，助手只按你的文字扩写。选一张人物图再写「换成夜晚竹林，表情更冷」，五官皮肤按图里来、场景表情按你说的改。</p>
                )}
                {assistant.images.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {assistant.images.map((im, i) => (
                      <div key={im.key} className="w-[104px] shrink-0">
                        <div className="relative overflow-hidden rounded-xl border border-white/12">
                          {im.source.includes("抽一帧")
                            ? <video src={im.refUrl} muted playsInline preload="metadata" aria-label={`助手将看的视频帧 ${im.title}`} className="h-[68px] w-full object-cover" />
                            : <img src={im.refUrl} alt={`助手将看的图${i + 1} ${im.title}`} className="h-[68px] w-full object-cover" />}
                          <span className="absolute left-1 top-1 rounded-full bg-black/65 px-1.5 py-0.5 text-[10px] text-white">图{i + 1}</span>
                          <button aria-label={`移除助手图片 ${im.title}`} title="移除这张图"
                            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white hover:bg-rose-500/80"
                            onClick={() => setAssistant({ ...assistant, images: assistant.images.filter((x) => x.key !== im.key) })}>
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-[#d6d6dc]" title={`${im.title}（${im.source}）`}>{im.title}</p>
                        <select aria-label={`${im.title} 锁什么`} value={im.lock}
                          className="mt-0.5 w-full rounded-lg border border-white/12 bg-[#1e1e22] px-1.5 py-1 text-[11px] text-white"
                          onChange={(e) => setAssistant({ ...assistant, images: assistant.images.map((x) => x.key === im.key ? { ...x, lock: e.target.value } : x) })}>
                          {ASSISTANT_LOCKS.map((l) => <option key={l} value={l}>锁{l}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
                {assistantPicker && (
                  <div className="mt-2.5 max-h-[220px] overflow-y-auto rounded-xl bg-white/[0.04] p-2">
                    {assistantPicker === "nodes" && (pickableNodes.length === 0
                      ? <p className="px-1 py-2 text-[12px] text-[#9c9ca6]">画布上还没有带图片/视频的节点。先给节点生成或上传素材，再回来选（视频会自动抽一帧给助手看）。</p>
                      : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {pickableNodes.map((n) => {
                            const key = `node:${n.id}`;
                            const picked = assistant.images.some((x) => x.key === key);
                            return (
                              <button key={n.id} aria-label={`${picked ? "取消选" : "选"}节点图 ${n.title} 给助手看`} aria-pressed={picked}
                                className={`overflow-hidden rounded-xl border text-left ${picked ? "border-amber-300" : "border-white/10 hover:border-white/30"}`}
                                onClick={() => toggleAssistantImage({ key, title: n.title, source: n.videoUrl && !n.refUrl ? "节点视频（抽一帧看）" : n.id === node.id ? "当前节点图" : upstreamIds.has(n.id) ? "@上游节点图" : "节点图", lock: "全图", refUrl: n.videoUrl || n.refUrl })}>
                                {n.refUrl
                                  ? <img src={n.refUrl} alt={n.title} className="h-[62px] w-full object-cover" />
                                  : <video src={n.videoUrl} muted playsInline preload="metadata" aria-label={`${n.title} 视频`} className="pointer-events-none h-[62px] w-full object-cover" />}
                                <span className="block truncate px-1.5 py-1 text-[11px] text-[#e8e8ec]">{picked ? "✓ " : ""}{n.title}{upstreamIds.has(n.id) ? " ·已@" : ""}</span>
                              </button>
                            );
                          })}
                        </div>)}
                    {assistantPicker === "reflib" && (libItems.length === 0
                      ? <p className="px-1 py-2 text-[12px] text-[#9c9ca6]">参考图库还是空的。在左侧「参考图库」上传，或在节点图上存入参考图库后再来选。</p>
                      : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {libItems.map((item) => {
                            const key = `reflib:${item.id}`;
                            const picked = assistant.images.some((x) => x.key === key);
                            const cat = libCats.find((c) => c.id === item.catId);
                            return (
                              <button key={item.id} aria-label={`${picked ? "取消选" : "选"}参考图库图 ${item.name} 给助手看`} aria-pressed={picked}
                                className={`overflow-hidden rounded-xl border text-left ${picked ? "border-amber-300" : "border-white/10 hover:border-white/30"}`}
                                onClick={() => toggleAssistantImage({ key, title: item.name, source: `参考图库·${cat?.name ?? ""}`, lock: ASSISTANT_LOCKS.includes((cat?.lock ?? "") as typeof ASSISTANT_LOCKS[number]) ? cat!.lock : "全图", refUrl: item.refUrl })}>
                                <img src={item.refUrl} alt={item.name} className="h-[62px] w-full object-cover" />
                                <span className="block truncate px-1.5 py-1 text-[11px] text-[#e8e8ec]">{picked ? "✓ " : ""}{item.name}</span>
                              </button>
                            );
                          })}
                        </div>)}
                    {assistantPicker === "assets" && (pickableAssets.length === 0
                      ? <p className="px-1 py-2 text-[12px] text-[#9c9ca6]">资产库里还没有带图片的资产。在左侧「资产库」给角色/场景资产加图后再来选。</p>
                      : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {pickableAssets.map((a) => {
                            const key = `asset:${a.id}`;
                            const picked = assistant.images.some((x) => x.key === key);
                            return (
                              <button key={a.id} aria-label={`${picked ? "取消选" : "选"}资产图 ${a.name} 给助手看`} aria-pressed={picked}
                                className={`overflow-hidden rounded-xl border text-left ${picked ? "border-amber-300" : "border-white/10 hover:border-white/30"}`}
                                onClick={() => toggleAssistantImage({ key, title: a.name, source: `资产库·${a.category}`, lock: "全图", refUrl: a.refUrl })}>
                                <img src={a.refUrl} alt={a.name} className="h-[62px] w-full object-cover" />
                                <span className="block truncate px-1.5 py-1 text-[11px] text-[#e8e8ec]">{picked ? "✓ " : ""}{a.name}</span>
                              </button>
                            );
                          })}
                        </div>)}
                  </div>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="flex gap-1" role="group" aria-label="扩写详细程度">
                  {(["简洁", "详细"] as const).map((d) => (
                    <button key={d} aria-label={`扩写档位 ${d}`} aria-pressed={assistant.detail === d}
                      className={`rounded-full px-3 py-1.5 text-[12px] ${assistant.detail === d ? "bg-white font-medium text-[#111113]" : "bg-white/[0.07] text-[#d6d6dc] hover:bg-white/12"}`}
                      onClick={() => setAssistant({ ...assistant, detail: d })}>{d}版</button>
                  ))}
                </span>
                <span className="text-[11px] text-[#8a8a94]">预估消耗：低（一次{assistant.images.length ? `看 ${assistant.images.length} 张图 + ` : ""}文本扩写，不生成图片）</span>
                <button className="ml-auto flex items-center gap-1.5 rounded-full bg-amber-300 px-4 py-2 text-[13px] font-medium text-[#231a05] hover:bg-amber-200 disabled:opacity-60"
                  aria-label="扩写成专业提示词" disabled={assistant.busy}
                  onClick={() => void runAssistant()}>
                  {assistant.busy
                    ? <><LoaderCircle className="h-4 w-4 animate-spin" />{assistant.images.length ? "Muse看图中…" : "Muse扩写中…"}</>
                    : <><Sparkles className="h-4 w-4" />{assistant.images.length ? "看图 + 文本扩写" : "扩写成专业提示词"}</>}
                </button>
              </div>
              {assistantError && <p role="alert" className="mt-2 text-[12.5px] text-rose-300">{assistantError}</p>}
              {assistant.result && (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-1.5" aria-label="扩写分段拆解">
                    {assistant.result.sections.map((sec) => (
                      <span key={sec.name} title={sec.text}
                        className={`rounded-full px-2.5 py-1 text-[11px] ${sec.name.includes("场景") ? "bg-amber-300/25 font-medium text-amber-100 ring-1 ring-amber-200/50" : "bg-cyan-300/12 text-cyan-100"}`}>{sec.name}{sec.name.includes("场景") ? " · 生成场景靠这段" : ""}</span>
                    ))}
                  </div>
                  {assistant.result.imagesUsed.length > 0 && (
                    <p className="mt-2 rounded-xl bg-emerald-300/10 px-2.5 py-1.5 text-[12px] leading-5 text-emerald-100">
                      本次助手真看了 {assistant.result.imagesUsed.length} 张图：{assistant.result.imagesUsed.map((u, i) => `图${i + 1}「${u.title}」（${u.source}，锁${u.lock}，${Math.max(1, Math.round(u.bytes / 1024))}KB）`).join("、")}。已记入节点历史。
                    </p>
                  )}
                  {assistant.result.tips && (
                    <p className="mt-2 text-[12.5px] leading-5 text-[#c9c9d1]">{assistant.result.tips}</p>
                  )}
                  {assistant.result.missing && (
                    <p className="mt-1 text-[12.5px] leading-5 text-amber-200/90">还没说清：{assistant.result.missing}（补上再扩写一次效果更好，不补也能直接用）</p>
                  )}
                  <label className="mt-3 block text-[12px] text-[#8a8a94]">扩写结果（可直接改，改完再填回）· {assistant.draftPrompt.length} / {PROMPT_MAX} 字 · 约 {estTokens(assistant.draftPrompt)} 词元（预估）{assistant.draftPrompt.length > PROMPT_MAX ? <span className="font-medium text-rose-300" role="alert"> · 超限 {assistant.draftPrompt.length - PROMPT_MAX} 字，不会截断</span> : null}</label>
                  <textarea {...FIELDS.generateNode.node.prompt} aria-label="扩写后的专业提示词" onPaste={(e) => guardPromptPaste(e, assistant.draftPrompt, "扩写提示词", showToast)} rows={8}
                    className="mt-1 w-full resize-y rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-[13px] leading-6 text-white"
                    value={assistant.draftPrompt}
                    onChange={(e) => setAssistant({ ...assistant, draftPrompt: e.target.value })} />
                  <label className="mt-2 block text-[12px] text-[#8a8a94]">负面词（不要出现的东西）</label>
                  <textarea {...FIELDS.generateNode.node.negative} aria-label="扩写后的负面词" onPaste={(e) => guardPromptPaste(e, assistant.draftNegative, "负面词", showToast)} rows={2}
                    className="mt-1 w-full resize-y rounded-2xl border border-white/12 bg-black/30 px-3 py-2 text-[13px] leading-5 text-white"
                    value={assistant.draftNegative}
                    onChange={(e) => setAssistant({ ...assistant, draftNegative: e.target.value })} />
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec]" aria-label="重新扩写"
                      disabled={assistant.busy} onClick={() => void runAssistant()}>不满意，重新扩写</button>
                    <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec]" aria-label="追加到现有提示词"
                      onClick={() => fillBack("append")}>追加到现有提示词</button>
                    <button className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-[#111113]" aria-label="填回提示词框"
                      onClick={() => fillBack("replace")}>填回提示词框</button>
                    <button className="rounded-full bg-amber-300 px-4 py-2 text-[13px] font-medium text-[#231a05] hover:bg-amber-200" aria-label="填回并生成"
                      onClick={() => fillBack("generate")}>填回并生成</button>
                  </div>
                </div>
              )}
            </div>
            )}
            {!assistantWin.min && (
              <div aria-label="拖动调整提示词助手浮窗大小" title="拖动调整浮窗大小"
                className="absolute bottom-0 right-0 h-5 w-5 cursor-nwse-resize touch-none"
                onPointerDown={(e) => startAssistantDrag(e, "resize", winLeft, winTop, winW,
                  (e.currentTarget.parentElement?.offsetHeight ?? assistantWin.h ?? 480))}
                onPointerMove={moveAssistantDrag} onPointerUp={endAssistantDrag} onPointerCancel={endAssistantDrag}>
                <svg viewBox="0 0 20 20" className="h-full w-full text-white/35" aria-hidden="true">
                  <path d="M4 16 L16 4 M9 16 L16 9 M14 16 L16 14" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </svg>
              </div>
            )}
          </div>
        );
      })()}

      {/* 工具弹窗：多角度/元素编辑/全屏编辑器/历史/标注/评级/运镜/自定义工具栏 */}
      {toolModal && (() => {
        const node = project.nodes.find((n) => n.id === toolModal.nodeId);
        if (!node) return null;
        return <ToolModal key={`${toolModal.kind}-${node.id}`} kind={toolModal.kind} node={node} doc={doc}
          jobs={jobsQuery.data?.jobs ?? []}
          onClose={() => setToolModal(null)}
          onPatch={(patch) => patchNode(node.id, patch)}
          updateDoc={updateDoc} showToast={showToast}
          onDownstream={(title, instruction, type, patch) => { setToolModal(null); createDownstreamGen(node, type, title, instruction, patch); }}
          onAppend={(seg) => appendPrompt(node, seg)}
          onApplyMovement={(name, desc) => applyMovement(node, name, desc)}
          onClearMovement={() => clearMovement(node)}
          onReuseText={(d) => { setToolModal(null); reuseGenText(d, node.title); }} />;
      })()}

      {/* ===== 多开对比底部抽屉（最多 4 格，可收起，不压底部控件） ===== */}
      {view === "canvas" && compareIds.length > 0 && (
        <CompareDrawer
          nodes={compareIds.map((id) => project.nodes.find((n) => n.id === id)).filter((n): n is CNode => !!n)}
          open={compareOpen} onToggleOpen={() => setCompareOpen((v) => !v)}
          syncZoom={compareSyncZoom} onSyncZoomChange={setCompareSyncZoom}
          grid={compareGrid} onGridChange={setCompareGrid}
          selectedTitle={selectedNode?.title ?? ""}
          onRemove={(id) => setCompareIds((ids) => ids.filter((x) => x !== id))}
          onClear={() => { setCompareIds([]); showToast("已清空对比"); }}
          onZoom={(id) => setFullscreenId(id)}
          onSetRef={(n) => setCompareAsReference(n)}
          onLocate={(id) => locateNode(id)}
        />
      )}

      {/* ===== 右下创作 Agent 圆形按钮 ===== */}
      <button aria-label={agentOpen ? "收起创作Agent" : "打开创作Agent"} aria-pressed={agentOpen}
        title="创作 Agent：告诉Muse一句话想法，生成完整节点链"
        className="absolute bottom-safe-offset-4 right-4 z-40 flex items-center gap-2"
        onClick={() => setAgentOpen((v) => !v)}>
        <span className="rounded-full bg-[#26262c]/90 px-2.5 py-1 text-[11px] text-[#d6d6dc] backdrop-blur-xl max-md:hidden">创作 Agent</span>
        <span className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.55)] transition-transform hover:scale-105 ${agentOpen ? "bg-white text-[#111113]" : "bg-cyan-300 text-[#0b2b33]"}`}>
          {agentBusy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
        </span>
      </button>

      {/* ===== 底部 Agent 胶囊（点右下按钮展开） ===== */}
      {agentOpen && (
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 w-[min(700px,calc(100vw-190px))] -translate-x-1/2 pb-safe max-md:left-[64px] max-md:w-[calc(100vw-140px)] max-md:translate-x-0">
        <div className="pointer-events-auto mb-2 flex items-center justify-center gap-1.5 max-md:justify-start">
          <span className={`${glass} flex items-center gap-1 rounded-full p-1 text-[11px]`}>
            <button aria-label="创作Agent历史" aria-expanded={agentHistOpen} className="rounded-full px-2.5 py-1 text-[#d6d6dc] hover:bg-white/10" onClick={() => setAgentHistOpen((v) => !v)}>历史</button>
            <button aria-label="新建创作对话" className="rounded-full px-2.5 py-1 text-[#d6d6dc] hover:bg-white/10"
              onClick={() => { setAgentIdea(""); setAgentError(""); setAgentHistOpen(false); showToast("已新建创作对话"); }}>新建</button>
            <span className="mx-0.5 h-4 w-px bg-white/12" />
            <button aria-label="自动推理" aria-pressed={agentReasoning === "auto"} className={`rounded-full px-2.5 py-1 ${agentReasoning === "auto" ? "bg-white font-medium text-[#111113]" : "text-[#9c9ca6] hover:text-white"}`}
              onClick={() => { setAgentReasoning("auto"); showToast("自动推理：Muse自动定分镜数与结构"); }}>自动推理</button>
            <button aria-label="手动推理" aria-pressed={agentReasoning === "manual"} className={`rounded-full px-2.5 py-1 ${agentReasoning === "manual" ? "bg-white font-medium text-[#111113]" : "text-[#9c9ca6] hover:text-white"}`}
              onClick={() => setAgentReasoning("manual")}>手动</button>
          </span>
        </div>
        {agentHistOpen && (
          <div className={`${glass} pointer-events-auto mb-2 max-h-[220px] overflow-y-auto rounded-3xl p-1.5`}>
            {(doc.agentHistory ?? []).length === 0 && <p className="px-2.5 py-3 text-[12px] text-[#9c9ca6]">还没有创作历史，发送一次想法后会出现在这里。</p>}
            {(doc.agentHistory ?? []).map((h, i) => (
              <button key={`${h.at}-${i}`} aria-label={`恢复历史想法 ${h.idea}`}
                className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left hover:bg-white/[0.08]"
                onClick={() => { setAgentIdea(h.idea); setAgentGenre(h.genre); setAgentShots(h.shots); setAgentHistOpen(false); }}>
                <History className="h-4 w-4 shrink-0 text-white/60" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-white">{h.idea}</span>
                  <span className="block text-[11px] text-[#8a8a94]">{h.genre} · {h.shots} 镜 · {new Date(h.at).toLocaleString("zh-CN")}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="pointer-events-auto mb-2 flex flex-wrap justify-center gap-1.5 max-md:flex-nowrap max-md:justify-start max-md:overflow-x-auto max-md:pb-0.5">
          {([
            ["video", "视频生成", Video], ["image", "图片生成", ImageIcon], ["audio", "音频生成", Mic],
            ["script", "剧本生成", PenLine], ["director", "导演台", DirectorIcon], ["edit", "剪辑器", Scissors],
          ] as [NodeType, string, typeof Video][]).map(([t, label, Icon]) => (
            <button key={t} aria-label={`快捷添加${label}节点`} title={`在画布中央添加${label}节点`}
              className={`${glass} flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-[#d6d6dc] transition-colors hover:bg-white/12 max-md:px-2.5 max-md:py-1 max-md:text-[11px] hover:text-white`}
              onClick={() => quickAdd(t, label)}>
              <Icon className="h-3.5 w-3.5" />{label}
            </button>
          ))}
        </div>
        {slashSkills.length > 0 && (
          <div className={`${glass} pointer-events-auto mb-2 max-h-[240px] overflow-y-auto rounded-3xl p-1.5`}>
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-[#9c9ca6]">调用 Skill（用输入框里的想法套用，没填想法时先写在 / 后面再选）</p>
            {slashSkills.map((s) => (
              <button key={s.id} aria-label={`调用Skill ${s.name}`}
                className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left hover:bg-white/[0.08]"
                onClick={() => {
                  const idea = (slashQuery ?? "").trim();
                  void applyBuiltinSkill(s, idea && idea !== s.name ? idea : undefined);
                }}>
                <Wand2 className="h-4 w-4 shrink-0 text-white/70" />
                <span className="min-w-0">
                  <span className="block text-[13px] text-white">{s.name}</span>
                  <span className="block truncate text-[11px] text-[#9c9ca6]">{s.desc}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {agentError && (
          <div role="alert" className="pointer-events-auto mb-2 flex items-center gap-2 rounded-3xl border border-rose-300/30 bg-[#2a171b]/90 px-3.5 py-2.5 text-[12px] leading-5 text-rose-100 backdrop-blur-xl">
            <span className="min-w-0 flex-1">{agentError}</span>
            <button className="shrink-0 rounded-full bg-white px-3 py-1 font-medium text-[#111113]" aria-label="重试Muse生成"
              onClick={() => { setAgentError(""); void runAgent(); }}>重试</button>
            <button className="shrink-0 text-rose-200 hover:text-white" aria-label="关闭错误提示" onClick={() => setAgentError("")}><X className="h-4 w-4" /></button>
          </div>
        )}
        <div className={`${glass} pointer-events-auto rounded-[26px] p-2.5`}>
          {mode === "agent" ? (
            <>
              <input {...FIELDS.generateChain.idea} aria-label="一句话想法" onPaste={(e) => guardPromptPaste(e, agentIdea, "想法", showToast)} className="w-full bg-transparent px-2.5 py-1.5 text-[15px] text-white placeholder:text-[#6f6f79]"
                placeholder={agentBusy ? "Muse正在生成节点链…" : "告诉Muse你的想法，上传参考图，或输入 / 调用技能…"}
                value={agentIdea} onChange={(e) => setAgentIdea(e.target.value)} disabled={agentBusy}
                onKeyDown={(e) => { if (e.key === "Enter" && slashQuery === null) void runAgent(); }} />
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:pb-0.5 max-md:[&>*]:shrink-0">
                <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" title="上传参考图生成图片节点">
                  <Paperclip className="h-4 w-4" />
                  <input type="file" accept="image/*" className="hidden" aria-label="上传参考图"
                    onChange={(e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      const reader = new FileReader();
                      reader.onload = async () => { setMode("manual"); const refUrl = await ownNodeImageUrl(String(reader.result), f.name); const n = addNode("image", undefined, { title: f.name.replace(/\.[^.]+$/, "").slice(0, 24), refUrl }); showToast(`参考图已添加为「${n?.title ?? "图片节点"}」，下游生成可直接真喂这张图`); };
                      reader.readAsDataURL(f); e.target.value = "";
                    }} />
                </label>
                <button className="flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] text-[#c9c9d1] hover:bg-white/10" aria-label="打开Skill库" onClick={() => setView("skills")}>
                  <Wand2 className="h-3.5 w-3.5" />技能
                </button>
                <span className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-white px-2.5 text-[12px] font-medium text-[#111113]" title="唯一生成引擎">
                  <Sparkles className="h-3.5 w-3.5" />由Muse生成
                </span>
                <select aria-label="提示词目标标注" title="提示词目标（可选标注，不链接外部模型）"
                  className="h-8 max-w-[150px] rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc] max-md:max-w-[118px] max-md:text-[11px]"
                  value={agentTarget} onChange={(e) => setAgentTarget(e.target.value)}>
                  {TARGET_MODELS.map((m) => (
                    <option key={m} value={m} className="bg-[#1c1c20]">{m === ENGINE ? "目标：Muse" : `目标：${m}`}</option>
                  ))}
                </select>
                <select aria-label="创作类型" title="创作类型"
                  className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                  value={agentGenre} onChange={(e) => setAgentGenre(e.target.value)}>
                  {GENRES.map((g) => <option key={g} className="bg-[#1c1c20]">{g}</option>)}
                </select>
                <select aria-label="分镜数量" title="分镜数量"
                  className="h-8 rounded-full bg-white/[0.06] px-2 text-[12px] text-[#d6d6dc]"
                  value={agentShots} onChange={(e) => setAgentShots(Number(e.target.value))}>
                  {[2, 4, 6, 8, 10, 12, 16].map((n) => <option key={n} value={n} className="bg-[#1c1c20]">{n} 镜</option>)}
                </select>
                <button aria-label="生成到新项目开关" aria-pressed={agentNewProject} title="开启：生成到新项目；关闭：追加到当前画布"
                  className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] transition-colors ${agentNewProject ? "bg-white/14 text-white" : "text-[#9c9ca6] hover:bg-white/10"}`}
                  onClick={() => setAgentNewProject((v) => !v)}>
                  {agentNewProject && <Check className="h-3.5 w-3.5" />}新项目
                </button>
                <span className="mx-0.5 hidden h-4 w-px bg-white/12 sm:block" />
                <div className="flex rounded-full bg-white/[0.06] p-0.5 text-[11px]">
                  <button aria-label="MuseAgent模式" onClick={() => setMode("agent")} className="rounded-full bg-white px-2.5 py-1 font-medium text-[#111113]">Muse</button>
                  <button aria-label="手动模式" onClick={() => setMode("manual")} className="rounded-full px-2.5 py-1 text-[#9c9ca6] hover:text-white">手动</button>
                </div>
                <button className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111113] transition-transform hover:scale-105 disabled:opacity-60"
                  aria-label="让Muse生成节点链" title="让Muse生成节点链" disabled={agentBusy} onClick={() => void runAgent()}>
                  {agentBusy
                    ? <LoaderCircle className="h-5 w-5 animate-spin" />
                    : <ArrowUp className="h-5 w-5" strokeWidth={2.2} />}
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2 px-2 py-1">
              <SlidersHorizontal className="h-4 w-4 text-white/70" />
              <span className="min-w-[180px] flex-1 text-[13px] leading-5 text-[#c9c9d1]">手动模式：左键拖空白框选，双击空白在手型/选择之间切换，空格+拖平移，右键或左栏添加节点，拖节点右侧圆点连线，点选节点在右侧编辑并可让Muse生成。</span>
              <button className={btn} onClick={() => newProject()}>新建空白画布</button>
              <div className="flex rounded-full bg-white/[0.06] p-0.5 text-[11px]">
                <button aria-label="MuseAgent模式" onClick={() => setMode("agent")} className="rounded-full px-2.5 py-1 text-[#9c9ca6] hover:text-white">Muse</button>
                <button aria-label="手动模式" onClick={() => setMode("manual")} className="rounded-full bg-white px-2.5 py-1 font-medium text-[#111113]">手动</button>
              </div>
            </div>
          )}
        </div>
        <p className="mt-1.5 text-center text-[11px] leading-4 text-white/35 max-md:hidden">
          <span className="max-md:hidden">由Muse（Muse）生成：点「Muse生成」在画布内排队→生成中→成品回填节点 · 不链接 LibTV / 即梦</span>
          <span className="md:hidden">由Muse生成 · 画布内排队生成，成品回填节点</span>
        </p>
      </div>
      )}

      {toast && <div role="status" className={`${glass} fixed left-1/2 top-[62px] z-[60] -translate-x-1/2 rounded-full px-4 py-2 text-[13px] text-white`}>{toast}</div>}
      {refLibSave && (() => {
        const lib = refLibOf(doc);
        const cat = lib.cats.find((c) => c.id === refLibSave.catId) ?? lib.cats[0]!;
        return (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
            role="dialog" aria-label="存入参考图库" onClick={() => setRefLibSave(null)}>
            <div className="w-full max-w-md rounded-[22px] border border-white/15 bg-[#17171a] p-4" onClick={(e) => e.stopPropagation()}>
              <p className="text-[15px] font-semibold text-white">存入参考图库</p>
              <p className="mt-1 text-[12px] leading-5 text-[#9c9ca6]">选分类后存入左侧栏导演台下方的参考图库。之后在生成提示词里 @分类库（如 @{libCatToken(cat)}）或 @库图·图名，生成时图片真文件+反推提示词一起喂给模型学习。</p>
              <img src={refLibSave.refUrl} alt="待存入参考图预览" className="mt-3 max-h-52 w-full rounded-2xl bg-black object-contain" />
              <div className="mt-3 grid gap-2">
                <Field label="图名（库内唯一，@单图用）">
                  <input aria-label="存入参考图库图名" className={inp} value={refLibSave.name}
                    onChange={(e) => setRefLibSave({ ...refLibSave, name: e.target.value })} />
                </Field>
                <Field label="分类">
                  <select aria-label="存入参考图库分类" className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-2 text-[13px] text-white"
                    value={cat.id} onChange={(e) => setRefLibSave({ ...refLibSave, catId: e.target.value })}>
                    {lib.cats.map((c) => <option key={c.id} value={c.id} className="bg-[#1c1c20]">{c.name}（@{libCatToken(c)} · 锁{c.lock}）</option>)}
                  </select>
                </Field>
              </div>
              <div className="mt-4 flex gap-2">
                <button className={btnAccent} aria-label="确认存入参考图库"
                  onClick={async () => {
                    try {
                      const { item, cat: savedCat } = await saveToRefLib(refLibSave.name, refLibSave.refUrl, refLibSave.source, cat.id);
                      setRefLibSave(null);
                      showToast(`已存入参考图库「${savedCat.name}」：「${item.name}」。去左侧栏「参考图库」可一键反推/置顶代表图；提示词里 @${libCatToken(savedCat)} 或 @${libItemToken(item)} 真喂图`);
                    } catch (e) {
                      showToast(e instanceof Error ? e.message : "存入参考图库失败，请重试");
                    }
                  }}>存入「{cat.name}」</button>
                <button className={btn} aria-label="取消存入参考图库" onClick={() => setRefLibSave(null)}>取消</button>
              </div>
            </div>
          </div>
        );
      })()}
      {showHelp && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowHelp(false)}>
          <div className={`${glass} max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-[26px] p-6`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">玩法与快捷键</h2>
              <button className="flex h-8 w-8 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="关闭帮助" onClick={() => setShowHelp(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-4 text-[13px] leading-6 text-[#d6d6dc]">
              {TUTORIALS.map((t) => (
                <p key={t.title}><b className="text-white">{t.title}</b>：{t.body}</p>
              ))}
              <div>
                <h3 className="text-[14px] font-semibold text-white">键盘快捷键（全部真生效）</h3>
                {SHORTCUT_GROUPS.map((g) => (
                  <div key={g.group} className="mt-2.5">
                    <p className="text-[12px] font-medium text-[#8a8a94]">{g.group}</p>
                    <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 max-md:grid-cols-1">
                      {g.items.map(([key, desc]) => (
                        <p key={key} className="flex items-center gap-2 text-[12px]">
                          <kbd className="mono shrink-0 rounded-md border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-white">{key}</kbd>
                          <span className="text-[#b8b8c0]">{desc}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[#9c9ca6]">生成引擎只有Muse（Muse 本身），工作原理和 LibTV 一样：点生成→节点内排队/生成中→成品回填节点，全程在画布里，不用去聊天框。Seedance / Kling / 即梦等仅作可选的提示词目标标注，不链接外部模型，不消耗那边积分。</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= 多角度编辑器（对齐 LibTV 截图） ================= */
const MA_SHOT_NAMES = ["特写", "近景", "中景", "全景", "远景"];
const MA_SHOT_SCALE = [1.9, 1.45, 1.05, 0.78, 0.58];
const MA_SHOT_FOCAL = ["85mm", "50mm", "35mm", "24mm", "18mm"];
const MA_DEFAULTS = { orbit: 30, pitch: -15, shotIdx: 2 };
const MA_PRESETS: { name: string; orbit: number; pitch: number; shotIdx: number; roll: number; fisheye: boolean }[] = [
  { name: "鱼眼视角", orbit: 0, pitch: 0, shotIdx: 3, roll: 0, fisheye: true },
  { name: "倾斜视角", orbit: 25, pitch: 10, shotIdx: 2, roll: -12, fisheye: false },
  { name: "正面俯拍", orbit: 0, pitch: 45, shotIdx: 2, roll: 0, fisheye: false },
  { name: "正面仰拍", orbit: 0, pitch: -45, shotIdx: 2, roll: 0, fisheye: false },
  { name: "全景俯拍", orbit: 0, pitch: 75, shotIdx: 4, roll: 0, fisheye: false },
  { name: "背面视角", orbit: 180, pitch: 0, shotIdx: 2, roll: 0, fisheye: false },
];

/* ================= 工具弹窗（多角度/元素编辑/全屏编辑器/历史/标注/评级/运镜/自定义工具栏） ================= */
function ToolModal({ kind, node, doc, jobs, onClose, onPatch, updateDoc, showToast, onDownstream, onAppend, onApplyMovement, onClearMovement, onReuseText }: {
  kind: string; node: CNode; doc: Doc; jobs: GenJob[];
  onClose: () => void; onPatch: (patch: Partial<CNode>) => void;
  updateDoc: (fn: (d: Doc) => Doc) => void; showToast: (t: string) => void;
  onDownstream: (title: string, instruction: string, type: NodeType, patch?: Partial<CNode>) => void;
  onAppend: (seg: string) => void;
  onApplyMovement: (name: string, desc: string) => void;
  onClearMovement: () => void;
  onReuseText: (d: GenTextData) => void;
}) {
  const [orbit, setOrbit] = useState(MA_DEFAULTS.orbit);
  const [pitch, setPitch] = useState(MA_DEFAULTS.pitch);
  const [shotIdx, setShotIdx] = useState(MA_DEFAULTS.shotIdx);
  const [maPreset, setMaPreset] = useState("自定义");
  const [maRoll, setMaRoll] = useState(0);
  const [maFisheye, setMaFisheye] = useState(false);
  const [maPromptOn, setMaPromptOn] = useState(false);
  const [maPrompt, setMaPrompt] = useState("");
  const [points, setPoints] = useState<{ x: number; y: number; text: string }[]>([]);
  const [pointText, setPointText] = useState("");
  const [bright, setBright] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [hue, setHue] = useState(0);
  const [blur, setBlur] = useState(0);
  const [note, setNote] = useState("");
  const [tag, setTag] = useState("");
  const [moveQuery, setMoveQuery] = useState("");
  const [selectedMove, setSelectedMove] = useState(hasMovement(node) && node.movement !== "固定" ? node.movement : "");
  const [customName, setCustomName] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  /* 版本历史：勾选两版并排对比 */
  const [compareSel, setCompareSel] = useState<{ url: string; label: string; kind: string }[]>([]);
  const dragSphere = useRef<{ x: number; y: number; orbit: number; pitch: number } | null>(null);
  const titles: Record<string, string> = {
    "multi-angle": "多角度编辑器", element: "元素编辑", "editor-full": "全屏编辑器",
    history: "版本历史", annotate: "标注", rate: "评级 / 标签", tags: "评级 / 标签",
    movements: "运镜广场", "toolbar-custom": "自定义工具栏",
  };
  const img = node.refUrl || PRESET_IMG.cameraPreview;
  const filter = `brightness(${bright}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hue}deg) blur(${blur}px)`;
  const bake = () => {
    const im = new Image();
    im.onload = () => {
      try {
        const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const cx = cv.getContext("2d"); if (!cx) return;
        cx.filter = filter; cx.drawImage(im, 0, 0);
        onPatch({ refUrl: cv.toDataURL("image/jpeg", 0.92), status: "已完成",
          history: [{ at: Date.now(), label: "全屏编辑器保存" }, ...(node.history ?? [])].slice(0, 30) });
        showToast("编辑已保存回节点卡面"); onClose();
      } catch { showToast("这张图不可直接烘焙，已把调整写入提示词"); onAppend(`【画面调整】亮度${bright}% 对比${contrast}% 饱和${saturate}% 色相${hue}°。`); onClose(); }
    };
    im.onerror = () => { onAppend(`【画面调整】亮度${bright}% 对比${contrast}% 饱和${saturate}% 色相${hue}°。`); showToast("调整已写入提示词"); onClose(); };
    im.src = img;
  };
  /* ---- 多角度编辑器派生值与操作 ---- */
  const shotName = MA_SHOT_NAMES[shotIdx] ?? "中景";
  const maInstruction = `多角度（${maPreset}）：机位绕主体水平环绕${orbit}°、垂直俯仰${pitch}°，景别${shotName}${maRoll ? `，画面倾斜${maRoll}°荷兰角` : ""}${maFisheye ? "，鱼眼广角镜头、画面边缘桶形畸变" : ""}。以首帧/上游画面为基准换机位重新构图，主体形象、服装妆造、场景空间、光线方向与色彩严格一致，只改变观察角度与景别${maPromptOn && maPrompt.trim() ? `。补充提示词：${maPrompt.trim()}` : ""}`;
  const maEst = genEstimate({ ...node, type: "image", prompt: maInstruction });
  const applyMaPreset = (name: string) => {
    setMaPreset(name);
    const pr = MA_PRESETS.find((x) => x.name === name);
    if (!pr) return; // 自定义：保持当前参数
    setOrbit(pr.orbit); setPitch(pr.pitch); setShotIdx(pr.shotIdx);
    setMaRoll(pr.roll); setMaFisheye(pr.fisheye);
  };
  const manualOrbit = (v: number) => { setOrbit(Math.max(-180, Math.min(180, Math.round(v)))); setMaPreset("自定义"); };
  const manualPitch = (v: number) => { setPitch(Math.max(-90, Math.min(90, Math.round(v)))); setMaPreset("自定义"); };
  const manualShot = (v: number) => { setShotIdx(Math.max(0, Math.min(4, Math.round(v)))); setMaPreset("自定义"); };
  const resetMa = () => {
    setOrbit(MA_DEFAULTS.orbit); setPitch(MA_DEFAULTS.pitch); setShotIdx(MA_DEFAULTS.shotIdx);
    setMaRoll(0); setMaFisheye(false); setMaPreset("自定义"); setMaPrompt(""); setMaPromptOn(false);
  };
  const orbitRad = (orbit * Math.PI) / 180;
  const pitchRad = (pitch * Math.PI) / 180;
  const camX = 50 + Math.sin(orbitRad) * Math.cos(pitchRad) * 38;
  const camY = 50 - Math.sin(pitchRad) * 38;
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label={`${titles[kind] ?? "工具"} ${node.title}`}
        className={`${glass} flex max-h-[92dvh] w-full ${kind === "multi-angle" ? "max-w-[660px]" : "max-w-3xl"} flex-col overflow-y-auto rounded-[24px] p-4 sm:p-5`}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-white">{kind === "multi-angle" ? <>多角度编辑器 <span className="text-[12px] font-normal text-[#8a8a94]">· {node.title}</span></> : `${titles[kind] ?? "工具"} · ${node.title}`}</span>
          <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#d6d6dc] hover:bg-white/[0.16]"
            aria-label="关闭工具弹窗" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>

        {kind === "multi-angle" && (
          <div className="mt-3">
            {/* 预设胶囊：自定义默认选中，点预设滑杆与球面预览同步 */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="多角度预设">
              {["自定义", ...MA_PRESETS.map((pr) => pr.name)].map((name) => {
                const active = maPreset === name;
                return (
                  <button key={name} aria-label={`多角度预设 ${name}`} aria-pressed={active}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] transition-colors ${active ? "bg-white/[0.16] font-medium text-white ring-1 ring-white/25" : "bg-white/[0.05] text-[#c9c9d1] hover:bg-white/10"}`}
                    onClick={() => applyMaPreset(name)}>{name}</button>
                );
              })}
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-[248px_1fr]">
              {/* 左侧球面控制器：线框球 + 内嵌当前画面 + 相机图标，拖动改机位，箭头微调 */}
              <div className="relative h-[248px] overflow-hidden rounded-[20px] bg-white/[0.04] ring-1 ring-white/[0.06]">
                <div role="slider" aria-label="球面控制器（拖拽环绕俯仰）" aria-valuetext={`水平环绕${orbit}度 垂直俯仰${pitch}度 景别${shotName}`} tabIndex={0}
                  className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
                  onPointerDown={(e) => { dragSphere.current = { x: e.clientX, y: e.clientY, orbit, pitch }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
                  onPointerMove={(e) => {
                    const d = dragSphere.current; if (!d) return;
                    manualOrbit(d.orbit + (e.clientX - d.x) * 1.2);
                    manualPitch(d.pitch - (e.clientY - d.y) * 0.9);
                  }}
                  onPointerUp={() => { dragSphere.current = null; }}
                  onPointerCancel={() => { dragSphere.current = null; }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft") manualOrbit(orbit - 5);
                    if (e.key === "ArrowRight") manualOrbit(orbit + 5);
                    if (e.key === "ArrowUp") manualPitch(pitch + 5);
                    if (e.key === "ArrowDown") manualPitch(pitch - 5);
                  }}>
                  <svg viewBox="0 0 200 200" className="absolute left-1/2 top-1/2 h-[196px] w-[196px] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
                    <circle cx="100" cy="100" r="80" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
                    {[0, 30, 60, 90, 120, 150].map((k) => (
                      <ellipse key={`m${k}`} cx="100" cy="100" rx={Math.max(2, Math.abs(Math.cos(((orbit + k) * Math.PI) / 180)) * 80)} ry="80"
                        fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
                    ))}
                    {[-60, -30, 0, 30, 60].map((k) => {
                      const a = ((k + pitch) * Math.PI) / 180;
                      return (
                        <ellipse key={`p${k}`} cx="100" cy={100 - Math.sin(a) * 80} rx={Math.max(2, Math.cos(a) * 80)} ry={Math.max(1.5, Math.cos(a) * 16)}
                          fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
                      );
                    })}
                  </svg>
                  {/* 内嵌当前画面小图：随环绕/俯仰/景别/倾斜/鱼眼实时变形 */}
                  <span className={`absolute left-1/2 top-1/2 block w-[46%] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/30 ${maFisheye ? "rounded-[50%]" : "rounded-md"}`}
                    style={{ transform: `translate(-50%,-50%) perspective(420px) rotateY(${orbit * 0.32}deg) rotateX(${-pitch * 0.32}deg) rotate(${maRoll}deg) scale(${(MA_SHOT_SCALE[shotIdx] ?? 1) * (maFisheye ? 1.12 : 1)})`, transition: "transform 180ms ease" }}>
                    <img src={img} alt="多角度当前画面预览" draggable={false} className="block aspect-video w-full object-cover" />
                    {maFisheye && <span className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 50% 50%, transparent 52%, rgba(0,0,0,0.45) 100%)" }} />}
                  </span>
                  {/* 相机图标：随球面机位移动 */}
                  <span className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/40 backdrop-blur"
                    style={{ left: `${camX}%`, top: `${camY}%`, transition: "left 180ms ease, top 180ms ease" }} aria-hidden="true">
                    <Camera className="h-3.5 w-3.5" />
                  </span>
                </div>
                {/* 上下左右箭头微调（每次 5°） */}
                <button aria-label="多角度机位上移（俯仰加5度）" title="俯仰 +5°"
                  className="absolute left-1/2 top-1.5 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/12 hover:text-white"
                  onClick={() => manualPitch(pitch + 5)}><ChevronUp className="h-4 w-4" /></button>
                <button aria-label="多角度机位下移（俯仰减5度）" title="俯仰 -5°"
                  className="absolute bottom-1.5 left-1/2 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/12 hover:text-white"
                  onClick={() => manualPitch(pitch - 5)}><ChevronDown className="h-4 w-4" /></button>
                <button aria-label="多角度机位左移（环绕减5度）" title="环绕 -5°"
                  className="absolute left-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/12 hover:text-white"
                  onClick={() => manualOrbit(orbit - 5)}><ChevronLeft className="h-4 w-4" /></button>
                <button aria-label="多角度机位右移（环绕加5度）" title="环绕 +5°"
                  className="absolute right-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/12 hover:text-white"
                  onClick={() => manualOrbit(orbit + 5)}><ChevronRight className="h-4 w-4" /></button>
              </div>

              {/* 右侧滑杆：水平环绕 / 垂直俯仰 / 景别缩放（显示景别名） */}
              <div className="flex min-w-0 flex-col justify-center gap-4 text-[12.5px] text-[#c9c9d1]">
                <label className="flex items-center gap-2.5">
                  <span className="w-16 shrink-0">水平环绕</span>
                  <input aria-label="水平环绕滑杆" type="range" min={-180} max={180} step={1} value={orbit} className="min-w-0 flex-1 accent-sky-400"
                    onChange={(e) => manualOrbit(Number(e.target.value))} />
                  <span className="mono w-11 shrink-0 text-right text-white">{orbit}°</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <span className="w-16 shrink-0">垂直俯仰</span>
                  <input aria-label="垂直俯仰滑杆" type="range" min={-90} max={90} step={1} value={pitch} className="min-w-0 flex-1 accent-sky-400"
                    onChange={(e) => manualPitch(Number(e.target.value))} />
                  <span className="mono w-11 shrink-0 text-right text-white">{pitch}°</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <span className="w-16 shrink-0">景别缩放</span>
                  <input aria-label="景别缩放滑杆" type="range" min={0} max={4} step={1} value={shotIdx} className="min-w-0 flex-1 accent-sky-400"
                    onChange={(e) => manualShot(Number(e.target.value))} />
                  <span className="w-11 shrink-0 text-right text-white">{shotName}</span>
                </label>
                <div className="flex items-center gap-2.5">
                  <span className="w-16 shrink-0">提示词</span>
                  <button role="switch" aria-checked={maPromptOn} aria-label="多角度提示词开关"
                    className={`relative h-6 min-h-0 w-11 shrink-0 rounded-full transition-colors ${maPromptOn ? "bg-sky-400" : "bg-white/[0.14]"}`}
                    onClick={() => setMaPromptOn((v) => !v)}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${maPromptOn ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                  <span className="text-[11px] text-[#8a8a94]">{maPromptOn ? "补充描述会写进生成提示词" : "打开可补充描述"}</span>
                </div>
                {maPromptOn && (
                  <textarea aria-label="多角度补充提示词" rows={3} maxLength={1000}
                    className="w-full resize-y rounded-2xl border border-white/12 bg-black/30 px-3 py-2 text-[13px] leading-5 text-white placeholder:text-[#6f6f79]"
                    placeholder="补充描述，如：人物保持看向镜头，背景竹林与光线不变"
                    value={maPrompt} onChange={(e) => setMaPrompt(e.target.value)} />
                )}
              </div>
            </div>

            {/* 底部：左下重置参数，右下预估消耗 + 白色提交箭头 */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[12.5px] text-[#c9c9d1] hover:bg-white/10 hover:text-white"
                aria-label="重置多角度参数" onClick={resetMa}>
                <RotateCcw className="h-3.5 w-3.5" />重置参数
              </button>
              <span className="min-w-0 flex-1" />
              <span className="flex items-center gap-1 text-[11.5px] text-[#9c9ca6]" aria-label={`预估消耗 图片 ${node.ratio} ${node.resolution} 用量等级${maEst.level} 约${maEst.tokens}词元`}>
                <Zap className="h-3.5 w-3.5 text-sky-300" />
                预估消耗 · 图片 {node.ratio} · {node.resolution} · 用量{maEst.level} · 约{maEst.tokens}词元
              </span>
              <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#111113] shadow transition-transform hover:scale-105"
                aria-label="提交多角度生成" title="提交生成多角度图（回填下游多角度节点）"
                onClick={() => onDownstream("多角度", maInstruction, "image", {
                  shotSize: shotName, focal: MA_SHOT_FOCAL[shotIdx] ?? "35mm",
                  camera: pitch > 15 ? "俯拍" : pitch < -15 ? "仰拍" : "平视",
                  note: `多角度：${maPreset} · 环绕${orbit}° · 俯仰${pitch}° · ${shotName}`,
                })}>
                <ArrowUp className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-4 text-[#8a8a94]">提交后在首帧/当前节点下游建「多角度」图片节点并连线，Muse按新机位真生成，成品回填该节点；不消耗 LibTV/即梦积分，消耗 Muse 额度。</p>
          </div>
        )}

        {kind === "element" && (
          <div className="mt-3">
            <p className="text-[12px] text-[#9c9ca6]">点画面标记要编辑的元素位置，写清改成什么，确认后建下游节点由Muse局部重绘。</p>
            <div className="relative mx-auto mt-2 aspect-video w-full max-w-[560px] cursor-crosshair overflow-hidden rounded-[24px] bg-black ring-1 ring-white/20"
              onClick={(e) => {
                const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                setPoints((ps) => [...ps, { x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100), text: pointText.trim() }]);
                setPointText("");
              }}>
              <img src={img} alt="元素编辑画面" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
              {points.map((pt, i) => (
                <span key={i} className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-cyan-300 text-[11px] font-semibold text-black shadow"
                  style={{ left: `${pt.x}%`, top: `${pt.y}%` }}>{i + 1}</span>
              ))}
            </div>
            <div className="mx-auto mt-2 flex max-w-[560px] gap-1.5">
              <input aria-label="元素编辑说明" className="min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-2 text-[13px] text-white placeholder:text-[#6f6f79]"
                placeholder="先写说明再点画面标记，如：把剑换成发光蓝剑" value={pointText} onChange={(e) => setPointText(e.target.value)} />
              <button className="shrink-0 rounded-full bg-white/[0.08] px-3 py-2 text-[12px] text-[#e8e8ec]" aria-label="清除元素标记" onClick={() => setPoints([])}>清除标记</button>
            </div>
            {points.length > 0 && <p className="mx-auto mt-2 max-w-[560px] text-[12px] leading-5 text-[#c9c9d1]">{points.map((pt, i) => `${i + 1}. (${pt.x}%,${pt.y}%) ${pt.text || "编辑此处"}`).join("；")}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec]" aria-label="取消元素编辑" onClick={onClose}>取消</button>
              <button className="rounded-full bg-white px-5 py-2 text-[13px] font-medium text-[#111113]" aria-label="确认元素编辑生成" disabled={!points.length}
                onClick={() => onDownstream("元素编辑", `元素编辑：${points.map((pt, i) => `标记${i + 1}（画面${pt.x}%,${pt.y}%）${pt.text || "优化此处元素"}`).join("；")}。其余画面、角色与场景保持不变，融合自然无痕`, "image")}>
                确认生成
              </button>
            </div>
          </div>
        )}

        {kind === "editor-full" && (
          <div className="mt-3">
            <div className="relative mx-auto aspect-video w-full max-w-[640px] overflow-hidden rounded-[24px] bg-black ring-1 ring-white/20">
              <img src={img} alt="全屏编辑预览" draggable={false} className="absolute inset-0 h-full w-full object-cover"
                style={{ filter, transform: `rotate(${node.rotate ?? 0}deg) scaleX(${node.flipX ? -1 : 1})` }} />
            </div>
            <div className="mx-auto mt-3 grid max-w-[640px] grid-cols-2 gap-x-5 gap-y-2 text-[12px] text-[#c9c9d1] max-md:grid-cols-1">
              {([["亮度", bright, setBright, 40, 170], ["对比度", contrast, setContrast, 40, 180], ["饱和度", saturate, setSaturate, 0, 220], ["色相", hue, setHue, -90, 90], ["虚化", blur, setBlur, 0, 12]] as [string, number, (v: number) => void, number, number][]).map(([label, val, set, min, max]) => (
                <label key={label} className="flex items-center gap-2">{label}
                  <input aria-label={`${label}滑杆`} type="range" min={min} max={max} value={val} className="flex-1 accent-white" onChange={(e) => set(Number(e.target.value))} />
                  <span className="mono w-10">{val}</span></label>
              ))}
              <span className="flex items-center gap-1.5">
                <button className="rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-[#e8e8ec]" aria-label="编辑器旋转" onClick={() => onPatch({ rotate: ((node.rotate ?? 0) + 90) % 360 })}>旋转</button>
                <button className="rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-[#e8e8ec]" aria-label="编辑器镜像" onClick={() => onPatch({ flipX: !node.flipX })}>镜像</button>
                <button className="rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-[#e8e8ec]" aria-label="编辑器重置调整"
                  onClick={() => { setBright(100); setContrast(100); setSaturate(100); setHue(0); setBlur(0); }}>重置</button>
              </span>
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec]" aria-label="取消全屏编辑" onClick={onClose}>取消</button>
              <button className="rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec]" aria-label="按调整重新生成"
                onClick={() => onDownstream("画面调整", `画面调整：亮度${bright}%、对比${contrast}%、饱和${saturate}%、色相${hue}°，保持主体构图不变`, "image")}>按调整重新生成</button>
              <button className="rounded-full bg-white px-5 py-2 text-[13px] font-medium text-[#111113]" aria-label="保存编辑到节点" onClick={bake}>保存到节点</button>
            </div>
          </div>
        )}

        {kind === "history" && (() => {
          const titleOf = (nodeId: string) => doc.projects.flatMap((p) => p.nodes).find((n) => n.id === nodeId)?.title;
          const nodeJobs = jobs.filter((j) => j.nodeId === node.id);
          const jobUrls = new Set(nodeJobs.map((j) => j.resultUrl).filter(Boolean));
          const extraHistory = (node.history ?? []).filter((h) => !h.url || !jobUrls.has(h.url));
          const currentUrl = node.type === "video" ? node.videoUrl : node.refUrl;
          const toggleCompare = (url: string, label: string, kind: string) => {
            setCompareSel((prev) => prev.some((c) => c.url === url)
              ? prev.filter((c) => c.url !== url)
              : [...prev.slice(-1), { url, label, kind }]);
          };
          const versionRow = (opts: {
            key: string; url?: string; kind: string; title: string; at: string;
            prompt?: string; seed?: number; variation?: string; error?: string;
            refsUsed?: GenJob["refsUsed"]; status?: string; text?: GenTextData;
          }) => {
            const isCurrent = !!opts.url && opts.url === currentUrl;
            const inCompare = !!opts.url && compareSel.some((c) => c.url === opts.url);
            return (
              <div key={opts.key} className={`flex items-start gap-2.5 rounded-2xl px-3 py-2 ${isCurrent ? "bg-cyan-300/[0.1] ring-1 ring-cyan-200/40" : "bg-white/[0.04]"}`}>
                {opts.url
                  ? opts.kind === "video"
                    ? <video src={opts.url} className="h-16 w-24 shrink-0 rounded-xl bg-black object-cover" muted playsInline preload="metadata" aria-label={`${opts.title} 视频版本`} />
                    : <img src={opts.url} alt={`${opts.title} 图片版本`} className="h-16 w-24 shrink-0 rounded-xl object-cover" draggable={false} />
                  : <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[11px] text-[#8a8a94]">{opts.status ?? "无成品"}</span>}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-white">
                    {opts.title}
                    {isCurrent && <span className="rounded-full bg-cyan-300 px-1.5 py-px text-[10px] font-medium text-[#0b2b33]">当前版</span>}
                    {opts.seed ? <span className="mono text-[11px] text-[#9c9ca6]">种子 #{opts.seed}</span> : null}
                    {opts.variation ? <span className="rounded-full bg-white/[0.08] px-1.5 py-px text-[10px] text-[#d6d6dc]">{opts.variation}</span> : null}
                  </span>
                  <span className="block text-[11px] text-[#8a8a94]">{opts.at}{opts.error ? ` · ${opts.error}` : ""}</span>
                  {opts.text
                    ? (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[11px] text-cyan-200" aria-label={`看这次给它的完整文本 ${opts.title}`}>
                          看这次给它的完整文本（提示词/负面词/参数/参考清单，可复制可复用）
                        </summary>
                        <span className="mt-1.5 block">
                          <GenTextView data={opts.text} showToast={showToast}
                            onReuse={(d) => { onClose(); onReuseText(d); }} />
                        </span>
                      </details>
                    )
                    : (
                      <span className="mt-1 block text-[11px] leading-4 text-amber-200/80">
                        这版没有生成文本记录（旧版或上传/编辑保存），当时给它的文本找不回来了，不编造。
                      </span>
                    )}
                </span>
                <span className="flex shrink-0 flex-col gap-1.5">
                  {opts.url && !isCurrent && (
                    <button className="rounded-full bg-white px-3 py-1 text-[12px] font-medium text-[#111113]" aria-label={`恢复版本 ${opts.title}`}
                      onClick={() => {
                        onPatch(opts.kind === "video" ? { videoUrl: opts.url, status: "已完成" } : { refUrl: opts.url, status: "已完成" });
                        showToast("已恢复该版本到节点，刷新也不会被贴回新版");
                        onClose();
                      }}>恢复</button>
                  )}
                  {opts.url && (
                    <button className={`rounded-full px-3 py-1 text-[12px] ${inCompare ? "bg-amber-300 font-medium text-[#231a05]" : "bg-white/[0.08] text-[#e8e8ec] hover:bg-white/12"}`}
                      aria-label={`${inCompare ? "取消对比" : "加入对比"} ${opts.title}`} aria-pressed={inCompare}
                      onClick={() => toggleCompare(opts.url!, `${opts.title}${opts.seed ? ` #${opts.seed}` : ""}`, opts.kind)}>
                      {inCompare ? "对比中" : "对比"}
                    </button>
                  )}
                </span>
              </div>
            );
          };
          return (
            <div className="mt-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-[200px] flex-1 text-[12px] leading-5 text-[#9c9ca6]">
                  每次生成都留一版（图+提示词+种子+时间）。不满意不用删，重新生成就是新版；删掉当前图，历史版本也都还在。
                </p>
                {currentUrl && (
                  <button className="shrink-0 rounded-full bg-rose-400/[0.12] px-3 py-1.5 text-[12px] text-rose-200 hover:bg-rose-400/25"
                    aria-label="清除当前图保留历史"
                    onClick={() => {
                      onPatch(node.type === "video" ? { videoUrl: "", status: "待生成" } : { refUrl: "", status: "待生成" });
                      showToast("当前图已清除，历史版本都还在，点恢复就能找回");
                    }}>
                    清除当前图（历史保留）
                  </button>
                )}
              </div>
              {compareSel.length === 2 && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/30 p-2" aria-label="两版对比">
                  {compareSel.map((c) => (
                    <figure key={c.url} className="min-w-0">
                      {c.kind === "video"
                        ? <video src={c.url} className="aspect-video w-full rounded-xl bg-black object-contain" controls playsInline aria-label={`对比 ${c.label}`} />
                        : <img src={c.url} alt={`对比 ${c.label}`} className="aspect-video w-full rounded-xl object-contain" draggable={false} />}
                      <figcaption className="mt-1 truncate text-center text-[11px] text-[#c9c9d1]">{c.label}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {compareSel.length === 1 && <p className="text-[11px] text-amber-200/90">已选一版，再点另一版的「对比」并排看。</p>}
              {nodeJobs.map((j) => versionRow({
                key: j.id, url: j.resultUrl || undefined, kind: j.kind,
                title: `${j.kind === "video" ? "视频生成" : "图片生成"}${batchLabelOf(j) ? ` · ${batchLabelOf(j)}` : ""} · ${j.status === "done" ? "已完成" : j.status === "failed" ? "失败" : j.status === "queued" ? "排队中" : "生成中"}`,
                at: new Date(j.createdAt).toLocaleString("zh-CN"),
                prompt: j.prompt || undefined, seed: j.seed || undefined,
                variation: j.variation || undefined, error: j.error || undefined,
                refsUsed: j.refsUsed, status: j.status === "failed" ? "失败" : "生成中",
                text: jobTextData(j, jobs, titleOf),
              }))}
              {extraHistory.map((h, i) => versionRow({
                key: `${h.at}-${i}`, url: h.url, kind: node.type === "video" ? "video" : "image",
                title: h.label, at: new Date(h.at).toLocaleString("zh-CN"),
                prompt: h.prompt, seed: h.seed, variation: h.variation,
                text: h.prompt ? {
                  kind: node.type === "video" ? "video" : "image",
                  prompt: h.prompt, negative: h.negative, dialogue: h.dialogue,
                  instruction: h.instruction, paramsSummary: h.paramsSummary,
                  seed: h.seed, variation: h.variation, refsLabel: h.refsLabel,
                  atLabel: new Date(h.at).toLocaleString("zh-CN"),
                  recordComplete: h.negative !== undefined,
                  compare: mostSimilarJob(h.prompt, jobs, { excludeJobId: h.jobId, kind: node.type === "video" ? "video" : "image", titleOf }) ?? undefined,
                } : undefined,
              }))}
              {nodeJobs.length === 0 && extraHistory.length === 0 && (
                <p className="py-6 text-center text-[13px] text-[#9c9ca6]">还没有版本。点「Muse生成」后，每一版都会留在这里可恢复、可对比。</p>
              )}
            </div>
          );
        })()}

        {kind === "annotate" && (
          <div className="mt-3">
            <div className="flex flex-wrap gap-1.5">
              {(node.annotations ?? []).map((a) => (
                <span key={a} className="flex items-center gap-1 rounded-full bg-amber-300/85 px-2.5 py-1 text-[12px] font-medium text-black">
                  {a}
                  <button aria-label={`删除标注 ${a}`} onClick={() => onPatch({ annotations: (node.annotations ?? []).filter((x) => x !== a) })}>×</button>
                </span>
              ))}
              {(node.annotations ?? []).length === 0 && <span className="text-[12px] text-[#8a8a94]">还没有标注，标注会显示在节点卡面上。</span>}
            </div>
            <div className="mt-3 flex gap-1.5">
              <input aria-label="新标注内容" className="min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-2 text-[13px] text-white placeholder:text-[#6f6f79]"
                placeholder="如：待用户确认 / 重点镜头" value={note} onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && note.trim()) { onPatch({ annotations: [...(node.annotations ?? []), note.trim()] }); setNote(""); } }} />
              <button className="shrink-0 rounded-full bg-white px-4 py-2 text-[13px] font-medium text-[#111113]" aria-label="添加标注"
                onClick={() => { if (!note.trim()) { showToast("先写标注内容"); return; } onPatch({ annotations: [...(node.annotations ?? []), note.trim()] }); setNote(""); showToast("标注已加到节点卡面"); }}>添加标注</button>
            </div>
          </div>
        )}

        {(kind === "rate" || kind === "tags") && (
          <div className="mt-3">
            <p className="text-[12px] text-[#8a8a94]">评级</p>
            <div className="mt-1 flex gap-1" role="group" aria-label="节点评级">
              {[1, 2, 3, 4, 5].map((r) => (
                <button key={r} aria-label={`评级 ${r} 星`} aria-pressed={(node.rating ?? 0) === r}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-[18px] ${(node.rating ?? 0) >= r ? "bg-amber-300 text-black" : "bg-white/[0.07] text-[#8a8a94] hover:text-white"}`}
                  onClick={() => { onPatch({ rating: (node.rating ?? 0) === r ? 0 : r }); showToast(`评级 ${r} 星`); }}>★</button>
              ))}
              <button className={`ml-2 rounded-full px-3 py-1.5 text-[12px] ${node.fav ? "bg-amber-300 font-medium text-black" : "bg-white/[0.07] text-[#e8e8ec]"}`}
                aria-label="收藏节点开关" aria-pressed={!!node.fav} onClick={() => onPatch({ fav: !node.fav })}>
                {node.fav ? "★ 已收藏" : "☆ 收藏"}
              </button>
            </div>
            <p className="mt-4 text-[12px] text-[#8a8a94]">标签（节点列表可按标签筛选）</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(node.tags ?? []).map((t) => (
                <span key={t} className="flex items-center gap-1 rounded-full bg-cyan-300/15 px-2.5 py-1 text-[12px] text-cyan-100">
                  {t}
                  <button aria-label={`删除标签 ${t}`} onClick={() => onPatch({ tags: (node.tags ?? []).filter((x) => x !== t) })}>×</button>
                </span>
              ))}
            </div>
            <div className="mt-2.5 flex gap-1.5">
              <input aria-label="新标签" className="min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-2 text-[13px] text-white placeholder:text-[#6f6f79]"
                placeholder="如：开场 / 高潮 / 待重拍" value={tag} onChange={(e) => setTag(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && tag.trim()) { onPatch({ tags: Array.from(new Set([...(node.tags ?? []), tag.trim()])) }); setTag(""); } }} />
              <button className="shrink-0 rounded-full bg-white px-4 py-2 text-[13px] font-medium text-[#111113]" aria-label="添加标签"
                onClick={() => { if (!tag.trim()) { showToast("先写标签"); return; } onPatch({ tags: Array.from(new Set([...(node.tags ?? []), tag.trim()])) }); setTag(""); }}>添加标签</button>
            </div>
          </div>
        )}

        {kind === "movements" && (() => {
          const allMoves = [...MOVEMENTS_23, ...(doc.customMovements ?? []).map((c) => ({ ...c, img: PRESET_IMG.rhythmBeat }))];
          const written = hasMovement(node) ? node.movement : "";
          return (
          <div className="mt-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/12 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#8a8a94]" />
              <input aria-label="搜索运镜" className="w-full bg-transparent text-[13px] text-white placeholder:text-[#6f6f79]" placeholder="搜索运镜（共23种）" value={moveQuery} onChange={(e) => setMoveQuery(e.target.value)} />
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 max-md:grid-cols-2">
              {allMoves
                .filter((m) => !moveQuery || m.name.includes(moveQuery) || m.desc.includes(moveQuery))
                .map((m) => {
                  const fav = (doc.favMovements ?? []).includes(m.name);
                  const active = selectedMove === m.name;
                  return (
                    <div key={m.name} className={`relative overflow-hidden rounded-2xl text-left ${active ? "ring-2 ring-[#2f7bff]" : "ring-1 ring-white/10"}`}>
                      <button aria-label={`${active ? "取消选择" : "选择"}运镜 ${m.name}`} aria-pressed={active} className="block w-full text-left" title={m.desc}
                        onClick={() => setSelectedMove(active ? "" : m.name)}>
                        <img src={m.img} alt={`${m.name} 运镜预览`} className="h-16 w-full object-cover" draggable={false} />
                        {active && (
                          <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2f7bff] text-white">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )}
                        <span className="block px-2 py-1.5">
                          <span className="block text-[12px] font-medium text-white">{m.name}{active ? " · 已选，再点取消" : written === m.name ? " · 已写入" : ""}</span>
                          <span className="line-clamp-1 block text-[10.5px] text-[#8a8a94]">{m.desc}</span>
                        </span>
                      </button>
                      <button aria-label={`${fav ? "取消收藏运镜" : "收藏运镜"} ${m.name}`} aria-pressed={fav}
                        className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-[13px] ${fav ? "bg-amber-300 text-black" : "bg-black/55 text-white"}`}
                        onClick={() => updateDoc((d) => ({ ...d, favMovements: fav ? (d.favMovements ?? []).filter((x) => x !== m.name) : [...(d.favMovements ?? []), m.name] }))}>★</button>
                    </div>
                  );
                })}
            </div>
            <div className="sticky bottom-0 z-10 -mx-1 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[#1d1d21]/95 px-2.5 py-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.45)] backdrop-blur">
              <span className="min-w-0 flex-1 text-[12px] leading-5 text-[#9c9ca6]" role="status">
                {selectedMove
                  ? `已选：${selectedMove}，再点一次卡片取消；点「确定」写入提示词，点「取消」不改动`
                  : written === "固定"
                    ? "已选固定机位（在右侧镜头参数里选的，生成时生效）；点一张运镜卡可改，点「清除运镜」去掉，点「取消」不改动"
                    : written
                      ? `已取消选择：点「确定」清除已写入的运镜「${written}」并删提示词运镜词，点「取消」保持不变`
                      : "未选择运镜：点一张卡选择，再点一次取消"}
              </span>
              <button className="shrink-0 rounded-full bg-rose-400/[0.14] px-4 py-2 text-[13px] text-rose-200 hover:bg-rose-400/25 disabled:opacity-40"
                aria-label="清除运镜" disabled={!written && !selectedMove}
                onClick={() => { if (written) { onClearMovement(); onClose(); } else setSelectedMove(""); }}>
                清除运镜
              </button>
              <button className="shrink-0 rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-[#e8e8ec] hover:bg-white/[0.14]"
                aria-label="取消选择运镜" onClick={onClose}>取消</button>
              <button className="shrink-0 rounded-full bg-white px-5 py-2 text-[13px] font-medium text-[#111113] disabled:opacity-40"
                aria-label="确定运镜" disabled={!selectedMove && !written}
                onClick={() => {
                  if (selectedMove) {
                    const item = allMoves.find((m) => m.name === selectedMove);
                    onApplyMovement(selectedMove, item?.desc ?? "");
                  } else if (written && written !== "固定") onClearMovement();
                  onClose();
                }}>
                确定
              </button>
            </div>
            <div className="mt-3 rounded-2xl bg-white/[0.04] p-2.5">
              <p className="text-[12px] font-medium text-white">新建运镜</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <input aria-label="自定义运镜名称" className="w-36 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[12px] text-white placeholder:text-[#6f6f79]" placeholder="运镜名称" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                <input aria-label="自定义运镜描述" className="min-w-[180px] flex-1 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[12px] text-white placeholder:text-[#6f6f79]" placeholder="运镜描述：机位怎么动、速度、情绪" value={customDesc} onChange={(e) => setCustomDesc(e.target.value)} />
                <button className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111113]" aria-label="新建自定义运镜"
                  onClick={() => {
                    if (!customName.trim() || !customDesc.trim()) { showToast("运镜名称和描述都要写"); return; }
                    updateDoc((d) => ({ ...d, customMovements: [...(d.customMovements ?? []), { name: customName.trim(), desc: customDesc.trim() }] }));
                    setSelectedMove(customName.trim());
                    setCustomName(""); setCustomDesc(""); showToast("自定义运镜已新建并选中，点「确定」写入");
                  }}>新建</button>
              </div>
            </div>
          </div>
          );
        })()}

        {kind === "toolbar-custom" && (
          <div className="mt-3">
            <p className="text-[12px] leading-5 text-[#9c9ca6]">工具条上常驻 5 个槽位，在工具条上拖拽可排序；在这里点选替换槽位内容。</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="当前工具栏槽位">
              {(doc.toolbarSlots ?? ["扩图", "抠图", "擦除", "人像质感", "提示词反推"]).slice(0, 5).map((name, i) => (
                <span key={`${name}-${i}`} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#111113]">槽{i + 1} · {name}</span>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5 max-md:grid-cols-2">
              {ALL_FEATURES.filter((f) => f.kind !== "preset").map((f) => {
                const slots = doc.toolbarSlots ?? ["扩图", "抠图", "擦除", "人像质感", "提示词反推"];
                const inSlots = slots.includes(f.name);
                return (
                  <button key={f.name} aria-label={`${inSlots ? "移出工具栏" : "加入工具栏"} ${f.name}`} aria-pressed={inSlots}
                    className={`rounded-2xl px-2.5 py-2 text-left text-[12px] ${inSlots ? "bg-cyan-300/20 text-cyan-100" : "bg-white/[0.05] text-[#e8e8ec] hover:bg-white/[0.1]"}`}
                    onClick={() => {
                      if (inSlots) updateDoc((d) => ({ ...d, toolbarSlots: (d.toolbarSlots ?? slots).filter((x) => x !== f.name) }));
                      else updateDoc((d) => ({ ...d, toolbarSlots: [...(d.toolbarSlots ?? slots), f.name].slice(-5) }));
                      showToast(inSlots ? `「${f.name}」已移出工具栏` : `「${f.name}」已加入工具栏（保留最近5个）`);
                    }}>
                    {f.name}<span className="block truncate text-[10.5px] text-[#8a8a94]">{f.group} · {f.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= 提示词重复对比：为什么两张成品会一模一样 =================
 * 实查（2026-12-28 两张三视图）：「图片·三视图」提示词 11586 字 =
 * 开头 370 字中文设定表 + 11216 字英文长提示词；「图片·三视图·3」
 * 的 11216 字正是那段英文逐字原样。两次 refsUsed/textRefsUsed 都为空、
 * contextUsed 为空、种子不同（669430539 / 708134555）、成品文件不同，
 * 不是偷参考、不是缓存复用旧图——是同一条长提示词把脸、发型、服装、
 * 三视图构图全锁死了，换种子也必然像。两次当时还都带旧版默认镜头
 * 参数（中景/固定/35mm/f4/5600K/自然光/电影感写实，参数修复前生成），
 * 进一步把质感推向同一方向；现在没选的参数已清成未选不再注入。
 * 这里把对比做成界面证据：生成前在面板警告，生成后在生成文本里
 * 展示与最相似已有成品的段落重合率、差异段、参考清单与种子，
 * 并明说改哪几处才会不一样，不让用户再对着两张一样的图猜。 */
interface PromptCompareEvidence {
  otherTitle: string; otherAtLabel: string; otherSeed?: number;
  overlapPct: number; sharedSegs: number; shorterSegs: number;
  thisLen: number; otherLen: number;
  containment: "this-in-other" | "other-in-this" | "equal" | null;
  extraChars: number;
  onlyThis: string[]; onlyOther: string[];
  sharedDims: string[]; advice: string[];
  otherRefsLabel: string; otherParamsSummary?: string;
}
const PROMPT_DIMS: { label: string; re: RegExp; advice: string }[] = [
  { label: "构图布局（三视图/特写占比）", re: /turnaround|three full-body|character reference sheet|strict layout|三视图|正面.{0,6}侧面.{0,6}背面/i,
    advice: "构图：删掉/改掉三视图+右侧大特写的布局段（如 STRICT LAYOUT、left 60%/right 40%），换成单人全身、半身或带场景的构图" },
  { label: "脸型五官", re: /oval face|almond-shaped|beauty mark|facial|鹅蛋脸|五官|眼尾|唇色/i,
    advice: "脸：改脸型、眼形、眉形、鼻唇和标志痣的描述段——只改一两个形容词没用，整段五官描述都要换" },
  { label: "发型发饰", re: /half-up|hairpin|半束|发簪|黑色长发|long[^\n]{0,30}black hair/i,
    advice: "发型发饰：换束发方式、发长和发饰（如改高马尾/盘发、去掉银簪换木簪或发带）" },
  { label: "服装颜色材质纹样", re: /gauze robe|smoky[^\n]{0,20}green|bamboo leaves|交领|纱质|青灰|烟青|竹叶纹/i,
    advice: "服装：换主色、材质和纹样（如烟青竹叶纱换月白无纹/深红织锦），颜色词在提示词里出现很多次，要全段一起改" },
  { label: "武器道具", re: /jian sword|scabbard|长剑|剑鞘|直剑/i,
    advice: "道具：换武器形制或拿法（如换短刀/长枪、剑入鞘背在身后），或直接去掉武器" },
  { label: "背景", re: /studio background|light gray[^\n]{0,20}background|纯色背景|影棚背景|棚拍/i,
    advice: "背景：换掉浅灰影棚底，写具体场景（竹林/湖边/室内）或换深色背景" },
  { label: "年龄身材气质", re: /24-year-old|168\s*(cm|centimeters)|24岁|168cm|slender|清冷|疏离/i,
    advice: "人物设定：改年龄感、身高体型和气质词（如 24 岁清冷换 30 岁英气），并同步改五官段" },
  { label: "光影质感", re: /diffused[^\n]{0,30}lighting|photorealistic|电影感写实|自然光|studio lighting/i,
    advice: "光影：换光源方向和质感（如柔和棚光换逆光/夜景灯笼光），只改光影只能拉开氛围、换不了人" },
];
const promptSegCache = new Map<string, Map<string, string>>();
function promptSegments(prompt: string, cacheKey?: string): Map<string, string> {
  if (cacheKey) {
    const hit = promptSegCache.get(cacheKey);
    if (hit) return hit;
  }
  const out = new Map<string, string>();
  for (const part of prompt.split(/[\n。；;]+|(?<=[.!?])\s+/)) {
    const norm = part.toLowerCase().replace(/[^0-9a-z\u4e00-\u9fff]+/g, "");
    if (norm.length >= 8 && !out.has(norm)) out.set(norm, part.trim());
  }
  if (cacheKey) {
    if (promptSegCache.size > 200) promptSegCache.clear();
    promptSegCache.set(cacheKey, out);
  }
  return out;
}
function refsLabelOfJob(j: GenJob): string {
  return j.refsUsed.length || j.textRefsUsed.length
    ? [...j.refsUsed.map((r) => `参考图「${r.title}」`), ...j.textRefsUsed.map((r) => `文字参考「${r.title}」`)].join("、")
    : "无参考图、无文字参考";
}
function comparePrompts(thisPrompt: string, other: GenJob, titleOf?: (nodeId: string) => string | undefined, thisSegs?: Map<string, string>): PromptCompareEvidence {
  const a = thisSegs ?? promptSegments(thisPrompt);
  const b = promptSegments(other.prompt, `${other.id}:${other.prompt.length}`);
  let shared = 0;
  const onlyThis: string[] = []; const onlyOther: string[] = [];
  for (const [k, v] of a) { if (b.has(k)) shared++; else if (onlyThis.length < 4) onlyThis.push(v); }
  for (const [k, v] of b) { if (!a.has(k) && onlyOther.length < 4) onlyOther.push(v); }
  const shorterSegs = Math.max(1, Math.min(a.size, b.size));
  const t = thisPrompt.trim(); const o = other.prompt.trim();
  const containment = t === o ? "equal" as const
    : t.length >= 40 && o.includes(t) ? "this-in-other" as const
    : o.length >= 40 && t.includes(o) ? "other-in-this" as const : null;
  const sharedDims = PROMPT_DIMS.filter((d) => d.re.test(thisPrompt) && d.re.test(other.prompt));
  return {
    otherTitle: titleOf?.(other.nodeId) ?? "已有成品",
    otherAtLabel: new Date(other.createdAt).toLocaleString("zh-CN"),
    otherSeed: other.seed || undefined,
    overlapPct: Math.round((shared / shorterSegs) * 100),
    sharedSegs: shared, shorterSegs,
    thisLen: thisPrompt.length, otherLen: other.prompt.length,
    containment, extraChars: Math.abs(o.length - t.length),
    onlyThis, onlyOther,
    sharedDims: sharedDims.map((d) => d.label),
    advice: sharedDims.map((d) => d.advice).slice(0, 5),
    otherRefsLabel: refsLabelOfJob(other),
    otherParamsSummary: other.paramsSummary || undefined,
  };
}
/** 与已有成品里最像的一条对比；重合率不够高就不打扰（阈值 60%） */
function mostSimilarJob(prompt: string, jobs: GenJob[], opts: {
  excludeJobId?: string; kind?: "image" | "video"; currentNodeId?: string;
  titleOf?: (nodeId: string) => string | undefined;
}): PromptCompareEvidence | null {
  if (prompt.trim().length < 40) return null;
  let best: PromptCompareEvidence | null = null;
  let bestScore = -1;
  const thisSegs = promptSegments(prompt);
  for (const j of jobs) {
    if (j.status !== "done" || !j.prompt || j.id === opts.excludeJobId) continue;
    if (opts.kind && j.kind !== opts.kind) continue;
    const ev = comparePrompts(prompt, j, opts.titleOf, thisSegs);
    if (ev.sharedSegs < 2 && !ev.containment) continue;
    // 同分时优先全文相同、再优先其他节点的成品（面板里别只跟自己比）
    const score = ev.overlapPct * 10
      + (opts.currentNodeId && j.nodeId !== opts.currentNodeId ? 5 : 0)
      + (ev.containment === "equal" ? 3 : ev.containment ? 2 : 0);
    if (!best || score > bestScore) { best = ev; bestScore = score; }
  }
  return best && (best.overlapPct >= 60 || best.containment) ? best : null;
}
const truncSeg = (s: string) => (s.length > 72 ? `${s.slice(0, 72)}…` : s);
function legacyDefaultsIn(params?: string): boolean {
  if (!params) return false;
  return ["景别 中景", "运镜 固定", "焦距 35mm", "光圈 f4", "色温 5600K", "灯光 自然光", "风格 电影感写实"]
    .filter((x) => params.includes(x)).length >= 4;
}
function compareEvidenceLines(ev: PromptCompareEvidence, thisSeed?: number, thisRefsLabel?: string, thisParamsSummary?: string, panel?: boolean): string[] {
  const lines: string[] = [];
  lines.push(`与已有成品「${ev.otherTitle}」（${ev.otherAtLabel}${ev.otherSeed ? `，种子 #${ev.otherSeed}` : ""}）的提示词对比：短的那条共 ${ev.shorterSegs} 段，其中 ${ev.sharedSegs} 段与对方逐字相同，重合 ${ev.overlapPct}%（这条 ${ev.thisLen} 字 / 对方 ${ev.otherLen} 字）。`);
  if (ev.containment === "equal") lines.push("两条提示词全文一字不差。");
  else if (ev.containment === "this-in-other") lines.push(`这条提示词全文被对方提示词完整包含：对方只多出约 ${ev.extraChars} 字（差异见下），画面描述没有任何新增。`);
  else if (ev.containment === "other-in-this") lines.push(`对方提示词全文被这条完整包含：这条只多出约 ${ev.extraChars} 字，主体画面描述还是同一套。`);
  if (ev.onlyOther.length) lines.push(`只有对方有：${ev.onlyOther.map((s) => `「${truncSeg(s)}」`).join("；")}`);
  if (ev.onlyThis.length) lines.push(`只有这条有：${ev.onlyThis.map((s) => `「${truncSeg(s)}」`).join("；")}`);
  if (!ev.onlyOther.length && !ev.onlyThis.length) lines.push("两边没有独有的画面段落，差异只在标点/分段。");
  const thisRefs = thisRefsLabel ?? "";
  const bothNoRefs = ev.otherRefsLabel.startsWith("无参考") && thisRefs.startsWith("无参考");
  const seedNote = panel
    ? `本次参考清单也为空${thisSeed && ev.otherSeed && thisSeed !== ev.otherSeed ? "、待用种子与对方不同" : ""}；若仍按这条提示词生成，新图与对方相似将主要来自提示词重复，不是参考图带偏——本次根本没带任何参考。想不一样先改下面几处再生成，别白耗一次生成。`
    : thisSeed && ev.otherSeed
    ? (thisSeed !== ev.otherSeed ? "两次参考清单都为空、种子也不同，所以成品像不是偷参考、不是缓存复用旧图，是同一条长提示词把画面锁死了——提示词写得越细，两次出图必然越像。"
      : "两次参考清单都为空、种子也相同，同一条提示词加同一种子，出图必然几乎一样。")
    : "两次参考清单都为空（种子记录不完整），成品像主要来自同一条长提示词把画面锁死了——提示词写得越细，两次出图必然越像。";
  lines.push(`参考与种子：对方参考清单「${ev.otherRefsLabel}」${ev.otherSeed ? `、种子 #${ev.otherSeed}` : ""}${thisSeed ? `；${panel ? "本次待用种子" : "这边种子"} #${thisSeed}${ev.otherSeed && ev.otherSeed !== thisSeed ? "（不同）" : ""}` : ""}。${bothNoRefs
    ? seedNote
    : "提示词本身重复到这个程度，已经足以让两张成品高度相似。"}`);
  if (legacyDefaultsIn(ev.otherParamsSummary) || legacyDefaultsIn(thisParamsSummary)) {
    lines.push("另外，对方那次还带了旧版默认镜头参数（中景/固定机位/35mm/f4/5600K/自然光/电影感写实），把光影质感也推向同一方向。那是参数修复前生成的；现在没主动选的参数已清成未选、不再注入——但只清参数改变不了提示词锁死的脸、服装和构图。");
  }
  if (ev.sharedDims.length) lines.push(`两条共同锁死的维度：${ev.sharedDims.join("、")}。`);
  return lines;
}
function SimilarityEvidence({ ev, thisSeed, thisRefsLabel, thisParamsSummary, panel }: {
  ev: PromptCompareEvidence; thisSeed?: number; thisRefsLabel?: string; thisParamsSummary?: string; panel?: boolean;
}) {
  /* 生成面板里默认折成一行摘要（重复率 + 与哪条重复 + 展开按钮），点开才看详情，
     详情限高内部滚动——警告再长也不占大半面板、不挤走提示词输入区。
     成品文本回看里默认展开，证据直接可见 */
  const [open, setOpen] = useState(!panel);
  return (
    <div className="mt-2 rounded-xl bg-rose-400/[0.09] px-2.5 py-1.5 text-[11.5px] leading-5 text-rose-100"
      role="alert" aria-label="提示词与已有成品重复提醒">
      <div className="flex items-center gap-2">
        <p className={`min-w-0 flex-1 font-medium text-rose-50 ${open ? "" : "truncate"}`}>
          {panel
            ? `⚠ 这条提示词与已有成品「${ev.otherTitle}」重复 ${ev.overlapPct}%，再生成大概率还是同一张脸、同一套服装构图`
            : `为什么和「${ev.otherTitle}」这么像：提示词重复 ${ev.overlapPct}%`}
        </p>
        <button className="shrink-0 rounded-full bg-white/[0.1] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/[0.2]"
          aria-label={open ? "收起重复提醒详情" : "展开重复提醒详情"} aria-expanded={open}
          onClick={() => setOpen((v) => !v)}>{open ? "收起" : "展开"}</button>
      </div>
      {open && (
        <div className="mt-1 max-h-44 overflow-y-auto overscroll-contain pr-1">
          {compareEvidenceLines(ev, thisSeed, thisRefsLabel, thisParamsSummary, panel).map((l, i) => (
            <p key={i} className="mt-1">{l}</p>
          ))}
          {ev.advice.length > 0 && (
            <p className="mt-1.5">
              <span className="font-medium text-rose-50">想不一样，改这几处（只换种子/变化强度/分辨率/负面词换不了人）：</span>
              {ev.advice.map((a, i) => <span key={i} className="block pl-3">{i + 1}. {a}</span>)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ================= 灯箱：成品放大看 ================= */
/* ================= 生成文本回看：每个成品都能看当时给它的全部文本 ================= */
interface GenTextData {
  kind: "image" | "video";
  prompt: string;
  negative?: string; dialogue?: string; instruction?: string;
  paramsSummary?: string; seed?: number; variation?: string; batchLabel?: string;
  refsUsed?: GenJob["refsUsed"]; textRefsUsed?: GenJob["textRefsUsed"]; refsLabel?: string;
  /** 每张参考图的传入结果记录（标题/字节/路径/结果），旧任务无记录 */
  refReport?: string;
  atLabel?: string; statusLabel?: string;
  /** false = 旧成品没有完整记录（负面词/参数当时没存），如实标注不编造 */
  recordComplete?: boolean;
  /** 与最相似已有成品的提示词对比证据（重合率/差异段/参考/种子） */
  compare?: PromptCompareEvidence;
}
function genTextAll(d: GenTextData): string {
  const refs = d.refsLabel
    ?? ((d.refsUsed?.length || d.textRefsUsed?.length)
      ? [...(d.refsUsed ?? []).map((r, i) => `参考图${i + 1}「${r.title}」（${r.source}，锁${r.lock}，${r.lockLevel || "强锁"}）`),
         ...(d.textRefsUsed ?? []).map((r) => `文字参考「${r.title}」（${r.source}，锁${r.lock}）`)].join("；")
      : "无参考图，只按提示词生成");
  return [
    d.atLabel ? `生成时间：${d.atLabel}` : "",
    `提示词全文：\n${d.prompt}`,
    d.negative !== undefined ? `负面词：${d.negative || "（无）"}` : "负面词：（旧成品未记录）",
    d.kind === "video" ? `台词/旁白：${d.dialogue || "（无）"}` : "",
    d.instruction ? `补充要求：${d.instruction}` : "",
    d.paramsSummary ? `参数：${d.paramsSummary}` : "",
    [d.seed ? `随机种子 #${d.seed}` : "", d.variation ? `变化强度 ${d.variation}` : "", d.batchLabel ?? ""].filter(Boolean).join(" · "),
    `参考清单：${refs}`,
    d.refReport ? `参考图传入记录：\n${d.refReport}` : "",
    d.compare
      ? `为什么和已有成品像（提示词对比证据）：\n${compareEvidenceLines(d.compare, d.seed, refs, d.paramsSummary).join("\n")}${d.compare.advice.length ? `\n想不一样改这几处：${d.compare.advice.map((a, i) => `${i + 1}. ${a}`).join("；")}` : ""}`
      : "",
  ].filter(Boolean).join("\n\n");
}
function GenTextView({ data, onReuse, showToast }: {
  data: GenTextData;
  onReuse?: (d: GenTextData) => void;
  showToast?: (t: string) => void;
}) {
  const [msg, setMsg] = useState("");
  const say = (t: string) => { setMsg(t); showToast?.(t); };
  const refsEmpty = !data.refsUsed?.length && !data.textRefsUsed?.length && !data.refsLabel;
  const row = (label: string, text: string) => (
    <p className="mt-2 whitespace-pre-wrap break-words text-[12px] leading-5 text-[#d6d6dc]">
      <span className="text-[#8a8a94]">{label}：</span>{text}
    </p>
  );
  return (
    <div className="rounded-xl bg-black/30 p-3" aria-label="这次生成用的完整文本">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-medium text-white">当时给它的文本</span>
        {data.atLabel && <span className="text-[11px] text-[#8a8a94]">{data.atLabel}</span>}
        {data.statusLabel && <span className="rounded-full bg-white/[0.08] px-1.5 py-px text-[10px] text-[#d6d6dc]">{data.statusLabel}</span>}
        {data.seed ? <span className="mono text-[11px] text-[#9c9ca6]">种子 #{data.seed}</span> : null}
        {data.variation && <span className="rounded-full bg-white/[0.08] px-1.5 py-px text-[10px] text-[#d6d6dc]">{data.variation}</span>}
        {data.batchLabel && <span className="rounded-full bg-white/[0.08] px-1.5 py-px text-[10px] text-[#d6d6dc]">{data.batchLabel}</span>}
        <span className="ml-auto flex flex-wrap gap-1.5">
          <button className="rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] text-[#e8e8ec] hover:bg-white/15"
            aria-label="复制提示词全文"
            onClick={async () => say(await copyText(data.prompt) ? "提示词全文已复制" : "复制失败，请长按选中文本复制")}>
            复制提示词
          </button>
          <button className="rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] text-[#e8e8ec] hover:bg-white/15"
            aria-label="复制全部生成文本"
            onClick={async () => say(await copyText(genTextAll(data)) ? "全部文本已复制（提示词+负面词+参数+参考清单）" : "复制失败，请长按选中文本复制")}>
            复制全部
          </button>
          {onReuse && (
            <button className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#111113] hover:bg-[#e4e4e7]"
              aria-label="把这条文本填回新节点复用"
              onClick={() => onReuse(data)}>
              填回新节点
            </button>
          )}
        </span>
      </div>
      {msg && <p role="status" className="mt-1.5 text-[11px] text-emerald-300">{msg}</p>}
      {data.recordComplete === false && (
        <p className="mt-1.5 text-[11px] leading-4 text-amber-200/90">这是旧成品，当时存了提示词{data.seed ? "、种子" : ""}和参数，负面词{data.kind === "video" ? "/台词" : ""}没有记录，下面如实标注，不拿节点现在的文本冒充。</p>
      )}
      {data.compare && (
        <SimilarityEvidence ev={data.compare} thisSeed={data.seed}
          thisRefsLabel={data.refsLabel ?? (refsEmpty
            ? "无参考图，只按提示词生成"
            : [...(data.refsUsed ?? []).map((r) => `参考图「${r.title}」`),
               ...(data.textRefsUsed ?? []).map((r) => `文字参考「${r.title}」`)].join("、"))}
          thisParamsSummary={data.paramsSummary} />
      )}
      {row("提示词全文", data.prompt || "（无记录）")}
      {row("负面词", data.negative !== undefined ? (data.negative || "（无）") : "（旧成品未记录）")}
      {data.kind === "video" && row("台词/旁白", data.dialogue || "（无）")}
      {data.instruction ? row("补充要求", data.instruction) : null}
      {data.paramsSummary ? row("参数", data.paramsSummary) : null}
      <div className="mt-2 text-[12px] leading-5 text-[#d6d6dc]">
        <span className="text-[#8a8a94]">参考清单：</span>
        {data.refsLabel
          ? data.refsLabel
          : refsEmpty
            ? "无参考图，只按提示词生成"
            : (
              <span className="mt-1 flex flex-wrap items-center gap-1.5">
                {(data.refsUsed ?? []).map((r, i) => (
                  <span key={`${r.nodeId}-${i}`} className="flex items-center gap-1 rounded-full bg-cyan-300/10 py-0.5 pl-0.5 pr-2 text-[11px] text-cyan-100">
                    <img src={r.url} alt={`${r.title} 参考图`} className="h-5 w-5 rounded-full object-cover" />
                    参考图{i + 1}「{r.title}」{r.category ? ` · 参考图库「${r.category}」` : ""} · {r.source} · 锁{r.lock} · {r.lockLevel || "强锁"} · {Math.round(r.bytes / 1024)}KB
                  </span>
                ))}
                {(data.textRefsUsed ?? []).map((r, i) => (
                  <span key={`text-${i}`} className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-[#d6d6dc]">
                    文字参考「{r.title}」· {r.source} · 锁{r.lock}
                  </span>
                ))}
              </span>
            )}
      </div>
      {data.refReport
        ? row("参考图传入记录", data.refReport)
        : (data.refsUsed?.length
          ? row("参考图传入记录", "这条是旧任务，当时没逐张记录传入结果；新任务起每张的标题、字节、传入路径和结果都会记在这里。")
          : null)}
    </div>
  );
}
/** 生成任务 → 回看文本数据；传 jobs 时附与最相似已有成品的对比证据 */
function jobTextData(j: GenJob, jobs?: GenJob[], titleOf?: (nodeId: string) => string | undefined): GenTextData {
  return {
    kind: j.kind, prompt: j.prompt,
    negative: j.recordComplete ? j.negative : undefined,
    dialogue: j.recordComplete ? j.dialogue : undefined,
    instruction: j.instruction || undefined,
    paramsSummary: j.paramsSummary || undefined,
    seed: j.seed || undefined, variation: j.variation || undefined,
    batchLabel: batchLabelOf(j) || undefined,
    refsUsed: j.refsUsed, textRefsUsed: j.textRefsUsed,
    refReport: j.refReport || undefined,
    atLabel: new Date(j.createdAt).toLocaleString("zh-CN"),
    statusLabel: ({ done: "已完成", failed: "失败", queued: "排队中", generating: "生成中" } as Record<string, string>)[j.status],
    recordComplete: j.recordComplete,
    compare: jobs ? mostSimilarJob(j.prompt, jobs, { excludeJobId: j.id, kind: j.kind, titleOf }) ?? undefined : undefined,
  };
}

function Lightbox({ node, jobs, nodes, onClose, onReuse }: {
  node: CNode; jobs: GenJob[]; nodes?: CNode[]; onClose: () => void;
  onReuse: (d: GenTextData) => void;
}) {
  const [dlMsg, setDlMsg] = useState("");
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [natural, setNatural] = useState("");
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isVideo = node.type === "video" && !!node.videoUrl;
  const mediaUrl = node.videoUrl || node.refUrl;
  const [showText, setShowText] = useState(false);
  // 这张成品当时给它的文本：先按成品文件对生成任务，再对节点版本历史；
  // 都对不上就如实说无记录，只展示节点当前提示词并标注可能已改过
  const genJob = mediaUrl ? jobs.find((j) => j.resultUrl === mediaUrl) : undefined;
  const histEntry = !genJob && mediaUrl ? (node.history ?? []).find((h) => h.url === mediaUrl && h.prompt) : undefined;
  const titleOf = (nodeId: string) => (nodes ?? []).find((n) => n.id === nodeId)?.title;
  const textData: GenTextData | null = genJob
    ? jobTextData(genJob, jobs, titleOf)
    : histEntry
      ? {
          kind: node.type === "video" ? "video" : "image",
          prompt: histEntry.prompt ?? "", negative: histEntry.negative, dialogue: histEntry.dialogue,
          instruction: histEntry.instruction, paramsSummary: histEntry.paramsSummary,
          seed: histEntry.seed, variation: histEntry.variation, refsLabel: histEntry.refsLabel,
          atLabel: new Date(histEntry.at).toLocaleString("zh-CN"),
          recordComplete: histEntry.negative !== undefined,
          compare: mostSimilarJob(histEntry.prompt ?? "", jobs, { excludeJobId: histEntry.jobId, kind: node.type === "video" ? "video" : "image", titleOf }) ?? undefined,
        }
      : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 滚轮缩放（图片）
  useEffect(() => {
    const el = stageRef.current;
    if (!el || isVideo || !node.refUrl) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setScale((v) => Math.min(6, Math.max(1, v * (e.deltaY < 0 ? 1.12 : 0.89))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isVideo, node.refUrl]);

  const reset = () => { setScale(1); setTx(0); setTy(0); };
  const onPointerDown = (e: RPE<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale };
      dragRef.current = null;
    } else {
      dragRef.current = { x: e.clientX, y: e.clientY, tx, ty };
    }
  };
  const onPointerMove = (e: RPE<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointers.current.values()];
      if (a && b && pinchRef.current.dist > 0) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        setScale(Math.min(6, Math.max(1, pinchRef.current.scale * (d / pinchRef.current.dist))));
      }
    } else if (dragRef.current && scale > 1) {
      setTx(dragRef.current.tx + e.clientX - dragRef.current.x);
      setTy(dragRef.current.ty + e.clientY - dragRef.current.y);
    }
  };
  const onPointerUp = (e: RPE<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 0) dragRef.current = null;
    if (scale <= 1) { setTx(0); setTy(0); }
  };

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black/95 p-3 backdrop-blur-sm sm:p-4" role="dialog" aria-label={`${node.title} 放大预览`}
      onClick={onClose}>
      <div className="flex items-center gap-2 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{node.title}</span>
        <span className="mono shrink-0 text-[12px] text-white/60">
          {natural || resolutionLabel(node)} · {node.ratio}{node.type === "video" ? ` · ${durationBadge(node)}` : ""}
        </span>
        {mediaUrl && (
          <>
            <button className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-medium text-[#111113] hover:bg-[#e4e4e7]"
              aria-label="下载成品到本地"
              onClick={() => void downloadMedia(mediaUrl, node.title, node.videoUrl ? "video" : "image", setDlMsg)}>
              <Download className="h-4 w-4" />下载
            </button>
            <a className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[12px] hover:bg-white/20"
              aria-label="打开原文件另存" href={mediaUrl} target="_blank" rel="noreferrer" title="新窗口打开原文件，右键/长按可另存">
              打开原文件
            </a>
          </>
        )}
        {isVideo && (
          <button className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[12px] hover:bg-white/20"
            aria-label="全屏播放" onClick={() => { void videoRef.current?.requestFullscreen?.().catch(() => undefined); }}>
            <Maximize2 className="h-4 w-4" />全屏播放
          </button>
        )}
        {!isVideo && node.refUrl && (
          <span className="mono shrink-0 text-[12px] text-white/60">{Math.round(scale * 100)}%</span>
        )}
        <button className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="关闭预览" onClick={onClose}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div ref={stageRef}
        className="relative mx-auto mt-3 flex min-h-0 w-full max-w-6xl flex-1 touch-none items-center justify-center overflow-hidden rounded-2xl"
        style={{ background: TYPE_GRADIENT[node.type], cursor: !isVideo && node.refUrl ? (scale > 1 ? "grab" : "zoom-in") : undefined }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={!isVideo && node.refUrl ? onPointerDown : undefined}
        onPointerMove={!isVideo && node.refUrl ? onPointerMove : undefined}
        onPointerUp={!isVideo && node.refUrl ? onPointerUp : undefined}
        onPointerCancel={!isVideo && node.refUrl ? onPointerUp : undefined}
        onDoubleClick={!isVideo && node.refUrl ? () => (scale > 1 ? reset() : setScale(2.5)) : undefined}>
        {isVideo ? (
          <video ref={videoRef} key={node.videoUrl} src={node.videoUrl} poster={node.refUrl || undefined}
            controls autoPlay playsInline aria-label={`${node.title} 视频全屏播放`}
            className="max-h-full w-full bg-black object-contain" />
        ) : node.refUrl ? (
          <img src={node.refUrl} alt={`${node.title} 放大预览`} draggable={false}
            className="max-h-full w-full select-none object-contain"
            style={{ transform: `translate(${tx}px,${ty}px) scale(${scale})`, transition: pointers.current.size ? "none" : "transform 160ms ease" }}
            onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth) setNatural(`${im.naturalWidth} × ${im.naturalHeight}`); }} />
        ) : (
          <div className="max-h-full overflow-y-auto p-6 text-center">
            {node.type === "video" && <Play className="mx-auto mb-3 h-12 w-12 fill-white/80 text-white/80" />}
            <p className="whitespace-pre-line text-left text-[14px] leading-7 text-white/90">
              {node.genError ? `生成失败：${node.genError}\n\n` : ""}{node.prompt || node.content || "暂无成品，点「Muse生成」在画布内生成。"}
            </p>
          </div>
        )}
      </div>

      <div className="mx-auto mt-3 w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <p className="line-clamp-2 min-w-0 flex-1 text-[12px] leading-5 text-white/60">{dlMsg || node.prompt || node.content}</p>
          <button className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] ${showText ? "bg-white font-medium text-[#111113]" : "bg-white/10 text-white hover:bg-white/20"}`}
            aria-label={showText ? "收起生成文本" : "看这张成品的生成文本"} aria-expanded={showText}
            onClick={() => setShowText(!showText)}>
            <FileText className="h-4 w-4" />{showText ? "收起文本" : "看生成文本"}
          </button>
          {!isVideo && node.refUrl && (
            <span className="shrink-0 text-[11px] text-white/40 max-md:hidden">滚轮/双指缩放 · 拖拽平移 · 双击放大/还原 · Esc 关闭</span>
          )}
        </div>
        {showText && (
          <div className="mt-2 max-h-[38dvh] overflow-y-auto pb-safe">
            {textData
              ? <GenTextView data={textData} onReuse={(d) => { onClose(); onReuse(d); }} />
              : (
                <div className="rounded-xl bg-black/30 p-3" aria-label="生成文本无记录">
                  <p className="text-[12px] leading-5 text-amber-200/90">
                    这张成品没有生成记录（可能是上传的，或生成记录已被删除），当时给它的文本找不回来了，不编造。下面是节点现在的提示词，可能已经改过：
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-[12px] leading-5 text-[#d6d6dc]">{node.prompt || node.content || "（节点现在也没有提示词）"}</p>
                  {(node.prompt || node.content) && (
                    <button className="mt-2 rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] text-[#e8e8ec] hover:bg-white/15"
                      aria-label="复制节点当前提示词"
                      onClick={async () => setDlMsg(await copyText(node.prompt || node.content) ? "节点当前提示词已复制" : "复制失败，请长按选中文本复制")}>
                      复制当前提示词
                    </button>
                  )}
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= 多开对比抽屉：并排看场景/人物/光线是否一致 ================= */
function CompareDrawer({ nodes, open, onToggleOpen, syncZoom, onSyncZoomChange, grid, onGridChange, selectedTitle, onRemove, onClear, onZoom, onSetRef, onLocate }: {
  nodes: CNode[]; open: boolean; onToggleOpen: () => void;
  syncZoom: boolean; onSyncZoomChange: (v: boolean) => void;
  grid: boolean; onGridChange: (v: boolean) => void;
  selectedTitle: string;
  onRemove: (id: string) => void; onClear: () => void;
  onZoom: (id: string) => void; onSetRef: (n: CNode) => void; onLocate: (id: string) => void;
}) {
  const [sharedZoom, setSharedZoom] = useState(1);
  const [zooms, setZooms] = useState<Record<string, number>>({});
  const [natural, setNatural] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState(false);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const videoNodes = nodes.filter((n) => n.type === "video" && n.videoUrl);
  const zoomOf = (id: string) => (syncZoom ? sharedZoom : zooms[id] ?? 1);
  const setZoom = (id: string, v: number) => {
    const z = Math.max(1, Math.min(4, Math.round(v * 100) / 100));
    if (syncZoom) setSharedZoom(z);
    else setZooms((m) => ({ ...m, [id]: z }));
  };
  const syncPlay = () => {
    const vids = videoNodes.map((n) => videoRefs.current.get(n.id)).filter((v): v is HTMLVideoElement => !!v);
    if (!vids.length) return;
    if (playing) {
      vids.forEach((v) => v.pause());
      setPlaying(false);
    } else {
      const t = vids[0]?.currentTime ?? 0;
      vids.forEach((v) => { try { v.currentTime = t; } catch { /* 未加载完的先跳过对齐 */ } void v.play().catch(() => undefined); });
      setPlaying(true);
    }
  };
  const resolutions = new Set(nodes.map((n) => natural[n.id] || resolutionLabel(n)));
  const gridCls = nodes.length >= 4
    ? "grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))]"
    : nodes.length === 3
      ? "grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,430px))]"
      : nodes.length === 2
        ? "grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,430px))]"
        : "grid-cols-1 sm:grid-cols-[minmax(0,430px)]";
  const switchBtn = (on: boolean) =>
    `relative h-5 min-h-0 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-sky-400" : "bg-white/[0.14]"}`;
  const knob = (on: boolean) =>
    `absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`;
  return (
    <div data-canvas-ui role="region" aria-label={`多开对比，共${nodes.length}个画面`}
      className={`${glass} absolute bottom-safe-offset-16 left-[70px] right-3 z-30 rounded-[22px] p-2.5 max-md:left-[64px] max-md:right-2`}
      onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1">
        <span className="text-[13px] font-medium text-white">对比 <span className="mono text-[#9c9ca6]">{nodes.length}/4</span></span>
        {resolutions.size > 1 && <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-[11px] text-amber-100">分辨率不一致</span>}
        <span className="flex items-center gap-1.5 text-[12px] text-[#c9c9d1]">
          <button role="switch" aria-checked={syncZoom} aria-label="同步缩放开关" className={switchBtn(syncZoom)}
            onClick={() => onSyncZoomChange(!syncZoom)}><span className={knob(syncZoom)} /></button>
          同步缩放
        </span>
        <span className="flex items-center gap-1.5 text-[12px] text-[#c9c9d1]">
          <button role="switch" aria-checked={grid} aria-label="对比参考线开关" className={switchBtn(grid)}
            onClick={() => onGridChange(!grid)}><span className={knob(grid)} /></button>
          参考线
        </span>
        {videoNodes.length > 0 && (
          <button aria-label={playing ? "同步暂停视频" : "同步播放视频"}
            className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-[12px] text-[#e8e8ec] hover:bg-white/[0.14]"
            onClick={syncPlay}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "同步暂停" : "同步播放"}
          </button>
        )}
        <span className="min-w-0 flex-1" />
        <button aria-label="清空对比" className="rounded-full px-2 py-1 text-[12px] text-[#c9c9d1] hover:bg-white/10 hover:text-white" onClick={onClear}>清空对比</button>
        <button aria-label={open ? "收起对比栏" : "展开对比栏"} aria-expanded={open}
          className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-[12px] text-[#e8e8ec] hover:bg-white/[0.14]" onClick={onToggleOpen}>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {open ? "收起" : "展开"}
        </button>
      </div>
      {open && (
        <div className={`mt-2 grid max-h-[46dvh] gap-2 overflow-y-auto ${gridCls}`}>
          {nodes.map((n) => {
            const z = zoomOf(n.id);
            const isVideo = n.type === "video" && !!n.videoUrl;
            return (
              <div key={n.id} className="min-w-0 overflow-hidden rounded-2xl bg-black/60 ring-1 ring-white/12">
                <div className="relative aspect-video overflow-hidden bg-black">
                  {isVideo ? (
                    <video key={n.videoUrl} src={n.videoUrl} poster={n.refUrl || undefined} controls playsInline preload="metadata"
                      aria-label={`对比视频 ${n.title}`}
                      ref={(el) => { if (el) videoRefs.current.set(n.id, el); else videoRefs.current.delete(n.id); }}
                      className="absolute inset-0 h-full w-full object-contain transition-transform duration-200"
                      style={{ transform: `scale(${z})` }}
                      onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoWidth) setNatural((m) => ({ ...m, [n.id]: `${v.videoWidth} × ${v.videoHeight}` })); }}
                      onPause={() => setPlaying(false)} />
                  ) : n.refUrl ? (
                    <img src={n.refUrl} alt={`对比画面 ${n.title}`} draggable={false}
                      className="absolute inset-0 h-full w-full object-contain transition-transform duration-200"
                      style={{ transform: `scale(${z})` }}
                      onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth) setNatural((m) => ({ ...m, [n.id]: `${im.naturalWidth} × ${im.naturalHeight}` })); }} />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-[12px] leading-5 text-[#9c9ca6]">
                      {n.genError ? `生成失败：${n.genError}` : "暂无画面，生成后这里同步显示"}
                    </div>
                  )}
                  {grid && (
                    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
                      <span className="absolute bottom-0 left-1/3 top-0 w-px bg-cyan-300/50" />
                      <span className="absolute bottom-0 left-2/3 top-0 w-px bg-cyan-300/50" />
                      <span className="absolute left-0 right-0 top-1/3 h-px bg-cyan-300/50" />
                      <span className="absolute left-0 right-0 top-2/3 h-px bg-cyan-300/50" />
                    </span>
                  )}
                  <span className="absolute left-1.5 top-1.5 max-w-[calc(100%-76px)] truncate rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur">
                    {n.title} · <span className="mono">{natural[n.id] || resolutionLabel(n)}</span>
                  </span>
                  <span className="absolute right-1.5 top-1.5 flex gap-1">
                    <button aria-label={`放大对比画面 ${n.title}`} title="放大灯箱"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/85"
                      onClick={() => onZoom(n.id)}><Maximize2 className="h-3.5 w-3.5" /></button>
                    <button aria-label={`移除对比画面 ${n.title}`} title="移出对比"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-rose-400/70"
                      onClick={() => onRemove(n.id)}><X className="h-3.5 w-3.5" /></button>
                  </span>
                </div>
                <div className="flex items-center gap-1 px-1.5 py-1.5">
                  <button aria-label={`设为参考 ${n.title}`} title={selectedTitle ? `设为「${selectedTitle}」的参考` : "先选中要引用它的节点"}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-[11.5px] text-[#e8e8ec] hover:bg-white/[0.14]"
                    onClick={() => onSetRef(n)}><AtSign className="h-3 w-3" />设为参考</button>
                  <button aria-label={`定位节点 ${n.title}`}
                    className="shrink-0 rounded-full px-2 py-1 text-[11.5px] text-[#9c9ca6] hover:bg-white/10 hover:text-white"
                    onClick={() => onLocate(n.id)}>定位</button>
                  <span className="min-w-0 flex-1" />
                  <button aria-label={`对比缩小 ${n.title}`} className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
                    onClick={() => setZoom(n.id, z - 0.25)}><Minus className="h-3.5 w-3.5" /></button>
                  <span className="mono w-10 text-center text-[11px] text-[#9c9ca6]">{Math.round(z * 100)}%</span>
                  <button aria-label={`对比放大 ${n.title}`} className="flex h-7 w-7 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10"
                    onClick={() => setZoom(n.id, z + 0.25)}><Plus className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ================= 小地图 ================= */
function Minimap({ project, onJump }: { project: Project; onJump: (x: number, y: number) => void }) {
  if (project.nodes.length === 0) return null;
  const minX = Math.min(...project.nodes.map((n) => n.x)) - 80;
  const minY = Math.min(...project.nodes.map((n) => n.y)) - 80;
  const maxX = Math.max(...project.nodes.map((n) => n.x + NODE_W)) + 80;
  const maxY = Math.max(...project.nodes.map((n) => n.y + 180)) + 80;
  const W = 168, H = 112;
  const sx = W / (maxX - minX), sy = H / (maxY - minY), s = Math.min(sx, sy);
  return (
    <div data-canvas-ui className="absolute bottom-safe-offset-24 right-4 z-20 rounded-[18px] border border-white/10 bg-[#17171a]/85 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl max-md:hidden"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="h-auto w-[168px] cursor-pointer max-md:w-[104px]" role="img" aria-label="小地图，点击跳转"
        onClick={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          onJump(minX + (e.clientX - rect.left) / s, minY + (e.clientY - rect.top) / s);
        }}>
        {project.edges.map((e) => {
          const a = project.nodes.find((n) => n.id === e.from); const b = project.nodes.find((n) => n.id === e.to);
          if (!a || !b) return null;
          return <line key={e.id} x1={(a.x + NODE_W - minX) * s} y1={(a.y + NODE_H / 2 - minY) * s} x2={(b.x - minX) * s} y2={(b.y + NODE_H / 2 - minY) * s} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />;
        })}
        {project.nodes.map((n) => (
          <rect key={n.id} x={(n.x - minX) * s} y={(n.y - minY) * s} width={NODE_W * s} height={NODE_H * s} rx={2}
            fill={`${TYPE_META[n.type].color}55`} stroke={TYPE_META[n.type].color} strokeWidth={0.6} />
        ))}
      </svg>
    </div>
  );
}

/* ================= 节点属性面板 ================= */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-[11px] text-[#9c9ca6]">{label}</span>{children}</label>;
}
const GEN_HINT: Record<NodeType, string> = {
  script: "生成完整剧本 / 大纲",
  character: "生成角色卡与一致性锁定词",
  scene: "生成场景设定与提示词",
  item: "生成物品设定与提示词",
  style: "生成风格设定与提示词",
  image: "真生成图片，成品回填卡面",
  video: "真生成视频，节点内排队/生成中，成品回填卡面可播放",
  audio: "生成台词与配音稿",
  subtitle: "生成字幕文案",
  edit: "生成剪辑方案（顺序 / 时长 / 转场 / 音乐音效点）",
  export: "生成交付清单",
  director: "生成导演台调度方案",
};
function NodePanel({ node, onPatch, onRenameTitle, onClose, onDuplicate, onDelete, showToast, gen, job, onGenerate }: {
  node: CNode; onPatch: (p: Partial<CNode>) => void; onRenameTitle: (t: string) => void; onClose: () => void;
  onDuplicate: () => void; onDelete: () => void; showToast: (t: string) => void;
  gen?: { state: "loading" | "error"; msg?: string };
  job?: GenJob;
  onGenerate: (instruction: string, withPreview: boolean) => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [withPreview, setWithPreview] = useState(true);
  const [titleDraft, setTitleDraft] = useState(node.title);
  useEffect(() => { setTitleDraft(node.title); }, [node.title]);
  const isMediaNode = node.type === "video" || node.type === "image";
  const canPreview = !isMediaNode && ["character", "scene", "item", "style"].includes(node.type);
  const generating = gen?.state === "loading" || jobActive(job);
  const meta = TYPE_META[node.type];
  const Icon = TYPE_ICONS[node.type];
  const selCls = "w-full rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[13px] text-[#f2f2f5]";
  const groupCls = "group rounded-2xl bg-white/[0.03] px-3 py-2";
  const summaryCls = "flex cursor-pointer list-none items-center justify-between py-1 text-[12px] font-medium text-[#c9c9d1] [&::-webkit-details-marker]:hidden";
  return (
    <aside className={`${glass} absolute bottom-[150px] right-3 top-[62px] z-[60] w-[318px] overflow-y-auto rounded-[24px] p-3.5 max-md:bottom-[190px] max-md:w-[min(86vw,318px)]`}
      style={{ animation: "panel-in .22s ease-out" }}
      onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <style>{`@keyframes panel-in{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}`}</style>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.07]">
          <Icon className="h-4 w-4" style={{ color: meta.color }} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium text-white">{node.title}</span>
          <span className="block text-[11px] text-[#9c9ca6]">{meta.label}</span>
        </span>
        <span className="ml-auto flex shrink-0 gap-0.5">
          <button className="flex h-8 w-8 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="复制节点" title="复制" onClick={onDuplicate}><Copy className="h-4 w-4" /></button>
          <button className="flex h-8 w-8 items-center justify-center rounded-full text-rose-300 hover:bg-white/10" aria-label="删除节点" title="删除" onClick={onDelete}><Trash2 className="h-4 w-4" /></button>
          <button className="flex h-10 w-10 items-center justify-center rounded-full text-[#c9c9d1] hover:bg-white/10" aria-label="关闭属性面板" title="关闭（Esc）" onPointerDown={(e) => { e.stopPropagation(); onClose(); }} onClick={onClose}><X className="h-5 w-5" /></button>
        </span>
      </div>
      <div className="mt-3 rounded-2xl border border-white/15 bg-white/[0.05] p-3">
        <div className="flex items-center gap-1.5 text-[12px] font-medium text-white">
          <Sparkles className="h-3.5 w-3.5" />由Muse生成
          <span className="font-normal text-[#9c9ca6]">· 唯一生成引擎</span>
        </div>
        <p className="mt-1 text-[12px] leading-5 text-[#c9c9d1]">{GEN_HINT[node.type]}，结果写回本节点，可继续编辑。</p>
        <input {...FIELDS.generateNode.instruction} aria-label="给Muse的补充要求" onPaste={(e) => guardPromptPaste(e, instruction, "补充要求", showToast)} className={`${inp} mt-2`} placeholder="补充要求（可选）：如更悲伤一点、台词口语化…"
          value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={generating}
          onKeyDown={(e) => { if (e.key === "Enter" && !generating) onGenerate(instruction.trim(), canPreview && withPreview); }} />
        {canPreview && (
          <label className="mt-2 flex items-center gap-2 text-[12px] text-[#d6d6dc]">
            <input type="checkbox" aria-label="同时生成预览图" checked={withPreview}
              onChange={(e) => setWithPreview(e.target.checked)} disabled={generating} />
            同时让Muse生成预览图
          </label>
        )}
        <button className={`${btnAccent} mt-2.5 w-full justify-center !py-2 disabled:opacity-60`}
          aria-label={`让Muse生成或重写 ${node.title}`} disabled={generating}
          onClick={() => onGenerate(instruction.trim(), canPreview && withPreview)}>
          {generating
            ? <><LoaderCircle className="h-4 w-4 animate-spin" />{job?.status === "queued" ? "排队中…" : "Muse生成中…"}</>
            : <><Sparkles className="h-4 w-4" />{gen?.state === "error" || node.genError ? "重试生成" : isMediaNode ? "Muse生成" : "让Muse生成 / 重写"}</>}
        </button>
        {jobActive(job) && job && (
          <p role="status" className="mt-2 text-[12px] leading-5 text-cyan-200">
            {job.status === "queued" ? "排队中" : "生成中"} · {job.stage || "Muse生成中…"}（已等待 {fmtElapsed(job.createdAt)}），成品会直接出现在节点里。
          </p>
        )}
        {!jobActive(job) && (node.genError || gen?.state === "error") && (
          <p role="alert" className="mt-2 text-[12px] leading-5 text-rose-300">{node.genError || gen?.msg || "生成失败"}，点上面按钮重试。</p>
        )}
        {node.type === "video" && (
          <p className="mt-2 text-[11px] leading-5 text-[#9c9ca6]">点「Muse生成」真生成视频，全程在画布内：排队→生成中→成品回填节点可播放/放大/下载。提示词仍可在此查看编辑，上方工具条「Muse辅助创作」只改提示词。</p>
        )}
      </div>
      <div className="mt-3 space-y-2.5">
        <Field label="标题"><input {...FIELDS.generateNode.node.title} aria-label="节点标题" className={inp} value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={(e) => onRenameTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></Field>
        <p className="text-[11px] leading-4 text-[#8a8a94]">名字在项目里唯一，@引用按这个名字精确绑定；改成已有名字会自动加序号。</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="状态">
            <select aria-label="节点状态" className={selCls} value={node.status} onChange={(e) => onPatch({ status: e.target.value as Status })}>
              <option className="bg-[#1c1c20]">草稿</option><option className="bg-[#1c1c20]">待生成</option><option className="bg-[#1c1c20]">已完成</option>
            </select>
          </Field>
          <Field label="分组标签"><input aria-label="分组标签" className={inp} placeholder="如 第一幕" value={node.group} onChange={(e) => onPatch({ group: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#d6d6dc]">
          <input type="checkbox" aria-label="锁定位置" checked={node.locked} onChange={(e) => onPatch({ locked: e.target.checked })} /> 锁定位置（不可拖拽）
        </label>

        <details open className={groupCls}>
          <summary className={summaryCls}>提示词<ChevronDown className="h-3.5 w-3.5 text-[#9c9ca6] transition-transform group-open:rotate-180" /></summary>
          <div className="space-y-2.5 pb-1.5 pt-1">
            <Field label="内容 / 剧本 / 说明">
              <textarea {...FIELDS.generateNode.node.content} aria-label="节点内容" onPaste={(e) => guardPromptPaste(e, node.content, "节点内容", showToast)} className={`${inp} min-h-20`} value={node.content} onChange={(e) => onPatch({ content: e.target.value })} />
            </Field>
            <Field label="提示词 Prompt">
              <textarea {...FIELDS.generateNode.node.prompt} aria-label="提示词" onPaste={(e) => guardPromptPaste(e, node.prompt, "提示词", showToast)} className={`${inp} mono min-h-36 text-[12px] leading-5`} value={node.prompt} onChange={(e) => onPatch({ prompt: e.target.value })} />
            </Field>
            <button className={`${btn} w-full justify-center`} onClick={async () => showToast(await copyText(node.prompt || node.content) ? "提示词已复制" : "复制失败，请手动选中复制")}>
              复制提示词
            </button>
            <Field label="负面提示词"><textarea {...FIELDS.generateNode.node.negative} aria-label="负面提示词" onPaste={(e) => guardPromptPaste(e, node.negative, "负面词", showToast)} className={`${inp} min-h-14`} value={node.negative} onChange={(e) => onPatch({ negative: e.target.value })} /></Field>
            <Field label="台词 / 旁白"><textarea {...FIELDS.generateNode.node.dialogue} aria-label="台词" onPaste={(e) => guardPromptPaste(e, node.dialogue, "台词", showToast)} className={`${inp} min-h-14`} value={node.dialogue} onChange={(e) => onPatch({ dialogue: e.target.value })} /></Field>
          </div>
        </details>

        <details open className={groupCls}>
          <summary className={summaryCls}>镜头<ChevronDown className="h-3.5 w-3.5 text-[#9c9ca6] transition-transform group-open:rotate-180" /></summary>
          <p className="pb-1 pt-1 text-[11px] leading-4 text-[#8a8a94]">没主动选的一律未选：不进生成简报、不覆盖你的提示词，提示词没写镜头就不会被偷偷补上。只有你在这里选了/填了才生效，生成面板「本次生效参数」会逐项列出。旧节点以前系统自动带上的默认值已清成未选（和真选过分不清的也按未选，要用重新选一次，选完刷新不会再被清）。</p>
          <p className="pb-1.5 text-[11px] leading-4 text-amber-100/90" role="status" aria-label="镜头生效参数">{effectiveParamsText(node)}</p>
          <div className="grid grid-cols-2 gap-2 pb-1.5 pt-1">
            <Field label="景别">
              <select aria-label="景别" className={selCls} value={node.shotSize} onChange={(e) => onPatch({ shotSize: e.target.value })}>
                <option value="" className="bg-[#1c1c20]">未选（不指定）</option>
                {SHOT_SIZES.map((s) => <option key={s} className="bg-[#1c1c20]">{s}</option>)}
              </select>
            </Field>
            <Field label="运镜">
              <select aria-label="运镜" className={selCls} value={node.movement} onChange={(e) => onPatch({ movement: e.target.value })}>
                <option value="" className="bg-[#1c1c20]">未选（无运镜）</option>
                <option value="固定" className="bg-[#1c1c20]">固定机位</option>
                {node.movement && node.movement !== "固定" && !MOVEMENTS.includes(node.movement) && <option value={node.movement} className="bg-[#1c1c20]">{node.movement}</option>}
                {MOVEMENTS.map((m) => <option key={m} className="bg-[#1c1c20]">{m}</option>)}
              </select>
            </Field>
            <Field label="机位"><input {...FIELDS.createGenJob.params.camera} aria-label="机位" className={inp} placeholder="未选（不指定）" value={node.camera} onChange={(e) => onPatch({ camera: e.target.value })} /></Field>
            <Field label="焦距"><input {...FIELDS.generateNode.node.focal} aria-label="焦距" className={inp} placeholder="未选（不指定）" value={node.focal} onChange={(e) => onPatch({ focal: e.target.value })} /></Field>
            <Field label="光圈"><input {...FIELDS.createGenJob.params.aperture} aria-label="光圈" className={inp} placeholder="未选（不指定）" value={node.aperture} onChange={(e) => onPatch({ aperture: e.target.value })} /></Field>
            <Field label="色温"><input {...FIELDS.createGenJob.params.colorTemp} aria-label="色温" className={inp} placeholder="未选（不指定）" value={node.colorTemp} onChange={(e) => onPatch({ colorTemp: e.target.value })} /></Field>
            <div className="col-span-2"><Field label="灯光"><input {...FIELDS.generateNode.node.lighting} aria-label="灯光" className={inp} placeholder="未选（不指定）" value={node.lighting} onChange={(e) => onPatch({ lighting: e.target.value })} /></Field></div>
            <div className="col-span-2"><Field label="风格"><input {...FIELDS.generateNode.node.style} aria-label="风格" className={inp} placeholder="未选（不指定）" value={node.style} onChange={(e) => onPatch({ style: e.target.value })} /></Field></div>
          </div>
        </details>

        <details className={groupCls}>
          <summary className={summaryCls}>生成参数<ChevronDown className="h-3.5 w-3.5 text-[#9c9ca6] transition-transform group-open:rotate-180" /></summary>
          <div className="grid grid-cols-2 gap-2 pb-1.5 pt-1">
            <Field label="提示词目标（可选标注）">
              <select aria-label="提示词目标标注" className={selCls} value={TARGET_MODELS.includes(node.model) ? node.model : ENGINE} onChange={(e) => onPatch({ model: e.target.value })}>
                {TARGET_MODELS.map((m) => (
                  <option key={m} value={m} className="bg-[#1c1c20]">{m === ENGINE ? "Muse（默认）" : m}</option>
                ))}
              </select>
            </Field>
            <Field label="比例">
              <select aria-label="比例" className={selCls} value={node.ratio} onChange={(e) => onPatch({ ratio: e.target.value })}>
                {RATIOS.map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
              </select>
            </Field>
            <Field label="时长"><input {...FIELDS.generateNode.node.duration} aria-label="时长" className={inp} value={node.duration} onChange={(e) => onPatch({ duration: e.target.value })} /></Field>
            <Field label="分辨率">
              <select aria-label="分辨率" className={selCls} value={node.resolution} onChange={(e) => onPatch({ resolution: e.target.value })}>
                {["720p", "1080p", "2K", "4K"].map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
              </select>
            </Field>
            <Field label="速度档位">
              <select aria-label="速度档位" className={selCls} value={node.speed} onChange={(e) => onPatch({ speed: e.target.value })}>
                <option value="" className="bg-[#1c1c20]">未选（不指定）</option>
                {["慢速", "标准", "快速", "极速预览"].map((r) => <option key={r} className="bg-[#1c1c20]">{r}</option>)}
                {node.speed && !["慢速", "标准", "快速", "极速预览"].includes(node.speed) && <option value={node.speed} className="bg-[#1c1c20]">{node.speed}</option>}
              </select>
            </Field>
            <Field label="分镜序号（0=非分镜）">
              <input aria-label="分镜序号" type="number" min={0} max={99} className={inp} value={node.order}
                onChange={(e) => onPatch({ order: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
          </div>
        </details>

        <details className={groupCls}>
          <summary className={summaryCls}>参考<ChevronDown className="h-3.5 w-3.5 text-[#9c9ca6] transition-transform group-open:rotate-180" /></summary>
          <div className="space-y-2.5 pb-1.5 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <Field label="首帧说明"><input {...FIELDS.generateNode.node.firstFrame} aria-label="首帧说明" onPaste={(e) => guardPromptPaste(e, node.firstFrame, "首帧说明", showToast)} className={inp} value={node.firstFrame} onChange={(e) => onPatch({ firstFrame: e.target.value })} /></Field>
              <Field label="尾帧说明"><input {...FIELDS.generateNode.node.lastFrame} aria-label="尾帧说明" onPaste={(e) => guardPromptPaste(e, node.lastFrame, "尾帧说明", showToast)} className={inp} value={node.lastFrame} onChange={(e) => onPatch({ lastFrame: e.target.value })} /></Field>
            </div>
            <Field label="参考图 URL">
              <input {...FIELDS.createGenJob.refs.refUrl} aria-label="参考图URL" className={inp} placeholder="https://…" value={node.refUrl.startsWith("data:") ? "" : node.refUrl}
                onChange={(e) => onPatch({ refUrl: e.target.value })} />
            </Field>
            <label className={`${btn} flex cursor-pointer justify-center`}>
              上传参考图预览
              <input type="file" accept="image/*" className="hidden" aria-label="上传参考图"
                onChange={(e) => {
                  const f = e.target.files?.[0]; if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => onPatch({ refUrl: String(reader.result) });
                  reader.readAsDataURL(f); e.target.value = "";
                }} />
            </label>
            {node.refUrl && <img src={node.refUrl} alt="参考图预览" className="w-full rounded-2xl border border-white/10 object-cover" />}
            <Field label="备注 / 一致性锁定词"><textarea {...FIELDS.generateNode.node.note} aria-label="备注" onPaste={(e) => guardPromptPaste(e, node.note, "备注/锁定词", showToast)} className={`${inp} min-h-14`} value={node.note} onChange={(e) => onPatch({ note: e.target.value })} /></Field>
            <p className="text-[11px] leading-5 text-[#6f6f79]">外部模型名只是提示词目标标注，不链接任何外部模型；生成由Muse完成。真实视频渲染不在本 Space 内，可复制提示词到外部平台或交剪刀手流程。</p>
          </div>
        </details>
      </div>
    </aside>
  );
}

/* ================= 分镜表 ================= */
function Storyboard({ rows, projectName, onPatch, onRenameTitle, onMove, onSelect, showToast, optimizing, optimizeError, onOptimize }: {
  rows: CNode[]; projectName: string; onPatch: (id: string, p: Partial<CNode>) => void;
  onRenameTitle: (id: string, t: string) => void;
  onMove: (id: string, dir: number) => void; onSelect: (id: string) => void; showToast: (t: string) => void;
  optimizing: boolean; optimizeError: string; onOptimize: () => void;
}) {
  const allPrompts = rows.map((r, i) => `【分镜${i + 1}｜景别${r.shotSize || "未选"}｜运镜${r.movement || "未选"}｜${r.duration}｜${r.model}｜${r.ratio}】\n${r.prompt}\n负面词：${r.negative}${r.dialogue ? `\n台词：${r.dialogue}` : ""}`).join("\n\n");
  const md = `# ${projectName} · 分镜表\n\n| 序号 | 画面 | 台词 | 景别 | 运镜 | 时长 | 模型 | 比例 |\n|---|---|---|---|---|---|---|---|\n` +
    rows.map((r, i) => `| ${i + 1} | ${r.title.replace(/\|/g, " ")} | ${(r.dialogue || "—").replace(/\n/g, " ")} | ${r.shotSize || "未选"} | ${r.movement || "未选"} | ${r.duration} | ${r.model} | ${r.ratio} |`).join("\n") +
    `\n\n## 全部提示词\n\n${allPrompts}\n`;
  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold text-white">分镜表 · {projectName}</h2>
        <span className="text-sm text-[#9c9ca6]">共 {rows.length} 镜，与画布实时同步</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <button className={`${btnAccent} disabled:opacity-60`} disabled={optimizing || rows.length === 0}
            aria-label="Muse优化全部提示词" onClick={onOptimize}>
            {optimizing
              ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Muse优化中…</>
              : <><Sparkles className="h-3.5 w-3.5" />Muse优化全部提示词</>}
          </button>
          <button className={btn} onClick={async () => showToast(await copyText(allPrompts) ? "全部提示词已复制" : "复制失败")}>一键复制全部提示词</button>
          <button className={btn} onClick={() => download(`${projectName}-分镜表.md`, md, "text/markdown")}>导出 Markdown</button>
          <button className={btn} onClick={() => download(`${projectName}-提示词.txt`, allPrompts, "text/plain")}>导出文本</button>
        </span>
      </div>
      <p className="mt-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[12px] leading-5 text-[#c9c9d1]">
        提示词由Muse（Muse）生成与优化，不链接 LibTV / 即梦或其他外部模型。真实视频渲染不在本 Space 内完成：可复制提示词到外部平台，或交剪刀手流程；生成结果可把参考图回填到节点里继续串联。
      </p>
      {optimizeError && (
        <div role="alert" className="mt-2 flex items-center gap-2 rounded-2xl border border-rose-300/30 bg-[#2a171b]/90 px-3.5 py-2.5 text-[12px] text-rose-100">
          <span className="min-w-0 flex-1">{optimizeError}</span>
          <button className="shrink-0 rounded-full bg-white px-3 py-1 font-medium text-[#111113]" aria-label="重试Muse优化" onClick={onOptimize}>重试</button>
        </div>
      )}
      {rows.length === 0 && <p className="mt-8 text-center text-[#9c9ca6]">还没有分镜节点。让Muse生成节点链，或在画布添加图片/视频节点并设置分镜序号。</p>}
      <div className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono flex h-8 w-8 items-center justify-center rounded-full bg-white/10 font-semibold text-white">{i + 1}</span>
              <input key={`${r.id}-${r.title}`} aria-label={`分镜${i + 1}画面标题`} className="min-w-[160px] flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 font-medium text-white hover:border-white/15"
                defaultValue={r.title}
                onBlur={(e) => onRenameTitle(r.id, e.target.value)} />
              <select aria-label={`分镜${i + 1}景别`} className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={r.shotSize} onChange={(e) => onPatch(r.id, { shotSize: e.target.value })}>
                <option value="">景别未选</option>
                {SHOT_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <select aria-label={`分镜${i + 1}运镜`} className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={r.movement} onChange={(e) => onPatch(r.id, { movement: e.target.value })}>
                <option value="">未选（无运镜）</option>
                <option value="固定">固定机位</option>
                {r.movement && r.movement !== "固定" && !MOVEMENTS.includes(r.movement) && <option value={r.movement}>{r.movement}</option>}
                {MOVEMENTS.map((m) => <option key={m}>{m}</option>)}
              </select>
              <input aria-label={`分镜${i + 1}时长`} className="w-20 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={r.duration} onChange={(e) => onPatch(r.id, { duration: e.target.value })} />
              <button className={btn} aria-label={`分镜${i + 1}上移`} onClick={() => onMove(r.id, -1)}>↑</button>
              <button className={btn} aria-label={`分镜${i + 1}下移`} onClick={() => onMove(r.id, 1)}>↓</button>
              <button className={btn} onClick={() => onSelect(r.id)}>在画布中编辑</button>
              <button className={btn} onClick={async () => showToast(await copyText(r.prompt) ? `分镜${i + 1}提示词已复制` : "复制失败")}>复制本镜</button>
            </div>
            <div className="mt-2 grid gap-2 md:grid-cols-[1fr_2fr]">
              <textarea {...FIELDS.optimizePrompts.rows.dialogue} aria-label={`分镜${i + 1}台词`} onPaste={(e) => guardPromptPaste(e, r.dialogue, "分镜台词", showToast)} className={`${inp} min-h-16`} placeholder="台词 / 旁白" value={r.dialogue} onChange={(e) => onPatch(r.id, { dialogue: e.target.value })} />
              <textarea {...FIELDS.optimizePrompts.rows.prompt} aria-label={`分镜${i + 1}提示词`} onPaste={(e) => guardPromptPaste(e, r.prompt, "分镜提示词", showToast)} className={`${inp} mono min-h-16 text-[13px] leading-5`} value={r.prompt} onChange={(e) => onPatch(r.id, { prompt: e.target.value })} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================= 参考图库（左侧栏导演台正下方，独立视图） =================
   分类存放参考图供画布模型学习：@分类库（如 @光影库）真喂该分类代表图
   （置顶优先、最多 3 张），@库图·名称 真喂单张；图片文件本身 + 反推
   提示词一起进生成任务，取不到图明确报错，不静默纯文字生成。 */
function RefLibraryView({ doc, updateDoc, showToast, project, reversingIds, onReverse }: {
  doc: Doc; updateDoc: (fn: (d: Doc) => Doc) => void; showToast: (t: string) => void;
  project: Project; reversingIds: Record<string, boolean>;
  onReverse: (item: RefLibItem) => Promise<void>;
}) {
  const lib = refLibOf(doc);
  const [filterCat, setFilterCat] = useState<string>("全部");
  const [q, setQ] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [uploadCatId, setUploadCatId] = useState<string>("");
  const [nodePickId, setNodePickId] = useState<string>("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatLock, setNewCatLock] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catDraft, setCatDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const activeCatId = uploadCatId && lib.cats.some((c) => c.id === uploadCatId) ? uploadCatId : lib.cats[0]!.id;
  const preview = lib.items.find((i) => i.id === previewId) ?? null;
  const patchLib = (fn: (l: RefLib) => RefLib) =>
    updateDoc((d) => ({ ...d, refLib: fn(refLibOf(d)) }));
  const patchItem = (id: string, patch: Partial<RefLibItem>) =>
    patchLib((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const uniqueItemName = (items: RefLibItem[], raw: string) => {
    const base = (raw.trim() || "参考图").replace(/\s+/g, "").slice(0, 40);
    const taken = new Set(items.map((i) => i.name));
    let final = base; let k = 2;
    while (taken.has(final)) { final = `${base}${k}`; k += 1; }
    return final;
  };
  const addItems = async (entries: { name: string; refUrl: string; source: string }[], catId: string) => {
    const cat = lib.cats.find((c) => c.id === catId) ?? lib.cats[0]!;
    const owned: typeof entries = [];
    for (const e of entries) owned.push({ ...e, refUrl: await ownRefLibUrl(e.refUrl, e.name) });
    entries = owned;
    patchLib((l) => {
      let items = [...l.items];
      for (const e of entries) {
        items = [{
          id: uid(), catId: cat.id, name: uniqueItemName(items, e.name),
          refUrl: e.refUrl, tags: [], pinned: false, source: e.source, createdAt: Date.now(),
        }, ...items];
      }
      return { ...l, items };
    });
    showToast(`已存入参考图库「${cat.name}」${entries.length} 张。在生成提示词里输入 @${libCatToken(cat)} 或 @库图·图名 引用，生成时真喂图学习`);
  };
  const onUpload = async (files: FileList | null) => {
    if (!files?.length || uploading) return;
    setUploading(true);
    try {
      const entries: { name: string; refUrl: string; source: string }[] = [];
      for (const f of Array.from(files).slice(0, 12)) {
        if (!f.type.startsWith("image/")) continue;
        entries.push({
          name: isHashLikeTitle(f.name.replace(/\.[^.]+$/, "")) ? `参考图·${entries.length + 1}` : f.name.replace(/\.[^.]+$/, "").slice(0, 24),
          refUrl: await fileToLibDataUrl(f),
          source: "本地上传",
        });
      }
      if (!entries.length) { showToast("没有可用的图片文件，换 JPG/PNG 再试"); return; }
      await addItems(entries, activeCatId);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "上传失败，换一张图再试");
    } finally { setUploading(false); }
  };
  const nodeCandidates = project.nodes.filter((n) => n.refUrl || n.videoUrl);
  const visible = lib.items.filter((i) =>
    (filterCat === "全部" || i.catId === filterCat)
    && (!q.trim() || i.name.includes(q.trim()) || i.tags.some((t) => t.includes(q.trim()))
      || (i.reverse && reverseBreakdownText(i.reverse).includes(q.trim()))));
  const renameCat = (cat: RefLibCat) => {
    const name = catDraft.trim().replace(/\s+/g, "");
    if (!name) { showToast("分类名不能为空"); return; }
    if (lib.cats.some((c) => c.id !== cat.id && c.name === name)) { showToast(`已有「${name}」分类，换个名字（@标签不能重复）`); return; }
    patchLib((l) => ({ ...l, cats: l.cats.map((c) => (c.id === cat.id ? { ...c, name } : c)) }));
    setEditingCatId(null);
    showToast(`分类已改名为「${name}」，引用标签变成 @${name.endsWith("库") ? name : `${name}库`}（旧提示词里的 @${libCatToken(cat)} 要同步改）`);
  };
  return (
    <section aria-label="参考图库" className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold text-white">
          <LibraryBig className="h-5 w-5 text-cyan-200" />参考图库
        </h2>
        <span className="text-sm text-[#9c9ca6]">
          分类存参考图让画布模型学习：提示词里 @分类库（如 @光影库）真喂该分类代表图（置顶优先、最多 {REF_LIB_CAT_MAX} 张），@库图·图名 真喂单张；图片文件+反推提示词一起进模型，取不到图报错停下。
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button aria-label="参考图库筛选 全部" aria-pressed={filterCat === "全部"} onClick={() => setFilterCat("全部")}
          className={`rounded-full px-3.5 py-1.5 text-[13px] ${filterCat === "全部" ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}>
          全部 · {lib.items.length}
        </button>
        {lib.cats.map((c) => {
          const count = lib.items.filter((i) => i.catId === c.id).length;
          const feed = libCatFeedItems(lib, c.id);
          return (
            <span key={c.id} className="flex items-center">
              <button aria-label={`参考图库筛选 ${c.name}`} aria-pressed={filterCat === c.id}
                title={`@${libCatToken(c)} 将真喂：${feed.length ? feed.map((i) => i.name).join("、") : "（空分类，先存图）"} · 锁${c.lock}`}
                onClick={() => setFilterCat(c.id)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] ${filterCat === c.id ? "bg-cyan-300 font-medium text-[#0b2b33]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}>
                {c.name} · {count}
              </button>
            </span>
          );
        })}
        <span className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a8a94]" />
          <input aria-label="搜索参考图库" className="h-8 w-48 rounded-full border border-white/12 bg-white/[0.04] pl-8 pr-3 text-[12px] text-white placeholder:text-[#6f6f79]"
            placeholder="搜索图名 / 标签 / 反推内容" value={q} onChange={(e) => setQ(e.target.value)} />
        </span>
      </div>
      {filterCat !== "全部" && (() => {
        const cat = lib.cats.find((c) => c.id === filterCat);
        if (!cat) return null;
        const feed = libCatFeedItems(lib, cat.id);
        return (
          <p className="mt-2 text-[12px] leading-5 text-cyan-100/90" role="status">
            @{libCatToken(cat)} 生成时将真喂 {feed.length} 张：{feed.length ? feed.map((i) => `「${i.name}」${i.pinned ? "（置顶代表图）" : ""}`).join("、") : "分类是空的，@它生成会报错停止，先存图"}
            {feed.length > 0 && !feed.some((i) => i.pinned) ? "（还没置顶代表图，暂用最新存入的；点图卡「置顶代表图」可指定）" : ""}
            。锁{cat.lock}。
          </p>
        );
      })()}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-[20px] border border-white/10 bg-[#141416]/95 p-3">
        <select aria-label="存入参考图库的分类" className="h-8 rounded-full bg-white/[0.06] px-2.5 text-[12px] text-[#e8e8ec]"
          value={activeCatId} onChange={(e) => setUploadCatId(e.target.value)}>
          {lib.cats.map((c) => <option key={c.id} value={c.id} className="bg-[#1c1c20]">存入：{c.name}</option>)}
        </select>
        <label className={`${btnAccent} cursor-pointer`}>
          <Plus className="h-3.5 w-3.5" />{uploading ? "存入中…" : "本地上传图片"}
          <input type="file" accept="image/*" multiple className="hidden" aria-label="上传图片到参考图库"
            onChange={(e) => { void onUpload(e.target.files); e.target.value = ""; }} />
        </label>
        <select aria-label="选择画布节点存入参考图库" className="h-8 max-w-[220px] rounded-full bg-white/[0.06] px-2.5 text-[12px] text-[#e8e8ec]"
          value={nodePickId} onChange={(e) => setNodePickId(e.target.value)}>
          <option value="" className="bg-[#1c1c20]">从画布节点/生成结果选图…</option>
          {nodeCandidates.map((n) => <option key={n.id} value={n.id} className="bg-[#1c1c20]">{n.title}</option>)}
        </select>
        <button className={btn} aria-label="把选中节点图片存入参考图库" disabled={!nodePickId}
          onClick={async () => {
            const n = project.nodes.find((x) => x.id === nodePickId);
            if (!n?.refUrl && !n?.videoUrl) { showToast("这个节点还没有图片或视频，先生成或上传"); return; }
            try {
              await addItems([{ name: friendlyRefName(n.title), refUrl: n.videoUrl || n.refUrl, source: `画布节点「${friendlyRefName(n.title)}」${n.videoUrl && !n.refUrl ? "（视频抽帧）" : ""}` }], activeCatId);
              setNodePickId("");
            } catch (e) {
              showToast(e instanceof Error ? e.message : "存入参考图库失败，请重试");
            }
          }}>存入选中节点图</button>
        <span className="mx-1 hidden h-5 w-px bg-white/12 md:block" />
        <input aria-label="新分类名称" className="h-8 w-28 rounded-full border border-white/12 bg-white/[0.04] px-3 text-[12px] text-white placeholder:text-[#6f6f79]"
          placeholder="新分类名" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
        <input aria-label="新分类锁什么" className="h-8 w-44 rounded-full border border-white/12 bg-white/[0.04] px-3 text-[12px] text-white placeholder:text-[#6f6f79]"
          placeholder="这个分类锁什么（如 发型发质）" value={newCatLock} onChange={(e) => setNewCatLock(e.target.value)} />
        <button className={btn} aria-label="新建参考图库分类"
          onClick={() => {
            const name = newCatName.trim().replace(/\s+/g, "");
            if (!name) { showToast("先写新分类名"); return; }
            if (lib.cats.some((c) => c.name === name)) { showToast(`已有「${name}」分类，换个名字`); return; }
            const cat: RefLibCat = { id: uid(), name, lock: newCatLock.trim() || `${name}的可见特征` };
            patchLib((l) => ({ ...l, cats: [...l.cats, cat] }));
            setNewCatName(""); setNewCatLock(""); setFilterCat(cat.id); setUploadCatId(cat.id);
            showToast(`分类「${name}」已建，存图后在提示词里 @${libCatToken(cat)} 引用`);
          }}>新建分类</button>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8a8a94]">
        {lib.cats.map((c) => (
          <span key={c.id} className="flex items-center gap-1">
            {editingCatId === c.id ? (
              <>
                <input aria-label={`改名分类 ${c.name}`} autoFocus className="h-6 w-24 rounded-full border border-cyan-200/50 bg-black/40 px-2 text-[11px] text-white"
                  value={catDraft} onChange={(e) => setCatDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") renameCat(c); if (e.key === "Escape") setEditingCatId(null); }} />
                <button className="text-cyan-200 hover:text-white" aria-label={`确认改名分类 ${c.name}`} onClick={() => renameCat(c)}>确定</button>
                <button className="hover:text-white" aria-label="取消改名分类" onClick={() => setEditingCatId(null)}>取消</button>
              </>
            ) : (
              <>
                <span>@{libCatToken(c)} 锁{c.lock}</span>
                <button className="text-[#a9a9b4] underline-offset-2 hover:text-white hover:underline" aria-label={`改名分类 ${c.name}`}
                  onClick={() => { setEditingCatId(c.id); setCatDraft(c.name); }}>改名</button>
                {lib.cats.length > 1 && (
                  confirmDelete === `cat:${c.id}` ? (
                    <>
                      <button className="text-rose-300 hover:text-rose-200" aria-label={`确认删除分类 ${c.name}`}
                        onClick={() => {
                          patchLib((l) => {
                            const rest = l.cats.filter((x) => x.id !== c.id);
                            const fallback = rest[0]!;
                            return { cats: rest, items: l.items.map((i) => (i.catId === c.id ? { ...i, catId: fallback.id } : i)) };
                          });
                          setConfirmDelete(null);
                          if (filterCat === c.id) setFilterCat("全部");
                          showToast(`分类「${c.name}」已删除，里面的图已移到第一个分类（旧提示词 @${libCatToken(c)} 将报错，需改引用）`);
                        }}>确认删除（图移走）</button>
                      <button className="hover:text-white" aria-label="取消删除分类" onClick={() => setConfirmDelete(null)}>取消</button>
                    </>
                  ) : (
                    <button className="text-[#a9a9b4] underline-offset-2 hover:text-rose-300 hover:underline" aria-label={`删除分类 ${c.name}`}
                      onClick={() => setConfirmDelete(`cat:${c.id}`)}>删除</button>
                  )
                )}
              </>
            )}
          </span>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 pb-4 text-center text-[#9c9ca6]">
          {lib.items.length === 0
            ? "参考图库是空的：本地上传图片、从画布节点/生成结果存图，或在节点生成面板点「存入参考图库」。存好后在提示词里 @光影库 这样的分类标签，生成时真喂图学习。"
            : "这个分类/搜索下没有图，换个分类或关键词。"}
        </p>
      ) : (
        <div className="mt-4 grid gap-3 pb-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => {
            const cat = lib.cats.find((c) => c.id === item.catId);
            const reversing = !!reversingIds[item.id];
            return (
              <div key={item.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
                <button aria-label={`预览放大参考图 ${item.name}`} className="relative block h-44 w-full" onClick={() => setPreviewId(item.id)}>
                  <img src={item.refUrl} alt={`${item.name} 参考图`} className="h-full w-full object-cover" />
                  {item.pinned && <span className="absolute left-2 top-2 rounded-full bg-cyan-300 px-2 py-0.5 text-[11px] font-medium text-[#0b2b33]">代表图 · @分类必喂</span>}
                  {item.reverse && <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[11px] text-cyan-100">已反推</span>}
                </button>
                <div className="p-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-cyan-300/15 px-2 py-0.5 text-[11px] text-cyan-100">{cat?.name ?? "未分类"}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-white">{item.name}</span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-[#8a8a94]">
                    @{libItemToken(item)}{cat ? ` · 或 @${libCatToken(cat)} 整库引用` : ""} · {item.source}
                    {item.tags.length ? ` · 标签：${item.tags.join("、")}` : ""}
                  </p>
                  {item.reverse
                    ? <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[#c9c9d1]">{item.reverse.promptZh}</p>
                    : <p className="mt-1 text-[12px] leading-5 text-[#8a8a94]">还没反推：点「一键反推」真看图拆五官/皮肤/光影/构图，反推词存到图上，@引用时一起喂给模型。</p>}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button className={`${btnAccent} disabled:opacity-60`} aria-label={`一键反推 ${item.name}`} disabled={reversing}
                      title="真看这张图反推可复刻提示词（消耗：低）"
                      onClick={() => void onReverse(item)}>
                      {reversing ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />反推中…</> : <><Sparkles className="h-3.5 w-3.5" />{item.reverse ? "重新反推" : "一键反推"}</>}
                    </button>
                    <button className={btn} aria-label={`${item.pinned ? "取消置顶" : "置顶代表图"} ${item.name}`} aria-pressed={item.pinned}
                      onClick={() => {
                        patchItem(item.id, { pinned: !item.pinned });
                        showToast(item.pinned ? `已取消置顶「${item.name}」` : `「${item.name}」已置顶为「${cat?.name ?? ""}」代表图，@${cat ? libCatToken(cat) : ""} 时必喂这张（最多 ${REF_LIB_CAT_MAX} 张）`);
                      }}>{item.pinned ? "取消置顶" : "置顶代表图"}</button>
                    <button className={btn} aria-label={`复制引用标签 ${item.name}`}
                      onClick={async () => showToast(await copyText(`@${libItemToken(item)}`) ? `已复制 @${libItemToken(item)}，粘进生成提示词即可` : "复制失败")}>复制@标签</button>
                    {confirmDelete === item.id ? (
                      <>
                        <button className={`${btn} !border-rose-300/50 !text-rose-200`} aria-label={`确认删除参考图 ${item.name}`}
                          onClick={() => {
                            patchLib((l) => ({ ...l, items: l.items.filter((i) => i.id !== item.id) }));
                            setConfirmDelete(null);
                            showToast(`已删除库图「${item.name}」；提示词里再 @${libItemToken(item)} 生成会明确报错停下，不会假装参考`);
                          }}>确认删除</button>
                        <button className={btn} aria-label="取消删除参考图" onClick={() => setConfirmDelete(null)}>取消</button>
                      </>
                    ) : (
                      <button className={`${btn} !text-rose-300`} aria-label={`删除参考图 ${item.name}`} onClick={() => setConfirmDelete(item.id)}>删除</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {preview && (() => {
        const cat = lib.cats.find((c) => c.id === preview.catId);
        const reversing = !!reversingIds[preview.id];
        return (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
            role="dialog" aria-label={`参考图预览 ${preview.name}`} onClick={() => setPreviewId(null)}>
            <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[22px] border border-white/15 bg-[#17171a] p-4"
              onClick={(e) => e.stopPropagation()}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-cyan-300/15 px-2.5 py-1 text-[12px] text-cyan-100">{cat?.name ?? "未分类"}</span>
                <input aria-label="参考图名称" className="min-w-[160px] flex-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[14px] font-medium text-white"
                  defaultValue={preview.name} key={preview.id}
                  onBlur={(e) => {
                    const name = e.target.value.trim().replace(/\s+/g, "");
                    if (!name || name === preview.name) { e.target.value = preview.name; return; }
                    if (lib.items.some((i) => i.id !== preview.id && i.name === name)) {
                      showToast(`库里已有「${name}」，@标签不能重复，换个名字`); e.target.value = preview.name; return;
                    }
                    patchItem(preview.id, { name });
                    showToast(`已改名为「${name}」，引用标签 @库图·${name}（旧提示词里的旧标签要同步改）`);
                  }} />
                <button className={btn} aria-label="关闭参考图预览" onClick={() => setPreviewId(null)}><X className="h-4 w-4" />关闭</button>
              </div>
              <img src={preview.refUrl} alt={`${preview.name} 参考图大图`} className="mt-3 max-h-[52dvh] w-full rounded-2xl object-contain bg-black" />
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Field label="所属分类">
                  <select aria-label="参考图所属分类" className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-2 text-[13px] text-white"
                    value={preview.catId} onChange={(e) => patchItem(preview.id, { catId: e.target.value })}>
                    {lib.cats.map((c) => <option key={c.id} value={c.id} className="bg-[#1c1c20]">{c.name}（@{libCatToken(c)}）</option>)}
                  </select>
                </Field>
                <Field label="标签（逗号分隔，可搜索）">
                  <input aria-label="参考图标签" className={inp} placeholder="如 侧逆光，雀斑，淡妆"
                    defaultValue={preview.tags.join("，")} key={`tags-${preview.id}`}
                    onBlur={(e) => patchItem(preview.id, { tags: e.target.value.split(/[，,、]/).map((t) => t.trim()).filter(Boolean).slice(0, 12) })} />
                </Field>
              </div>
              <p className="mt-2 text-[12px] text-[#9c9ca6]">
                引用方式：@{libItemToken(preview)} 单图真喂；{cat ? `@${libCatToken(cat)} 整库引用（代表图最多 ${REF_LIB_CAT_MAX} 张）` : ""}。来源：{preview.source}。
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button className={`${btnAccent} disabled:opacity-60`} aria-label={`一键反推预览图 ${preview.name}`} disabled={reversing}
                  onClick={() => void onReverse(preview)}>
                  {reversing ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Muse真看图反推中…</> : <><Sparkles className="h-3.5 w-3.5" />{preview.reverse ? "重新反推" : "一键反推提示词"}</>}
                </button>
                <button className={btn} aria-label={`下载参考图 ${preview.name} 到本地`}
                  onClick={() => void downloadMedia(preview.refUrl, preview.name, "image", showToast)}>
                  <Download className="h-3.5 w-3.5" />下载图片
                </button>
                <span className="self-center text-[11px] text-[#8a8a94]">反推消耗：低（视觉分析）· 只拆图里可见内容</span>
              </div>
              {preview.reverse ? (
                <div className="mt-3 space-y-3">
                  <div className="rounded-2xl bg-white/[0.04] p-3">
                    <p className="text-[13px] font-medium text-white">结构化拆解（只写图里真实可见）</p>
                    <pre className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-6 text-[#d6d6dc]">{reverseBreakdownText(preview.reverse)}</pre>
                  </div>
                  <Field label={`可复刻提示词 · 中文（可编辑，@引用时随图喂给模型）· ${preview.reverse.promptZh.length} / ${PROMPT_MAX} 字${preview.reverse.promptZh.length > PROMPT_MAX ? ` · 超限 ${preview.reverse.promptZh.length - PROMPT_MAX} 字，不会截断` : ""}`}>
                    <textarea aria-label="反推中文提示词" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, preview.reverse!.promptZh, "反推中文提示词", showToast)} className={`${inp} min-h-24 leading-6`} value={preview.reverse.promptZh}
                      onChange={(e) => patchItem(preview.id, { reverse: { ...preview.reverse!, promptZh: e.target.value } })} />
                  </Field>
                  <Field label={`可复刻提示词 · 英文 · ${preview.reverse.promptEn.length} / ${PROMPT_MAX} 字${preview.reverse.promptEn.length > PROMPT_MAX ? ` · 超限 ${preview.reverse.promptEn.length - PROMPT_MAX} 字，不会截断` : ""}`}>
                    <textarea aria-label="反推英文提示词" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, preview.reverse!.promptEn, "反推英文提示词", showToast)} className={`${inp} min-h-20 leading-6`} value={preview.reverse.promptEn}
                      onChange={(e) => patchItem(preview.id, { reverse: { ...preview.reverse!, promptEn: e.target.value } })} />
                  </Field>
                  <Field label="负面词">
                    <textarea aria-label="反推负面词" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, preview.reverse!.negative, "反推负面词", showToast)} className={`${inp} min-h-14 leading-6`} value={preview.reverse.negative}
                      onChange={(e) => patchItem(preview.id, { reverse: { ...preview.reverse!, negative: e.target.value } })} />
                  </Field>
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    <button className={btn} aria-label="复制反推中文提示词"
                      onClick={async () => showToast(await copyText(preview.reverse!.promptZh) ? "中文反推提示词已复制" : "复制失败")}><Copy className="h-3.5 w-3.5" />复制中文提示词</button>
                    <button className={btn} aria-label="复制反推英文提示词"
                      onClick={async () => showToast(await copyText(preview.reverse!.promptEn) ? "英文反推提示词已复制" : "复制失败")}><Copy className="h-3.5 w-3.5" />复制英文提示词</button>
                    <button className={btn} aria-label="复制反推拆解"
                      onClick={async () => showToast(await copyText(reverseBreakdownText(preview.reverse!)) ? "拆解已复制" : "复制失败")}><Copy className="h-3.5 w-3.5" />复制拆解</button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 pb-1 text-[12.5px] leading-6 text-[#9c9ca6]">还没有反推结果。点「一键反推提示词」，Muse会真看这张图，拆五官细节、皮肤质感、光影逻辑、服装、构图镜头等，只写图里有的，不编图外人物场景剧情，并合成可直接复制生成的中英文提示词存到这张图上。</p>
              )}
            </div>
          </div>
        );
      })()}
    </section>
  );
}

/* ================= 导演台 ================= */
function DirectorView({ project, onPatch, onLocate, genState, jobsByNode, onGenerate }: {
  project: Project; onPatch: (id: string, p: Partial<CNode>) => void;
  onLocate: (id: string) => void;
  genState: Record<string, { state: "loading" | "error"; msg?: string }>;
  jobsByNode: Record<string, GenJob>;
  onGenerate: (n: CNode) => void;
}) {
  const rows = project.nodes
    .filter((n) => n.type === "video" || n.type === "image")
    .sort((a, b) => (a.order || 99) - (b.order || 99) || a.title.localeCompare(b.title));
  const selCls = "w-full rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[13px] text-[#f2f2f5]";
  const [tab, setTab] = useState<"shots" | "scene" | "character">("shots");
  const scenes = project.nodes.filter((n) => n.type === "scene" || n.type === "director");
  const characters = project.nodes.filter((n) => n.type === "character" || (n.type === "image" && n.order === 0));
  const rootRef = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={rootRef} className="mx-auto w-full max-w-6xl bg-[#0a0a0c]">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold text-white">导演台 · {project.name}</h2>
        <span className="text-sm text-[#9c9ca6]">逐镜调景别 / 机位 / 运镜 / 焦距 / 光圈 / 灯光 / 色温，改动实时写回节点；空白=未选，不生效、不进简报</span>
        <span className="ml-auto flex gap-1.5">
          {([["shots", "镜头"], ["scene", "场景"], ["character", "角色"]] as ["shots" | "scene" | "character", string][]).map(([k, label]) => (
            <button key={k} aria-label={`导演台${label}页签`} aria-pressed={tab === k}
              className={`rounded-full px-3.5 py-1.5 text-[12px] ${tab === k ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}
              onClick={() => setTab(k)}>{label}</button>
          ))}
          <button className={btn} aria-label="导演台全屏" onClick={() => { void rootRef.current?.requestFullscreen?.().catch(() => showToastFallback()); }}>全屏</button>
        </span>
      </div>
      {tab !== "shots" && (
        <div className="mt-4 grid grid-cols-3 gap-3 max-md:grid-cols-1">
          {(tab === "scene" ? scenes : characters).length === 0 && (
            <p className="col-span-full py-8 text-center text-[#9c9ca6]">{tab === "scene" ? "还没有场景/导演台节点，回画布添加「场景资产」或「导演台」。" : "还没有角色节点，回画布添加「角色资产」，或在生成面板角色库插入。"}</p>
          )}
          {(tab === "scene" ? scenes : characters).map((n) => (
            <div key={n.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
              <button aria-label={`在画布定位 ${n.title}`} onClick={() => onLocate(n.id)} className="relative block h-36 w-full" style={{ background: TYPE_GRADIENT[n.type] }}>
                {n.refUrl
                  ? <img src={n.refUrl} alt={`${n.title} 预览`} className="h-full w-full object-cover" />
                  : <span className="flex h-full items-center justify-center text-white/70">{tab === "scene" ? <Mountain className="h-8 w-8" /> : <User className="h-8 w-8" />}</span>}
              </button>
              <div className="p-3">
                <p className="truncate text-[14px] font-medium text-white">{n.title}</p>
                <p className="mt-1 line-clamp-3 text-[12px] leading-5 text-[#9c9ca6]">{n.content || n.prompt || "暂无设定"}</p>
                {n.note && <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-cyan-200/90">{n.note}</p>}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Field label="灯光"><input {...FIELDS.generateNode.node.lighting} aria-label={`${n.title} 灯光`} className={inp} placeholder="未选" value={n.lighting} onChange={(e) => onPatch(n.id, { lighting: e.target.value })} /></Field>
                  <Field label="风格"><input {...FIELDS.generateNode.node.style} aria-label={`${n.title} 风格`} className={inp} placeholder="未选" value={n.style} onChange={(e) => onPatch(n.id, { style: e.target.value })} /></Field>
                </div>
                <button className={`${btnAccent} mt-2.5 disabled:opacity-60`} disabled={genState[n.id]?.state === "loading"}
                  aria-label={`让Muse生成 ${n.title}`} onClick={() => onGenerate(n)}>
                  {genState[n.id]?.state === "loading" ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />生成中…</> : <><Sparkles className="h-3.5 w-3.5" />Muse生成</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "shots" && (<>
      {rows.length === 0 && <p className="mt-8 text-center text-[#9c9ca6]">还没有图片/视频节点。回画布添加，或点右下创作 Agent 让Muse生成节点链。</p>}
      <div className="mt-4 space-y-3">
        {rows.map((n) => (
          <div key={n.id} className="rounded-[20px] border border-white/10 bg-[#17171a]/90 p-3 backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-3">
              <button aria-label={`在画布定位 ${n.title}`} onClick={() => onLocate(n.id)}
                className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15"
                style={{ background: TYPE_GRADIENT[n.type] }}>
                {n.videoUrl
                  ? <video src={n.videoUrl} muted playsInline preload="metadata" aria-label={`${n.title} 视频预览`} className="pointer-events-none h-full w-full object-cover" />
                  : n.refUrl
                    ? <img src={n.refUrl} alt={`${n.title} 预览`} className="h-full w-full object-cover" />
                    : <span className="flex h-full items-center justify-center text-white/70">{n.type === "video" ? <Play className="h-6 w-6 fill-white/70" /> : <ImageIcon className="h-6 w-6" />}</span>}
                {jobActive(jobsByNode[n.id]) && (
                  <span className="absolute inset-0 flex items-center justify-center gap-1 bg-black/55 text-[11px] text-white">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />{jobsByNode[n.id]?.status === "queued" ? "排队中" : "生成中"}
                  </span>
                )}
                {n.order > 0 && <span className="mono absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">镜 {n.order}</span>}
              </button>
              <div className="min-w-[180px] flex-1">
                <p className="truncate text-[14px] font-medium text-white">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-[#9c9ca6]">{n.prompt || n.content || "暂无提示词"}</p>
              </div>
              <button className={`${btnAccent} disabled:opacity-60`} disabled={genState[n.id]?.state === "loading" || jobActive(jobsByNode[n.id])}
                aria-label={`让Muse生成本镜 ${n.title}`} onClick={() => onGenerate(n)}>
                {genState[n.id]?.state === "loading" || jobActive(jobsByNode[n.id])
                  ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />{jobsByNode[n.id]?.status === "queued" ? "排队中…" : "生成中…"}</>
                  : <><Sparkles className="h-3.5 w-3.5" />Muse生成本镜</>}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
              <Field label="景别">
                <select aria-label={`${n.title} 景别`} className={selCls} value={n.shotSize} onChange={(e) => onPatch(n.id, { shotSize: e.target.value })}>
                  <option value="" className="bg-[#1c1c20]">未选（不指定）</option>
                  {SHOT_SIZES.map((x) => <option key={x} className="bg-[#1c1c20]">{x}</option>)}
                </select>
              </Field>
              <Field label="机位"><input {...FIELDS.createGenJob.params.camera} aria-label={`${n.title} 机位`} className={inp} placeholder="未选" value={n.camera} onChange={(e) => onPatch(n.id, { camera: e.target.value })} /></Field>
              <Field label="运镜">
                <select aria-label={`${n.title} 运镜`} className={selCls} value={n.movement} onChange={(e) => onPatch(n.id, { movement: e.target.value })}>
                  <option value="" className="bg-[#1c1c20]">未选（无运镜）</option>
                  <option value="固定" className="bg-[#1c1c20]">固定机位</option>
                  {n.movement && n.movement !== "固定" && !MOVEMENTS.includes(n.movement) && <option value={n.movement} className="bg-[#1c1c20]">{n.movement}</option>}
                  {MOVEMENTS.map((x) => <option key={x} className="bg-[#1c1c20]">{x}</option>)}
                </select>
              </Field>
              <Field label="焦距"><input {...FIELDS.generateNode.node.focal} aria-label={`${n.title} 焦距`} className={inp} placeholder="未选" value={n.focal} onChange={(e) => onPatch(n.id, { focal: e.target.value })} /></Field>
              <Field label="光圈"><input {...FIELDS.createGenJob.params.aperture} aria-label={`${n.title} 光圈`} className={inp} placeholder="未选" value={n.aperture} onChange={(e) => onPatch(n.id, { aperture: e.target.value })} /></Field>
              <Field label="灯光"><input {...FIELDS.generateNode.node.lighting} aria-label={`${n.title} 灯光`} className={inp} placeholder="未选" value={n.lighting} onChange={(e) => onPatch(n.id, { lighting: e.target.value })} /></Field>
              <Field label="色温"><input {...FIELDS.createGenJob.params.colorTemp} aria-label={`${n.title} 色温`} className={inp} placeholder="未选" value={n.colorTemp} onChange={(e) => onPatch(n.id, { colorTemp: e.target.value })} /></Field>
            </div>
          </div>
        ))}
      </div>
      </>)}
    </div>
  );
  function showToastFallback() { /* 全屏不可用时静默 */ }
}

/* ================= 剪辑器 ================= */
function EditorView({ project, onPatch, onLocate, onSwap, showToast }: {
  project: Project; onPatch: (id: string, p: Partial<CNode>) => void;
  onLocate: (id: string) => void; onSwap: (a: CNode, b: CNode) => void;
  showToast: (t: string) => void;
}) {
  const clips = project.nodes.filter((n) => n.type === "video")
    .sort((a, b) => (a.order || 99) - (b.order || 99));
  const secs = (n: CNode) => Math.max(1, parseFloat(n.duration) || 5);
  const total = clips.reduce((sum, n) => sum + secs(n), 0);
  const editNode = project.nodes.find((n) => n.type === "edit");
  const audioNode = project.nodes.find((n) => n.type === "audio");
  const subtitleNode = project.nodes.find((n) => n.type === "subtitle");
  const edl = [
    `# ${project.name} · 剪辑单（总时长约 ${total}s）`,
    ...clips.map((n, i) => `${i + 1}. ${n.title}｜${n.duration}｜景别${n.shotSize || "未选"}/运镜${n.movement || "未选"}｜转场：${n.transition ?? "硬切"}${n.dialogue ? `｜台词：${n.dialogue}` : ""}`),
    audioNode ? `\n配音/音乐：${audioNode.content}` : "",
    subtitleNode ? `\n字幕：${subtitleNode.content}` : "",
    editNode ? `\n剪辑方案：${editNode.content}` : "",
  ].join("\n");
  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold text-white">剪辑器 · {project.name}</h2>
        <span className="text-sm text-[#9c9ca6]">{clips.length} 个片段 · 总时长约 {total}s · 按分镜顺序排列</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <button className={btn} onClick={async () => showToast(await copyText(edl) ? "剪辑单已复制" : "复制失败")}>复制剪辑单</button>
          <button className={btnAccent} onClick={() => download(`${project.name}-剪辑单.txt`, edl, "text/plain")}>导出剪辑单</button>
        </span>
      </div>
      {clips.length === 0 && <p className="mt-8 text-center text-[#9c9ca6]">还没有视频节点。回画布添加视频节点，或让Muse生成节点链后这里自动排成时间线。</p>}
      {clips.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-[20px] border border-white/10 bg-[#141416]/95 p-3 backdrop-blur-xl">
          <div className="flex min-w-max items-stretch gap-0">
            {clips.map((n, i) => (
              <div key={n.id} className="flex items-stretch">
                {i > 0 && (
                  <div className="flex w-[86px] shrink-0 flex-col items-center justify-center gap-1 px-1">
                    <span className="text-[10px] text-[#8a8a94]">转场</span>
                    <select aria-label={`片段${i + 1}转场`}
                      className="w-full rounded-full border border-white/10 bg-white/[0.06] px-1.5 py-1 text-center text-[11px] text-[#e8e8ec]"
                      value={n.transition ?? "硬切"} onChange={(e) => onPatch(n.id, { transition: e.target.value })}>
                      {["硬切", "叠化", "闪白", "推镜转场", "遮罩转场", "声音先行"].map((t) => <option key={t} className="bg-[#1c1c20]">{t}</option>)}
                    </select>
                  </div>
                )}
                <div className="shrink-0" style={{ width: Math.max(150, Math.min(280, secs(n) * 16)) }}>
                  <button aria-label={`在画布定位片段 ${n.title}`} onClick={() => onLocate(n.id)}
                    className="relative block h-[92px] w-full overflow-hidden rounded-xl text-left ring-1 ring-white/15"
                    style={{ background: TYPE_GRADIENT.video }}>
                    {n.videoUrl
                      ? <video src={n.videoUrl} muted playsInline preload="metadata" aria-label={`${n.title} 视频预览`} className="pointer-events-none h-full w-full object-cover" />
                      : n.refUrl
                        ? <img src={n.refUrl} alt={`${n.title} 预览`} className="h-full w-full object-cover" />
                        : <span className="flex h-full items-center justify-center"><Play className="h-7 w-7 fill-white/75 text-white/75" /></span>}
                    <span className="mono absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">{n.duration}</span>
                    <span className="mono absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">{i + 1}</span>
                  </button>
                  <p className="mt-1.5 truncate text-[12px] font-medium text-white">{n.title}</p>
                  <p className="truncate text-[11px] text-[#9c9ca6]">景别{n.shotSize || "未选"} · 运镜{n.movement || "未选"} · {n.ratio} · {n.resolution}</p>
                  <div className="mt-1.5 space-y-1 text-[10px] text-[#8a8a94]">
                    <label className="flex items-center gap-1">裁剪入
                      <input aria-label={`片段${i + 1}裁剪入点`} type="range" min={0} max={Math.max(1, secs(n) - 1)} step={0.5} className="min-w-0 flex-1 accent-white"
                        value={n.trimStart ?? 0} onChange={(e) => onPatch(n.id, { trimStart: Number(e.target.value) })} />
                      <span className="mono">{(n.trimStart ?? 0).toFixed(1)}s</span></label>
                    <label className="flex items-center gap-1">裁剪出
                      <input aria-label={`片段${i + 1}裁剪出点`} type="range" min={1} max={secs(n)} step={0.5} className="min-w-0 flex-1 accent-white"
                        value={n.trimEnd ?? secs(n)} onChange={(e) => onPatch(n.id, { trimEnd: Number(e.target.value) })} />
                      <span className="mono">{(n.trimEnd ?? secs(n)).toFixed(1)}s</span></label>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <select aria-label={`片段${i + 1}时长`}
                      className="h-7 rounded-full border border-white/10 bg-white/[0.06] px-2 text-[11px] text-[#e8e8ec]"
                      value={VIDEO_DURATIONS.includes(n.duration) ? n.duration : "15s"}
                      onChange={(e) => onPatch(n.id, { duration: e.target.value })}>
                      {VIDEO_DURATIONS.map((d) => <option key={d} className="bg-[#1c1c20]">{d}</option>)}
                    </select>
                    <button className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#e8e8ec] hover:bg-white/12 disabled:opacity-30"
                      aria-label={`片段${i + 1}前移`} disabled={i === 0}
                      onClick={() => { const prev = clips[i - 1]; if (prev) onSwap(n, prev); }}>←</button>
                    <button className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#e8e8ec] hover:bg-white/12 disabled:opacity-30"
                      aria-label={`片段${i + 1}后移`} disabled={i === clips.length - 1}
                      onClick={() => { const next = clips[i + 1]; if (next) onSwap(n, next); }}>→</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-[12px] text-[#9c9ca6]">
            <div>
              <p className="flex items-center gap-2"><Music className="h-3.5 w-3.5" />音频轨：{audioNode ? audioNode.title : "暂无配音节点（回画布添加音频节点）"}</p>
              {audioNode && <textarea aria-label="音频轨配音稿" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, audioNode.dialogue || audioNode.content, "配音稿", showToast)} className={`${inp} mt-1 min-h-14 leading-5`} value={audioNode.dialogue || audioNode.content}
                onChange={(e) => onPatch(audioNode.id, { dialogue: e.target.value })} placeholder="配音稿 / 音乐音效方案" />}
            </div>
            <div>
              <p className="flex items-center gap-2"><Captions className="h-3.5 w-3.5" />字幕轨：{subtitleNode ? subtitleNode.title : "暂无字幕节点（回画布添加字幕节点）"}</p>
              {subtitleNode && <textarea aria-label="字幕轨文案" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, subtitleNode.content, "字幕文案", showToast)} className={`${inp} mt-1 min-h-14 leading-5`} value={subtitleNode.content}
                onChange={(e) => onPatch(subtitleNode.id, { content: e.target.value })} placeholder="逐条字幕，带时间码" />}
              {!subtitleNode && clips.some((c) => c.dialogue) && (
                <p className="mt-1 leading-5">片段台词：{clips.filter((c) => c.dialogue).map((c, i) => `${i + 1}. ${c.dialogue}`).join("；")}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[#8a8a94]">导出规格</span>
              {["1080P · 16:9", "1080P · 9:16", "720P · 16:9", "4K · 16:9"].map((spec) => (
                <button key={spec} aria-label={`导出规格 ${spec}`} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#d6d6dc] hover:bg-white/12"
                  onClick={() => download(`${project.name}-剪辑单-${spec}.txt`, `${edl}\n\n导出规格：${spec}，帧率25/30fps，封面图单独导出`, "text/plain")}>{spec}</button>
              ))}
              <span className="text-[11px] text-[#6f6f79]">点规格导出带规格的剪辑单；成片片段在各视频节点里生成下载</span>
            </div>
          </div>
        </div>
      )}
      {editNode && (
        <div className="mt-4 rounded-[20px] border border-white/10 bg-[#17171a]/90 p-4 backdrop-blur-xl">
          <p className="text-[14px] font-medium text-white">剪辑方案（{editNode.title}）</p>
          <textarea {...FIELDS.generateNode.node.content} aria-label="剪辑方案" onPaste={(e) => guardPromptPaste(e, editNode?.content ?? "", "剪辑方案", showToast)}
            className={`${inp} mt-2 min-h-32 leading-6`} value={editNode.content}
            onChange={(e) => onPatch(editNode.id, { content: e.target.value })} />
          <p className="mt-2 text-[11px] text-[#8a8a94]">在画布选中剪辑节点点「Muse生成」可重写方案；每个视频片段在画布节点里点「Muse生成」真生成，成品回填节点后在这里排成时间线。</p>
        </div>
      )}
    </div>
  );
}

/* ================= 资产库：生成历史 / 我保存的 / 我上传的 ================= */
/** 资产文件大小文案 */
const fmtBytes = (n: number): string =>
  n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB`
  : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(2)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`;
/** ./blobs/<key> → key；不是本 Space 文件返回 null */
const blobKeyOf = (url: string): string | null => {
  const i = url.indexOf("/blobs/");
  if (i < 0) return null;
  const raw = url.slice(i + "/blobs/".length);
  try { return decodeURIComponent(raw); } catch { return raw; }
};
/** data: 图片在文档里占的真实字节数（base64 解码后） */
const dataUrlBytes = (url: string): number => Math.floor(((url.split(",")[1] ?? "").length * 3) / 4);
/** 资产的图片/视频文件（视频成品存在 extra 里） */
const assetMedia = (a: Asset): { url: string; kind: "image" | "video" } | null => {
  if (a.refUrl) return { url: a.refUrl, kind: "image" };
  const m = a.extra.match(/^视频成品：(\S+)$/);
  return m?.[1] ? { url: m[1], kind: "video" } : null;
};
interface AssetPreviewItem {
  key: string; name: string; url: string; kind: "image" | "video";
  source: string; dateLabel: string; size: number | null;
  canvasLabel: string; onCanvas: () => void;
  deleteLabel: string; onDelete: () => void;
  job?: GenJob;
}
interface AssetConfirm {
  title: string; lines: string[];
  confirmLabel: string; run: () => Promise<void>;
  altLabel?: string; altRun?: () => Promise<void>;
}
function AssetsView({ doc, updateDoc, onInsert, onInsertMedia, showToast, jobs, project, onLocate, onSaveRefLib, onJobsChanged, onDeleteNode, onReuseText }: {
  doc: Doc; updateDoc: (fn: (d: Doc) => Doc) => void; onInsert: (a: Asset) => void;
  onInsertMedia: (m: { title: string; kind: "image" | "video"; url: string; prompt: string }) => void;
  showToast: (t: string) => void;
  jobs: GenJob[]; project: Project; onLocate: (id: string) => void;
  onSaveRefLib: (name: string, refUrl: string, source: string) => void;
  onJobsChanged: () => void; onDeleteNode: (id: string) => void;
  onReuseText: (d: GenTextData, fromTitle?: string) => void;
}) {
  const [tab, setTab] = useState<"history" | "saved" | "uploaded">("saved");
  const [cat, setCat] = useState("全部");
  const [statusF, setStatusF] = useState("全部状态");
  const [sort, setSort] = useState("最新");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Asset | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<AssetConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const saved = doc.assets.filter((a) => a.source !== "我上传的");
  const uploadedAssets = doc.assets.filter((a) => a.source === "我上传的" || a.refUrl.startsWith("data:"));
  const uploadedNodes = project.nodes.filter((n) => n.refUrl.startsWith("data:") || (n.videoUrl ?? "").startsWith("data:"));
  let list = (tab === "uploaded" ? uploadedAssets : saved)
    .filter((a) => (cat === "全部" || a.category === cat) && (!q || a.name.includes(q) || a.desc.includes(q)));
  if (sort === "名称") list = [...list].sort((a, b) => a.name.localeCompare(b.name, "zh"));
  if (sort === "最新") list = [...list].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const historyJobs = jobs
    .filter((j) => (cat === "全部" || (j.kind === "video" ? "视频" : "图片") === cat)
      && (statusF === "全部状态" || ({ done: "已完成", failed: "失败", queued: "排队中", generating: "生成中" } as Record<string, string>)[j.status] === statusF)
      && (!q || (project.nodes.find((n) => n.id === j.nodeId)?.title ?? "").includes(q)))
    .sort((a, b) => sort === "名称" ? 0 : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const blank: Asset = { id: "", category: cat === "全部" || cat === "图片" || cat === "视频" ? "角色" : cat, name: "", desc: "", refUrl: "", lockWords: "", extra: "", source: tab === "uploaded" ? "我上传的" : "我保存的", createdAt: Date.now() };
  const save = () => {
    if (!editing) return;
    if (!editing.name.trim()) { showToast("资产名称不能为空"); return; }
    if (editing.id) updateDoc((d) => ({ ...d, assets: d.assets.map((a) => (a.id === editing.id ? editing : a)) }));
    else updateDoc((d) => ({ ...d, assets: [{ ...editing, id: uid(), createdAt: Date.now() }, ...d.assets] }));
    setEditing(null); showToast("资产已保存");
  };

  /* ---------- 文件大小与总占用 ---------- */
  const blobKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const a of doc.assets) { const m = assetMedia(a); const k = m ? blobKeyOf(m.url) : null; if (k) keys.add(k); }
    for (const j of jobs) { const k = j.resultUrl ? blobKeyOf(j.resultUrl) : null; if (k) keys.add(k); }
    return [...keys];
  }, [doc.assets, jobs]);
  const blobInfo = useQuery({
    queryKey: ["assetBlobInfo", blobKeys.join("|")],
    queryFn: () => api.assetBlobInfo({ keys: blobKeys }),
    enabled: blobKeys.length > 0,
  });
  const blobSizes = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of blobInfo.data?.items ?? []) map.set(it.key, it.size);
    return map;
  }, [blobInfo.data]);
  /** 单个文件大小：data: 本地算，blobs 查服务端，外链未知返回 null（不编造） */
  const sizeOf = (url: string): number | null => {
    if (url.startsWith("data:")) return dataUrlBytes(url);
    const k = blobKeyOf(url);
    return k ? (blobSizes.get(k) ?? null) : null;
  };
  const stats = useMemo(() => {
    const seen = new Set<string>();
    let count = 0; let bytes = 0; let unknown = 0;
    const add = (url: string) => {
      if (!url) return;
      if (!url.startsWith("data:")) { if (seen.has(url)) return; seen.add(url); }
      count += 1;
      const s = sizeOf(url);
      if (s === null) unknown += 1; else bytes += s;
    };
    for (const a of doc.assets) { const m = assetMedia(a); if (m) add(m.url); }
    for (const j of jobs) add(j.resultUrl);
    for (const p of doc.projects) for (const n of p.nodes) {
      if (n.refUrl.startsWith("data:")) add(n.refUrl);
      if ((n.videoUrl ?? "").startsWith("data:")) add(n.videoUrl ?? "");
    }
    return { count, bytes, unknown };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, jobs, blobSizes]);

  /* ---------- 引用检查：删文件前先看谁还在用 ---------- */
  const referencesOf = (url: string, exclude: { assetId?: string; jobId?: string } = {}): string[] => {
    if (!url || url.startsWith("data:")) return []; // data: 每处是独立副本，删一处不影响别处
    const out: string[] = [];
    for (const p of doc.projects) for (const n of p.nodes) {
      if (n.refUrl === url || n.videoUrl === url || (n.history ?? []).some((h) => h.url === url)) out.push(`画布节点「${n.title}」`);
    }
    for (const a of doc.assets) if (a.id !== exclude.assetId && assetMedia(a)?.url === url) out.push(`资产「${a.name}」`);
    for (const it of refLibOf(doc).items) if (it.refUrl === url) out.push(`参考图库「${it.name}」`);
    for (const j of jobs) if (j.id !== exclude.jobId && j.resultUrl === url) out.push("生成历史记录");
    return [...new Set(out)];
  };

  /* ---------- 删除（真删文件释放空间） ---------- */
  const askDeleteAsset = (a: Asset) => {
    const media = assetMedia(a);
    const refs = media ? referencesOf(media.url, { assetId: a.id }) : [];
    const size = media ? sizeOf(media.url) : null;
    const doDelete = async (withFile: boolean) => {
      const key = media ? blobKeyOf(media.url) : null;
      let freed = media?.url.startsWith("data:") ? dataUrlBytes(media.url) : 0;
      if (withFile && key) {
        const r = await api.deleteAssetBlobs({ keys: [key] });
        if (!r.ok) { showToast(r.error); return; }
        freed = r.freedBytes || freed;
      }
      updateDoc((d) => ({ ...d, assets: d.assets.filter((x) => x.id !== a.id) }));
      setPreviewKey(null);
      showToast(!withFile && key
        ? `已删除资产条目「${a.name}」；文件仍被引用，已保留不破图`
        : `已删除资产「${a.name}」${freed ? `，释放约 ${fmtBytes(freed)}` : ""}`);
    };
    setConfirm({
      title: `删除资产「${a.name}」？`,
      lines: [
        media ? `${media.kind === "video" ? "视频" : "图片"}文件${size !== null ? ` · ${fmtBytes(size)}` : ""} · 来源：${a.source ?? "我保存的"}` : "这个资产没有图片/视频文件，只有文字设定。",
        refs.length
          ? `注意：这张图正被 ${refs.join("、")} 引用。只删资产条目会保留文件，它们不受影响；连文件一起删，它们会变成破图。`
          : "删除后文件一并清掉释放空间，不能恢复。",
      ],
      confirmLabel: refs.length ? "只删条目，保留文件" : "删除并释放空间",
      run: () => doDelete(refs.length === 0),
      ...(refs.length ? { altLabel: "连文件一起删（引用处会破图）", altRun: () => doDelete(true) } : {}),
    });
  };
  const askDeleteJob = (j: GenJob) => {
    const node = project.nodes.find((n) => n.id === j.nodeId);
    const name = `${node?.title ?? "已删除节点"}的${j.kind === "video" ? "视频" : "图片"}成品`;
    if (jobActive(j)) { showToast("这条还在生成中，等它完成或失败后再删"); return; }
    const refs = j.resultUrl ? referencesOf(j.resultUrl, { jobId: j.id }) : [];
    const size = j.resultUrl ? sizeOf(j.resultUrl) : null;
    const doDelete = async (withFile: boolean) => {
      const r = await api.deleteGenJob({ jobId: j.id, deleteResult: withFile });
      if (!r.ok) { showToast(r.error); return; }
      onJobsChanged();
      setPreviewKey(null);
      showToast(!withFile && j.resultUrl
        ? `已删除生成记录；成品文件仍被引用，已保留不破图`
        : `已删除生成记录${r.freedBytes ? `，释放约 ${fmtBytes(r.freedBytes)}` : ""}`);
    };
    setConfirm({
      title: `删除生成记录「${name}」？`,
      lines: [
        `${new Date(j.createdAt).toLocaleString("zh-CN")}${size !== null ? ` · 成品 ${fmtBytes(size)}` : ""}`,
        refs.length
          ? `注意：成品正被 ${refs.join("、")} 引用。只删记录会保留成品文件，它们不受影响；连成品一起删，它们会变成破图。`
          : "删除后记录和成品文件一并清掉释放空间，不能恢复。",
      ],
      confirmLabel: refs.length ? "只删记录，保留成品" : "删除并释放空间",
      run: () => doDelete(refs.length === 0),
      ...(refs.length ? { altLabel: "连成品一起删（引用处会破图）", altRun: () => doDelete(true) } : {}),
    });
  };
  const askDeleteUploadedNode = (n: CNode) => {
    const url = (n.videoUrl ?? "").startsWith("data:") ? (n.videoUrl ?? "") : n.refUrl;
    setConfirm({
      title: `删除上传素材「${n.title}」？`,
      lines: [
        `它就是画布上的节点「${n.title}」，删除会把该节点和它上传的${url.startsWith("data:video") ? "视频" : "图片"}文件（${fmtBytes(dataUrlBytes(url))}）一起清掉释放空间。`,
        "资产库/参考图库里另存的副本不受影响。删除不能恢复（可用画布撤销）。",
      ],
      confirmLabel: "删除节点并释放空间",
      run: async () => { onDeleteNode(n.id); setPreviewKey(null); },
    });
  };

  /* ---------- 大图预览（点缩略图打开，可左右切换） ---------- */
  const previewItems: AssetPreviewItem[] = tab === "history"
    ? historyJobs.filter((j) => j.resultUrl).map((j) => {
        const node = project.nodes.find((n) => n.id === j.nodeId);
        return {
          key: `job-${j.id}`, name: node?.title ?? "生成成品", url: j.resultUrl, kind: j.kind,
          source: "生成历史", dateLabel: new Date(j.createdAt).toLocaleString("zh-CN"), size: sizeOf(j.resultUrl),
          canvasLabel: "放到画布",
          onCanvas: () => onInsertMedia({ title: node?.title ?? "生成成品", kind: j.kind, url: j.resultUrl, prompt: j.prompt }),
          deleteLabel: "删除", onDelete: () => askDeleteJob(j),
          job: j,
        };
      })
    : [
        ...list.flatMap((a) => {
          const media = assetMedia(a);
          if (!media) return [];
          return [{
            key: `asset-${a.id}`, name: a.name, url: media.url, kind: media.kind,
            source: `${a.source ?? "我保存的"} · ${a.category}`,
            dateLabel: a.createdAt ? new Date(a.createdAt).toLocaleString("zh-CN") : "",
            size: sizeOf(media.url),
            canvasLabel: "放到画布", onCanvas: () => onInsert(a),
            deleteLabel: "删除", onDelete: () => askDeleteAsset(a),
          }];
        }),
        ...(tab === "uploaded" ? uploadedNodes.map((n) => {
          const isVideo = (n.videoUrl ?? "").startsWith("data:");
          const url = isVideo ? (n.videoUrl ?? "") : n.refUrl;
          return {
            key: `node-${n.id}`, name: n.title, url, kind: isVideo ? "video" as const : "image" as const,
            source: `画布上传素材 · ${TYPE_META[n.type].label}`, dateLabel: "", size: sizeOf(url),
            canvasLabel: "定位画布节点", onCanvas: () => onLocate(n.id),
            deleteLabel: "删除节点素材", onDelete: () => askDeleteUploadedNode(n),
          };
        }) : []),
      ];
  const previewIdx = previewItems.findIndex((i) => i.key === previewKey);
  const preview = previewIdx >= 0 ? previewItems[previewIdx] : null;
  const stepPreview = (dir: number) => {
    if (previewIdx < 0 || previewItems.length === 0) return;
    const next = previewItems[(previewIdx + dir + previewItems.length) % previewItems.length];
    if (next) setPreviewKey(next.key);
  };
  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewKey(null);
      if (e.key === "ArrowLeft") stepPreview(-1);
      if (e.key === "ArrowRight") stepPreview(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview?.key, previewItems.length]);

  const thumbBtn = (item: AssetPreviewItem, badge?: ReactNode) => (
    <button type="button" aria-label={`打开大图预览 ${item.name}`} title="点开看大图"
      className="relative block h-36 w-full cursor-zoom-in overflow-hidden bg-black text-left"
      onClick={() => setPreviewKey(item.key)}>
      {item.kind === "video"
        ? <video src={item.url} muted playsInline preload="metadata" aria-label={`${item.name} 视频`} className="h-full w-full object-cover" />
        : <img src={item.url} alt={`${item.name} 参考图`} className="h-full w-full object-cover" draggable={false} />}
      {badge}
      <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
        <Maximize2 className="h-3 w-3" />点开看大图
      </span>
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold text-white">资产库</h2>
        <span className="text-sm text-[#9c9ca6]">点图片看大图 · 可重新放到画布 · 删除真清文件释放空间</span>
        <button className={`${btnAccent} ml-auto`} onClick={() => setEditing(blank)}>＋ 新增资产</button>
      </div>
      <p className="mt-1.5 text-[12px] text-[#8a8a94]" aria-label="资产库占用统计">
        共 {stats.count} 个图片/视频文件 · 占用约 {fmtBytes(stats.bytes)}
        {stats.unknown > 0 ? `（另有 ${stats.unknown} 个外链文件未计入）` : ""}
        {" "}· 资产 {doc.assets.length} 项 · 生成历史 {jobs.length} 条
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {([["history", "生成历史"], ["saved", "我保存的"], ["uploaded", "我上传的"]] as ["history" | "saved" | "uploaded", string][]).map(([k, label]) => (
          <button key={k} aria-label={`资产库页签 ${label}`} aria-pressed={tab === k} onClick={() => { setTab(k); setPreviewKey(null); }}
            className={`rounded-full px-3.5 py-1.5 text-[13px] ${tab === k ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}>{label}</button>
        ))}
        <span className="mx-1 h-5 w-px bg-white/12" />
        {(tab === "history" ? ["全部", "图片", "视频"] : ["全部", ...ASSET_CATS]).map((c) => (
          <button key={c} onClick={() => setCat(c)} aria-label={`资产筛选类型 ${c}`}
            className={`rounded-full px-3 py-1 text-[12px] ${cat === c ? "bg-white font-medium text-[#111113]" : "border border-white/10 bg-white/[0.04] text-[#9c9ca6] hover:text-white"}`}>{c}</button>
        ))}
        {tab === "history" && (
          <select aria-label="生成历史状态筛选" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={statusF} onChange={(e) => setStatusF(e.target.value)}>
            {["全部状态", "已完成", "生成中", "排队中", "失败"].map((x) => <option key={x} className="bg-[#1c1c20]">{x}</option>)}
          </select>
        )}
        <select aria-label="资产排序" className="h-7 rounded-full bg-white/[0.06] px-2 text-[11px] text-[#d6d6dc]" value={sort} onChange={(e) => setSort(e.target.value)}>
          {["最新", "名称"].map((x) => <option key={x} value={x} className="bg-[#1c1c20]">排序：{x}</option>)}
        </select>
        <input aria-label="搜索资产" className="h-8 w-44 rounded-full border border-white/12 bg-white/[0.04] px-3 text-[12px] text-white placeholder:text-[#6f6f79]" placeholder="搜索资产" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {tab === "history" && (
        <>
          {historyJobs.length === 0 && <p className="mt-8 text-center text-[#9c9ca6]">还没有生成记录。回画布点任意视频/图片节点的「Muse生成」，记录会出现在这里。</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {historyJobs.map((j) => {
              const node = project.nodes.find((n) => n.id === j.nodeId);
              const item = previewItems.find((i) => i.key === `job-${j.id}`);
              return (
                <div key={j.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
                  {item
                    ? thumbBtn(item, (
                      <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${j.status === "done" ? "bg-emerald-400 text-black" : j.status === "failed" ? "bg-rose-400 text-black" : "bg-amber-300 text-black"}`}>
                        {({ done: "已完成", failed: "失败", queued: "排队中", generating: "生成中" } as Record<string, string>)[j.status]}
                      </span>
                    ))
                    : (
                      <div className="relative flex h-36 items-center justify-center bg-black text-white/50">
                        {j.kind === "video" ? <Video className="h-8 w-8" /> : <ImageIcon className="h-8 w-8" />}
                        <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${j.status === "done" ? "bg-emerald-400 text-black" : j.status === "failed" ? "bg-rose-400 text-black" : "bg-amber-300 text-black"}`}>
                          {({ done: "已完成", failed: "失败", queued: "排队中", generating: "生成中" } as Record<string, string>)[j.status]}
                        </span>
                      </div>
                    )}
                  <div className="p-3">
                    <p className="truncate text-[13px] font-medium text-white">{node?.title ?? "已删除节点"} · {j.kind === "video" ? "视频" : "图片"}</p>
                    <p className="mt-0.5 text-[11px] text-[#8a8a94]">{new Date(j.createdAt).toLocaleString("zh-CN")}{item?.size != null ? ` · ${fmtBytes(item.size)}` : ""}{j.error ? ` · ${j.error}` : ""}</p>
                    <details className="mt-1.5">
                      <summary className="cursor-pointer text-[11px] text-cyan-200" aria-label={`看这次给它的完整文本 ${node?.title ?? "生成成品"}`}>
                        看这次给它的完整文本（可复制可复用）
                      </summary>
                      <div className="mt-1.5">
                        <GenTextView data={jobTextData(j, jobs, (id) => project.nodes.find((n) => n.id === id)?.title)} showToast={showToast}
                          onReuse={(d) => onReuseText(d, node?.title)} />
                      </div>
                    </details>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item && <button className={btnAccent} aria-label={`放到画布 ${item.name}`} onClick={item.onCanvas}>放到画布</button>}
                      {node && <button className={btn} aria-label={`定位生成节点 ${node.title}`} onClick={() => onLocate(node.id)}>定位节点</button>}
                      {j.resultUrl && <button className={btn} aria-label={`下载生成成品 ${node?.title ?? ""}`} onClick={() => void downloadMedia(j.resultUrl, node?.title ?? "生成成品", j.kind, showToast)}>下载</button>}
                      {j.resultUrl && j.kind === "image" && (
                        <button className={btn} aria-label="存入参考图库"
                          onClick={() => onSaveRefLib(node?.title ?? "生成成品", j.resultUrl, "生成结果")}>存参考库</button>
                      )}
                      {j.resultUrl && (
                        <button className={btn} aria-label="保存到我保存的"
                          onClick={() => {
                            updateDoc((d) => ({ ...d, assets: [{ id: uid(), category: "物品", name: node?.title ?? "生成成品", desc: node?.prompt ?? "", refUrl: j.kind === "image" ? j.resultUrl : "", lockWords: "", extra: j.kind === "video" ? `视频成品：${j.resultUrl}` : "", source: "我保存的", createdAt: Date.now() }, ...d.assets] }));
                            showToast("已保存到「我保存的」");
                          }}>保存</button>
                      )}
                      <button className={`${btn} !text-rose-300`} aria-label={`删除生成记录 ${node?.title ?? j.id}`}
                        onClick={() => askDeleteJob(j)}>删除</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab !== "history" && editing && (
        <div className="mt-4 grid gap-3 rounded-[20px] border border-white/25 bg-[#17171a]/95 p-4 md:grid-cols-2">
          <Field label="分类">
            <select aria-label="资产分类" className="w-full rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
              {ASSET_CATS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="名称"><input aria-label="资产名称" className={inp} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
          {editing.category === "角色" && (<>
            <Field label="性别">
              <select aria-label="角色性别" className="w-full rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={editing.gender ?? "女"} onChange={(e) => setEditing({ ...editing, gender: e.target.value })}>
                {["女", "男"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="年龄段">
              <select aria-label="角色年龄段" className="w-full rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[13px]" value={editing.age ?? "青年"} onChange={(e) => setEditing({ ...editing, age: e.target.value })}>
                {["少年", "青年", "中年", "老年"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="文化"><input aria-label="角色文化" className={inp} placeholder="如 东方古风 / 现代都市" value={editing.culture ?? ""} onChange={(e) => setEditing({ ...editing, culture: e.target.value })} /></Field>
          </>)}
          <Field label="描述"><textarea aria-label="资产描述" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, editing.desc, "资产描述", showToast)} className={`${inp} min-h-16`} value={editing.desc} onChange={(e) => setEditing({ ...editing, desc: e.target.value })} /></Field>
          <Field label="一致性锁定词（每镜提示词都带）"><textarea aria-label="一致性锁定词" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, editing.lockWords, "一致性锁定词", showToast)} className={`${inp} min-h-16`} value={editing.lockWords} onChange={(e) => setEditing({ ...editing, lockWords: e.target.value })} /></Field>
          <Field label={editing.category === "角色" ? "三视图说明 / 妆造" : "补充说明"}>
            <textarea aria-label="资产补充说明" maxLength={PROMPT_MAX} onPaste={(e) => guardPromptPaste(e, editing.extra, "资产补充说明", showToast)} className={`${inp} min-h-16`} placeholder={editing.category === "角色" ? "三视图：正/侧/背；妆造：发型、服装、配饰…" : ""}
              value={editing.extra} onChange={(e) => setEditing({ ...editing, extra: e.target.value })} />
          </Field>
          <div>
            <Field label="参考图 URL"><input aria-label="资产参考图URL" className={inp} placeholder="https://…"
              value={editing.refUrl.startsWith("data:") ? "" : editing.refUrl} onChange={(e) => setEditing({ ...editing, refUrl: e.target.value })} /></Field>
            <label className={`${btn} mt-2 block cursor-pointer text-center`}>上传参考图
              <input type="file" accept="image/*" className="hidden" aria-label="上传资产参考图" onChange={(e) => {
                const f = e.target.files?.[0]; if (!f) return;
                const r = new FileReader(); r.onload = () => setEditing((cur) => (cur ? { ...cur, refUrl: String(r.result), source: "我上传的" } : cur));
                r.readAsDataURL(f); e.target.value = "";
              }} />
            </label>
          </div>
          {editing.refUrl && <img src={editing.refUrl} alt="资产参考图预览" className="max-h-40 rounded-lg object-cover" />}
          <div className="flex gap-2 md:col-span-2">
            <button className={btnAccent} onClick={save}>保存资产</button>
            <button className={btn} onClick={() => setEditing(null)}>取消</button>
          </div>
        </div>
      )}
      {tab !== "history" && list.length === 0 && (tab !== "uploaded" || uploadedNodes.length === 0) && (
        <p className="mt-8 text-center text-[#9c9ca6]">{tab === "uploaded" ? "还没有上传的素材。点「新增资产」上传，或在画布生成面板上传参考图。" : "这个分类还没有资产，点「新增资产」建第一个。"}</p>
      )}
      {tab !== "history" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a) => {
            const item = previewItems.find((i) => i.key === `asset-${a.id}`);
            return (
              <div key={a.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
                {item
                  ? thumbBtn(item)
                  : <div className="flex h-36 items-center justify-center bg-gradient-to-br from-[#26262c] to-[#141416] text-3xl text-white/35">{a.category === "角色" ? "◉" : a.category === "场景" ? "⌂" : a.category === "风格" ? "✦" : a.category === "音效" ? "♪" : "◆"}</div>}
                <div className="p-3">
                  <div className="flex items-center gap-2"><span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white">{a.category}</span>
                    <span className="font-medium">{a.name}</span>
                    {(a.gender || a.age || a.culture) && <span className="text-[11px] text-[#8a8a94]">{[a.gender, a.age, a.culture].filter(Boolean).join("·")}</span>}
                    {item?.size != null && <span className="ml-auto text-[11px] text-[#8a8a94]">{fmtBytes(item.size)}</span>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-[#9c9ca6]">{a.desc}</p>
                  {a.lockWords && <p className="mono mt-1 line-clamp-2 text-xs text-[#6f6f79]">锁定词：{a.lockWords}</p>}
                  {a.extra && !a.extra.startsWith("视频成品：") && <p className="mt-1 line-clamp-2 text-xs text-[#6f6f79]">{a.extra}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <button className={btnAccent} aria-label={`放到画布 ${a.name}`} onClick={() => onInsert(a)}>放到画布</button>
                    {item && <button className={btn} aria-label={`预览资产 ${a.name}`} onClick={() => setPreviewKey(item.key)}>看大图</button>}
                    {item && <button className={btn} aria-label={`下载资产 ${a.name} 到本地`} onClick={() => void downloadMedia(item.url, a.name, item.kind, showToast)}>下载</button>}
                    <button className={btn} aria-label={`编辑资产 ${a.name}`} onClick={() => setEditing(a)}>编辑</button>
                    <button className={`${btn} !text-rose-300`} aria-label={`删除资产 ${a.name}`}
                      onClick={() => askDeleteAsset(a)}>删除</button>
                  </div>
                </div>
              </div>
            );
          })}
          {tab === "uploaded" && uploadedNodes.map((n) => {
            const item = previewItems.find((i) => i.key === `node-${n.id}`);
            return (
              <div key={n.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
                {item ? thumbBtn(item) : null}
                <div className="p-3">
                  <p className="truncate text-[13px] font-medium text-white">{n.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#8a8a94]">画布上传素材 · {TYPE_META[n.type].label}{item?.size != null ? ` · ${fmtBytes(item.size)}` : ""}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button className={btnAccent} aria-label={`定位上传节点 ${n.title}`} onClick={() => onLocate(n.id)}>定位画布节点</button>
                    {item && <button className={btn} aria-label={`预览上传素材 ${n.title}`} onClick={() => setPreviewKey(item.key)}>看大图</button>}
                    {item && <button className={btn} aria-label={`下载上传素材 ${n.title} 到本地`} onClick={() => void downloadMedia(item.url, n.title, item.kind, showToast)}>下载</button>}
                    <button className={`${btn} !text-rose-300`} aria-label={`删除上传素材 ${n.title}`}
                      onClick={() => askDeleteUploadedNode(n)}>删除</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 大图预览层 */}
      {preview && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-black/92 backdrop-blur-sm" role="dialog" aria-label={`大图预览 ${preview.name}`}
          onClick={() => setPreviewKey(null)}>
          <div className="flex items-center gap-2 px-4 pb-2 pt-4" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium text-white">{preview.name}</p>
              <p className="truncate text-[12px] text-[#9c9ca6]">
                {preview.source}{preview.dateLabel ? ` · ${preview.dateLabel}` : ""}{preview.size !== null ? ` · ${fmtBytes(preview.size)}` : ""}
                {previewItems.length > 1 ? ` · ${previewIdx + 1}/${previewItems.length}` : ""}
              </p>
            </div>
            <button className={`${btn} ml-auto shrink-0`} aria-label="关闭大图预览" onClick={() => setPreviewKey(null)}>
              <X className="h-4 w-4" />关闭
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
            {preview.kind === "video"
              ? <video key={preview.url} src={preview.url} controls autoPlay playsInline aria-label={`${preview.name} 视频大图预览`} className="max-h-full max-w-full rounded-xl" />
              : <img key={preview.url} src={preview.url} alt={`${preview.name} 大图`} className="max-h-full max-w-full rounded-xl object-contain" draggable={false} />}
            {previewItems.length > 1 && (<>
              <button className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                aria-label="上一张" onClick={() => stepPreview(-1)}><ChevronLeft className="h-5 w-5" /></button>
              <button className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                aria-label="下一张" onClick={() => stepPreview(1)}><ChevronRight className="h-5 w-5" /></button>
            </>)}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 px-4 pb-3 pt-3" onClick={(e) => e.stopPropagation()}>
            <button className={btnAccent} aria-label={`${preview.canvasLabel} ${preview.name}`}
              onClick={() => { setPreviewKey(null); preview.onCanvas(); }}>{preview.canvasLabel}</button>
            <button className={btn} aria-label={`下载 ${preview.name} 到本地`} onClick={() => void downloadMedia(preview.url, preview.name, preview.kind, showToast)}>下载</button>
            <a className={btn} aria-label={`打开原文件另存 ${preview.name}`} href={preview.url} target="_blank" rel="noreferrer" title="新窗口打开原文件，右键/长按可另存">打开原文件</a>
            <button className={`${btn} !text-rose-300`} aria-label={`${preview.deleteLabel} ${preview.name}`}
              onClick={preview.onDelete}>{preview.deleteLabel}</button>
          </div>
          {preview.job && (
            <div className="mx-auto w-full max-w-3xl px-4 pb-6" onClick={(e) => e.stopPropagation()}>
              <details>
                <summary className="cursor-pointer text-center text-[12px] text-cyan-200" aria-label={`看这张成品的生成文本 ${preview.name}`}>
                  看这张成品的生成文本（提示词/负面词/参数/参考清单，可复制可复用）
                </summary>
                <div className="mt-2 max-h-[34dvh] overflow-y-auto pb-safe">
                  <GenTextView data={jobTextData(preview.job, jobs, (id) => project.nodes.find((n) => n.id === id)?.title)} showToast={showToast}
                    onReuse={(d) => { setPreviewKey(null); onReuseText(d, preview.name); }} />
                </div>
              </details>
            </div>
          )}
        </div>
      )}

      {/* 删除确认层 */}
      {confirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4" role="alertdialog" aria-label={confirm.title}>
          <div className="w-full max-w-md rounded-[20px] border border-white/15 bg-[#1c1c20] p-5 shadow-2xl">
            <p className="text-[15px] font-semibold text-white">{confirm.title}</p>
            {confirm.lines.map((line, i) => (
              <p key={i} className="mt-2 text-[13px] leading-6 text-[#c9c9d1]">{line}</p>
            ))}
            <div className="mt-5 flex flex-col gap-2">
              <button className="rounded-full bg-rose-500 px-4 py-2 text-[13px] font-medium text-white hover:bg-rose-400 disabled:opacity-50"
                aria-label={confirm.confirmLabel} disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try { await confirm.run(); setConfirm(null); } catch (e) { showToast(`删除失败：${e instanceof Error ? e.message : "请重试"}`); }
                  setConfirmBusy(false);
                }}>{confirmBusy ? "处理中…" : confirm.confirmLabel}</button>
              {confirm.altLabel && confirm.altRun && (
                <button className="rounded-full border border-rose-400/40 px-4 py-2 text-[13px] text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                  aria-label={confirm.altLabel} disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    try { await confirm.altRun?.(); setConfirm(null); } catch (e) { showToast(`删除失败：${e instanceof Error ? e.message : "请重试"}`); }
                    setConfirmBusy(false);
                  }}>{confirm.altLabel}</button>
              )}
              <button className={btn} aria-label="取消删除" disabled={confirmBusy} onClick={() => setConfirm(null)}>取消</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= 素材广场：角色/风格/配色/构图/节奏/特效/提示词 + Skill ================= */
function SkillsView({ doc, updateDoc, project, onApplyBuiltin, onApplyCustom, showToast, skillBusy, onApplyPreset, onInsertRole }: {
  doc: Doc; updateDoc: (fn: (d: Doc) => Doc) => void; project: Project;
  onApplyBuiltin: (s: BuiltinSkill) => void; onApplyCustom: (s: CustomSkill) => void; showToast: (t: string) => void;
  skillBusy: string | null;
  onApplyPreset: (group: string, item: PresetItem) => void;
  onInsertRole: (r: (typeof ROLE_LIBRARY)[number]) => void;
}) {
  const [tab, setTab] = useState("角色");
  const [scope, setScope] = useState<"official" | "mine">("official");
  const [q, setQ] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const [saveName, setSaveName] = useState("");
  const favItems = doc.favItems ?? [];
  const toggleFav = (key: string) => updateDoc((d) => ({
    ...d, favItems: (d.favItems ?? []).includes(key) ? (d.favItems ?? []).filter((x) => x !== key) : [...(d.favItems ?? []), key],
  }));
  const builtins = BUILTIN_SKILLS.filter((s) => (!q || s.name.includes(q) || s.desc.includes(q)) && (!onlyFav || doc.favBuiltin.includes(s.id)));
  const customs = doc.skills.filter((s) => (!q || s.name.includes(q) || s.desc.includes(q)) && (!onlyFav || s.fav));
  const presetGroups: Record<string, PresetItem[]> = {
    "风格": GEN_PRESETS["风格"] ?? [], "配色": GEN_PRESETS["配色"] ?? [],
    "构图": GEN_PRESETS["构图"] ?? [], "节奏": GEN_PRESETS["节奏"] ?? [],
  };
  const card = (key: string, name: string, desc: string, img: string | undefined, onUse: () => void, useLabel: string, colors?: string[]) => {
    const fav = favItems.includes(key);
    if (onlyFav && !fav) return null;
    if (q && !name.includes(q) && !desc.includes(q)) return null;
    return (
      <div key={key} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl">
        {img && <img src={img} alt={`${name} 预览`} className="h-32 w-full object-cover" draggable={false} />}
        {colors && <span className="flex h-2">{colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>}
        <button aria-label={`${fav ? "取消收藏" : "收藏"} ${name}`} aria-pressed={fav}
          className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[14px] ${fav ? "bg-amber-300 text-black" : "bg-black/55 text-white"}`}
          onClick={() => toggleFav(key)}>★</button>
        <div className="p-3">
          <p className="truncate text-[13px] font-medium text-white">{name}</p>
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-[#9c9ca6]">{desc}</p>
          <button className={`${btnAccent} mt-2.5`} aria-label={`${useLabel} ${name}`} onClick={onUse}>{useLabel}</button>
        </div>
      </div>
    );
  };
  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold text-white">素材广场</h2>
        <span className="text-sm text-[#9c9ca6]">点卡片应用到选中节点或插入画布；预览图为Muse自生成素材</span>
        <span className="ml-auto flex items-center gap-1.5">
          {([["official", "官方"], ["mine", "我的"]] as ["official" | "mine", string][]).map(([k, label]) => (
            <button key={k} aria-label={`素材${label}`} aria-pressed={scope === k} onClick={() => setScope(k)}
              className={`rounded-full px-3 py-1.5 text-[12px] ${scope === k ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}>{label}</button>
          ))}
          <input aria-label="搜索素材" className="h-8 w-44 rounded-full border border-white/12 bg-white/[0.04] px-3 text-[12px] text-white placeholder:text-[#6f6f79]" placeholder="搜索素材" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-1 text-[12px] text-[#9c9ca6]">
            <input type="checkbox" aria-label="只看收藏素材" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> 收藏
          </label>
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="素材广场页签">
        {["角色", "风格", "配色", "构图", "节奏", "特效", "提示词", "Skill"].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} aria-label={`素材页签 ${t}`} onClick={() => setTab(t)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] ${tab === t ? "bg-white font-medium text-[#111113]" : "bg-white/[0.06] text-[#d6d6dc] hover:bg-white/12"}`}>{t}</button>
        ))}
      </div>

      {tab === "角色" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scope === "official"
            ? ROLE_LIBRARY.map((r) => card(`role-${r.name}`, r.name, `${r.gender}·${r.age}·${r.culture} — ${r.desc}`, r.img, () => onInsertRole(r), "插入画布"))
            : doc.assets.filter((a) => a.category === "角色").map((a) => card(`asset-${a.id}`, a.name, a.desc, a.refUrl || undefined,
                () => onInsertRole({ name: a.name, gender: a.gender ?? "", age: a.age ?? "", culture: a.culture ?? "", desc: a.desc, lock: a.lockWords || a.desc, img: a.refUrl }), "插入画布"))}
          {scope === "mine" && doc.assets.filter((a) => a.category === "角色").length === 0 && (
            <p className="col-span-full py-8 text-center text-[#9c9ca6]">我的角色是空的，去资产库新增角色，或收藏官方角色。</p>
          )}
        </div>
      )}
      {presetGroups[tab] && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(scope === "official" ? presetGroups[tab]! : presetGroups[tab]!.filter((it) =>
            (doc.myPresets?.[tab] ?? []).includes(it.name) || favItems.includes(`${tab}-${it.name}`)
            || (tab === "配色" && (doc.myPalettes ?? []).some((c) => c.name === it.name))))
            .map((it) => card(`${tab}-${it.name}`, it.name, it.desc, it.img, () => onApplyPreset(tab, it), "应用到选中节点", it.colors))}
          {scope === "mine" && tab === "配色" && (doc.myPalettes ?? []).map((c) =>
            card(`配色-${c.name}`, c.name, `我的配色 · ${c.colors.join(" ")}`, undefined,
              () => onApplyPreset("配色", { name: c.name, desc: "自定义配色", bg: "", colors: c.colors }), "应用到选中节点", c.colors))}
          {scope === "mine" && presetGroups[tab]!.filter((it) => (doc.myPresets?.[tab] ?? []).includes(it.name) || favItems.includes(`${tab}-${it.name}`)).length === 0 && tab !== "配色" && (
            <p className="col-span-full py-8 text-center text-[#9c9ca6]">我的{tab}是空的，在官方里点 ★ 收藏，或在生成面板{tab}框里保存。</p>
          )}
        </div>
      )}
      {tab === "特效" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EFFECT_PROMPTS.filter((ef) => scope === "official" || favItems.includes(`特效-${ef.name}`))
            .map((ef) => card(`特效-${ef.name}`, ef.name, ef.desc, ef.img,
              () => onApplyPreset("特效", { name: ef.name, desc: ef.desc, bg: "", img: ef.img }), "应用到选中节点"))}
        </div>
      )}
      {tab === "提示词" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROMPT_PRESETS.filter((pp) => scope === "official" || favItems.includes(`提示词-${pp.name}`))
            .map((pp, i) => card(`提示词-${pp.name}`, pp.name, pp.text,
              [PRESET_IMG.styleWuxia, PRESET_IMG.cameraPreview, PRESET_IMG.compFrame, PRESET_IMG.palWarmgold][i % 4],
              () => onApplyPreset("提示词", { name: pp.name, desc: pp.text, bg: "" }), "插入提示词"))}
        </div>
      )}

      {tab === "Skill" && (<>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl p-3">
          <span className="text-sm">把当前画布「{project.name}」（{project.nodes.length} 节点）存为我的 Skill：</span>
          <input aria-label="我的Skill名称" className={`${inp} w-56`} placeholder="Skill 名称" value={saveName} onChange={(e) => setSaveName(e.target.value)} />
          <button className={btnAccent} onClick={() => {
            if (!saveName.trim()) { showToast("先给 Skill 起个名字"); return; }
            if (project.nodes.length === 0) { showToast("当前画布是空的，先搭几个节点"); return; }
            updateDoc((d) => ({ ...d, skills: [...d.skills, { id: uid(), name: saveName.trim(), desc: `来自项目「${project.name}」`, fav: false, nodes: JSON.parse(JSON.stringify(project.nodes)) as CNode[], edges: JSON.parse(JSON.stringify(project.edges)) as CEdge[] }] }));
            setSaveName(""); showToast("已保存为我的 Skill");
          }}>保存为我的 Skill</button>
          <span className="text-[12px] text-[#8a8a94]">套用时由Muse按模板生成实际内容填入节点</span>
        </div>
        <h3 className="mt-5 font-medium text-[#d6d6dc]">内置 Skill</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {builtins.map((s) => {
            const fav = doc.favBuiltin.includes(s.id);
            return (
              <div key={s.id} className="rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl p-4">
                <div className="flex items-center gap-2"><span className="text-white/70">✦</span><span className="font-medium">{s.name}</span>
                  <button className="ml-auto text-lg" aria-label={`${fav ? "取消收藏" : "收藏"} ${s.name}`}
                    onClick={() => updateDoc((d) => ({ ...d, favBuiltin: fav ? d.favBuiltin.filter((x) => x !== s.id) : [...d.favBuiltin, s.id] }))}>
                    <span className={fav ? "text-[#e8c476]" : "text-[#6f6f79]"}>{fav ? "★" : "☆"}</span></button></div>
                <p className="mt-1 text-sm leading-6 text-[#9c9ca6]">{s.desc}</p>
                <p className="mono mt-1 text-xs text-[#6f6f79]">{s.genre} · {s.shots} 分镜</p>
                <button className={`${btnAccent} mt-3 disabled:opacity-60`} disabled={skillBusy !== null}
                  aria-label={`让Muse套用Skill ${s.name}`} onClick={() => onApplyBuiltin(s)}>
                  {skillBusy === s.id
                    ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Muse生成中…</>
                    : <><Sparkles className="h-3.5 w-3.5" />Muse套用生成</>}
                </button>
              </div>
            );
          })}
        </div>
        <h3 className="mt-6 font-medium text-[#d6d6dc]">我的 Skill</h3>
        {customs.length === 0 && <p className="mt-2 text-sm text-[#9c9ca6]">还没有自定义 Skill。把调好的画布存下来，下次一键复用整套流程。</p>}
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {customs.map((s) => (
            <div key={s.id} className="rounded-[20px] border border-white/10 bg-[#17171a]/90 backdrop-blur-xl p-4">
              <div className="flex items-center gap-2"><span className="text-white/70">✦</span><span className="font-medium">{s.name}</span>
                <button className="ml-auto text-lg" aria-label={`${s.fav ? "取消收藏" : "收藏"} ${s.name}`}
                  onClick={() => updateDoc((d) => ({ ...d, skills: d.skills.map((x) => (x.id === s.id ? { ...x, fav: !x.fav } : x)) }))}>
                  <span className={s.fav ? "text-[#e8c476]" : "text-[#6f6f79]"}>{s.fav ? "★" : "☆"}</span></button></div>
              <p className="mt-1 text-sm text-[#9c9ca6]">{s.desc} · {s.nodes.length} 节点</p>
              <div className="mt-3 flex gap-1.5">
                <button className={`${btnAccent} disabled:opacity-60`} disabled={skillBusy !== null}
                  aria-label={`让Muse套用我的Skill ${s.name}`} onClick={() => onApplyCustom(s)}>
                  {skillBusy === s.id
                    ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Muse生成中…</>
                    : <><Sparkles className="h-3.5 w-3.5" />Muse套用生成</>}
                </button>
                <button className={`${btn} !text-rose-300`} aria-label={`删除Skill ${s.name}`}
                  onClick={() => { updateDoc((d) => ({ ...d, skills: d.skills.filter((x) => x.id !== s.id) })); showToast("Skill 已删除"); }}>删除</button>
              </div>
            </div>
          ))}
        </div>
      </>)}
    </div>
  );
}
