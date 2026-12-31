/* 节点唯一命名：每个节点一个不一样的名字，@引用按完整唯一名精确绑定到节点。
* 规则：
* - 项目内标题全局唯一（按去空格后的名字判重，@标签就是去空格的完整标题）。
* - 新建/下游节点按「来源主体·用途」命名，如 女主侠女·全身图、猴妖·三视图；
* 推断不出用途就用主体·类型，完全没上下文就用 图片·1 这类带序号的名字，
* 不再出现第二个裸「图片生成」「图片节点」。
* - 存量重名/裸默认名在加载时自动修复：按上游来源与提示词内容推断新名，
* 用户手动改过的唯一名字不覆盖；提示词里的旧 @标签同步改写到新名。
* - 手动改名撞名时自动加 ·2、·3 后缀保持唯一（调用方负责提示用户）。
*/

export interface NameNode {
id: string;
type: string;
title: string;
prompt?: string;
content?: string;
note?: string;
history?: { label: string}[];
}
export interface NameEdge { from: string; to: string}

export const TYPE_SHORT: Record<string, string> = {
script: "剧本", character: "角色", scene: "场景", item: "物品", style: "风格",
image: "图片", video: "视频", audio: "音频", subtitle: "字幕", edit: "剪辑",
export: "导出", director: "导演台",
};
const TYPE_LABEL: Record<string, string> = {
script: "想法/剧本", character: "角色资产", scene: "场景资产", item: "物品资产",
style: "风格", image: "图片生成", video: "视频生成", audio: "音频/配音",
subtitle: "字幕", edit: "剪辑/时间线", export: "导出", director: "导演台",
};

/** 裸默认名：系统随手给的类型名，没信息量，@ 时分不清谁是谁，必须换掉 */
const HARD_BARE = new Set([
"图片生成", "视频生成", "音频生成", "剧本生成", "图片", "视频", "音频", "文本",
"脚本", "参考图", "想法/剧本", "音频/配音",
]);
/** 描述性系统名：唯一时保留（视觉风格、字幕…），重名时才处理后来的 */
const SOFT_DEFAULT = new Set([
"视觉风格", "字幕", "配音/音乐", "剪辑/时间线", "导出成片", "海报设计",
"主角·角色资产", "主场景·场景资产", "导演台", "剪辑器", "风格", "角色资产",
"场景资产", "物品资产", "导出", "代码成片/Remotion",
]);

export const titleKey = (t: string) => t.replace(/\s+/g, "").toLowerCase();
/** 哈希/机器文件名段：916a61c5f305c8a5a797143d、uuid、长数字串——人认不出，不能当节点名 */
export function isHashLikeSegment(seg: string): boolean {
const t = seg.trim();
if (/^[0-9a-f]{12,}$/i.test(t)) return true;
if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return true;
if (/^\d{13,}$/.test(t)) return true;
// 无中文、无空格的长随机串（字母+数字混排且几乎没元音）也按机器名处理
if (/^[A-Za-z0-9_-]{20,}$/.test(t) && /\d/.test(t) && /[A-Za-z]/.test(t)) {
const letters = t.replace(/[^A-Za-z]/g, "");
const vowels = (letters.match(/[aeiouAEIOU]/g)?? []).length;
if (letters.length === 0 || vowels / letters.length < 0.18) return true;
}
return false;
}
/** 标题主体是哈希名（916a… 或 916a…·高清）：加载时自动换可读名 */
export function isHashLikeTitle(title: string): boolean {
const first = (title.trim().split("·")[0]?? "").trim();
return isHashLikeSegment(first);
}
/** @标签：完整标题去空格。标题唯一 ⇒ 标签唯一，解析不会串图 */
export const mentionTokenOfTitle = (title: string) => title.replace(/\s+/g, "");
/** 旧版 @标签（只取标题第一段），仅用于兼容存量提示词 */
export const legacyMentionTokenOfTitle = (title: string) =>
(title.split("·")[0]?? title).replace(/\s+/g, "");

const stripSuffixes = (t: string) =>
t.trim().replace(/(?:·\d+|\s*副本\d*)+$/, "").trim();

