/* LibTV 对照盘点补齐的数据层：运镜广场 / 特效提示词 / 角色库 / 全部功能 / 快捷键 / 教程。
   预览图用Muse自生成素材（presetAssets），不引用外部图；生成后端只有Muse，外部名只作目标标签。 */
import { PRESET_IMG as IMG } from "./presetAssets";

export interface MovementItem { name: string; desc: string; img: string }
export const MOVEMENTS_23: MovementItem[] = [
  ["推近", "镜头缓慢推近主体，情绪聚焦，压迫感渐强", IMG.rhythmSlow],
  ["拉远", "镜头缓缓拉远，人物变小，环境与孤独感展开", IMG.compHorizon],
  ["左摇", "机位不动向左摇摄，扫过场景揭示新信息", IMG.compSshape],
  ["右摇", "机位不动向右摇摄，跟随视线方向展开空间", IMG.compDiagonal],
  ["上摇", "镜头向上摇起，从地面升至人物面部或天空", IMG.compPyramid],
  ["下摇", "镜头向下摇落，从高处落到主体细节", IMG.compCircle],
  ["左移", "机位整体向左横移，前景掠过，层次流动", IMG.rhythmLongtake],
  ["右移", "机位整体向右横移，与主体同向或逆向运动", IMG.rhythmOnetake],
  ["上移", "机位垂直上升，俯瞰格局逐渐打开", IMG.compRadial],
  ["下移", "机位垂直下降，贴近地面与主体同高", IMG.compLshape],
  ["环绕", "镜头绕主体环绕一周，空间关系与气场全开", IMG.styleWuxia],
  ["跟拍", "镜头跟随主体移动，保持距离与构图稳定", IMG.rhythmBeat],
  ["升降", "摇臂升降运动，从低机位升至高机位或反之", IMG.compFrame],
  ["俯冲", "镜头快速俯冲向主体，冲击力与速度感拉满", IMG.rhythmFast],
  ["仰拍", "低机位仰拍主体，人物高大威严，天空作背景", IMG.compSymmetry],
  ["旋转", "镜头绕光轴旋转，眩晕失衡，情绪失控感", IMG.compSpiral],
  ["变焦推近", "机位不动变焦推近，背景压缩，主体放大", IMG.cameraPreview],
  ["变焦拉远", "机位不动变焦拉远，主体缩小，环境涌入", IMG.compThirds],
  ["手持晃动", "手持微晃，呼吸感与现场真实感，纪实紧张", IMG.styleDocumentary],
  ["一镜到底", "一镜到底长镜头调度，不切断，空间一次讲清", IMG.rhythmOnetake],
  ["希区柯克", "希区柯克变焦：推轨同时反向变焦，背景拉伸眩晕", IMG.styleNoir],
  ["子弹时间", "子弹时间：主体近乎静止，镜头高速环绕凝固瞬间", IMG.styleCyberpunk],
  ["无人机航拍", "无人机航拍大远景，俯瞰山河，格局与史诗感", IMG.compHorizon],
].map(([name, desc, img]) => ({ name: name!, desc: desc!, img: img! }));

