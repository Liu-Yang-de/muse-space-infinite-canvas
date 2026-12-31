import { PRESET_IMG as IMG } from "./presetAssets";

/* 生成面板预设（风格/配色/构图/节奏/相机）：每项都有Muse生成的真实电影感预览图，
   点选确定后一次写入提示词与节点参数，生成面板一屏完成，不繁琐。 */
export interface PresetItem {
  name: string;
  desc: string;
  bg: string;
  guide?: string;
  img?: string;
  colors?: string[];
  bars?: number[];
  pace?: string;
}

export const GEN_PRESETS: Record<string, PresetItem[]> = {
  "风格": [
    { name: "新中式美学风", desc: "新中式美学，东方留白，青绿山水，现代建筑与自然相融，雾气氤氲，克制高级", bg: "linear-gradient(140deg,#2e5044,#173028 60%,#0b1813)", img: IMG.styleXinzhongshi },
    { name: "古风武侠", desc: "古风武侠电影实拍，衣袂翻飞，竹林晨光，35mm胶片质感，浅景深", bg: "linear-gradient(140deg,#274435,#12211a 60%,#0b130f)", img: IMG.styleWuxia },
    { name: "黑色电影", desc: "黑色电影，黑白高反差，百叶窗光影，烟雾悬疑，硬光切割", bg: "linear-gradient(140deg,#4a4a4a,#1c1c1c 60%,#0a0a0a)", img: IMG.styleNoir },
    { name: "赛博朋克", desc: "赛博朋克，霓虹雨夜，粉青对撞，湿润街道反光，未来都市", bg: "linear-gradient(140deg,#3b1d4d,#14102b 55%,#0a0f22)", img: IMG.styleCyberpunk },
    { name: "日系清新", desc: "日系清新，明亮通透，柔和日光，低对比，空气感", bg: "linear-gradient(140deg,#7d94a6,#3d4c58 60%,#222b33)", img: IMG.styleJapanese },
    { name: "纪录片", desc: "纪录片质感，自然光，真实肤质，现场感，不摆拍", bg: "linear-gradient(140deg,#5c5344,#2b261e 60%,#171410)", img: IMG.styleDocumentary },
    { name: "港风复古", desc: "港风复古，霓虹招牌，钨丝暖光与青色阴影，胶片颗粒，市井烟火", bg: "linear-gradient(140deg,#5c2c2c,#2c1616 60%,#140b0b)", img: IMG.styleHongkong },
    { name: "西部片", desc: "西部片，荒漠峡谷，黄金时刻，尘土飞扬，宽银幕史诗感", bg: "linear-gradient(140deg,#8a5a34,#4a2f18 60%,#241608)", img: IMG.styleWestern },
    { name: "科幻太空", desc: "科幻太空，深邃星空，金属舱体，冷蓝光，宏大尺度", bg: "linear-gradient(140deg,#1c2c4a,#101a2e 60%,#080e1a)", img: IMG.styleScifi },
    { name: "动漫", desc: "动漫风格，手绘线条，明快色彩，积云蓝天，青春感", bg: "linear-gradient(140deg,#3a6a9c,#1e3a58 60%,#0f1e30)", img: IMG.styleAnime },
    { name: "油画", desc: "油画质感，厚涂笔触，古典光影，颜料肌理", bg: "linear-gradient(140deg,#4a3a2c,#26201a 60%,#14100c)", img: IMG.styleOil },
    { name: "胶片纪实", desc: "胶片纪实，16mm颗粒，褪色色彩，暗角，街头真实感", bg: "linear-gradient(140deg,#5c5040,#2e2820 60%,#171410)", img: IMG.styleFilmgrain },
  ],
  "配色": [
    { name: "暗黑绿色调", desc: "暗黑绿色调，墨绿阴影，翡翠高光，压抑神秘", bg: "linear-gradient(120deg,#04150d,#14532d 55%,#22c55e)", img: IMG.palDarkgreen, colors: ["#04150d", "#0a2e1c", "#14532d", "#22c55e", "#86efac"] },
    { name: "清冷蓝色调", desc: "清冷蓝色调，冰蓝高光，冷峻克制", bg: "linear-gradient(120deg,#04121f,#155e75 55%,#22d3ee)", img: IMG.palColdblue, colors: ["#04121f", "#0b2a3f", "#155e75", "#22d3ee", "#a5f3fc"] },
    { name: "月光蓝色调", desc: "月光蓝色调，深海蓝夜，银月反光，静谧辽远", bg: "linear-gradient(120deg,#020617,#1d4ed8 55%,#60a5fa)", img: IMG.palMoonblue, colors: ["#020617", "#0a1f44", "#1d4ed8", "#60a5fa", "#dbeafe"] },
    { name: "暖阳金色调", desc: "暖阳金色调，夕阳熔金，麦田暖意", bg: "linear-gradient(120deg,#451a03,#d97706 55%,#f59e0b)", img: IMG.palWarmgold, colors: ["#451a03", "#92400e", "#d97706", "#f59e0b", "#fde68a"] },
    { name: "荒漠燃橙色调", desc: "荒漠燃橙色调，燃橙天幕，沙丘剪影，燥热史诗", bg: "linear-gradient(120deg,#431407,#ea580c 55%,#fb923c)", img: IMG.palDesertorange, colors: ["#431407", "#9a3412", "#ea580c", "#fb923c", "#fed7aa"] },
    { name: "暗红夜幕色调", desc: "暗红夜幕色调，血红灯火，夜幕压城", bg: "linear-gradient(120deg,#1a0505,#991b1b 55%,#dc2626)", img: IMG.palDarkred, colors: ["#1a0505", "#450a0a", "#991b1b", "#dc2626", "#fca5a5"] },
    { name: "粉紫暮色色调", desc: "粉紫暮色色调，暮色粉紫，浪漫暧昧", bg: "linear-gradient(120deg,#2e1065,#c026d3 55%,#f472b6)", img: IMG.palPinkpurple, colors: ["#2e1065", "#6d28d9", "#c026d3", "#f472b6", "#fbcfe8"] },
    { name: "暖沙褐色色调", desc: "暖沙褐色色调，沙岩暖褐，干燥苍茫", bg: "linear-gradient(120deg,#3f2d20,#b08968 55%,#d6b48c)", img: IMG.palSandbrown, colors: ["#3f2d20", "#78543a", "#b08968", "#d6b48c", "#ede0d4"] },
    { name: "黑白光影色调", desc: "黑白光影色调，纯粹明暗，影子叙事", bg: "linear-gradient(120deg,#000000,#525252 55%,#f5f5f5)", img: IMG.palBw, colors: ["#000000", "#262626", "#525252", "#a3a3a3", "#f5f5f5"] },
    { name: "红金迷醉色调", desc: "红金迷醉色调，红裙金光，纸醉金迷", bg: "linear-gradient(120deg,#2a0a0a,#b91c1c 55%,#fbbf24)", img: IMG.palRedgold, colors: ["#2a0a0a", "#7f1d1d", "#b91c1c", "#d97706", "#fbbf24"] },
    { name: "复古红绿色调", desc: "复古红绿色调，老餐馆红绿撞色，年代胶片感", bg: "linear-gradient(120deg,#1c2a24,#7f1d1d 55%,#b45309)", img: IMG.palRetro, colors: ["#1c2a24", "#14532d", "#7f1d1d", "#b45309", "#e7d8b7"] },
    { name: "朦胧霓虹色调", desc: "朦胧霓虹色调，青粉霓虹，梦境虚焦", bg: "linear-gradient(120deg,#0f172a,#0d9488 55%,#db2777)", img: IMG.palNeonhaze, colors: ["#0f172a", "#134e4a", "#0d9488", "#db2777", "#f9a8d4"] },
    { name: "青橙电影调", desc: "青橙电影调色，冷暖对照，好莱坞大片感", bg: "linear-gradient(120deg,#0f2e33,#2a9d8f 50%,#e76f51)", img: IMG.palTealorange, colors: ["#0f2e33", "#14606b", "#2a9d8f", "#e76f51", "#f4a261"] },
    { name: "莫兰迪灰调", desc: "莫兰迪灰调，低饱和灰粉，柔和统一", bg: "linear-gradient(120deg,#4a515c,#8b93a0 55%,#e8e0d8)", img: IMG.palMorandi, colors: ["#4a515c", "#6d7684", "#8b93a0", "#c4b8b0", "#e8e0d8"] },
    { name: "水墨青绿调", desc: "水墨青绿，东方留白，烟雨朦胧", bg: "linear-gradient(120deg,#1e3a34,#5f8a72 55%,#a8c3b0)", img: IMG.palInkwash, colors: ["#1e3a34", "#33503f", "#5f8a72", "#a8c3b0", "#e6efe4"] },
    { name: "深海青蓝调", desc: "深海青蓝，幽蓝水光，静谧神秘", bg: "linear-gradient(120deg,#02141c,#0e4d64 55%,#2dd4bf)", img: IMG.styleScifi, colors: ["#02141c", "#07303f", "#0e4d64", "#2dd4bf", "#ccfbf1"] },
    { name: "樱粉奶油调", desc: "樱粉奶油，柔粉高光，甜美通透", bg: "linear-gradient(120deg,#3d1a24,#e88ca0 55%,#fde8ec)", img: IMG.styleJapanese, colors: ["#3d1a24", "#9c4a5e", "#e88ca0", "#f6c3cf", "#fde8ec"] },
    { name: "黑金奢华调", desc: "黑金奢华，深黑底色，鎏金高光，高级克制", bg: "linear-gradient(120deg,#0a0a08,#8a6a1f 55%,#e8c476)", img: IMG.palWarmgold, colors: ["#0a0a08", "#2e2410", "#8a6a1f", "#e8c476", "#f7ead0"] },
  ],
  "构图": [
    { name: "三分法构图", desc: "主体落在三分线交点，画面平衡有呼吸感", bg: "linear-gradient(140deg,#8a6a3a,#4a3820 60%,#241a0f)", guide: "thirds", img: IMG.compThirds },
    { name: "中心对称构图", desc: "中轴对称，庄重稳定，主体居中", bg: "linear-gradient(140deg,#5a6a72,#2e3a40 60%,#161e22)", guide: "symmetry", img: IMG.compSymmetry },
    { name: "对角线构图", desc: "对角线引导视线，动势强烈", bg: "linear-gradient(140deg,#2c3844,#141c24 60%,#0a0f14)", guide: "diagonal", img: IMG.compDiagonal },
    { name: "十字形构图", desc: "横竖十字分割，主体在交叉点", bg: "linear-gradient(140deg,#7a5c34,#42301c 60%,#211710)", guide: "cross", img: IMG.compCross },
    { name: "L 形构图", desc: "L形留白，主体压在转角", bg: "linear-gradient(140deg,#4c4630,#262216 60%,#12100a)", guide: "lshape", img: IMG.compLshape },
    { name: "S 形构图", desc: "S形曲线引导，纵深延展", bg: "linear-gradient(140deg,#44586a,#22303e 60%,#101820)", guide: "sshape", img: IMG.compSshape },
    { name: "圆形构图", desc: "圆形框住主体，聚焦凝聚", bg: "linear-gradient(140deg,#2e5044,#173028 60%,#0b1813)", guide: "circle", img: IMG.compCircle },
    { name: "金字塔构图", desc: "三角稳定结构，主体在顶点", bg: "linear-gradient(140deg,#96682c,#543a18 60%,#2a1d0c)", guide: "pyramid", img: IMG.compPyramid },
    { name: "放射线构图", desc: "放射线汇聚中心，纵深冲击", bg: "linear-gradient(140deg,#5c5244,#2e2a22 60%,#161410)", guide: "radial", img: IMG.compRadial },
    { name: "黄金螺旋构图", desc: "黄金螺旋引导视线至焦点", bg: "linear-gradient(140deg,#b06a28,#6b3e16 60%,#38200c)", guide: "spiral", img: IMG.compSpiral },
    { name: "框架构图构图", desc: "前景框架框住主体，层次分明", bg: "linear-gradient(140deg,#3c3c40,#1e1e22 60%,#101012)", guide: "frame", img: IMG.compFrame },
    { name: "水平线构图构图", desc: "水平线分割天地，辽远宁静", bg: "linear-gradient(180deg,#2c3a5c 0%,#5c4a6b 55%,#141c2c 56%,#0c1220 100%)", guide: "horizon", img: IMG.compHorizon },
  ],
  "节奏": [
    { name: "慢镜抒情", desc: "慢动作抒情，情绪绵长，衣袂与光影缓缓流动", bg: "linear-gradient(140deg,#4a3a52,#241c2c 60%,#130f18)", guide: "wave-slow", img: IMG.rhythmSlow, bars: [3, 3, 4, 3, 4], pace: "每镜4–6秒 · 慢动作" },
    { name: "快剪打斗", desc: "快速剪辑，打斗凌厉，招招卡点", bg: "linear-gradient(140deg,#6b2c22,#381612 60%,#1d0b08)", guide: "wave-fast", img: IMG.rhythmFast, bars: [1, 1, 2, 1, 1, 2, 1], pace: "每镜0.5–1秒 · 凌厉卡点" },
    { name: "一镜到底", desc: "一镜到底，长镜头调度不切断", bg: "linear-gradient(140deg,#2c4a4a,#162828 60%,#0b1515)", guide: "wave-line", img: IMG.rhythmOnetake, bars: [10], pace: "一镜10–15秒不断" },
    { name: "卡点剪辑", desc: "音乐卡点转场，鼓点一切，节奏鲜明", bg: "linear-gradient(140deg,#5c4426,#2e2214 60%,#171008)", guide: "wave-beat", img: IMG.rhythmBeat, bars: [2, 2, 2, 2, 2], pace: "跟鼓点切 · 每镜约1秒" },
    { name: "先静后动", desc: "先静后动，张力递进，静默后爆发", bg: "linear-gradient(140deg,#3a4452,#1e242e 60%,#10141a)", guide: "wave-rise", img: IMG.rhythmCalmstorm, bars: [5, 4, 2, 1, 1], pace: "静4秒 → 爆发快剪" },
    { name: "呼吸感停顿", desc: "留白停顿，呼吸感强，情绪有落点", bg: "linear-gradient(140deg,#44524a,#222c26 60%,#111713)", guide: "wave-slow", img: IMG.rhythmBreath, bars: [4, 1, 4, 1, 4], pace: "留白停顿 · 情绪呼吸" },
    { name: "蒙太奇跳切", desc: "蒙太奇跳切，压缩时间，信息密度高", bg: "linear-gradient(140deg,#3c3a52,#201e30 60%,#12101a)", guide: "wave-fast", img: IMG.rhythmMontage, bars: [1, 2, 1, 2, 1, 2], pace: "跳切压缩时间" },
    { name: "长镜头调度", desc: "长镜头调度，人物走位与空间关系一次讲清", bg: "linear-gradient(140deg,#54432c,#2c2216 60%,#171008)", guide: "wave-line", img: IMG.rhythmLongtake, bars: [8, 8], pace: "长镜调度 · 人物走位" },
  ],
  "相机": [
    { name: "Sony Venice", desc: "Sony Venice 电影机，干净通透，肤色柔和", bg: "linear-gradient(140deg,#3c4a5c,#1e2834 60%,#10161e)", img: IMG.cameraPreview },
    { name: "ARRI Alexa", desc: "ARRI Alexa，柔和高光滚降，电影宽容度", bg: "linear-gradient(140deg,#54432c,#2c2216 60%,#171008)", img: IMG.cameraPreview },
    { name: "RED Komodo", desc: "RED Komodo，锐利高解析，色彩浓烈", bg: "linear-gradient(140deg,#5c2c2c,#2c1616 60%,#140b0b)", img: IMG.cameraPreview },
  ],
};

