import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

/* Muse（Muse 本身）是本画布唯一的生成引擎，工作原理与 LibTV 一样：
   点「Muse生成」→ 节点内排队/生成中 → 成品回填节点卡面，全程在画布里。
   文本/提示词/方案走 ctx.inference；图片走 ctx.tool.generate_media 直接
   生成；视频服务端无直接生成能力，走生成任务队列：createGenJob 建任务并
   用 ctx.agent.spawnTask 派给Muse后台领取，Muse用 Muse 视频生成做出真
   视频后经 completeGenJob 写回文件，画布轮询 listGenJobs 自动刷新节点。
   不链接 LibTV/即梦或其他外部模型；外部模型名只作提示词目标标注。 */

const SYSTEM = `你是Muse（Muse 本身），用户的 AI 影视创作搭档，正在他的「无限画布」里直接生成内容。
要求：
- 用中文创作，提示词可中英混合；内容具体、可执行、有电影感，不要空话套话。
- 严格保持角色形象、服装妆造、场景空间与光线方向的连续性；上下文里有的一致性锁定词必须原样带进相关提示词。
- 你负责生成文本、提示词与方案；图片/视频节点的真实媒体生成走画布生成队列（用户点「Muse生成」后在节点内排队、生成、回填成品，全程在画布里完成），你在这里把提示词写到可直接生成的质量。
- 不要提及外部模型账号、积分或调用；外部模型名若出现，仅是提示词目标标注，按其常见提示词习惯微调措辞即可。`;

/** 提示词/内容统一上限 50000 字（Hell Grind 式长提示词，与客户端同一上限）；上下文是多节点汇总，上限更高，避免汇总截断单条提示词 */
const PROMPT_MAX = 50_000;
const CONTEXT_MAX = 500_000;

const nodeType = z.enum([
  "script", "character", "scene", "item", "style", "image",
  "video", "audio", "subtitle", "edit", "export", "director",
]);

const NODE_TASK: Record<z.infer<typeof nodeType>, string> = {
  script:
    "生成完整剧本/大纲：标题、一句话梗概、主题、主要人物、故事结构（开场钩子→目标与阻碍→转折→高潮→结尾余韵）、分场或分镜梗概（每镜画面+台词要点+景别运镜+时长估算）。content 放完整剧本/大纲，prompt 放可复用的剧本扩写提示词，dialogue 放关键台词。",
  character:
    "生成角色卡：姓名/年龄/身份、性格与动机、面部特征、发型、服装妆造、标志性配饰、表情与体态要点、三视图（正面/侧面/背面）设定说明。content 放角色卡，prompt 放角色设定图三视图提示词，note 放一致性锁定词（一串可直接粘进每镜提示词的固定描述）。",
  scene:
    "生成场景设定：空间布局、标志性元素、光源方向与色温、氛围、时间天气、道具陈设、不同机位可拍的角度。content 放场景设定，prompt 放场景概念图提示词（无人物），note 放场景一致性锁定词。",
  item:
    "生成物品设定：外观材质、尺寸比例、标志性细节、在剧情中的作用、多角度展示说明。content 放物品设定，prompt 放物品设定图提示词，note 放一致性锁定词。",
  style:
    "生成视觉风格设定：整体美学、色彩体系、光影语言、镜头质感、参考气质（只描述气质不抄袭具体作品）、全片统一规则。content 放风格设定，prompt 放可粘进每镜的风格提示词串，note 放风格锁定词。",
  image:
    "生成图片提示词：主体、动作/姿态、构图与景别、环境、光影、色彩、风格、细节质感，并写清与角色/场景锁定词的一致性。prompt 放完整图片提示词，content 放画面说明与构图意图，negative 放负面词。",
  video:
    "生成电影级视频提示词，必须分段写清：【主体】形象与锁定词、【动作】起势-过程-落点、【景别/机位】、【运镜】方式与速度、【光影】、【氛围/风格】、【连续性】与上一镜的衔接。prompt 放完整视频提示词，negative 放负面词，firstFrame/lastFrame 分别写首帧与尾帧的画面说明，dialogue 放本镜台词（如有），content 放本镜剧情说明。",
  audio:
    "生成台词与配音稿：逐句台词/旁白（标注说话人、情绪、语速、停顿、重音），以及背景音乐与音效方案（风格、进出点、高潮抬升、结尾收束）。dialogue 放完整配音稿，content 放配音与音乐音效方案，prompt 放音频生成提示词。",
  subtitle:
    "生成字幕文案：逐条字幕（带估算时间码、每条字数适合阅读、关键词标注强调），并说明字幕样式与安全区（避开平台按钮与底部文案区）。content 放完整字幕文案，prompt 放字幕样式说明，dialogue 放纯台词版。",
  edit:
    "生成剪辑方案：镜头顺序与每镜时长、转场方式与卡点、节奏曲线、调色统一方案、音乐音效点（进出/抬升/静音点）、字幕与封面处理、导出前检查项。content 放完整剪辑方案，prompt 放可交给剪辑流程的执行清单。",
  director:
    "生成导演台调度方案：场景布局与机位图说明、角色站位与走位、每镜景别/机位/运镜/焦距、光线方向与连续性检查。content 放导演台方案，prompt 放可执行的调度提示词，note 放站位与机位锁定说明。",
  export:
    "生成交付清单：成片规格（比例/分辨率/帧率/码率）、封面图、字幕文件、提示词包、分镜表、命名规范、发布前核对项（画面/声音/字幕/版权素材）。content 放完整交付清单，prompt 放交付说明文案。",
};

const nodeResult = z.object({
  title: z.string(),
  content: z.string(),
  prompt: z.string(),
  negative: z.string(),
  dialogue: z.string(),
  note: z.string(),
  firstFrame: z.string(),
  lastFrame: z.string(),
  shotSize: z.string(),
  movement: z.string(),
});

function errText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.length > 220 ? msg.slice(0, 220) : msg;
}

const shotSchema = z.object({
  title: z.string(),
  imagePrompt: z.string(),
  videoPrompt: z.string(),
  dialogue: z.string(),
  shotSize: z.string(),
  movement: z.string(),
  focal: z.string(),
  duration: z.string(),
  firstFrame: z.string(),
  lastFrame: z.string(),
  negative: z.string(),
});

const chainResult = z.object({
  projectTitle: z.string(),
  scriptTitle: z.string(),
  scriptContent: z.string(),
  scriptPrompt: z.string(),
  character: z.object({ title: z.string(), content: z.string(), prompt: z.string(), lockWords: z.string() }),
  scene: z.object({ title: z.string(), content: z.string(), prompt: z.string(), lockWords: z.string() }),
  style: z.object({ title: z.string(), content: z.string(), prompt: z.string() }),
  shots: z.array(shotSchema).min(1).max(16),
  audio: z.object({ content: z.string(), prompt: z.string(), dialogue: z.string() }),
  subtitle: z.object({ content: z.string() }),
  edit: z.object({ content: z.string() }),
  exportPlan: z.object({ content: z.string() }),
});


/* ================= 生成任务队列（LibTV 式真生成） ================= */
const refUsedOut = z.object({
  title: z.string(), nodeId: z.string(), source: z.string(), lock: z.string(),
  url: z.string(), bytes: z.number(), category: z.string(), lockLevel: z.string(),
});
const jobOut = z.object({
  id: z.string(),
  projectId: z.string(),
  nodeId: z.string(),
  kind: z.enum(["video", "image"]),
  status: z.enum(["queued", "generating", "done", "failed"]),
  stage: z.string(),
  resultUrl: z.string(),
  error: z.string(),
  // 版本历史要能回看：每次生成实际发出的提示词、随机种子与变化强度随任务留痕
  prompt: z.string(),
  seed: z.number(),
  variation: z.string(),
  // 一次生成多张（面板选 2个/4个）：同批任务共享 batchId，每张有自己的
  // 序号与不同种子，界面明示「第几张/共几张」，一张失败不吞掉其他张
  batchId: z.string(),
  batchIndex: z.number(),
  batchTotal: z.number(),
  refsUsed: z.array(refUsedOut),
  // 生成完能回看当时给它的全部文本：负面词/台词/补充要求/参数/上下文随
  // 任务留痕（存 params JSON 附加键）。旧任务没存这些，recordComplete=false
  // 如实标注无记录，不拿节点当前文本冒充当时文本。
  negative: z.string(),
  dialogue: z.string(),
  instruction: z.string(),
  contextUsed: z.string(),
  paramsSummary: z.string(),
  recordComplete: z.boolean(),
  // 每张参考图的传入结果（序号/标题/字节/传入路径/是否真传进生成工具），
  // 由执行生成的Muse在 completeGenJob/failGenJob 时写回；旧任务为空如实显示
  refReport: z.string(),
  textRefsUsed: z.array(z.object({ title: z.string(), source: z.string(), lock: z.string() })),
  createdAt: z.string(),
  updatedAt: z.string(),
});
interface StoredRef {
  title: string; nodeId: string; type: string; source: string; lock: string;
  desc: string; blobKey: string; bytes: number; mimeType: string; category: string; token: string;
  lockLevel: string;
}
function parseStoredRefs(raw: string): StoredRef[] {
  try {
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((r): r is StoredRef => !!r && typeof r === "object" && "blobKey" in r)
      .map((r) => ({
        title: String(r.title ?? ""), nodeId: String(r.nodeId ?? ""), type: String(r.type ?? ""),
        source: String(r.source ?? ""), lock: String(r.lock ?? ""), desc: String(r.desc ?? ""),
        blobKey: String(r.blobKey ?? ""), bytes: Number(r.bytes ?? 0), mimeType: String(r.mimeType ?? ""),
        category: String(r.category ?? ""), token: String(r.token ?? ""),
        lockLevel: String(r.lockLevel ?? "强锁"),
      }));
  } catch { return []; }
}
type JobRow = typeof schema.genJobs.$inferSelect;
function toJobOut(r: JobRow): z.infer<typeof jobOut> {
  let seed = 0; let variation = "";
  let batchId = ""; let batchIndex = 1; let batchTotal = 1;
  let negative = ""; let dialogue = ""; let contextUsed = "";
  let paramsSummary = ""; let recordComplete = false; let refReport = "";
  try {
    const p = JSON.parse(r.params) as Record<string, unknown>;
    seed = Number(p.seed ?? 0) || 0;
    variation = String(p.variation ?? "");
    batchId = String(p.batchId ?? "");
    batchIndex = Math.max(1, Number(p.batchIndex ?? 1) || 1);
    batchTotal = Math.max(1, Number(p.batchTotal ?? 1) || 1);
    recordComplete = "negative" in p;
    negative = String(p.negative ?? "");
    dialogue = String(p.dialogue ?? "");
    contextUsed = String(p.contextUsed ?? "");
    refReport = String(p.refReport ?? "");
    const presetEntries = p.presets && typeof p.presets === "object"
      ? Object.entries(p.presets as Record<string, unknown>).filter(([, v]) => String(v).trim())
      : [];
    const presets = presetEntries.map(([k, v]) => `${k}=${String(v)}`).join("，");
    // 生效/未用分开记：没选的参数当时就没有进简报，记录里明说未用，
    // 不能只列生效的让人以为其余是默认在用
    const shotDefs: [string, string][] = [
      ["shotSize", "景别"], ["movement", "运镜"], ["camera", "机位"], ["focal", "焦距"],
      ["aperture", "光圈"], ["colorTemp", "色温"], ["lighting", "灯光"], ["style", "风格"],
      ["speed", "速度"],
    ];
    const activeShot = shotDefs.filter(([k]) => String(p[k] ?? "").trim())
      .map(([k, label]) => `${label} ${String(p[k]).trim()}`);
    const unusedShot = shotDefs.filter(([k]) => !String(p[k] ?? "").trim()).map(([, label]) => label);
    const cardGroups = r.kind === "video"
      ? ["风格", "配色", "构图", "节奏", "相机", "特效"]
      : ["风格", "配色", "构图", "相机"];
    const unusedCards = cardGroups.filter((g) => !presetEntries.some(([k]) => k === g));
    paramsSummary = [
      p.ratio ? `比例 ${String(p.ratio)}` : "",
      p.resolution ? `分辨率 ${String(p.resolution)}` : "",
      r.kind === "video" && p.duration ? `时长 ${String(p.duration)}` : "",
      `本次生效参数：${activeShot.length ? activeShot.join("，") : "无（镜头参数都没选，只按提示词生成）"}`,
      unusedShot.length ? `未用（没选、不生效）：${unusedShot.join("、")}` : "",
      presets ? `面板卡片：${presets}` : "面板卡片：都没选",
      unusedCards.length && presets ? `卡片未选：${unusedCards.join("、")}` : "",
      p.refMode ? `参考模式 ${String(p.refMode)}` : "",
      p.count ? `数量 ${String(p.count)}` : "",
      p.firstFrame ? `首帧：${String(p.firstFrame)}` : "",
      p.lastFrame ? `尾帧：${String(p.lastFrame)}` : "",
    ].filter(Boolean).join(" · ");
  } catch { /* 旧任务没有种子/批次字段，留空如实显示 */ }
  const storedRefs = parseStoredRefs(r.refs);
  return {
    id: r.id, projectId: r.projectId, nodeId: r.nodeId, kind: r.kind,
    status: r.status, stage: r.stage,
    resultUrl: r.resultBlobKey ? `./blobs/${r.resultBlobKey}` : "",
    error: r.error,
    prompt: r.prompt, seed, variation, batchId, batchIndex, batchTotal,
    refsUsed: storedRefs.filter((x) => x.blobKey).map((x) => ({
      title: x.title, nodeId: x.nodeId, source: x.source, lock: x.lock,
      url: `./blobs/${x.blobKey}`, bytes: x.bytes, category: x.category, lockLevel: x.lockLevel,
    })),
    negative, dialogue, instruction: r.instruction, contextUsed, paramsSummary, recordComplete, refReport,
    textRefsUsed: storedRefs.filter((x) => !x.blobKey).map((x) => ({ title: x.title, source: x.source, lock: x.lock })),
    createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
  };
}