export interface EffectItem { name: string; desc: string; img: string }
export const EFFECT_PROMPTS: EffectItem[] = [
  { name: "粒子消散", desc: "主体边缘化作发光粒子缓缓消散，粒子随风飘散，梦幻伤感", img: IMG.palNeonhaze },
  { name: "水墨晕染", desc: "画面如水墨在宣纸上晕染扩散，黑白青绿交融，东方留白", img: IMG.palInkwash },
  { name: "火焰燃起", desc: "火焰从画面边缘燃起吞没转场，火星飞溅，热浪扭曲空气", img: IMG.palDesertorange },
  { name: "冰封凝结", desc: "冰霜从四角向中心凝结，冰晶蔓延，呵气成雾，极寒质感", img: IMG.palColdblue },
  { name: "霓虹故障", desc: "画面信号故障撕裂，RGB色差分离，扫描线闪烁，赛博故障美学", img: IMG.styleCyberpunk },
  { name: "花瓣飘落", desc: "漫天花瓣缓缓飘落，逆光透亮，浪漫唯美，浅景深", img: IMG.palPinkpurple },
  { name: "雨幕水珠", desc: "镜头前雨幕与水珠滑落，背景灯火虚化成光斑，氛围感拉满", img: IMG.palMoonblue },
  { name: "金粉闪烁", desc: "金色粉尘在光束中闪烁漂浮，奢华梦幻，体积光", img: IMG.palWarmgold },
  { name: "烟雾缭绕", desc: "烟雾在脚下与背景缭绕流动，轮廓光勾边，神秘悬疑", img: IMG.palDarkgreen },
  { name: "闪电劈落", desc: "闪电劈落照亮夜空，瞬间过曝后回归黑暗，雷声氛围", img: IMG.palDarkred },
  { name: "时空裂缝", desc: "空间撕开裂缝透出异世界光芒，边缘扭曲，科幻震撼", img: IMG.styleScifi },
  { name: "胶片烧蚀", desc: "老胶片烧蚀漏光，划痕颗粒，画面边缘焦黄卷曲，复古转场", img: IMG.styleFilmgrain },
];

export interface RoleItem { name: string; gender: string; age: string; culture: string; desc: string; lock: string; img: string }
export const ROLE_LIBRARY: RoleItem[] = [
  { name: "侠女", gender: "女", age: "青年", culture: "东方古风", desc: "23岁侠女，清冷出尘，黛绿薄纱外衫，长发半束，持剑", lock: "23岁侠女、黛绿薄纱外衫、长发半束、清冷出尘", img: IMG.styleWuxia },
  { name: "剑客", gender: "男", age: "青年", culture: "东方古风", desc: "28岁剑客，英气清俊，青灰劲装，腰间佩剑", lock: "28岁剑客、青灰宽袖劲装、腰间佩剑、英气清俊", img: IMG.styleXinzhongshi },
  { name: "都市白领", gender: "女", age: "青年", culture: "现代都市", desc: "30岁都市白领，利落短发，米色风衣，干练自信", lock: "30岁都市白领、利落短发、米色风衣、干练自信", img: IMG.styleJapanese },
  { name: "老匠人", gender: "男", age: "老年", culture: "东方市井", desc: "70岁老匠人，花白胡须，粗布围裙，眼神专注温和", lock: "70岁老匠人、花白胡须、粗布围裙、专注温和", img: IMG.styleDocumentary },
  { name: "西部牛仔", gender: "男", age: "中年", culture: "西部", desc: "45岁牛仔，宽檐帽，皮夹克，胡茬，目光锐利", lock: "45岁牛仔、宽檐帽、皮夹克、胡茬", img: IMG.styleWestern },
  { name: "港风女郎", gender: "女", age: "青年", culture: "港风复古", desc: "26岁港风女郎，大波浪长发，红唇，复古连衣裙", lock: "26岁港风女郎、大波浪长发、红唇、复古连衣裙", img: IMG.styleHongkong },
  { name: "赛博黑客", gender: "女", age: "青年", culture: "赛博朋克", desc: "24岁赛博黑客，粉色短发，机能外套，霓虹耳饰", lock: "24岁赛博黑客、粉色短发、机能外套、霓虹耳饰", img: IMG.styleCyberpunk },
  { name: "太空宇航员", gender: "男", age: "中年", culture: "科幻", desc: "38岁宇航员，白色舱外服，面罩反光，沉稳坚毅", lock: "38岁宇航员、白色舱外服、面罩反光", img: IMG.styleScifi },
  { name: "少年学生", gender: "男", age: "少年", culture: "日系青春", desc: "17岁少年，白衬衫，帆布包，笑容干净，夏日气息", lock: "17岁少年、白衬衫、帆布包、笑容干净", img: IMG.styleAnime },
  { name: "奶奶", gender: "女", age: "老年", culture: "东方市井", desc: "75岁奶奶，银发盘髻，碎花外套，慈祥温暖", lock: "75岁奶奶、银发盘髻、碎花外套、慈祥温暖", img: IMG.palMorandi },
  { name: "黑帮大佬", gender: "男", age: "中年", culture: "黑色电影", desc: "50岁大佬，深色西装，雪茄，阴影遮半脸，压迫感", lock: "50岁大佬、深色西装、雪茄、阴影半脸", img: IMG.styleNoir },
  { name: "油画贵妇", gender: "女", age: "中年", culture: "西方古典", desc: "40岁贵妇，古典长裙，珍珠项链，油画光影", lock: "40岁贵妇、古典长裙、珍珠项链、油画光影", img: IMG.styleOil },
];
export const ROLE_GENDERS = ["全部", "女", "男"];
export const ROLE_AGES = ["全部", "少年", "青年", "中年", "老年"];
export const ROLE_CULTURES = ["全部", ...Array.from(new Set(ROLE_LIBRARY.map((r) => r.culture)))];