/* ================= 相机设置（照截图：相机/镜头/焦距/光圈四组椭圆选择器） ================= */
export interface CameraBody { name: string; desc: string; filter: string; grain: number; wb: string }
export interface LensOpt { name: string; desc: string; filter: string; vignette: number; anamorphic?: boolean }

export const CAMERA_BODIES: CameraBody[] = [
  { name: "Auto", desc: "Auto 自动相机，Muse按画面自动匹配电影机质感", filter: "saturate(1.04) contrast(1.04)", grain: 0.06, wb: "5600K" },
  { name: "ARRI Alexa 35", desc: "ARRI Alexa 35，柔和高光滚降，17档宽容度，肤色自然", filter: "saturate(0.96) contrast(0.98) brightness(1.03)", grain: 0.08, wb: "5600K" },
  { name: "ARRI Alexa Mini LF", desc: "ARRI Alexa Mini LF，大画幅浅景深，空间感强", filter: "saturate(0.98) contrast(1.0) brightness(1.02)", grain: 0.07, wb: "5600K" },
  { name: "RED V-Raptor", desc: "RED V-Raptor，8K锐利高解析，色彩浓烈", filter: "saturate(1.18) contrast(1.1)", grain: 0.04, wb: "5600K" },
  { name: "RED Komodo", desc: "RED Komodo，锐利通透，全局快门，运动画面干净", filter: "saturate(1.14) contrast(1.08)", grain: 0.05, wb: "5600K" },
  { name: "Sony Venice 2", desc: "Sony Venice 2，干净通透，肤色柔和，暗部纯净", filter: "saturate(1.05) contrast(1.03)", grain: 0.05, wb: "5600K" },
  { name: "Sony FX6", desc: "Sony FX6，轻便纪实，低照度干净，自然肤色", filter: "saturate(1.02) contrast(1.02) brightness(1.02)", grain: 0.09, wb: "5200K" },
  { name: "Canon C500 Mark II", desc: "Canon C500 Mark II，佳能肤色红润，暖调人像", filter: "sepia(0.16) saturate(1.1) contrast(1.02)", grain: 0.06, wb: "5200K" },
  { name: "Blackmagic URSA 12K", desc: "Blackmagic URSA 12K，胶片式色彩科学，细节丰富", filter: "sepia(0.08) saturate(1.06) contrast(1.06)", grain: 0.1, wb: "5600K" },
  { name: "Panasonic VariCam LT", desc: "Panasonic VariCam LT，青绿阴影，纪实电影感", filter: "hue-rotate(-6deg) saturate(1.02) contrast(1.05)", grain: 0.07, wb: "5600K" },
  { name: "35mm 胶片机", desc: "35mm胶片，颗粒明显，褪色暖调，经典电影质感", filter: "sepia(0.28) saturate(0.88) contrast(1.06) brightness(0.98)", grain: 0.22, wb: "3200K" },
];