export function isHardBareTitle(title: string): boolean {
const t = stripSuffixes(title);
if (isHashLikeSegment(t)) return true;
if (HARD_BARE.has(t) || HARD_BARE.has(titleKey(t))) return true;
// 图片节点 / 图片节点5 / 视频节点 8 这类只有类型+序号、没有主体的名字
if (/^(图片|视频|音频|文本|脚本)生成\s*\d*$/.test(t)) return true;
if (/^(图片|视频|音频|文本|脚本)$/.test(t)) return true;
if (/^(图片|视频|音频|文本|脚本)节点$/.test(t)) return true;
if (/^(角色|场景|物品|风格|字幕|导出|导演台|剪辑器)(节点|生成)\s*\d*$/.test(t)) return true;
if (/^参考图\s*\d*$/.test(t)) return true;
return false;
}
export function isSoftDefaultTitle(title: string): boolean {
return SOFT_DEFAULT.has(titleKey(stripSuffixes(title)));
}
/** 自动占位名（图片·1、视频节点8、女主侠女·图片）：生成时若能推断出有意义的名字就换掉 */
export function isPlaceholderTitle(title: string): boolean {
if (isHardBareTitle(title)) return true;
if (isHashLikeTitle(title)) return true;
const t = title.trim();
if (/^(图片|视频|音频|剧本|角色|场景|物品|风格|字幕|剪辑|导出|导演台)·\d+$/.test(t)) return true;
if (/^(图片|视频|音频|文本|脚本)节点\s*\d+$/.test(t)) return true;
if (/^[^·]{1,12}·(图片|视频|音频|剧本|角色|场景|物品|风格|字幕|剪辑|导出)$/.test(t)) return true;
return false;
}