export type FeatureKind = "local" | "downstream-image" | "downstream-video" | "downstream-text" | "preset" | "panel";
export interface FeatureItem {
  name: string; group: string; desc: string; kind: FeatureKind;
  /** 适用的选中节点类型；空=全部 */
  types?: string[]; instruction?: string; preset?: string; action?: string;
}
const IMG_T = ["image", "character", "scene", "item", "style"];
const VID_T = ["video"];
const MEDIA_T = [...IMG_T, "video"];
export const FEATURE_GROUPS = ["基础处理", "AI生成", "风格画面", "视频处理", "音频处理", "其他"];
export const ALL_FEATURES: FeatureItem[] = [
  // 基础处理
  { name: "复制节点", group: "基础处理", desc: "复制选中节点为副本", kind: "local", action: "duplicate" },
  { name: "重命名", group: "基础处理", desc: "修改节点标题", kind: "local", action: "rename" },
  { name: "锁定/解锁位置", group: "基础处理", desc: "锁定后不可拖动", kind: "local", action: "lock" },
  { name: "下载成品", group: "基础处理", desc: "下载节点图片/视频成品", kind: "local", action: "download", types: MEDIA_T },
  { name: "复制提示词", group: "基础处理", desc: "复制节点提示词到剪贴板", kind: "local", action: "copyPrompt" },
  { name: "保存到资产库", group: "基础处理", desc: "把节点存为可复用资产", kind: "local", action: "saveAsset" },
  { name: "替换素材", group: "基础处理", desc: "上传图片替换节点卡面", kind: "local", action: "replace", types: MEDIA_T },
  { name: "删除节点", group: "基础处理", desc: "删除选中节点与连线", kind: "local", action: "delete" },
  // AI生成
  { name: "Muse辅助创作", group: "AI生成", desc: "Muse生成/重写本节点内容", kind: "local", action: "generate" },
  { name: "高清放大", group: "AI生成", desc: "生成高清版下游节点并回填", kind: "downstream-image", types: MEDIA_T, instruction: "高清放大：保持构图与主体不变，提升分辨率、材质纹理、光影层次与细节清晰度，画面质感拉满" },
  { name: "扩图", group: "AI生成", desc: "向外扩展画面生成下游节点", kind: "downstream-image", types: IMG_T, instruction: "扩图：保持主体与风格不变，向四周自然扩展场景，补全环境、光影与透视，边缘无痕衔接" },
  { name: "局部重绘", group: "AI生成", desc: "按要求重绘局部生成下游节点", kind: "downstream-image", types: MEDIA_T, instruction: "局部重绘：保持整体构图、角色与场景一致，只重绘需要修改的局部，融合自然无痕" },
  { name: "提示词反推", group: "AI生成", desc: "真看图反推：拆五官/皮肤/光影/构图，生成可复刻这张图的提示词节点", kind: "local", action: "reversePrompt", types: MEDIA_T },
  { name: "存入参考图库", group: "AI生成", desc: "把本节点图片存进导演台下面的分类参考图库，@分类库/@库图真喂图学习", kind: "local", action: "saveRefLib", types: MEDIA_T },
  { name: "续写", group: "AI生成", desc: "续写剧情/镜头生成下游节点", kind: "downstream-video", types: ["video", "script"], instruction: "续写：承接上一镜尾帧与剧情，续写下一段动作与情绪，保持角色场景光线连续" },
  { name: "多角度生成", group: "AI生成", desc: "换机位角度生成下游节点", kind: "downstream-image", types: MEDIA_T, instruction: "多角度：保持主体形象服装场景不变，换一个机位角度重新构图，光影方向保持一致" },
  { name: "宫格切分", group: "AI生成", desc: "切成九宫格分镜节点", kind: "local", action: "grid", types: IMG_T },
  // 风格画面
  { name: "风格", group: "风格画面", desc: "打开风格框选择影视风格", kind: "preset", preset: "风格" },
  { name: "配色", group: "风格画面", desc: "打开配色框（官方18项）", kind: "preset", preset: "配色" },
  { name: "构图", group: "风格画面", desc: "打开构图框（官方12项）", kind: "preset", preset: "构图" },
  { name: "相机", group: "风格画面", desc: "相机/镜头/焦距/光圈四列滚轮", kind: "preset", preset: "相机" },
  { name: "节奏", group: "风格画面", desc: "打开节奏框（官方8项）", kind: "preset", preset: "节奏", types: ["video", "edit", "script"] },
  { name: "运镜广场", group: "风格画面", desc: "23种运镜任选写入提示词", kind: "local", action: "movements", types: ["video", "image"] },
  { name: "人像质感", group: "风格画面", desc: "提升肤质与人像质感下游节点", kind: "downstream-image", types: MEDIA_T, instruction: "人像质感：真实肤质、毛孔与发丝细节、柔和面部光影，保留人物特征不磨皮过度，电影级人像" },
  { name: "九宫格打光", group: "风格画面", desc: "九种打光方案对比节点", kind: "downstream-image", types: MEDIA_T, instruction: "九宫格打光：同一主体九种布光方案（主光/侧光/逆光/顶光/伦勃朗光/蝴蝶光/环形光/轮廓光/环境光）宫格对比" },
  { name: "图层分离", group: "风格画面", desc: "前景/主体/背景分离节点", kind: "downstream-image", types: IMG_T, instruction: "图层分离：把画面拆为前景、主体、背景三层分别描述，标清每层元素与遮挡关系，便于后期合成" },
  { name: "720全景", group: "风格画面", desc: "生成720度全景下游节点", kind: "downstream-image", types: ["image", "scene"], instruction: "720全景：生成等距柱状投影全景图，左右无缝衔接，空间完整，适合VR查看" },
  { name: "抠图", group: "风格画面", desc: "抠出主体生成下游节点", kind: "downstream-image", types: MEDIA_T, instruction: "抠图：只保留主体，边缘干净，发丝级抠图，纯色/透明背景，主体完整无残缺" },
  { name: "擦除", group: "风格画面", desc: "擦除杂物生成下游节点", kind: "downstream-image", types: MEDIA_T, instruction: "擦除：移除画面中的杂物/文字/水印/路人，背景自然补全，光影纹理无痕" },
  // 视频处理
  { name: "去字幕", group: "视频处理", desc: "加入无字幕要求并重生成", kind: "local", action: "noSubtitle", types: ["video", "image"] },
  { name: "片段重拍", group: "视频处理", desc: "只重做本片段", kind: "local", action: "retake", types: VID_T },
  { name: "深度动作捕捉", group: "视频处理", desc: "提取动作生成下游视频", kind: "downstream-video", types: VID_T, instruction: "深度动作捕捉：精确复刻参考动作的起势、过程、落点、重心与衣物动态，动作连贯真实" },
  { name: "分离提取", group: "视频处理", desc: "分离主体/背景生成下游", kind: "downstream-video", types: VID_T, instruction: "分离提取：把主体从背景中分离提取，边缘干净，背景自然补全，运动轨迹不变" },
  { name: "主体替换", group: "视频处理", desc: "替换主体生成下游视频", kind: "downstream-video", types: VID_T, instruction: "主体替换：保持场景、机位、动作与光影不变，把主体替换为参考角色，形象与参考严格一致" },
  { name: "动作捕捉", group: "视频处理", desc: "动作迁移生成下游视频", kind: "downstream-video", types: VID_T, instruction: "动作捕捉：把参考动作迁移到本节点角色身上，骨骼运动自然，表情与口型同步" },
  { name: "片段截图", group: "视频处理", desc: "截取当前帧为图片节点", kind: "local", action: "screenshot", types: VID_T },
  { name: "首尾帧生成", group: "视频处理", desc: "生成首尾帧衔接下游", kind: "downstream-video", types: VID_T, instruction: "首尾帧：严格以首帧开始、尾帧结束，中间运动自然过渡，角色场景连续" },
  // 音频处理
  { name: "配音生成", group: "音频处理", desc: "生成配音稿下游节点", kind: "downstream-text", instruction: "配音生成：逐句台词/旁白，标注说话人、情绪、语速、停顿与重音，可直接配音" },
  { name: "音乐生成", group: "音频处理", desc: "生成配乐方案下游节点", kind: "downstream-text", instruction: "音乐生成：背景音乐方案，风格、乐器、进出点、高潮抬升与结尾收束，与画面节奏同步" },
  { name: "音效生成", group: "音频处理", desc: "生成音效方案下游节点", kind: "downstream-text", instruction: "音效生成：逐个动作的拟音与环境音方案，标注出现时机、强弱与空间感" },
  { name: "人声分离", group: "音频处理", desc: "分离人声与伴奏方案", kind: "downstream-text", types: ["audio", "video"], instruction: "人声分离：分离人声与背景音乐/环境音，保留人声清晰度，标注混音建议" },
  { name: "降噪", group: "音频处理", desc: "音频降噪处理方案", kind: "downstream-text", types: ["audio", "video"], instruction: "降噪：去除底噪、风噪与电流声，保留人声质感与环境氛围，响度统一" },
  { name: "字幕生成", group: "音频处理", desc: "生成逐条字幕下游节点", kind: "downstream-text", instruction: "字幕生成：逐条字幕带估算时间码，每条字数适合阅读，关键词强调，避开平台安全区" },
  // 其他
  { name: "节点历史", group: "其他", desc: "查看本节点生成历史", kind: "local", action: "history" },
  { name: "标注", group: "其他", desc: "给节点加标注说明", kind: "local", action: "annotate" },
  { name: "收藏节点", group: "其他", desc: "收藏/取消收藏本节点", kind: "local", action: "fav" },
  { name: "评级", group: "其他", desc: "给节点打星评级", kind: "local", action: "rate" },
  { name: "标签", group: "其他", desc: "给节点加标签", kind: "local", action: "tags" },
  { name: "导出提示词包", group: "其他", desc: "导出本节点提示词文本", kind: "local", action: "exportPrompt" },
  { name: "进入导演台", group: "其他", desc: "在导演台调场景与角色", kind: "local", action: "director" },
  { name: "进入剪辑器", group: "其他", desc: "在剪辑器排时间线", kind: "local", action: "editor" },
];