export const LENSES: LensOpt[] = [
  { name: "Auto", desc: "Auto 自动镜头，Muse按景别自动匹配镜头性格", filter: "contrast(1.03)", vignette: 0.16 },
  { name: "Cooke S7/i", desc: "Cooke S7/i，奶油般柔焦，肤色温润，Cooke Look", filter: "brightness(1.04) contrast(0.96) saturate(1.04)", vignette: 0.2 },
  { name: "Zeiss Supreme Prime", desc: "Zeiss Supreme Prime，锐利通透，边缘干净，现代感", filter: "contrast(1.05)", vignette: 0.12 },
  { name: "Angenieux Optimo", desc: "Angenieux Optimo 变焦，柔和电影感，焦段灵活", filter: "brightness(1.02) contrast(0.98) saturate(1.03)", vignette: 0.18 },
  { name: "Leica Summilux-C", desc: "Leica Summilux-C，微反差强，暗部通透，徕卡味", filter: "contrast(1.12) saturate(0.98)", vignette: 0.26 },
  { name: "Canon Sumire Prime", desc: "Canon Sumire Prime，柔光晕染，梦幻高光，人像友好", filter: "brightness(1.05) contrast(0.94) saturate(1.05)", vignette: 0.22 },
  { name: "Sigma Cine", desc: "Sigma Cine，高解析锐利，性价比电影镜头质感", filter: "contrast(1.07) saturate(1.04)", vignette: 0.14 },
  { name: "ARRI Signature Prime", desc: "ARRI Signature Prime，柔和肤色，优雅虚化，大画幅", filter: "brightness(1.03) contrast(0.97) saturate(1.02)", vignette: 0.18 },
  { name: "Panavision Primo", desc: "Panavision Primo，经典好莱坞质感，暖润通透", filter: "sepia(0.1) brightness(1.03) contrast(1.0)", vignette: 0.24 },
  { name: "Hawk V-Lite", desc: "Hawk V-Lite 变形宽银幕，椭圆光斑，横向光晕", filter: "saturate(1.06) contrast(1.05)", vignette: 0.3, anamorphic: true },
  { name: "老镜头 Helios", desc: "老镜头 Helios，旋焦虚化，梦幻光斑，复古氛围", filter: "sepia(0.12) brightness(1.03) contrast(0.94)", vignette: 0.38 },
];