/** 把每张参考图的传入结果并进任务 params JSON 留痕（不改表结构） */
function mergeRefReport(paramsJson: string, refsReport?: string): string {
  if (!refsReport?.trim()) return paramsJson;
  try {
    const p = JSON.parse(paramsJson) as Record<string, unknown>;
    p.refReport = refsReport.trim();
    return JSON.stringify(p);
  } catch { return paramsJson; }
}

/** 任务在同批多张里的位置文案，如「第 2 张/共 2 张」；单张返回「这张」 */
function batchLabel(paramsJson: string): string {
  try {
    const p = JSON.parse(paramsJson) as { batchIndex?: unknown; batchTotal?: unknown };
    const total = Math.max(1, Number(p.batchTotal ?? 1) || 1);
    const index = Math.max(1, Number(p.batchIndex ?? 1) || 1);
    return total > 1 ? `第 ${index} 张/共 ${total} 张` : "这张";
  } catch { return "这张"; }
}

const genParams = z.object({
  ratio: z.string().max(20), duration: z.string().max(20), resolution: z.string().max(20),
  shotSize: z.string().max(40), movement: z.string().max(40), focal: z.string().max(40),
  aperture: z.string().max(40), camera: z.string().max(60), lighting: z.string().max(200),
  colorTemp: z.string().max(40), style: z.string().max(200), speed: z.string().max(40),
  count: z.string().max(20), refMode: z.string().max(40),
  firstFrame: z.string().max(PROMPT_MAX), lastFrame: z.string().max(PROMPT_MAX),
  sound: z.boolean(),
  presets: z.record(z.string().max(40), z.string().max(120)),
  // 真换图：每次重新生成客户端换一个新随机种子随任务留痕；变化强度决定
  // 与上一版/参考图拉开多大距离（微调 / 明显变化 / 大变）
  seed: z.number().int().min(0).max(999_999_999).optional(),
  variation: z.string().max(20).optional(),
  // 服务端按 count 展开多张时写入每张任务的参数（客户端不传）
  batchId: z.string().max(80).optional(),
  batchIndex: z.number().int().min(1).max(4).optional(),
  batchTotal: z.number().int().min(1).max(4).optional(),
});
const genRef = z.object({
  nodeId: z.string().max(80),
  title: z.string().max(200), type: z.string().max(40),
  refUrl: z.string().max(2000), desc: z.string().max(PROMPT_MAX),
  mentioned: z.boolean(), source: z.string().max(60), lock: z.string().max(200),
  category: z.string().max(80).optional(), token: z.string().max(200).optional(),
  // 参考锁定强度：强锁=该维度与参考图严格一致；弱锁=只借气质/维度参考，
  // 允许明显改变，不让参考图压住新提示词。停用的参考客户端根本不发送。
  lockLevel: z.string().max(10).optional(),
  // The actual pixels of the @-referenced / linked image, resolved by the
  // client from ./blobs/, data:, preset-asset or https URLs. Null only for
  // text-only upstream nodes that were not @-mentioned.
  image: z.object({
    dataBase64: z.string().min(1).max(16_000_000),
    mimeType: z.string().max(60),
    filename: z.string().max(200),
  }).nullable(),
});
type GenParams = z.infer<typeof genParams>;

/** 镜头参数铁律：只有用户主动选了的（非空）才进简报生效；没选的一律
 *  未选/不指定，绝不把系统默认值塞进简报，也不许模型自行补默认镜头。
 *  此前节点新建就带一整套默认值（景别/运镜/机位/焦距/光圈/色温/灯光/
 *  风格/速度），提示词里没写也会被这里无条件拼进简报生效，用户根本
 *  没选却被用了，还可能压过他提示词里写的镜头。 */
const SHOT_PARAM_LABELS: [keyof GenParams, string][] = [
  ["shotSize", "景别"], ["movement", "运镜"], ["camera", "机位"], ["focal", "焦距"],
  ["aperture", "光圈"], ["colorTemp", "色温"], ["lighting", "灯光"], ["style", "风格"],
  ["speed", "速度"],
];
function activeShotParams(p: GenParams): string[] {
  return SHOT_PARAM_LABELS
    .filter(([k]) => String(p[k] ?? "").trim())
    .map(([k, label]) => `${label} ${String(p[k]).trim()}`);
}
function unusedShotLabels(p: GenParams): string[] {
  return SHOT_PARAM_LABELS.filter(([k]) => !String(p[k] ?? "").trim()).map(([, label]) => label);
}

/** 视频时长：按提示词识别的总时长生成，不设最高时长。底层视频模型单段
 *  最长 15 秒（历史成品全部是 5/10/15 秒整档），超过 15 秒自动分段：
 *  每段 ≤15 秒尽量均分，逐段生成、后段承接前段尾帧、拼接成总时长，
 *  不压缩不截断提示词动作，也不假装单段能出 20/30 秒。 */
export const VIDEO_SEGMENT_MAX_SEC = 15;
export function videoDurationPlan(duration: string): { sec: number; segments: number[] } {
  const sec = Math.max(1, parseFloat(duration) || 5);
  const n = Math.max(1, Math.ceil(sec / VIDEO_SEGMENT_MAX_SEC));
  const each = Math.round((sec / n) * 100) / 100;
  const segments = Array.from({ length: n }, (_, i) =>
    i === n - 1 ? Math.round((sec - each * (n - 1)) * 100) / 100 : each);
  return { sec, segments };
}
/** 读提示词里写明的时间轴总长（与客户端同一口径）：分段时间范围最大
 *  终点 /「时长X秒」/「X秒视频」。识别不到返回 null。 */