export const SHORTCUT_GROUPS: { group: string; items: [string, string][] }[] = [
  { group: "画布", items: [["空格（按住）+拖", "平移画布"], ["滚轮", "以光标为中心缩放"], ["双击空白", "切换框选 / 拖动平移"], ["V / B / H", "选择 / 框选 / 手型平移"], ["右键空白", "画布菜单"], ["右键节点", "节点菜单"], ["拖节点端口", "连线到目标节点"], ["左键拖空白", "框选多个节点"], ["Shift+点击", "加选/减选"]] },
  { group: "工具", items: [["V", "选择工具"], ["H", "手型工具（抓手平移）"], ["B", "框选工具"], ["N", "添加节点"], ["G", "网格吸附开关"], ["L", "隐藏/显示连线"], ["M", "小地图开关"]] },
  { group: "视图", items: [["+ / -", "放大 / 缩小"], ["0", "适应全图"], ["1", "缩放 100%"], ["F", "全屏预览选中节点"], ["Esc", "关闭弹窗 / 取消选择"]] },
  { group: "编辑", items: [["Ctrl/⌘+Z", "撤销"], ["Ctrl/⌘+Y 或 ⇧+Z", "重做"], ["Ctrl/⌘+D", "复制选中节点"], ["Ctrl/⌘+A", "全选节点"], ["Ctrl/⌘+C / V", "复制 / 粘贴节点"], ["Delete / Backspace", "删除所选节点或连线"], ["Ctrl/⌘+S", "保存版本快照"], ["?", "快捷键弹窗"]] },
];