export const FOCALS = ["Auto", "14mm", "21mm", "28mm", "35mm", "50mm", "85mm", "125mm"];
/** 焦距→预览裁切缩放（14 超广角看得宽，125 长焦压缩拉近） */
export const FOCAL_SCALE: Record<string, number> = { Auto: 1.35, "14mm": 0.92, "21mm": 1.05, "28mm": 1.2, "35mm": 1.38, "50mm": 1.7, "85mm": 2.35, "125mm": 3.1 };
export const FOCAL_FEEL: Record<string, string> = {
  Auto: "自动焦距", "14mm": "超广角 · 强透视张力", "21mm": "广角 · 空间纵深", "28mm": "广角人文 · 环境叙事",
  "35mm": "人文视角 · 自然透视", "50mm": "标准视角 · 接近人眼", "85mm": "人像长焦 · 空间压缩", "125mm": "长焦压缩 · 主体突出背景融化",
};

export const APERTURES = ["Auto", "f1.4", "f4", "f11"];
/** 光圈→背景虚化半径 px 与清晰区半径 % */
export const APERTURE_BLUR: Record<string, { blur: number; sharp: number; feel: string }> = {
  Auto: { blur: 3, sharp: 46, feel: "自动光圈" },
  "f1.4": { blur: 15, sharp: 30, feel: "大光圈 · 背景奶油虚化" },
  "f4": { blur: 4, sharp: 50, feel: "适中景深 · 主体与环境兼顾" },
  "f11": { blur: 0, sharp: 100, feel: "小光圈 · 全画面清晰" },
};

export interface CameraSelection { body: string; lens: string; focal: string; aperture: string }