/** 清理系统生成的名字：去掉会破坏 @解析的标点，压缩空白 */
export function cleanTitle(t: string): string {
return t
.replace(/[@，。；：、）)（([\]{}<>《》"'“”‘’]/g, "·")
.replace(/\s+/g, "")
.replace(/·{2,}/g, "·")
.replace(/^·+|·+$/g, "")
.slice(0, 40);
}

/** 在 taken（titleKey 集合）里给 base 找一个唯一名：重名加 ·2、·3… */
export function uniqueTitle(base: string, taken: ReadonlySet<string>): string {
const clean = base.trim() || "节点";
if (!taken.has(titleKey(clean))) return clean;
for (let i = 2; i < 10000; i++) {
const cand = `${clean}·${i}`;
if (!taken.has(titleKey(cand))) return cand;
}
return `${clean}·${Date.now()}`;
}
/** 唯一命名并占位（批量新建时逐个 claim，保证彼此不重名） */
export function claimTitle(base: string, taken: Set<string>): string {
const t = uniqueTitle(base, taken);
taken.add(titleKey(t));
return t;
}
/** 没上下文时的占位名：图片·1、视频·2…（带序号，永不裸重名） */
export function numberedTitle(type: string, taken: Set<string>): string {
const short = TYPE_SHORT[type]?? "节点";
for (let i = 1; i < 10000; i++) {
const cand = `${short}·${i}`;
if (!taken.has(titleKey(cand))) {
taken.add(titleKey(cand));
return cand;
}
}
return claimTitle(short, taken);
}
export const takenKeysOf = (nodes: readonly NameNode[], excludeId?: string) =>
new Set(nodes.filter((n) => !excludeId || n.id !== excludeId).map((n) => titleKey(n.title)));

/** 主体名：图片节点 5 · 女主侠女 → 女主侠女；女主侠女·全身图 → 女主侠女；分镜01·全景·分镜图 → 分镜01 */
export function subjectNameOf(title: string): string {
let t = title.trim();
t = t.replace(/^(图片|视频|音频|文本|脚本|角色|场景|物品|风格)节点\s*\d*\s*·\s*/, "");
t = t.replace(/^(图片|视频|音频|剧本)生成\s*·\s*/, "");
t = t.replace(/^角色\s*·\s*/, "");
const first = (t.split("·")[0]?? t).trim();
// 916a…·高清 的主体是哈希：没有可读主体，不能把「高清」当主体名
if (isHashLikeSegment(first)) return "";
if (first &&!isHardBareTitle(first) &&!isSoftDefaultTitle(first)) return cleanTitle(first);
const parts = t.split("·").map((s) => s.trim()).filter(Boolean);
const meaningful = parts.find((p) =>!isHardBareTitle(p) &&!isSoftDefaultTitle(p) &&!isHashLikeSegment(p) &&!/^\d+$/.test(p));
return meaningful? cleanTitle(meaningful): "";
}

const PURPOSE_RULES: [RegExp, string][] = [
[/三视图|三面图|turnaround|character sheet/i, "三视图"],
[/720|全景\s*VR|VR\s*全景/i, "720全景"],
[/多角度|换机位|环绕机位/, "多角度"],
[/全身|全景图|完整身形|从头到脚|full[ -]?body/i, "全身图"],
[/高清放大|高清|超清|提升分辨率|upscale/i, "高清"],
[/扩图|向外扩展|扩展画面|outpaint/i, "扩图"],
[/抠图/, "抠图"],
[/局部重绘/, "局部重绘"],
[/人像质感/, "人像质感"],
[/九宫格打光/, "九宫格打光"],
[/图层分离/, "图层分离"],
[/深度动作捕捉|动作捕捉/, "动作捕捉"],
[/元素编辑/, "元素编辑"],
[/画面调整/, "画面调整"],
[/提示词反推/, "提示词反推"],
[/宫格切分|九宫格|宫格/, "宫格"],
[/片段截图|截图/, "截图"],
[/定妆图/, "定妆图"],
[/设定图/, "设定图"],
[/概念图/, "概念图"],
[/海报/, "海报"],
[/分镜图/, "分镜图"],
[/首帧/, "首帧"],
[/尾帧/, "尾帧"],
[/续写/, "续写"],
];
/** 从功能名/指令/提示词推断用途：全身图、三视图、多角度、高清、扩图… */
export function purposeOfText(text: string): string {
for (const [re, name] of PURPOSE_RULES) if (re.test(text)) return name;
return "";
}
/** 功能名 → 用途名（高清放大→高清、多角度生成→多角度，其余保留原名） */
export function normalizePurpose(name: string): string {
const fromRules = purposeOfText(name);
if (fromRules) return fromRules;
return cleanTitle(name.replace(/生成$/, ""));
}

const SUBJECT_KEYWORDS = [
"女主侠女", "男主剑客", "女主", "男主", "猴妖", "妖猴", "侠女", "剑客",
"悟空", "唐僧", "猪八戒", "沙僧", "狐妖", "蛇妖", "龙女", "仙女", "道士",
"和尚", "将军", "皇帝", "皇后", "公主", "王子", "刺客", "忍者", "武士",
"少年", "少女", "老者", "机器人", "机甲",
];
const SUBJECT_SUFFIX = /(定妆图|原图|设定图|概念图|参考图|三视图|三面图|全身图|角色图|设定|原画)$/;
const SUBJECT_PREFIX = /^(生成|制作|绘制|画一张|画一个|画|按|以|为|给|把|让|请|一位|一个|这个|该|的)+/;

function tidySubject(raw: string): string {
let s = cleanTitle(raw);
s = s.replace(SUBJECT_PREFIX, "").replace(SUBJECT_SUFFIX, "").replace(/的$/, "");
if (s.length < 2 || s.length > 12) return "";
if (isHashLikeSegment(s)) return "";
if (/生成|保持|严格|不要|提示词|画面|参考图|节点|角色|人物|主体|风格|写实|电影|说明|同一|设定/.test(s)) return "";
if (isHardBareTitle(s) || isSoftDefaultTitle(s)) return "";
return s;
}
/** 从提示词/内容里推断主体：猴妖三视图→猴妖、女主定妆图：…→女主、【主体】X→X */
export function subjectOfText(text: string): string {
if (!text) return "";
const head = text.slice(0, 600);
const bracket = head.match(/【主体】\s*([^\n，。；]{2,14})/);
if (bracket?.[1]) {
const s = tidySubject(bracket[1].replace(/围绕.*$/, "").split(/[，、]/)[0]?? "");
if (s) return s;
}
const colon = head.match(/^\s*([^\s，。；：]{2,12})[：:]/);
if (colon?.[1]) {
const s = tidySubject(colon[1]);
if (s) return s;
}
const beforePurpose = head.match(/([\u4e00-\u9fffA-Za-z0-9]{2,10}?)(?:定妆图|三视图|三面图|全身图|设定图|概念图|角色图)/);
if (beforePurpose?.[1]) {
const s = tidySubject(beforePurpose[1]);
if (s) return s;
}
let best = "";
let bestAt = Infinity;
for (const kw of SUBJECT_KEYWORDS) {
const at = head.indexOf(kw);
if (at >= 0 && (at < bestAt || (at === bestAt && kw.length > best.length))) {
best = kw;
bestAt = at;
}
}
if (best) return best;
const clause = (head.split(/[，。；\n]/)[0]?? "").trim();
if (clause.length >= 2 && clause.length <= 8) {
const s = tidySubject(clause);
if (s) return s;
}
return "";
}

export interface MeaningfulName { base: string; strong: boolean}
/**
* 给一个节点推断有意义的名字。
* upstreamTitles：上游来源节点的（最终）标题；purposeHint：功能名/指令。
* strong=true 表示名字带明确主体+用途，值得替换占位名；false 只是主体·类型。
*/
export function meaningfulName(
node: NameNode,
opts: { upstreamTitles?: string[]; purposeHint?: string} = {},
): MeaningfulName | null {
const text = [opts.purposeHint?? "",...(node.history?? []).map((h) => h.label),
node.prompt?? "", node.content?? "", node.note?? ""].join("\n");
const purpose = (opts.purposeHint? normalizePurpose(opts.purposeHint): "") || purposeOfText(text);
const upstreamSubject = (opts.upstreamTitles?? [])
.map((t) => subjectNameOf(t)).find(Boolean)?? "";
const ownSubject = subjectOfText([node.content?? "", node.prompt?? ""].join("\n"));
const subject = upstreamSubject || ownSubject;
const short = TYPE_SHORT[node.type]?? "节点";
if (subject && purpose && subject!== purpose) {
return { base: `${subject}·${purpose}`, strong: true};
}
if (subject &&!upstreamSubject && ownSubject) {
// 原图/源头节点：直接用主体名，如 猴妖（下游再叫 猴妖·三视图）
return purpose && purpose!== "定妆图"
? { base: `${subject}·${purpose}`, strong: true}
: { base: subject, strong: true};
}
if (subject) return { base: `${subject}·${short}`, strong: false};
if (purpose) return { base: `${short}·${purpose}`, strong: true};
return null;
}

/* ---------- @引用解析：按完整唯一名最长匹配，精确绑定节点 id ---------- */
/** 一个节点在提示词里可被 @到的别名：完整名（主）、旧版第一段、主体名（兼容手打） */
export function mentionAliasesOf(node: NameNode): string[] {
const aliases = [
mentionTokenOfTitle(node.title),
legacyMentionTokenOfTitle(node.title),
subjectNameOf(node.title),
].filter(Boolean);
return [...new Set(aliases)];
}
interface AliasHit { nodeId: string; alias: string; at: number}
/** 扫描提示词里所有 @：每处取最长匹配的别名，避免 @女主侠女·全身图 误绑到 女主侠女 */
function scanMentions(prompt: string, nodes: readonly NameNode[]): AliasHit[] {
const aliasList: { alias: string; nodeId: string}[] = [];
for (const n of nodes) {
for (const alias of mentionAliasesOf(n)) aliasList.push({ alias, nodeId: n.id});
}
aliasList.sort((a, b) => b.alias.length - a.alias.length);
const hits: AliasHit[] = [];
for (let i = 0; i < prompt.length; i++) {
if (prompt[i]!== "@") continue;
const rest = prompt.slice(i + 1);
const hit = aliasList.find((a) => rest.startsWith(a.alias));
if (hit) hits.push({ nodeId: hit.nodeId, alias: hit.alias, at: i});
}
return hits;
}
/** 提示词 @到的节点 id 集合（精确到节点，不靠名字猜） */
export function mentionedNodeIds(prompt: string, nodes: readonly NameNode[]): Set<string> {
return new Set(scanMentions(prompt, nodes).map((h) => h.nodeId));
}
/** 摘掉提示词里已知的 @标签（生成前用），未知的 @原样保留供报错 */
export function stripMentionTokens(prompt: string, nodes: readonly NameNode[]): string {
const hits = scanMentions(prompt, nodes);
let out = "";
let cursor = 0;
for (const h of hits) {
if (h.at < cursor) continue;
out += prompt.slice(cursor, h.at);
cursor = h.at + 1 + h.alias.length;
}
return out + prompt.slice(cursor);
}
/** 节点改名后，把某条提示词里指向它的旧 @标签改写成新标签（按 id 绑定，不串图） */
export function rewriteMentionsForRename(
prompt: string,
oldNode: NameNode,
newTitle: string,
allNodes: readonly NameNode[],
force = false,
): string {
if (!prompt.includes("@")) return prompt;
let hits = scanMentions(prompt, allNodes).filter((h) => h.nodeId === oldNode.id);
if (force) {
// 多个节点同叫旧名时扫描会绑到第一个；连线已证明本提示词指的是 oldNode，
// 直接按它的旧别名匹配（仍避开更长的其他节点别名，如 @女主侠女·全身图）
const own = mentionAliasesOf(oldNode).sort((a, b) => b.length - a.length);
const others = allNodes.filter((n) => n.id !== oldNode.id)
.flatMap((n) => mentionAliasesOf(n));
hits = [];
for (let i = 0; i < prompt.length; i++) {
if (prompt[i] !== "@") continue;
const rest = prompt.slice(i + 1);
const alias = own.find((a) => rest.startsWith(a));
if (!alias) continue;
if (others.some((a) => a.length > alias.length && rest.startsWith(a))) continue;
hits.push({ nodeId: oldNode.id, alias, at: i });
}
}
if (!hits.length) return prompt;
const newToken = mentionTokenOfTitle(newTitle);
let out = "";
let cursor = 0;
for (const h of hits) {
if (h.at < cursor) continue;
out += prompt.slice(cursor, h.at) + "@" + newToken;
cursor = h.at + 1 + h.alias.length;
}
return out + prompt.slice(cursor);
}

/* ---------- 存量修复：重名/裸默认名 → 唯一有意义的名字 ---------- */
export interface RepairResult<T extends NameNode> {
nodes: T[];
renames: { id: string; from: string; to: string}[];
}
/**
* 修复一批节点的标题：项目内唯一、不用裸默认名。
* - 手动改过的唯一名字保留；重名时第一个非裸默认名保留，其余改名。
* - 裸默认名（图片生成等）一律换成推断名或带序号名。
* - 占位名（图片·1、视频节点8）只有推断出强名字时才换。
* - existingTaken：已占用名字（把节点链追加进现有项目时传现有标题）。
* 改名后同步改写各节点提示词里指向被改名节点的旧 @标签。
*/
export function repairNodeTitles<T extends NameNode>(
nodes: readonly T[],
edges: readonly NameEdge[],
existingTaken?: ReadonlySet<string>,
): RepairResult<T> {
const counts = new Map<string, number>();
for (const n of nodes) counts.set(titleKey(n.title), (counts.get(titleKey(n.title))?? 0) + 1);

// 深度（上游先处理，下游命名能用到上游最终名字）
const depth = new Map<string, number>();
const depthOf = (id: string, seen: Set<string>): number => {
const cached = depth.get(id);
if (cached!== undefined) return cached;
if (seen.has(id)) return 0;
seen.add(id);
const ups = edges.filter((e) => e.to === id).map((e) => e.from);
const d = ups.length? Math.max(...ups.map((u) => depthOf(u, seen))) + 1: 0;
depth.set(id, d);
return d;
};
const ordered = [...nodes].sort((a, b) => depthOf(a.id, new Set()) - depthOf(b.id, new Set()));

// 重名组里谁保留原名：第一个非裸默认名（手动名优先）
const keeperOf = new Map<string, string>();
for (const n of ordered) {
const key = titleKey(n.title);
if ((counts.get(key)?? 0) > 1 &&!keeperOf.has(key) &&!isHardBareTitle(n.title) &&!isHashLikeTitle(n.title)) {
keeperOf.set(key, n.id);
}
}

const taken = new Set<string>(existingTaken?? []);
const finalTitle = new Map<string, string>();
const needsRename = (n: T): boolean => {
const key = titleKey(n.title);
if (taken.has(key) &&!finalTitle.has(n.id)) return true; // 与已有项目撞名
if ((counts.get(key)?? 0) > 1 && keeperOf.get(key)!== n.id) return true;
if (isHardBareTitle(n.title)) return true;
if (isHashLikeTitle(n.title)) return true;
return false;
};
// 先占住保留名，避免推断名抢走手动名
for (const n of ordered) {
const key = titleKey(n.title);
const dup = (counts.get(key)?? 0) > 1;
if (!isHardBareTitle(n.title) &&!isHashLikeTitle(n.title) && (!dup || keeperOf.get(key) === n.id) &&!taken.has(key)) {
taken.add(key);
finalTitle.set(n.id, n.title);
}
}
const renames: { id: string; from: string; to: string}[] = [];
for (const n of ordered) {
if (finalTitle.has(n.id)) {
// 占位名若能推断出强名字，升级成有意义的名字（图片·1 → 猴妖·三视图）
if (isPlaceholderTitle(n.title) &&!isSoftDefaultTitle(n.title)) {
const upstreamTitles = edges.filter((e) => e.to === n.id)
.map((e) => finalTitle.get(e.from)?? nodes.find((x) => x.id === e.from)?.title?? "")
.filter(Boolean);
const m = meaningfulName(n, { upstreamTitles});
if (m?.strong && titleKey(m.base)!== titleKey(n.title)) {
taken.delete(titleKey(n.title));
const to = claimTitle(m.base, taken);
finalTitle.set(n.id, to);
renames.push({ id: n.id, from: n.title, to});
}
}
continue;
}
if (!needsRename(n) &&!taken.has(titleKey(n.title))) {
taken.add(titleKey(n.title));
finalTitle.set(n.id, n.title);
continue;
}
const upstreamTitles = edges.filter((e) => e.to === n.id)
.map((e) => finalTitle.get(e.from)?? nodes.find((x) => x.id === e.from)?.title?? "")
.filter(Boolean);
let m = meaningfulName(n, { upstreamTitles });
if ((!m || !m.strong) && isHardBareTitle(n.title)) {
// 源头节点自己没写主体时，从下游提示词里找（如猴妖原图被下游叫「猴妖三视图」）
const dsText = edges.filter((e) => e.from === n.id)
.map((e) => nodes.find((x) => x.id === e.to))
.map((x) => `${x?.prompt ?? ""}\n${x?.content ?? ""}`).join("\n");
const dsSubject = subjectOfText(dsText);
if (dsSubject) m = { base: dsSubject, strong: true };
}
let to: string;
if (m && (m.strong || isHardBareTitle(n.title))) {
to = claimTitle(m.base, taken);
} else if (!isHardBareTitle(n.title) &&!isPlaceholderTitle(n.title) &&!isHashLikeTitle(n.title)) {
to = claimTitle(n.title.trim(), taken); // 手动重名：原名加 ·2
} else if (m) {
to = claimTitle(m.base, taken);
} else {
to = numberedTitle(n.type, taken);
}
finalTitle.set(n.id, to);
if (to!== n.title) renames.push({ id: n.id, from: n.title, to});
}

// 改写提示词里的旧 @标签 → 新标签（只改指向被改名节点的那处）
const oldById = new Map(nodes.map((n) => [n.id, n]));
const out = nodes.map((n) => {
const title = finalTitle.get(n.id)?? n.title;
let prompt = n.prompt?? "";
if (prompt.includes("@") && renames.length) {
// 用旧标题集合扫描，逐个被改名节点改写；同名旧标签靠连线消歧：
// 只有当被改名节点是本节点的上游（或提示词里只有它叫这个旧名）时才改写。
for (const r of renames) {
const old = oldById.get(r.id);
if (!old) continue;
const sameOldName = nodes.filter((x) => titleKey(x.title) === titleKey(old.title)).length;
const isUpstream = edges.some((e) => e.from === r.id && e.to === n.id);
if (sameOldName > 1 &&!isUpstream) continue;
prompt = rewriteMentionsForRename(prompt, old, r.to, nodes, sameOldName > 1 && isUpstream);
}
}
if (title === n.title && prompt === (n.prompt?? "")) return n;
return {...n, title,...(n.prompt!== undefined? { prompt}: {})};
});
return { nodes: out, renames};
}

export { TYPE_LABEL as NODE_TYPE_LABEL};