export const TUTORIALS: { title: string; body: string }[] = [
  { title: "一句话生成节点链", body: "点右下「创作 Agent」，输入一句话想法，选类型与分镜数，点发送。Muse生成剧本→角色→场景→风格→分镜图→视频→配音→字幕→剪辑→导出完整节点链，全部在画布里。" },
  { title: "节点真生成", body: "点选视频/图片节点，下方生成面板写提示词，选风格/配色/构图/节奏/相机，点「Muse生成」。节点内排队→生成中→成品回填卡面，可播放、可放大、可下载。生成前按钮上方标预估消耗。" },
  { title: "@引用参考图", body: "提示词里输入 @ 弹出菜单：已引用列出已连线节点，下面素材引用分图片/视频/音频/文本/资产五类，点选插入 @节点名并自动连线成参考图。删除 @标签同步移除参考。" },
  { title: "相机与运镜", body: "生成面板点「相机」：相机/镜头/焦距/光圈四列滚轮全选项，调任何参数预览画面立刻变（焦距裁切、光圈虚化、机身镜头色彩质感），确认一次写入。视频节点点「运镜」打开运镜广场，23种运镜任选。" },
  { title: "全部功能与工具条", body: "左侧「全部功能」六组功能按选中节点类型启禁用，点任意一项真执行或建下游节点由Muse生成回填。选中图片/视频节点上方工具条有高清、多角度、宫格切分、去字幕、片段重拍等。" },
  { title: "导演台与剪辑器", body: "左侧添加「导演台/剪辑器」节点或直接进导演台/剪辑器视图：导演台分场景/角色页签调镜头，剪辑器排时间线片段、裁剪、转场、字幕、音频，最后导出成片清单。" },
];