export function promptTimelineSec(prompt: string): number | null {
  let best = 0;
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:s|秒)\s*(?:至|到|-|–|—|~)\s*(\d+(?:\.\d+)?)\s*(?:s|秒)/gi))
    best = Math.max(best, parseFloat(m[2] ?? "0") || 0);
  for (const m of prompt.matchAll(/(?:总时长|时长|duration)\s*[:：]?\s*(?:约|大约)?\s*(\d+(?:\.\d+)?)\s*(?:s|秒|seconds?)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  for (const m of prompt.matchAll(/(\d+(?:\.\d+)?)\s*(?:秒|s)\s*(?:左右|上下)?\s*的?\s*(?:视频|短片|影片|video)/gi))
    best = Math.max(best, parseFloat(m[1] ?? "0") || 0);
  return best > 0 ? best : null;
}
const fmtSec = (v: number) => String(Math.round(v * 100) / 100);
/** 视频时长简报段：目标总时长、提示词时间轴是否一致、分几段怎么衔接 */
export function videoDurationLines(prompt: string, duration: string): string {
  const plan = videoDurationPlan(duration);
  const pSec = promptTimelineSec(prompt);
  const lines = [
    `【视频时长 · 按提示词生成，不设最高时长】目标总时长 ${fmtSec(plan.sec)} 秒${pSec !== null ? `（提示词时间轴约 ${fmtSec(pSec)} 秒）` : "（提示词没写时间轴，按面板选的时长）"}。成片总时长必须贴近 ${fmtSec(plan.sec)} 秒，不许只交一段短的、也不许把动作压缩赶完或截断结尾。`,
  ];
  if (pSec !== null && Math.abs(pSec - plan.sec) > 0.5) {
    lines.push(`注意：提示词时间轴约 ${fmtSec(pSec)} 秒与目标 ${fmtSec(plan.sec)} 秒不一致（用户手动改过时长，面板已警告）。以目标总时长为准，把全部动作按比例${pSec > plan.sec ? "压缩" : "拉长"}到 ${fmtSec(plan.sec)} 秒内完整演完，结尾必须完整，不许截断。`);
  }
  if (plan.segments.length > 1) {
    // 每段对应提示词时间轴的哪一段（按段时长占比映射，提示词没时间轴就按内容均分）
    let acc = 0;
    const ranges = plan.segments.map((s, i) => {
      const from = acc; acc += s;
      const pFrom = pSec !== null ? (from / plan.sec) * pSec : from;
      const pTo = pSec !== null ? (acc / plan.sec) * pSec : acc;
      return `第${i + 1}段 ${fmtSec(s)} 秒（演提示词时间轴 ${fmtSec(pFrom)}–${fmtSec(pTo)} 秒部分）`;
    });
    lines.push(
      `【自动分段衔接 · 共 ${plan.segments.length} 段：${plan.segments.map(fmtSec).join("+")} 秒】底层视频模型单段最长 ${VIDEO_SEGMENT_MAX_SEC} 秒，不要试图单段生成 ${fmtSec(plan.sec)} 秒。逐段调用 media.generate_video（每段 video_id 传 "new"）：${ranges.join("；")}。每段的 task 都要带完整简报（提示词全文、参考图、参数），并在 task 开头写明本段只演哪一段、时长几秒、结尾停在能衔接下一段的动作点，不要提前演下一段、不要重演上一段。`,
      `衔接方法：第 1 段 files 按上面取图核对的 FILES_JSON 原样传（无参考图就不传 files）。每生成完一段，先用 ffmpeg 抽该段尾帧成 jpg（ffmpeg -sseof -0.1 -i <该段文件> -frames:v 1 <尾帧jpg>），下一段的 files 把这张尾帧排在最前面、后面跟原参考图 FILES_JSON，并在 task 里写明首帧承接尾帧画面、人物服装场景光线与上一段严格一致。每段开始前调用 updateGenJob 更新 stage（如「正在生成第2段/共${plan.segments.length}段…」）。`,
      `拼接：全部段生成完后用 ffmpeg concat 把各段按顺序拼成一条完整视频（同分辨率同帧率，concat demuxer 或 filter 均可，音频一并拼接），用 ffprobe 核对总时长贴近 ${fmtSec(plan.sec)} 秒（±1 秒内）。只把拼接后的完整文件用 completeGenJob 写回；任何一段失败就用 failGenJob 点名哪一段失败，不许只交半段装完整、不许把单段当成片。`,
    );
  }
  return lines.join("\n");
}

export function paramsLines(p: GenParams): string {
  const presetText = Object.entries(p.presets).filter(([, v]) => v.trim()).map(([k, v]) => `${k}=${v}`).join("，");
  const active = activeShotParams(p);
  const unused = unusedShotLabels(p);
  return [
    `比例 ${p.ratio}，时长 ${p.duration}，分辨率 ${p.resolution}，参考模式 ${p.refMode}，声音${p.sound ? "开" : "关"}，本次生成数量 ${p.count}${(p.batchTotal ?? 1) > 1 ? `（本任务是第 ${p.batchIndex ?? 1} 张/共 ${p.batchTotal} 张，只生成这一张，不要拼图或多宫格；与同批其他张种子不同，构图/姿态/光影要有可辨区别）` : ""}`,
    active.length
      ? `本次生效参数（用户主动选的，只有这些）：${active.join("，")}。与提示词冲突时以提示词为准。`
      : "本次生效参数：无。镜头参数用户一个都没选，不要自行补任何默认镜头参数，画面完全按提示词本身出；提示词没写的不要替他定。",
    unused.length
      ? `未用参数（用户没选，不指定、不要自行补）：${unused.join("、")}。`
      : "",
    presetText ? `生成面板卡片（用户主动选的）：${presetText}` : "生成面板卡片：都没选，不要自行套用任何卡片风格。",
    p.firstFrame ? `首帧：${p.firstFrame}` : "",
    p.lastFrame ? `尾帧：${p.lastFrame}` : "",
  ].filter(Boolean).join("\n");
}

/** 真换图指令：随机种子 + 变化强度。此前生成没有种子、简报又写死与参考图
 *  严格一致，用户删图改提示词再生成仍出几乎同一张——种子每次不同保证
 *  重新采样，变化强度决定与上一版/参考图拉开多大距离。 */
function variationLines(seed: number, variation: string, kind: "video" | "image", hasRefs: boolean): string {
  const v = variation || "明显变化";
  const scope = kind === "video" ? "这一片段" : "这张图";
  const body = !hasRefs
    ? `变化强度「${v}」只决定重新采样的幅度：画面内容完全由提示词决定，提示词没写的主体、服装、场景不要从别处借，面板参数与提示词冲突时以提示词为准。`
    : v === "微调"
    ? `变化强度「微调」：保留${scope}的整体构图、主体姿态与场景，只做小幅但肉眼可辨的调整（表情眼神、头部角度、光影强弱、细节质感、背景层次至少改动两处）。不许原样复刻上一版或参考图，成品与上一版并排看必须能看出不同。`
    : v === "大变"
      ? `变化强度「大变」：重新构思${scope}——构图、机位角度、主体姿态/动作、场景布置、光影方向都要与上一版和参考图原图明显不同，像换了一个导演重新拍。除了标注「强锁」的维度（见参考图清单）必须保持，其余全部放开按新提示词走；新提示词与参考图冲突时以新提示词为准。`
      : `变化强度「明显变化」：${scope}要与上一版和参考图原图一眼看出不同——至少改变机位角度/景别、主体姿态或动作、构图位置、光影方向中的三项。标注「强锁」的维度保持一致，其余按新提示词重新设计，不要照着参考图原构图描。`;
  return [
    `【真换图 · 随机种子 #${seed} · 变化强度：${v}】`,
    hasRefs
      ? `本次随机种子是 ${seed}，每次重新生成种子都不同。请把这个种子当作本次采样的随机源：据此重新采样画面细节，生成一张新的${kind === "video" ? "片段" : "图片"}，禁止复刻上一版成品，也禁止把参考图原样复制/微改后交差。用户这次改了提示词又换了种子，就是明确不满意上一张、要一张新的。`
      : `本次随机种子是 ${seed}，每次生成种子都不同。请把这个种子当作本次采样的随机源，完全按下面提示词重新采样生成一张新的${kind === "video" ? "片段" : "图片"}；不要复刻任何以前生成过的成品，也不要参考画布上其他节点的形象、服装或构图。`,
    body,
  ].join("\n");
}
function lockLevelText(level: string): string {
  return level === "弱锁"
    ? "弱锁（只借这一维度的气质与大致特征，允许明显改变，不要照抄参考图该维度的具体样子，更不要让它压住新提示词）"
    : "强锁（这一维度必须与参考图严格一致）";
}

function escapeRegExp(t: string): string {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/** 提示词里的 @节点名 / @图片N → 模型看得懂的「参考图N」对应关系 */
function rewriteMentions(prompt: string, refs: StoredRef[]): string {
  let out = prompt;
  // @标签是完整唯一标题（去空格）；旧提示词的 @第一段 也兼容。长名先替换，
  // 避免 @女主侠女·全身图 被 @女主侠女 抢先改掉一半
  const ordered = refs.map((r, i) => ({ r, i })).sort((a, b) => b.r.title.length - a.r.title.length);
  // 同一个 @分类库 标签对应多张代表图时，一次替换成全部编号，不丢图
  const byToken = new Map<string, string[]>();
  refs.forEach((r, i) => {
    if (!r.token) return;
    const label = `参考图${i + 1}「${r.title}」（锁${r.lock}）`;
    byToken.set(r.token, [...(byToken.get(r.token) ?? []), label]);
  });
  for (const [token, labels] of [...byToken.entries()].sort((a, b) => b[0].length - a[0].length)) {
    if (labels.length > 1) out = out.replace(new RegExp(`@${escapeRegExp(token)}`, "g"), labels.join(" + "));
  }
  for (const { r, i } of ordered) {
    const label = `参考图${i + 1}「${r.title}」（锁${r.lock}）`;
    const full = r.title.replace(/\s+/g, "");
    const legacy = (r.title.split("·")[0] ?? r.title).replace(/\s+/g, "");
    if (r.token) out = out.replace(new RegExp(`@${escapeRegExp(r.token)}`, "g"), label);
    if (full) out = out.replace(new RegExp(`@${escapeRegExp(full)}`, "g"), label);
    if (legacy && legacy !== full) out = out.replace(new RegExp(`@${escapeRegExp(legacy)}(?!\\d|·)`, "g"), label);
    out = out.replace(new RegExp(`@图片${i + 1}(?!\\d)`, "g"), label);
  }
  return out;
}

/** 参考图文件计划：每张参考图的目标文件名直接沿用 blob key 的文件名段
 *  （ref<存入序号>.<真实扩展名>），绝不按参考图序号重新编号——文字参考
 *  夹在中间时存入序号与参考图序号会错位，重编必写错路径（2026-12-28
 *  「道具·三视图」四张参考图文件都在、传工具时第 4 张路径写错整单失败，
 *  就是简报只给 ref<序号>.jpg 模板让执行者自己拼、扩展名还写死 .jpg）。
 *  toolPath 是传给 media.image_gen / media.generate_video 的确切字符串
 *  （workspace 相对路径），简报逐张给出并附一键核对脚本，执行者原样
 *  复制，不许自己拼路径、不许加 ~/、不许改扩展名。 */
export interface RefFilePlan {
  n: number; title: string; blobKey: string; bytes: number; mimeType: string;
  fileName: string; toolPath: string;
}
export function refFilePlans(jobId: string, imgRefs: StoredRef[]): RefFilePlan[] {
  return imgRefs.map((r, i) => {
    const base = r.blobKey.split("/").pop() ?? "";
    const fileName = /^ref\d+\.[a-z0-9]+$/i.test(base) ? base : `ref${i + 1}.${extForMime(r.mimeType)}`;
    return {
      n: i + 1, title: r.title, blobKey: r.blobKey, bytes: r.bytes, mimeType: r.mimeType,
      fileName, toolPath: `workspace/ts-spaces/wu-xian-hua-bu/gen-refs/${jobId}/${fileName}`,
    };
  });
}
/** 一键取图核对脚本：逐张按 blob key 解析真文件、复制到目标路径、核对
 *  字节，全部通过才打印 FILES_JSON（传工具时原样复制的路径数组）。
 *  任何一张失败逐张打印 FAIL 并以非零码退出，点名哪张哪一步。 */
export function refResolveScript(jobId: string, plans: RefFilePlan[]): string {
  const data = JSON.stringify(plans.map((p) => ({
    n: p.n, title: p.title, key: p.blobKey, bytes: p.bytes, file: p.fileName, tool: p.toolPath,
  })));
  return [
    `python3 - <<'PYEOF'`,
    `import json, os, shutil, sqlite3, sys`,
    `JOB = ${JSON.stringify(jobId)}`,
    `REFS = ${data}`,
    `BASE = os.path.expanduser("~/workspace/ts-spaces/wu-xian-hua-bu")`,
    `DEST = os.path.join(BASE, "gen-refs", JOB)`,
    `os.makedirs(DEST, exist_ok=True)`,
    `db = sqlite3.connect("file:" + os.path.join(BASE, "blobs", "index.sqlite") + "?mode=ro", uri=True)`,
    `files, bad = [], 0`,
    `for r in REFS:`,
    `    row = db.execute("select object_id, size_bytes from blobs where key=?", (r["key"],)).fetchone()`,
    `    if not row or not row[0]:`,
    `        print(f"FAIL 参考图{r['n']}「{r['title']}」取文件这一步：blobs 索引里查不到 key={r['key']}"); bad += 1; continue`,
    `    src = os.path.join(BASE, "blobs", "objects", row[0][:2], row[0])`,
    `    if not os.path.isfile(src):`,
    `        print(f"FAIL 参考图{r['n']}「{r['title']}」取文件这一步：源文件不存在 {src}"); bad += 1; continue`,
    `    if os.path.getsize(src) != r["bytes"]:`,
    `        print(f"FAIL 参考图{r['n']}「{r['title']}」核对这一步：源文件 {os.path.getsize(src)} 字节与记录 {r['bytes']} 字节对不上"); bad += 1; continue`,
    `    dst = os.path.join(DEST, r["file"])`,
    `    shutil.copyfile(src, dst)`,
    `    if os.path.getsize(dst) != r["bytes"]:`,
    `        print(f"FAIL 参考图{r['n']}「{r['title']}」复制这一步：目标文件字节对不上 {dst}"); bad += 1; continue`,
    `    print(f"OK 参考图{r['n']}「{r['title']}」{r['bytes']} 字节 -> {r['tool']}")`,
    `    files.append(r["tool"])`,
    `if bad or len(files) != len(REFS):`,
    `    print(f"RESULT FAIL 共 {len(REFS)} 张，{bad} 张没取到，已停止，不许退化成纯文字生成"); sys.exit(1)`,
    `print("FILES_JSON: " + json.dumps(files, ensure_ascii=False))`,
    `print(f"RESULT OK {len(files)}/{len(REFS)} 张参考图全部取到并核对字节")`,
    `PYEOF`,
  ].join("\n");
}

export function mediaBrief(args: {
  jobId: string; kind: "video" | "image"; title: string; prompt: string; negative: string; dialogue: string;
  instruction: string; params: GenParams; refs: StoredRef[]; context: string;
}): string {
  const imgRefs = args.refs.filter((r) => r.blobKey);
  const textRefs = args.refs.filter((r) => !r.blobKey);
  const seed = args.params.seed ?? 0;
  const variation = args.params.variation ?? "明显变化";
  const durPlan = args.kind === "video" ? videoDurationPlan(args.params.duration) : null;
  // 隔离铁律：没有连线/@参考的节点，简报绝不带项目上下文、角色资产或
  // 历史成品信息，只按用户提示词生成。此前客户端无条件塞项目上下文
  // （剧本/角色/场景/风格），全新节点也会被旧角色形象带偏、出图和原先
  // 一模一样——服务端在这里兜底截断，不信任客户端传什么。
  const isolated = args.refs.length === 0;
  const effectiveContext = isolated ? "" : args.context;
  const refsText = [
    imgRefs.length
      ? imgRefs.map((r, i) =>
          `参考图${i + 1}「${r.title}」(${r.type}${r.category ? `，参考图库分类：${r.category}` : ""}，来源：${r.source}，锁${r.lock}，锁定强度：${lockLevelText(r.lockLevel)})：${r.desc || "（无文字描述）"}\n   图片文件 blob key：${r.blobKey}（${r.bytes} 字节，${r.mimeType}）`,
        ).join("\n")
      : "",
    textRefs.length
      ? `文字参考（连线/@喂入的纯文字节点，没有图片文件）：\n${textRefs.map((r) => `「${r.title}」(${r.type}，来源：${r.source}，锁${r.lock})：${r.desc || "（无文字描述）"}`).join("\n")}`
      : "",
  ].filter(Boolean).join("\n") || "无参考图。";
  const plans = refFilePlans(args.jobId, imgRefs);
  const toolParam = args.kind === "image" ? "images" : "files";
  const toolName = args.kind === "image" ? "media.image_gen" : "media.generate_video";
  const resolveSteps = imgRefs.length ? [
    `【先取参考图真文件——硬性步骤，不许跳过，不许自己拼路径】`,
    `本次共 ${imgRefs.length} 张参考图，逐张确切路径如下（文件名沿用存入时的编号与真实扩展名，与参考图序号可能不一致，这是对的，不要改）：`,
    plans.map((p) => `参考图${p.n}「${p.title}」${p.bytes} 字节（${p.mimeType}）\n   blob key（只是存储键，不是文件路径，不许传给生成工具）：${p.blobKey}\n   传给 ${toolName} 的 ${toolParam} 时原样复制这一串：${p.toolPath}`).join("\n"),
    `取图只许用下面这一条命令（原样执行，不要改、不要自己写查询或拼路径）。它逐张解析真文件、复制到上面路径、核对字节，全部通过才打印 FILES_JSON 数组：`,
    refResolveScript(args.jobId, plans),
    `命令输出 RESULT OK 且有 FILES_JSON 才继续；输出 FAIL/RESULT FAIL 就立即调用 failGenJob（slug: wu-xian-hua-bu，参数 {jobId: "${args.jobId}", error: "参考图没喂进去：<把 FAIL 行原样写进来，点名第几张、标题、哪一步>。已停止生成，没有退化成纯文字生成", refsReport: "<逐张结果：参考图N「标题」字节 路径 结果>"}），然后结束。严禁缺图按文字描述生成，严禁只看标题/描述脑补人物。`,
    `取图核对通过后，再调用 updateGenJob（参数 {jobId: "${args.jobId}", stage: "${imgRefs.length}张参考图已核对，正在生成${args.kind === "video" ? "视频" : "图片"}…"}）。`,
  ].join("\n") : "";
  const retrySteps = imgRefs.length ? [
    `【传图出错自动重试——不许把自己写错路径的失败甩给用户手动重试】`,
    `若 ${toolName} 报输入文件不存在/路径错误/找不到文件：不要 failGenJob、不要结束。先重跑上面取图命令确认 FILES_JSON，再逐字核对你刚传的 ${toolParam} 数组与 FILES_JSON（张数必须 = ${imgRefs.length}、顺序 = 参考图1…参考图${imgRefs.length}、每串一字不差），找出写错的那张，用 FILES_JSON 原样重传 ${toolName}，这样自动重试最多 2 次。`,
    `重试仍失败才调用 failGenJob，error 必须写明：哪张参考图（序号+标题）、哪一步错（取文件/传工具）、你实际传的路径、工具原报错、已自动重试几次；refsReport 逐张写清每张标题/字节/传入路径/结果。`,
  ].join("\n") : "";
  const refsReportSpec = imgRefs.length
    ? `，并带 refsReport 逐张记录传入结果，格式每行一张："参考图N「标题」<字节>字节 路径 <实际传入的路径> 结果：已传入生成工具"（发生过路径错误自动重试的，在该行末尾注明重试次数与最终结果）`
    : "";
  const genStep = args.kind === "image"
    ? imgRefs.length
      ? `用 media.image_gen 真生成图片：images 参数原样复制取图命令打印的 FILES_JSON 数组（共 ${imgRefs.length} 张、顺序即参考图1…参考图${imgRefs.length}，一字不许改、不许加 ~/、不许改扩展名、不许只传第一张、不许传 blob key），prompt 用下面的完整简报。参考图是用来锁住标注维度的，不是底图：按简报里的变化强度（${variation}）与每张图的锁定强度决定改动幅度，强锁维度严格一致、弱锁维度只借气质，构图姿态该变的要真变，不许把参考图原样或微改后交差。生成后拿到图片文件路径。`
      : `用 media.image_gen 真生成图片，不要传任何 images 参考图，prompt 用下面的完整简报，只按提示词生成。生成后拿到图片文件路径。`
    : imgRefs.length
      ? `用 media.generate_video 真生成视频（video_id 传 "new"），把下面的完整简报作为 task，files 参数原样复制取图命令打印的 FILES_JSON 数组（共 ${imgRefs.length} 张、顺序即参考图1…参考图${imgRefs.length}，一字不许改、不许加 ~/、不许改扩展名、不许只传第一张、不许传 blob key）。${durPlan && durPlan.segments.length > 1 ? `目标总时长 ${fmtSec(durPlan.sec)} 秒超过单段上限 ${VIDEO_SEGMENT_MAX_SEC} 秒：按下面【自动分段衔接】共 ${durPlan.segments.length} 段（${durPlan.segments.map(fmtSec).join("+")} 秒）逐段生成、后段承接前段尾帧、最后拼接成一条，只交拼接后的完整文件。` : `生成一段 ${fmtSec(durPlan?.sec ?? 5)} 秒视频。`}生成可能需要几分钟，等它完成拿到视频文件路径。`
      : `用 media.generate_video 真生成视频（video_id 传 "new"），把下面的完整简报作为 task，不要传任何 files 参考图，只按提示词生成。${durPlan && durPlan.segments.length > 1 ? `目标总时长 ${fmtSec(durPlan.sec)} 秒超过单段上限 ${VIDEO_SEGMENT_MAX_SEC} 秒：按下面【自动分段衔接】共 ${durPlan.segments.length} 段（${durPlan.segments.map(fmtSec).join("+")} 秒）逐段生成、后段承接前段尾帧、最后拼接成一条，只交拼接后的完整文件。` : `生成一段 ${fmtSec(durPlan?.sec ?? 5)} 秒视频。`}生成可能需要几分钟，等它完成拿到视频文件路径。`;
  return [
    `【无限画布 · ${args.kind === "image" ? "图片" : "视频"}生成任务】jobId=${args.jobId}，节点「${args.title}」`,
    isolated
      ? `这是用户在「无限画布」Space（slug: wu-xian-hua-bu）里点「Muse生成」触发的真生成。【无参考 · 只按提示词】这个节点没有连线、没有 @任何节点或参考图库：不许参考画布上其他节点、项目角色/场景/风格资产、以前生成过的成品或任何历史任务，只按下面这条提示词和面板参数生成；提示词与面板参数冲突时以提示词为准。全程在画布内完成，不要在聊天里交付、不要向用户发消息打扰。`
      : `这是用户在「无限画布」Space（slug: wu-xian-hua-bu）里点「Muse生成」触发的真生成。他 @引用或连线喂入的参考图就是要真正用到生成里：图片文件本身必须作为图片输入传给模型，和聊天里传图同等对待。没被连线/@到的其他节点不要参考。全程在画布内完成，不要在聊天里交付、不要向用户发消息打扰。`,
    `执行步骤：`,
    `1. 先调用本 Space 的 updateGenJob action（slug: wu-xian-hua-bu），参数 {jobId: "${args.jobId}", stage: "Muse已领取，正在取参考图并生成"}，让节点显示生成中。`,
    resolveSteps,
    `2. ${genStep}`,
    retrySteps,
    `3. 拿到成品文件后，调用 completeGenJob action（slug: wu-xian-hua-bu），参数 {jobId: "${args.jobId}", file: {"$file": "<生成的文件路径>"}}${refsReportSpec}，把真文件写回节点。`,
    imgRefs.length
      ? `4. 若生成失败或拿不到文件（路径类错误先按上面自动重试协议处理完），调用 failGenJob action，参数 {jobId: "${args.jobId}", error: "<失败原因：哪一步、工具原报错>"}${refsReportSpec}。不要只回文字、不要把提示词当成品、不要让用户手动重试碰运气。`
      : `4. 若生成失败或拿不到文件，调用 failGenJob action，参数 {jobId: "${args.jobId}", error: "<失败原因：哪一步、工具原报错>"}。不要只回文字、不要把提示词当成品。`,
    args.instruction.trim() ? `本次补充要求：${args.instruction.trim()}` : "",
    (args.params.batchTotal ?? 1) > 1
      ? `【同批多张】用户在生成面板选了「${args.params.count}」，本次共生成 ${args.params.batchTotal} 张，每张是独立任务、独立种子。本任务只负责第 ${args.params.batchIndex ?? 1} 张/共 ${args.params.batchTotal} 张（种子 #${seed}），只生成这一张成品写回本 jobId，不要拼图/多宫格，也不要替其他张生成；画面与同批其他张在构图、姿态或光影上要有可辨区别。`
      : "",
    variationLines(seed, variation, args.kind, imgRefs.length > 0),
    `【生成简报】`,
    `提示词（@引用已替换成参考图编号）：${rewriteMentions(args.prompt, imgRefs)}`,
    (() => { const m = args.prompt.match(/【(场景环境|场景|背景环境)】([\s\S]*?)(?=【(?:主体|皮肤质感|动作姿态|服装材质|场景环境|背景环境|光影逻辑|构图镜头|色调风格|运镜运动|连续性|画面布局)】|\[负面提示词\]|$)/); const t = (m?.[2] ?? "").trim();
      return t && t.length >= 18 && !/纯色|影棚|棚拍|无背景|没有背景/.test(t)
        ? `【场景生成依据】场景按提示词【${m![1]}】段生成：${t}。地点/时间/天气/背景元素/空间层次以这一段为准${imgRefs.some((r) => r.category === "场景" || r.type === "scene") ? "，并与标注锁场景的参考图空间陈设保持一致" : ""}，不要换成别的地点。`
        : isolated
          ? "【场景生成依据】提示词没有【场景环境】段：背景完全按提示词本身写的内容出，提示词写了什么场景就出什么场景，没写就用与主体相配的简洁背景，不要从其他节点或历史成品借场景。"
          : "【场景生成依据】提示词没有能生成真实场景的【场景环境】段（或写的是纯色棚拍背景）：背景按提示词与参考图原样出，不要自行发明竹林、街道等新场景；用户想加场景会改提示词的场景段或 @场景库。"; })(),
    args.negative.trim() ? `负面词（必须避免）：${args.negative}` : "",
    args.kind === "video"
      ? (args.dialogue.trim() ? `台词/旁白：${args.dialogue}` : "无台词；如需声音，用与画面匹配的环境音/配乐，不要乱加对白。")
      : "",
    paramsLines(args.params),
    args.kind === "video" ? videoDurationLines(args.prompt, args.params.duration) : "",
    isolated
      ? `参考清单：无参考图、无文字参考、无项目上下文。本次只按上面的提示词生成，不要参考任何其他东西。`
      : `参考清单（图片与传入模型的顺序一一对应；每张锁什么、锁定强度多高已标注：强锁维度必须与对应参考图严格一致，弱锁维度只借气质允许明显改变；不得新增参考与提示词里都没有的甲胄/配饰/道具）：\n${refsText}`,
    imgRefs.some((r) => r.category)
      ? `【参考图库学习要求——用户 @了分类库/库图，必须真看真学，不许糊弄】带「参考图库分类」的参考图是用户专门存进图库让你学习的：生成前逐张打开图片文件仔细看，按其分类只学对应维度（如光影分类学光源方向/硬柔光/阴影位置/明暗对比，皮肤质感分类学肤色/毛孔/光泽/妆感，人物五官分类学脸型/眼形眼神/眉鼻唇/标记位置，服装造型学材质褶皱，构图镜头学景别角度焦距景深，色调风格学色温饱和与质感，场景学空间与陈设），并把学到的特征真实落进成品对应维度；清单里附的「反推提示词」是对该图本身的拆解，与图片文件一起对照使用。不要把库图里无关维度的人物/场景整张照抄进成品，除非提示词明确要求复刻该图。锁定强度为弱锁的库图只借该维度的气质与大致特征，允许按新提示词明显改变。`
      : "",
    effectiveContext.trim() ? `连线/@上下文（只来自与本节点连线或被 @ 的节点，保持连续性；没连线没 @ 的节点不在这里，不要参考）：\n${effectiveContext}` : "",
    args.kind === "image"
      ? `成片要求：按比例 ${args.params.ratio} 生成，画面无字幕无水印，人物不崩坏，身高比例自然。只生成这一个节点的图，不要改动其他节点。`
      : `成片要求：按上面比例生成，总时长贴近 ${fmtSec(durPlan?.sec ?? 5)} 秒${durPlan && durPlan.segments.length > 1 ? `（分 ${durPlan.segments.length} 段 ${durPlan.segments.map(fmtSec).join("+")} 秒衔接拼接，只交拼接后的完整文件）` : ""}，动作连贯真实、不压缩不截断，画面无字幕无水印，人物不崩坏。只生成这一个节点的片段，不要改动其他节点。`,
  ].filter(Boolean).join("\n\n");
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function extForMime(mime: string): string {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  return "bin";
}

export const Actions = {
  getState: defineAction({
    description: "读取无限画布工作台的全部持久化数据（项目、节点、连线、资产、Skill、快照）。",
    request: z.object({}),
    response: z.object({
      data: z.string().nullable(),
      updatedAt: z.string().nullable(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workspaceState)
        .where(eq(schema.workspaceState.id, 1))
        .limit(1);
      const row = rows[0];
      return {
        data: row ? row.data : null,
        updatedAt: row ? row.updatedAt.toISOString() : null,
      };
    },
  }),

  saveState: defineAction({
    description: "保存无限画布工作台的全部数据（自动保存调用）。",
    request: z.object({ data: z.string().min(2).max(8_000_000) }),
    response: z.object({ ok: z.boolean(), updatedAt: z.string() }),
    async handler(ctx, args) {
      JSON.parse(args.data);
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const existing = await db
        .select({ id: schema.workspaceState.id })
        .from(schema.workspaceState)
        .where(eq(schema.workspaceState.id, 1))
        .limit(1);
      if (existing.length > 0) {
        await db
          .update(schema.workspaceState)
          .set({ data: args.data, updatedAt: now })
          .where(eq(schema.workspaceState.id, 1));
      } else {
        await db.insert(schema.workspaceState).values({ id: 1, data: args.data, updatedAt: now });
      }
      return { ok: true, updatedAt: now.toISOString() };
    },
  }),

  generateNode: defineAction({
    description: "让Muse（Muse）为单个画布节点生成或重写内容：剧本、角色卡、场景/物品/风格设定、图片/视频提示词、配音稿、字幕、剪辑方案或交付清单；图片类节点可同时生成预览图。",
    request: z.object({
      node: z.object({
        type: nodeType,
        title: z.string().max(200),
        content: z.string().max(PROMPT_MAX),
        prompt: z.string().max(PROMPT_MAX),
        negative: z.string().max(PROMPT_MAX),
        dialogue: z.string().max(PROMPT_MAX),
        note: z.string().max(PROMPT_MAX),
        shotSize: z.string().max(40),
        movement: z.string().max(40),
        focal: z.string().max(40),
        lighting: z.string().max(200),
        style: z.string().max(200),
        ratio: z.string().max(20),
        duration: z.string().max(20),
        firstFrame: z.string().max(PROMPT_MAX),
        lastFrame: z.string().max(PROMPT_MAX),
        targetModel: z.string().max(60),
      }),
      context: z.string().max(CONTEXT_MAX),
      instruction: z.string().max(PROMPT_MAX),
      withPreview: z.boolean(),
      // 预览图每次换种子，避免删图重生成还是同一张
      seed: z.number().int().min(0).max(999_999_999).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string(),
      title: z.string(),
      content: z.string(),
      prompt: z.string(),
      negative: z.string(),
      dialogue: z.string(),
      note: z.string(),
      firstFrame: z.string(),
      lastFrame: z.string(),
      shotSize: z.string(),
      movement: z.string(),
      previewUrl: z.string(),
      previewNote: z.string(),
    }),
    async handler(ctx, args) {
      const empty = {
        title: "", content: "", prompt: "", negative: "", dialogue: "", note: "",
        firstFrame: "", lastFrame: "", shotSize: "", movement: "",
        previewUrl: "", previewNote: "",
      };
      const n = args.node;
      const prompt = [
        `任务：为画布中的一个节点生成内容。节点类型：${n.type}。`,
        NODE_TASK[n.type],
        args.instruction.trim() ? `用户补充要求：${args.instruction.trim()}` : "",
        `当前节点标题：${n.title || "（未命名）"}`,
        n.content.trim() ? `当前内容（在此基础上完善或按要求重写）：\n${n.content}` : "当前内容为空，请从零生成。",
        n.prompt.trim() ? `当前提示词：\n${n.prompt}` : "",
        n.dialogue.trim() ? `当前台词：${n.dialogue}` : "",
        n.note.trim() ? `当前备注/锁定词：${n.note}` : "",
        (() => {
          const sel = ([["景别", n.shotSize], ["运镜", n.movement], ["焦距", n.focal], ["灯光", n.lighting], ["风格", n.style]] as [string, string][])
            .filter(([, v]) => v.trim()).map(([k, v]) => `${k} ${v.trim()}`);
          const unsel = ([["景别", n.shotSize], ["运镜", n.movement], ["焦距", n.focal], ["灯光", n.lighting], ["风格", n.style]] as [string, string][])
            .filter(([, v]) => !v.trim()).map(([k]) => k);
          return `镜头参数（用户主动选的才生效）：${sel.length ? sel.join("，") : "无"}；比例 ${n.ratio}，时长 ${n.duration}。${unsel.length ? `${unsel.join("、")}用户没选，不要当成已定的默认镜头参数，也不要在提示词里替他补上没选的镜头（提示词/内容里明确写了的除外）。` : ""}`;
        })(),
        n.firstFrame.trim() ? `首帧说明：${n.firstFrame}` : "",
        n.lastFrame.trim() ? `尾帧说明：${n.lastFrame}` : "",
        n.targetModel && n.targetModel !== "Muse"
          ? `提示词目标标注：${n.targetModel}（仅标注，不链接该模型）。`
          : "生成引擎：Muse。",
        args.context.trim()
          ? `连线/@上下文（只来自与本节点连线或被 @ 的节点，保持连续性；没连线没 @ 的节点不要参考）：\n${args.context}`
          : "【无参考】本节点没有连线、没有 @任何节点：只按本节点自己的标题、内容与提示词生成，不要参考画布上其他节点、项目角色/场景/风格资产或历史成品的形象与设定。",
        "没有对应内容的字段返回空字符串；shotSize/movement 只在用户已选、或提示词/内容里明确写了景别运镜时才填对应值，用户没选又没写就返回空字符串，不要替他定默认景别运镜。",
      ].filter(Boolean).join("\n\n");
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: nodeResult,
          timeout_secs: 180,
        });
        let previewUrl = "";
        let previewNote = "";
        if (args.withPreview && (r.prompt.trim() || n.prompt.trim())) {
          try {
            const orientation = n.ratio === "9:16" || n.ratio === "3:4" || n.ratio === "4:5"
              ? "portrait" as const
              : n.ratio === "1:1" ? "square" as const : "landscape" as const;
            const media = await ctx.tool.generate_media(
              `${r.prompt || n.prompt}\n画面比例 ${n.ratio}${n.style.trim() ? `，风格 ${n.style.trim()}` : ""}，无文字水印。\n${variationLines(args.seed ?? Math.floor(Math.random() * 900_000_000) + 100_000_000, "明显变化", "image", false)}`,
              { orientation },
            );
            previewUrl = media.url;
            previewNote = "预览图由Muse生成";
          } catch (e) {
            previewNote = `预览图生成失败（提示词已生成，可重试）：${errText(e)}`;
          }
        }
        return { ok: true, error: "", ...r, previewUrl, previewNote };
      } catch (e) {
        return { ok: false, error: `Muse生成失败：${errText(e)}`, ...empty };
      }
    },
  }),

  generateChain: defineAction({
    description: "让Muse（Muse）理解一句话想法（或某个 Skill 模板），生成完整创作链内容：剧本、角色、场景、风格、逐镜图片/视频提示词、配音、字幕、剪辑与导出方案。",
    request: z.object({
      idea: z.string().trim().min(1).max(PROMPT_MAX),
      genre: z.string().max(40),
      shots: z.number().int().min(1).max(16),
      skillName: z.string().max(80),
      skillDesc: z.string().max(400),
      targetModel: z.string().max(60),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string(),
      chain: chainResult.nullable(),
    }),
    async handler(ctx, args) {
      const prompt = [
        args.skillName
          ? `任务：按 Skill「${args.skillName}」的模板生成内容填入节点链。Skill 说明：${args.skillDesc}`
          : "任务：理解用户的一句话想法，生成一条完整的影视创作节点链内容。",
        `想法：${args.idea}`,
        `类型：${args.genre}。分镜数：正好 ${args.shots} 镜，每镜约 5 秒。`,
        args.targetModel && args.targetModel !== "Muse"
          ? `提示词目标标注：${args.targetModel}（仅标注，不链接该模型）。`
          : "生成引擎：Muse。",
        "要求：",
        "- scriptContent 是完整剧本/大纲：梗概、主题、人物、结构、分镜梗概与关键台词，不要只写提纲口号。",
        "- character 给出角色卡与三视图设定图提示词，lockWords 是一串固定的一致性锁定词；scene 给出场景设定、概念图提示词与锁定词；style 给出统一视觉风格与可复用风格提示词串。",
        `- shots 正好 ${args.shots} 项，顺序即叙事顺序，景别与运镜要有变化和节奏（建立→推进→转折→高潮→收束）。每镜 imagePrompt 是可直接用的分镜图提示词，videoPrompt 是分段的电影级视频提示词（主体/动作/景别机位/运镜/光影/氛围/连续性），每镜都带上角色与场景锁定词；dialogue 写本镜台词或旁白（无台词写空字符串）；firstFrame/lastFrame 写首尾帧说明并与相邻镜衔接；negative 写负面词。`,
        "- audio 给配音与音乐音效方案，dialogue 是逐句配音稿（标注情绪/语速/停顿）；subtitle.content 是逐条字幕文案（带估算时间码）；edit.content 是剪辑方案（顺序/时长/转场/音乐音效点）；exportPlan.content 是交付清单。",
        "- 所有内容互相咬合：同一人物、同一场景、同一风格，台词与字幕与分镜对应。",
      ].join("\n");
      try {
        const chain = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: chainResult,
          timeout_secs: 300,
        });
        return { ok: true, error: "", chain };
      } catch (e) {
        return { ok: false, error: `Muse生成失败：${errText(e)}`, chain: null };
      }
    },
  }),

  fillSkillNodes: defineAction({
    description: "让Muse（Muse）按自定义 Skill 的节点结构与用户想法，为每个节点生成实际内容（不是空模板）。",
    request: z.object({
      idea: z.string().trim().min(1).max(PROMPT_MAX),
      skillName: z.string().max(80),
      nodes: z.array(z.object({
        id: z.string().max(80),
        type: nodeType,
        title: z.string().max(200),
        content: z.string().max(PROMPT_MAX),
        prompt: z.string().max(PROMPT_MAX),
      })).min(1).max(40),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string(),
      items: z.array(z.object({
        id: z.string(),
        content: z.string(),
        prompt: z.string(),
        negative: z.string(),
        dialogue: z.string(),
        note: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const listing = args.nodes
        .map((n, i) => `${i + 1}. id=${n.id} 类型=${n.type} 标题=${n.title}\n   模板内容：${n.content || "（空）"}\n   模板提示词：${n.prompt || "（空）"}`)
        .join("\n");
      const prompt = [
        `任务：套用自定义 Skill「${args.skillName}」，按它的节点结构为每个节点生成实际内容，填满而不是留空模板。`,
        `用户想法：${args.idea}`,
        `节点清单：\n${listing}`,
        "每个节点按其类型产出：剧本给完整大纲，角色给角色卡与锁定词（note），场景/物品/风格给设定与提示词，图片给图片提示词，视频给分段电影级视频提示词与负面词，配音给台词配音稿（dialogue），字幕给字幕文案，剪辑给剪辑方案，导出给交付清单。",
        "所有节点内容互相咬合、保持角色与场景连续性；items 必须与节点清单一一对应，id 原样返回。",
      ].join("\n\n");
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: z.object({
            items: z.array(z.object({
              id: z.string(),
              content: z.string(),
              prompt: z.string(),
              negative: z.string(),
              dialogue: z.string(),
              note: z.string(),
            })).min(1).max(40),
          }),
          timeout_secs: 300,
        });
        return { ok: true, error: "", items: r.items };
      } catch (e) {
        return { ok: false, error: `Muse生成失败：${errText(e)}`, items: [] };
      }
    },
  }),

  optimizePrompts: defineAction({
    description: "让Muse（Muse）逐镜优化分镜表全部提示词，提升画面与运动描述质量并保持角色/场景连续性。",
    request: z.object({
      projectName: z.string().max(200),
      context: z.string().max(CONTEXT_MAX),
      rows: z.array(z.object({
        id: z.string().max(80),
        title: z.string().max(200),
        prompt: z.string().max(PROMPT_MAX),
        negative: z.string().max(PROMPT_MAX),
        dialogue: z.string().max(PROMPT_MAX),
        shotSize: z.string().max(40),
        movement: z.string().max(40),
        duration: z.string().max(20),
      })).min(1).max(16),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string(),
      items: z.array(z.object({
        id: z.string(),
        prompt: z.string(),
        negative: z.string(),
        dialogue: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const listing = args.rows
        .map((r, i) => `第${i + 1}镜 id=${r.id}「${r.title}」景别=${r.shotSize || "未选"} 运镜=${r.movement || "未选"} 时长=${r.duration}\n提示词：${r.prompt || "（空）"}\n负面词：${r.negative || "（空）"}\n台词：${r.dialogue || "（无）"}`)
        .join("\n\n");
      const prompt = [
        `任务：逐镜优化项目「${args.projectName}」分镜表的全部提示词。`,
        args.context.trim() ? `项目上下文（角色/场景/风格锁定信息，必须保持连续性）：\n${args.context}` : "",
        `当前分镜：\n${listing}`,
        "优化要求：每镜提示词分段写清【主体】【动作】【景别/机位】【运镜】【光影】【氛围】【连续性】，动作有起势与落点，运镜与时长匹配，首尾与相邻镜衔接；带上角色与场景锁定词；负面词补全常见崩坏项；台词只润色不改剧情走向（无台词保持空字符串）。景别/运镜标「未选」的镜是用户没选，不要按默认景别运镜改写，以原提示词写了什么为准。不要改变分镜顺序与剧情，只提升质量。items 与输入一一对应，id 原样返回。",
      ].filter(Boolean).join("\n\n");
      try {
        const r = await ctx.inference.complete(prompt, {
          system: SYSTEM,
          schema: z.object({
            items: z.array(z.object({
              id: z.string(),
              prompt: z.string(),
              negative: z.string(),
              dialogue: z.string(),
            })).min(1).max(16),
          }),
          timeout_secs: 300,
        });
        return { ok: true, error: "", items: r.items };
      } catch (e) {
        return { ok: false, error: `Muse优化失败：${errText(e)}`, items: [] };
      }
    },
  }),
  storeRefImage: defineAction({
    description: "把参考图库图片存进 Space 自己的 blobs 存储并返回可持久引用的 URL，图库文档只存 URL 不塞大图数据。",
    request: z.object({
      image: z.object({
        dataBase64: z.string().min(1).max(16_000_000),
        mimeType: z.string().max(60),
        filename: z.string().max(200),
      }),
    }),
    response: z.object({ ok: z.boolean(), error: z.string(), url: z.string() }),
    async handler(ctx, args) {
      if (!args.image.mimeType.startsWith("image/")) {
        return { ok: false, error: `存入参考图库失败：不是图片文件（${args.image.mimeType || "未知类型"}）`, url: "" };
      }
      try {
        const key = `reflib/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extForMime(args.image.mimeType)}`;
        await ctx.blobs.put(key, base64ToBytes(args.image.dataBase64), { contentType: args.image.mimeType });
        return { ok: true, error: "", url: `./blobs/${key}` };
      } catch (e) {
        return { ok: false, error: `存入参考图库失败：${errText(e)}`, url: "" };
      }
    },
  }),

  reversePrompt: defineAction({
    description: "真看图反推提示词：把图片文件本身喂给模型，只拆解图里真实可见的五官/皮肤/光影/服装/构图等，输出可复刻这张图的中英文提示词与负面词，不编造图外人物场景剧情。",
    request: z.object({
      title: z.string().max(200),
      category: z.string().max(80),
      image: z.object({
        dataBase64: z.string().min(1).max(16_000_000),
        mimeType: z.string().max(60),
        filename: z.string().max(200),
      }),
    }),
    response: z.object({
      ok: z.boolean(), error: z.string(),
      subject: z.string(), face: z.string(), skin: z.string(), hair: z.string(),
      clothing: z.string(), pose: z.string(), lighting: z.string(), color: z.string(),
      composition: z.string(), background: z.string(),
      promptZh: z.string(), promptEn: z.string(), negative: z.string(),
    }),
    async handler(ctx, args) {
      const empty = {
        subject: "", face: "", skin: "", hair: "", clothing: "", pose: "",
        lighting: "", color: "", composition: "", background: "",
        promptZh: "", promptEn: "", negative: "",
      };
      if (args.image.mimeType !== "image/jpeg" && args.image.mimeType !== "image/png") {
        return { ok: false, error: `反推没看成图：图片格式 ${args.image.mimeType || "未知"} 不支持分析，已停止，没有按标题或旧提示词脑补。换一张 JPG/PNG 再试。`, ...empty };
      }
      const schema = z.object({
        subject: z.string(), face: z.string(), skin: z.string(), hair: z.string(),
        clothing: z.string(), pose: z.string(), lighting: z.string(), color: z.string(),
        composition: z.string(), background: z.string(),
        promptZh: z.string(), promptEn: z.string(), negative: z.string(),
      });
      const prompt = [
        `任务：反推提示词。仔细看随附的这张图片本身，写出能让图片生成模型复刻出几乎同一张图的提示词。${args.category ? `这张图存在参考图库「${args.category}」分类，反推时对该分类维度拆得尤其细，但其他可见维度也要完整。` : ""}`,
        "铁律（违反即失败）：",
        "- 只写图里真实可见的内容。图里没有的人物、场景、道具、剧情、台词、名字、身份、年龄故事一律不许编造；不许扩写剧本，不许写镜头运动和时长，这是静态图反推。",
        "- 看不清或画面里没有的维度，写「画面未可见」或「不适用」，不要猜。例如只拍到脸和肩膀，就不要编下半身服装、裤子鞋子；背景虚化看不清就写虚化程度和可见色块，不要编具体陈设。",
        "- 人物只描述可见外貌特征，不要猜测或命名真实身份；年龄只写画面呈现的大致年龄段感（如二十多岁感），不确定就写「年轻成年感」这类外观描述。",
        "逐项拆解（每项写具体可执行的细节，不要空话）：",
        "- subject 主体：主体是谁/什么、数量、在画面中的位置与占比、整体气质。",
        "- face 五官细节：脸型轮廓、眼形/眼距/眼神方向/睫毛眼线、眉形眉色、鼻梁鼻翼、唇形唇色、牙齿是否可见、痣/雀斑/疤等标记的位置（左右以画面为准并注明）、耳朵与饰品。",
        "- skin 皮肤质感：肤色与色调、毛孔/细纹/光泽/油光或哑光、雀斑痘印、妆感（素颜/淡妆/浓妆及可见妆面细节）、皮肤受光与阴影过渡。",
        "- hair 头发：发色、发型、长度、发丝走向与蓬松度、碎发、发饰。",
        "- clothing 服装：可见部分的款式、颜色、材质、领口袖口、褶皱与垂坠、配饰；只写可见部分。",
        "- pose 姿态表情：头部角度、身体朝向、手部位置、表情与情绪、视线落点。",
        "- lighting 光影逻辑：主光源方向（画面左/右/上/下、正面侧面逆光）、硬光还是柔光、阴影落在哪些部位、明暗对比强度、轮廓光/眼神光、环境反射光颜色。",
        "- color 色调风格：整体色温、饱和度、主色调、写实摄影/电影感/胶片等质感、颗粒与锐度、后期调色感。",
        "- composition 构图镜头：景别（特写/近景/中景等）、拍摄角度（平视/俯仰/侧面）、焦距感、景深与背景虚化程度、主体在画幅中的位置、画幅比例感。",
        "- background 场景环境（独立成段，这是生成时场景的来源）：按地点/时间/天气/背景元素/空间层次（前景/中景/背景）逐项写图里真实可见的场景：在哪里、什么时间天气（看得出来才写）、背景有什么元素陈设、空间纵深与虚化程度。若是纯色影棚背景、没有真实场景，必须明写「纯色棚拍背景，无地点陈设与场景元素，生成时不会有真实场景」，不要编造竹林街道等图外场景；看不清就如实写虚化与可见色块。",
        "- promptZh：把以上拆解合成完整中文提示词，用分段标签依次写【主体】【皮肤质感】【动作姿态】【服装材质】【场景环境】【光影逻辑】【构图镜头】【色调风格】，可直接复制去生成同一张图。【场景环境】必须独立成段（地点/时间/天气/背景元素/空间层次）；纯色棚拍图就写清纯色背景无场景，让用户一眼知道这条提示词生成不出真实场景、要生成场景得改这一段。只含图里有的内容。",
        "- promptEn：同一提示词的英文版，用 [Subject] [Skin] [Pose] [Clothing] [Scene] [Lighting] [Composition] [Color] 分段与中文版一一对应，[Scene] 独立成段写 location/time/weather/background elements/spatial layers，适合英文提示词模型，可直接复制使用。",
        "- negative：负面词，针对这张图最容易崩坏的点（五官变形、皮肤过度磨皮、光影方向错误、服装变色、多余手指、文字水印等），中英混合均可。",
      ].join("\n");
      try {
        const r = await ctx.inference.complete(prompt, {
          system: "你是Muse（Muse 本身），正在用户的「无限画布」里做图片提示词反推。你必须真看随附图片，只描述图里真实可见的内容，绝不编造图外人物、场景、剧情或台词，绝不扩写剧本。目标是让生成模型凭你的提示词复刻出几乎同一张图：五官、皮肤质感、光影逻辑都要拆到可执行的细节。",
          schema,
          images: [{
            dataBase64: args.image.dataBase64,
            mimeType: args.image.mimeType as "image/jpeg" | "image/png",
            filename: args.image.filename || "reference.jpg",
            caption: args.title ? `待反推的图片：${args.title}` : "待反推的图片",
          }],
          timeout_secs: 240,
        });
        if (!r.promptZh.trim()) {
          return { ok: false, error: "反推失败：模型没有给出可用的复刻提示词，请重试。", ...empty };
        }
        return { ok: true, error: "", ...r };
      } catch (e) {
        return { ok: false, error: `反推失败（图片已真喂给模型分析）：${errText(e)}`, ...empty };
      }
    },
  }),

  promptAssistant: defineAction({
    description: "提示词助手（模型原生，可看图）：把用户选的图片文件本身真喂给模型看，结合他一句中文大白话按细拆模板（主体五官/皮肤质感/动作姿态/服装材质/场景/光影逻辑/构图镜头/色调/负面词）扩成结构化专业提示词；文本要求改的按文本改、没提的保持图片原样，图片读不出明确报错，不编造图外剧情。",
    request: z.object({
      idea: z.string().trim().min(1).max(PROMPT_MAX),
      detail: z.enum(["简洁", "详细"]),
      kind: z.enum(["image", "video"]),
      nodeTitle: z.string().max(200),
      currentPrompt: z.string().max(PROMPT_MAX),
      // 当前节点 @的参考图/参考图库反推词/角色资产说明（含 @标签），助手据此保持一致性
      refContext: z.string().max(CONTEXT_MAX),
      ratio: z.string().max(20),
      shotSize: z.string().max(40),
      style: z.string().max(200),
      // 用户在助手里选的图片：文件本身真喂给模型看（不是只传标题/旧提示词）；
      // lock 标注这张图锁什么（全图/五官/服装/光影/构图等），最多 4 张
      images: z.array(z.object({
        title: z.string().max(200),
        source: z.string().max(60),
        lock: z.string().max(60),
        image: z.object({
          dataBase64: z.string().min(1).max(16_000_000),
          mimeType: z.string().max(60),
          filename: z.string().max(200),
        }),
      })).max(4),
    }),
    response: z.object({
      ok: z.boolean(), error: z.string(),
      prompt: z.string(), negative: z.string(),
      sections: z.array(z.object({ name: z.string(), text: z.string() })),
      tips: z.string(), missing: z.string(),
      // 留痕：本次助手实际看了哪几张图（标题/来源/锁什么/字节数），界面明示
      imagesUsed: z.array(z.object({
        title: z.string(), source: z.string(), lock: z.string(),
        bytes: z.number(), mimeType: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const empty = {
        prompt: "", negative: "", sections: [] as { name: string; text: string }[], tips: "", missing: "",
        imagesUsed: [] as { title: string; source: string; lock: string; bytes: number; mimeType: string }[],
      };
      // 图片读不出/格式不支持：明确报错停下，绝不只看标题或旧提示词装作看图
      for (const im of args.images) {
        if (im.image.mimeType !== "image/jpeg" && im.image.mimeType !== "image/png") {
          return { ok: false, error: `提示词助手没看成图：「${im.title}」格式 ${im.image.mimeType || "未知"} 不支持分析，已停止，没有只看标题或旧提示词装作看图。换一张 JPG/PNG，或把这张图移除后再扩写。`, ...empty };
        }
        if (im.image.dataBase64.length < 100) {
          return { ok: false, error: `提示词助手没看成图：「${im.title}」的图片文件是空的或已损坏，已停止，没有只看标题或旧提示词装作看图。重新上传这张图，或把它移除后再扩写。`, ...empty };
        }
      }
      const imagesUsed = args.images.map((im) => ({
        title: im.title, source: im.source, lock: im.lock,
        bytes: Math.floor(im.image.dataBase64.length * 3 / 4), mimeType: im.image.mimeType,
      }));
      const detailed = args.detail === "详细";
      const prompt = [
        `任务：你是提示词助手。用户用一句中文大白话描述了他想要的画面，你按细拆模板把它扩成可直接生成${args.kind === "video" ? "视频" : "图片"}的结构化专业提示词。用户自认提示词写得不好，你的扩写要让他一眼看懂每一项写了什么、能自己改。`,
        `用户的大白话：${args.idea}`,
        args.nodeTitle ? `当前节点：「${args.nodeTitle}」` : "",
        args.currentPrompt.trim() ? `节点现有提示词（用户可能想在此基础上改；大白话与现有提示词冲突时以大白话为准，现有提示词里的 @标签与锁定词要保留）：\n${args.currentPrompt}` : "",
        args.refContext.trim() ? `当前节点已 @/连线的参考（生成时会把这些图片真文件喂给模型，你的提示词要与之一致）：\n${args.refContext}` : "当前节点没有 @参考图，主体形象要写得足够具体才不随机。",
        args.images.length
          ? `用户这次选了 ${args.images.length} 张图片给你真看（随附在本次请求里，按顺序）：\n${args.images.map((im, i) => `图${i + 1}「${im.title}」（来源：${im.source}，这张锁：${im.lock}）`).join("\n")}\n看图铁律：先真看每张图里真实可见的五官、皮肤质感、头发、服装材质、光影方向、构图景别、色调，再结合用户大白话写提示词。用户文本明确要求改的（换场景、换表情、换时间、换服装等）按文本改；文本没提到的维度，保持图片里真实可见的样子并把细节写进提示词（如图里是黛绿外衫、左侧柔光，文本没提服装光影就原样保留并写清）。每张图只取它标注锁的维度：锁五官就只取五官皮肤头发，不要把那张图的背景服装也搬进来；锁全图才整体参照。图里看不清或没有的不要编造，图外人物剧情台词一律不编。`
          : "用户这次没有选图片，纯按大白话扩写。",
        `画幅比例 ${args.ratio}${args.shotSize.trim() ? `，用户已选景别 ${args.shotSize.trim()}` : "，景别未选（不要当成已定景别；大白话没提景别时按画面需要写，并在 tips 里说明景别是你补的）"}${args.style.trim() ? `，用户已选风格 ${args.style.trim()}` : "，风格未选（不要当成已定风格）"}。`,
        "铁律：",
        "- 只扩写用户说到的画面。不编造用户没提的剧情、人物关系、台词、结局；用户没说的人物不要新增。用户说的每个要素必须在提示词里出现且位置突出。",
        "- 参考里有 @标签（如 @女主侠女·全身图、@光影库）时，在提示词开头原样保留相关 @标签，一个字不许改；参考里的一致性锁定词、反推提示词要点要融进对应分段，不要与参考矛盾（如参考是黛绿外衫就不要写红衣）。",
        "- 每一项写具体可执行的视觉细节，不写空话套话（禁止「精美绝伦、栩栩如生、令人惊叹」这类词）。光影必须写清方向（画面左/右/上/下、正面侧面逆光）、硬光还是柔光、阴影落在哪。",
        "- 场景铁律：【场景环境】必须独立成段，生成时场景就按这一段出。用户说了地点/时间/天气就按他说的写细（地点、时间、天气、背景元素、空间层次前景·中景·背景）；用户没说场景、且不是全身定妆/三视图/纯色背景这类棚拍需求时，主动补一个与人物动作相配的具体场景段，并在 tips 里明说「场景是我补的，想换地点改【场景环境】段」，missing 里提醒他可指定场景；用户明确要纯色背景/定妆/三视图时，【场景环境】写「纯色影棚背景，无场景元素」，tips 里说明这样生成不会有真实场景。选图里有锁场景的图或参考里有 @场景库时，场景按那张图/库图的空间陈设写，不要另编一套。sections 里必须包含名为「场景环境」的一项，与 prompt 的场景段一致。",
        detailed
          ? "详细档：prompt 用分段结构，依次写【主体】（谁、年龄感、五官细节：脸型眼形眉鼻唇与标记）、【皮肤质感】（肤色、毛孔光泽、妆感）、【动作姿态】（姿态、表情、视线、手部）、【服装材质】（款式颜色材质褶皱配饰）、【场景环境】（独立成段，逐项写地点、时间、天气、背景元素/陈设、空间层次前景·中景·背景与纵深）、【光影逻辑】（主光方向、硬柔、阴影位置、明暗对比、轮廓光）、【构图镜头】（景别、角度、焦距感、景深虚化、主体位置）" + (args.kind === "video" ? "、【运镜运动】（运镜方式速度、动作起势-过程-落点）、【连续性】" : "") + "、【色调风格】（色温饱和、质感、颗粒）。每段 1-3 句，全文约 350-600 字。用户没提到的维度按画面常识补合理默认值，并在 tips 里说明补了什么、怎么改。"
          : "简洁档：prompt 用紧凑分段，只写【主体】【动作姿态】【场景环境】【光影逻辑】【构图镜头】【色调风格】六段，每段一句话，全文约 150-250 字，五官皮肤服装要点并入主体段。【场景环境】独立成段，一句话写清地点+时间天气+背景元素+空间层次。用户没提到的维度只补最必要的默认值。",
        "- negative：负面词，针对这张画面最容易崩坏的点（五官变形、多余手指、皮肤过度磨皮、光影方向错误、服装变色、文字水印、低画质等），用中文顿号分隔。",
        "- sections：与 prompt 分段一一对应的拆解清单，name 是段名（如 主体、光影逻辑），text 是该段内容，方便用户逐项看懂和修改。",
        "- tips：一两句大白话，告诉用户这次帮他补了哪些他没说的细节、想改哪里改哪一段；选了图片时先说明看了哪几张图、从图里保留了什么、按他的文本改了什么。不要夸自己，不要讲大道理。",
        "- missing：用户没说清、说清了效果会明显更好的点（如没说景别、没说光线），用一句大白话列出；都说清了就返回空字符串。不要反问太多，最多两点。",
      ].filter(Boolean).join("\n\n");
      try {
        const r = await ctx.inference.complete(prompt, {
          system: "你是Muse（Muse 本身），用户「无限画布」里的提示词助手。模板结构借鉴开源提示词库的细拆思路（主体五官、皮肤质感、动作、服装材质、场景、光影逻辑、构图镜头、色调、负面词逐项填），但完全按本画布模型习惯写，不照搬任何外部模型的参数语法。用户用大白话说话，你把画面补专业，但绝不替他编剧情。",
          schema: z.object({
            prompt: z.string(),
            negative: z.string(),
            sections: z.array(z.object({ name: z.string(), text: z.string() })).min(1).max(12),
            tips: z.string(),
            missing: z.string(),
          }),
          ...(args.images.length ? {
            images: args.images.map((im, i) => ({
              dataBase64: im.image.dataBase64,
              mimeType: im.image.mimeType as "image/jpeg" | "image/png",
              filename: im.image.filename || `assistant-ref${i + 1}.jpg`,
              caption: `图${i + 1}「${im.title}」（来源：${im.source}，这张锁：${im.lock}）——真看这张图里可见的细节，结合用户文本写提示词`,
            })),
          } : {}),
          timeout_secs: 240,
        });
        if (!r.prompt.trim()) return { ok: false, error: "提示词助手没有给出可用扩写，请换个说法重试。", ...empty };
        return { ok: true, error: "", ...r, imagesUsed };
      } catch (e) {
        return { ok: false, error: `提示词助手扩写失败${args.images.length ? "（图片已真喂给模型分析）" : ""}：${errText(e)}`, ...empty };
      }
    },
  }),

  createGenJob: defineAction({
    description: "为视频/图片节点创建真生成任务：按生成面板选的数量（1个/2个/4个）展开成同等数量的独立任务，每张不同随机种子、明示第几张/共几张，一张失败明确报错且保留其他张；@引用与连线喂入的参考图以图片文件本身传给模型（简报逐张给出确切文件路径与一键取图核对脚本，多张参考图全部真传、路径逐字核对，传图路径出错自动重试最多2次不甩给用户手动重试；取不到图点名哪张哪一步明确失败，不退化成纯文字；每张参考图标题/字节/传入结果随任务记录）；无连线无@的新节点绝不参考任何东西、只按提示词生成（上下文服务端截断）；镜头参数只有用户主动选了的才进简报生效，没选的一律不指定、绝不注入默认值；视频时长按提示词时间轴识别的总时长生成、不设最高时长，超过单段15秒上限自动分段逐段生成、后段承接前段尾帧、拼接成总时长，不压缩不截断；提示词/负面词/参数/参考清单随任务留痕，生成完可回看复制复用；成品回填节点版本历史。",
    request: z.object({
      projectId: z.string().max(80),
      nodeId: z.string().max(80),
      kind: z.enum(["video", "image"]),
      title: z.string().max(200),
      prompt: z.string().trim().min(1).max(PROMPT_MAX),
      negative: z.string().max(PROMPT_MAX),
      dialogue: z.string().max(PROMPT_MAX),
      instruction: z.string().max(PROMPT_MAX),
      params: genParams,
      refs: z.array(genRef).max(8),
      context: z.string().max(CONTEXT_MAX),
    }),
    response: z.object({
      ok: z.boolean(), error: z.string(), job: jobOut.nullable(),
      jobs: z.array(jobOut), requested: z.number(), succeeded: z.number(), failed: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // 数量真展开：此前 count 只进了预估消耗文案，服务端只建一个任务、
      // 只生成一次，所以选「2个」也只出一张。现在按 count 建 N 个独立
      // 任务（上限 4，与面板选项一致），每张不同种子、独立成败。
      // 隔离铁律（服务端兜底）：无连线无 @（refs 为空）时上下文一律截断，
      // 只按提示词生成；有参考时上下文也只应来自连线/@节点（客户端构建）。
      const effectiveContext = args.refs.length ? args.context : "";
      const requested = Math.min(4, Math.max(1, parseInt(args.params.count, 10) || 1));
      const batchId = `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      const baseSeed = args.params.seed ?? (Math.floor(Math.random() * 900_000_000) + 100_000_000);
      const seedOf = (i: number) => (baseSeed + (i - 1) * 104_729) % 999_999_999;
      const labelOf = (i: number) => requested > 1 ? `第 ${i} 张/共 ${requested} 张` : "这张";
      const missing = args.refs.filter((r) => r.mentioned && !r.image);
      interface BatchJob { jobId: string; index: number; params: GenParams; stored: StoredRef[] }
      const batch: BatchJob[] = [];
      for (let i = 1; i <= requested; i++) {
        const jobId = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
        const params: GenParams = {
          ...args.params,
          // 视频时长按提示词识别的总时长为准（客户端已识别；这里再兜底
          // 规范成数字秒，不设最高时长，超单段上限由简报自动分段拼接）
          duration: args.kind === "video" ? `${fmtSec(videoDurationPlan(args.params.duration).sec)}s` : args.params.duration,
          count: `${requested}个`, seed: seedOf(i),
          batchId, batchIndex: i, batchTotal: requested,
        };
        // 每张任务各存一份参考图副本，删一张的历史不影响同批其他张
        const stored: StoredRef[] = [];
        for (let k = 0; k < args.refs.length; k++) {
          const r = args.refs[k]!;
          let blobKey = ""; let bytes = 0; let mimeType = "";
          if (r.image) {
            const data = base64ToBytes(r.image.dataBase64);
            mimeType = r.image.mimeType || "image/jpeg";
            blobKey = `gen-refs/${jobId}/ref${k + 1}.${extForMime(mimeType)}`;
            bytes = data.length;
            await ctx.blobs.put(blobKey, data, { contentType: mimeType });
          }
          stored.push({
            title: r.title, nodeId: r.nodeId, type: r.type, source: r.source,
            lock: r.lock, desc: r.desc, blobKey, bytes, mimeType, category: r.category ?? "", token: r.token ?? "",
            lockLevel: r.lockLevel === "弱锁" ? "弱锁" : "强锁",
          });
        }
        const imgRefs = stored.filter((r) => r.blobKey);
        const now = new Date();
        await db.insert(schema.genJobs).values({
          id: jobId, projectId: args.projectId, nodeId: args.nodeId, kind: args.kind,
          status: missing.length ? "failed" : "queued",
          stage: missing.length ? "" : requested > 1
            ? `${labelOf(i)}排队中（种子 #${params.seed}）${imgRefs.length ? `，已带 ${imgRefs.length} 张参考图` : ""}`
            : imgRefs.length
              ? `排队中，已带 ${imgRefs.length} 张参考图（${imgRefs.map((r) => r.title).join("、")}）`
              : args.refs.length
                ? `排队中，已带 ${args.refs.length} 个文字参考（${args.refs.map((r) => r.title).join("、")}）`
                : args.kind === "video" ? "排队中，无参考，只按提示词生成" : "生成中，无参考，只按提示词生成",
          prompt: args.prompt,
          // 当时给它的全部文本随任务留痕，生成完能回看/复制/复用
          params: JSON.stringify({ ...params, negative: args.negative, dialogue: args.dialogue, contextUsed: effectiveContext }),
          refs: JSON.stringify(stored), instruction: args.instruction,
          error: missing.length
            ? `${labelOf(i)}没生成：参考图没喂进去：${missing.map((r) => `「${/^[0-9a-f]{12,}(·.*)?$/i.test(r.title.trim()) ? `未命名素材（原名 ${r.title.trim().split("·")[0]!.slice(0, 6)}…${r.title.trim().split("·")[0]!.slice(-4)}）` : r.title}」`).join("、")}被 @引用，但没有取到图片像素（节点还没有图片/视频文件，或文件已失效）。已停止生成，没有只按文字硬生成。怎么办：给该节点重新上传一张图或一段视频（视频会自动抽一帧），再点重试。`
            : "",
          createdAt: now, updatedAt: now,
        });
        batch.push({ jobId, index: i, params, stored });
      }
      const loadBatch = async () => {
        const out: z.infer<typeof jobOut>[] = [];
        for (const b of batch) {
          const rows = await db.select().from(schema.genJobs).where(eq(schema.genJobs.id, b.jobId)).limit(1);
          if (rows[0]) out.push(toJobOut(rows[0]));
        }
        return out;
      };
      const summarize = async () => {
        const jobs = await loadBatch();
        const failedJobs = jobs.filter((j) => j.status === "failed");
        const succeeded = jobs.length - failedJobs.length;
        const error = failedJobs.length
          ? requested > 1
            ? `本次选了 ${requested} 个，${succeeded} 张${args.kind === "image" && !batch[0]?.stored.some((r) => r.blobKey) ? "已生成" : "已进入生成"}，${failedJobs.length} 张失败：${failedJobs.map((j) => `第 ${j.batchIndex} 张（种子 #${j.seed}）${j.error}`).join("；")}${succeeded > 0 ? "。成功的成品保留在节点与版本历史里，不会因为一张失败被吞掉。" : "。同批没有一张成功，节点旧图未被改动。"}`
            : failedJobs[0]?.error ?? "生成失败"
          : "";
        ctx.invalidateQueries();
        return { ok: succeeded > 0, error, job: jobs[0] ?? null, jobs, requested, succeeded, failed: failedJobs.length };
      };
      if (missing.length) return summarize();
      // 无参考图的图片：逐张快速生成（并行、各自成败）；有参考图（或
      // 视频）：逐张派Muse后台，把参考图真文件作为图片输入传给模型。
      const imgRefCount = batch[0]?.stored.filter((r) => r.blobKey).length ?? 0;
      if (args.kind === "image" && imgRefCount === 0) {
        const orientation = args.params.ratio === "9:16" || args.params.ratio === "3:4" || args.params.ratio === "4:5"
          ? "portrait" as const
          : args.params.ratio === "1:1" ? "square" as const : "landscape" as const;
        await Promise.all(batch.map(async (b) => {
          try {
            await db.update(schema.genJobs)
              .set({ status: "generating", stage: `${labelOf(b.index)}生成中（种子 #${b.params.seed}）…`, updatedAt: new Date() })
              .where(eq(schema.genJobs.id, b.jobId));
            const media = await ctx.tool.generate_media(
              [
                args.refs.length
                  ? "【有文字参考】下面提示词之外，只参考连线/@喂入的文字参考与上下文，不要参考画布上其他节点或历史成品。"
                  : "【无参考 · 只按提示词】这个节点没有连线、没有 @任何节点或参考图库。只按下面这条提示词生成：不许参考画布上其他节点、项目角色/场景/风格资产、以前生成过的成品或任何历史任务的形象、服装、构图；提示词与面板参数冲突时以提示词为准。",
                args.prompt,
                paramsLines(b.params),
                variationLines(b.params.seed ?? 0, b.params.variation ?? "明显变化", "image", args.refs.length > 0),
                requested > 1 ? `这是同批 ${requested} 张中的第 ${b.index} 张，只出这一张，不要拼图/多宫格；与同批其他张在构图、姿态或光影上要有可辨区别。` : "",
                args.instruction.trim() ? `补充要求：${args.instruction.trim()}` : "",
                effectiveContext.trim() ? `连线/@上下文（只来自与本节点连线或被 @ 的节点）：\n${effectiveContext}` : "",
                args.negative.trim() ? `避免：${args.negative}` : "",
                `画面比例 ${args.params.ratio}，无文字水印。`,
              ].filter(Boolean).join("\n"),
              { orientation, key: `gen/${b.jobId}` },
            );
            await db.update(schema.genJobs)
              .set({ status: "done", stage: `${labelOf(b.index)}已完成`, resultBlobKey: media.blobKey, error: "", updatedAt: new Date() })
              .where(eq(schema.genJobs.id, b.jobId));
          } catch (e) {
            await db.update(schema.genJobs)
              .set({ status: "failed", stage: "", error: `${labelOf(b.index)}生成失败：${errText(e)}`, updatedAt: new Date() })
              .where(eq(schema.genJobs.id, b.jobId));
          }
        }));
        return summarize();
      }
      for (const b of batch) {
        const brief = mediaBrief({ jobId: b.jobId, ...args, context: effectiveContext, params: b.params, refs: b.stored });
        const spawned = await ctx.agent.spawnTask(brief, {
          expectsAction: "completeGenJob",
          dedupeKey: `genjob-${b.jobId}`,
          allowParallel: true,
        });
        if (!spawned.ok) {
          await db.update(schema.genJobs)
            .set({ status: "failed", stage: "", error: `${labelOf(b.index)}派发失败：${spawned.error}`, updatedAt: new Date() })
            .where(eq(schema.genJobs.id, b.jobId));
        } else {
          await db.update(schema.genJobs)
            .set({ taskId: spawned.taskId, updatedAt: new Date() })
            .where(eq(schema.genJobs.id, b.jobId));
        }
      }
      return summarize();
    },
  }),

  listGenJobs: defineAction({
    description: "读取某项目的生成任务队列状态（画布轮询用），并把后台任务的失败/丢失同步为节点可见的失败原因。",
    request: z.object({ projectId: z.string().max(80) }),
    response: z.object({ jobs: z.array(jobOut) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let rows = await db.select().from(schema.genJobs)
        .where(eq(schema.genJobs.projectId, args.projectId))
        .orderBy(desc(schema.genJobs.createdAt)).limit(150);
      let changed = false;
      for (const r of rows) {
        if (r.status !== "queued" && r.status !== "generating") continue;
        const ageMs = Date.now() - r.createdAt.getTime();
        if (!r.taskId) {
          if (ageMs > 10 * 60_000) {
            await db.update(schema.genJobs)
              .set({ status: "failed", stage: "", error: `${batchLabel(r.params)}未派发成功，请点「Muse生成」重试。`, updatedAt: new Date() })
              .where(eq(schema.genJobs.id, r.id));
            changed = true;
          }
          continue;
        }
        try {
          const st = await ctx.agent.status(r.taskId);
          if (st.status === "failed" || (st.status === "completed" && st.returnContractStatus === "unsatisfied")) {
            const reason = (st.failureReason || st.finalResponse || st.statusMessage || "").trim();
            await db.update(schema.genJobs)
              .set({
                status: "failed", stage: "",
                error: reason ? `${batchLabel(r.params)}生成失败：${reason.slice(0, 300)}` : `${batchLabel(r.params)}生成未完成，Muse没有写回成品，请点「Muse生成」重试。`,
                updatedAt: new Date(),
              })
              .where(eq(schema.genJobs.id, r.id));
            changed = true;
          } else if (st.status === "not_found" && ageMs > 10 * 60_000) {
            await db.update(schema.genJobs)
              .set({ status: "failed", stage: "", error: `${batchLabel(r.params)}生成任务已丢失，请点「Muse生成」重试。`, updatedAt: new Date() })
              .where(eq(schema.genJobs.id, r.id));
            changed = true;
          } else if (st.status === "running" && r.status === "queued") {
            await db.update(schema.genJobs)
              .set({ status: "generating", stage: r.kind === "video" ? "Muse正在生成视频…" : "Muse正在按参考图生成图片…", updatedAt: new Date() })
              .where(eq(schema.genJobs.id, r.id));
            changed = true;
          }
        } catch { /* 状态查询失败时保持原样，下轮轮询再对账 */ }
      }
      if (changed) {
        rows = await db.select().from(schema.genJobs)
          .where(eq(schema.genJobs.projectId, args.projectId))
          .orderBy(desc(schema.genJobs.createdAt)).limit(150);
      }
      return { jobs: rows.map(toJobOut) };
    },
  }),

  updateGenJob: defineAction({
    description: "Muse领取视频生成任务后更新节点上的生成阶段文案（如「正在生成视频」）。",
    request: z.object({ jobId: z.string().max(80), stage: z.string().max(120) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.genJobs).where(eq(schema.genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row || row.status === "done" || row.status === "failed") return { ok: false };
      await db.update(schema.genJobs)
        .set({ status: "generating", stage: args.stage || "Muse正在生成…", updatedAt: new Date() })
        .where(eq(schema.genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  completeGenJob: defineAction({
    description: "Muse生成完真视频/图片后把文件写回生成任务，画布节点自动刷新为可播放/可看的成品；refsReport 逐张记录每张参考图标题/字节/传入路径/传入结果，随任务留痕可回看。",
    request: z.object({
      jobId: z.string().max(80),
      file: z.object({
        dataBase64: z.string().min(1).max(90_000_000),
        mimeType: z.string().max(100),
        filename: z.string().max(200).optional(),
      }),
      note: z.string().max(PROMPT_MAX).optional(),
      refsReport: z.string().max(4000).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string(), resultUrl: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.genJobs).where(eq(schema.genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row) return { ok: false, error: "生成任务不存在", resultUrl: "" };
      const mime = args.file.mimeType || (row.kind === "video" ? "video/mp4" : "image/png");
      const key = `gen/${args.jobId}.${extForMime(mime)}`;
      await ctx.blobs.put(key, base64ToBytes(args.file.dataBase64), { contentType: mime });
      await db.update(schema.genJobs)
        .set({
          status: "done", stage: `${batchLabel(row.params)}已完成`, resultBlobKey: key, error: "",
          params: mergeRefReport(row.params, args.refsReport), updatedAt: new Date(),
        })
        .where(eq(schema.genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true, error: "", resultUrl: `./blobs/${key}` };
    },
  }),

  failGenJob: defineAction({
    description: "Muse生成失败时把失败原因写回生成任务，节点显示原因与重试入口；error 须点名哪张参考图/哪一步错，refsReport 逐张记录每张参考图标题/字节/传入路径/传入结果。",
    request: z.object({
      jobId: z.string().max(80), error: z.string().max(500),
      refsReport: z.string().max(4000).optional(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.genJobs).where(eq(schema.genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row) return { ok: false };
      await db.update(schema.genJobs)
        .set({
          status: "failed", stage: "", error: args.error || "生成失败，请重试。",
          params: mergeRefReport(row.params, args.refsReport), updatedAt: new Date(),
        })
        .where(eq(schema.genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------- 资产库：查占用 / 真删文件释放空间 ---------- */
  assetBlobInfo: defineAction({
    description: "查询资产库图片/视频文件在 Space 存储里的真实大小（字节），供资产库显示总占用。",
    request: z.object({ keys: z.array(z.string().max(300)).max(300) }),
    response: z.object({ items: z.array(z.object({ key: z.string(), size: z.number() })) }),
    async handler(ctx, args) {
      const items: { key: string; size: number }[] = [];
      for (const key of [...new Set(args.keys)]) {
        if (!isAssetBlobKey(key)) continue;
        try {
          const meta = await ctx.blobs.head(key);
          if (meta) items.push({ key, size: meta.sizeBytes ?? meta.size ?? 0 });
        } catch { /* 查不到就当未知大小，不编造 */ }
      }
      return { items };
    },
  }),

  deleteAssetBlobs: defineAction({
    description: "删除资产库图片/视频的真文件释放空间；调用方须先确认没有画布节点/参考图库还在引用这些文件。",
    request: z.object({ keys: z.array(z.string().max(300)).min(1).max(20) }),
    response: z.object({ ok: z.boolean(), error: z.string(), deleted: z.number(), freedBytes: z.number() }),
    async handler(ctx, args) {
      let deleted = 0; let freedBytes = 0;
      for (const key of [...new Set(args.keys)]) {
        if (!isAssetBlobKey(key)) return { ok: false, error: `拒绝删除：不是资产库文件路径（${key.slice(0, 60)}）`, deleted, freedBytes };
        try {
          const meta = await ctx.blobs.head(key).catch(() => null);
          await ctx.blobs.delete(key);
          deleted += 1;
          freedBytes += meta?.sizeBytes ?? meta?.size ?? 0;
        } catch (e) {
          return { ok: false, error: `文件删除失败：${errText(e)}`, deleted, freedBytes };
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: "", deleted, freedBytes };
    },
  }),

  deleteGenJob: defineAction({
    description: "删除一条生成历史记录并清掉它的参考图副本文件；成品文件是否一并删由调用方按引用情况决定（仍被节点/资产引用时保留成品）。",
    request: z.object({ jobId: z.string().max(80), deleteResult: z.boolean() }),
    response: z.object({ ok: z.boolean(), error: z.string(), freedBytes: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.genJobs).where(eq(schema.genJobs.id, args.jobId)).limit(1);
      const row = rows[0];
      if (!row) return { ok: false, error: "这条生成记录已经不存在了", freedBytes: 0 };
      if (row.status === "queued" || row.status === "generating") {
        return { ok: false, error: "这条还在生成中，等它完成或失败后再删", freedBytes: 0 };
      }
      let freedBytes = 0;
      const drop = async (key: string) => {
        if (!key || !isAssetBlobKey(key)) return;
        const meta = await ctx.blobs.head(key).catch(() => null);
        await ctx.blobs.delete(key);
        freedBytes += meta?.sizeBytes ?? meta?.size ?? 0;
      };
      try {
        if (args.deleteResult) await drop(row.resultBlobKey);
        for (const r of parseStoredRefs(row.refs)) await drop(r.blobKey);
      } catch (e) {
        return { ok: false, error: `文件删除失败：${errText(e)}，记录未删，可重试`, freedBytes };
      }
      await db.delete(schema.genJobs).where(eq(schema.genJobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true, error: "", freedBytes };
    },
  }),
} satisfies ActionsModule;

/** 只允许删本 Space blobs 里的文件路径（gen/、gen-refs/、reflib/、generated/ 等），防路径穿越 */
function isAssetBlobKey(key: string): boolean {
  return /^[A-Za-z0-9/_\-.=+]+$/.test(key) && !key.includes("..") && !key.startsWith("/");
}