export const ADD_NODE_MENU: { key: string; label: string; type: string; desc: string }[] = [
  { key: "text", label: "文本", type: "script", desc: "想法 / 文案 / 大纲" },
  { key: "script", label: "脚本", type: "script", desc: "剧本 / 分镜脚本" },
  { key: "image", label: "图片", type: "image", desc: "分镜图 / 定妆图" },
  { key: "video", label: "视频", type: "video", desc: "视频镜头生成" },
  { key: "director", label: "导演台", type: "director", desc: "场景 / 角色调度" },
  { key: "editor", label: "剪辑器", type: "edit", desc: "时间线剪辑" },
  { key: "audio", label: "音频", type: "audio", desc: "配音 / 音乐 / 音效" },
  { key: "character", label: "角色资产", type: "character", desc: "三视图 / 锁定词" },
  { key: "scene", label: "场景资产", type: "scene", desc: "场景概念图" },
  { key: "item", label: "物品资产", type: "item", desc: "道具设定" },
  { key: "style", label: "风格", type: "style", desc: "视觉风格设定" },
  { key: "subtitle", label: "字幕", type: "subtitle", desc: "逐条字幕文案" },
  { key: "export", label: "导出", type: "export", desc: "交付清单" },
];

export const REF_MODES = ["全能参考", "首帧参考", "首尾帧参考", "风格参考", "角色参考"];
export const MULTI_ANGLE_PRESETS = [
  { name: "自定义", orbit: 30, pitch: -15, shotIdx: 2, roll: 0, fisheye: false },
  { name: "鱼眼视角", orbit: 0, pitch: 0, shotIdx: 3, roll: 0, fisheye: true },
  { name: "倾斜视角", orbit: 25, pitch: 10, shotIdx: 2, roll: -12, fisheye: false },
  { name: "正面俯拍", orbit: 0, pitch: 45, shotIdx: 2, roll: 0, fisheye: false },
  { name: "正面仰拍", orbit: 0, pitch: -45, shotIdx: 2, roll: 0, fisheye: false },
  { name: "全景俯拍", orbit: 0, pitch: 75, shotIdx: 4, roll: 0, fisheye: false },
  { name: "背面视角", orbit: 180, pitch: 0, shotIdx: 2, roll: 0, fisheye: false },
];
