export const CASES = [
  {
    id: "ring", name: "单总线微环", code: "RING_10", tag: "Passive / Ring",
    prompt: "设计一个单总线微环，弯曲半径 10 μm、耦合间隙 0.2 μm，输出双端口 GDS 版图。",
    parameters: [["弯曲半径", "10 μm"], ["耦合间隙", "0.2 μm"], ["光端口", "2"]],
    notes: "本地圆形微环：中心线半径 10 μm，波导宽度 0.5 μm，耦合间隙 0.2 μm；输出 GDS 与预览几何一致。尚未验证 Q 值与消光比。",
    events: ["读取微环类型、半径与耦合间隙，标出器件范围。", "实例化弯曲波导，建立环形谐振器的主体几何。", "补齐直波导、总线与耦合段，形成完整光路。", "叠加 GDS 辅助层；检查图层与文件几何。", "显示完整微环版图，可查看各层并下载 GDS。"],
  },
  {
    id: "amzi", name: "非对称干涉器", code: "AMZI_BANK_1", tag: "AMZI / Monitor",
    prompt: "构建带独立监测波导的非对称干涉器，保持输入输出位置，检查上臂和监测线之间的间距。",
    parameters: [["结构", "2 × MMI"], ["上臂内移", "200 nm"], ["过渡长度", "20 μm"]],
    notes: "两端采用矩形 MMI 几何模型。此处为 200 nm 内移方案，修复实验可对比不同偏移。未标定分束比及邻线耦合。",
  },
  {
    id: "bank", name: "四通道干涉芯片", code: "AMZI_BANK_4", tag: "PIC / 4-channel test array",
    prompt: "在同一测试版图中放置四路独立 AMZI，端口节距 74 μm，改变下臂绕行高度，对比各通道相位响应并检查网络隔离。",
    parameters: [["输入 / 输出", "4 / 4"], ["通道节距", "74 μm"], ["波导宽度", "500 nm"]],
    notes: "四路独立测试结构，共八个矩形 MMI。未设计封装、耦合器和切割道。端口探针仅核对几何连通分区。",
  },
  {
    id: "filterbank", name: "八微环级联滤波电路", code: "SCISSOR_8_RING_FILTER", tag: "Circuit / Resonator array",
    prompt: "构建八微环级联滤波电路：共用 0.5 μm 宽总线，环半径从 8 μm 递增至 9.75 μm，耦合间隙 0.2 μm，生成层级化 GDS 并核对几何与图层。",
    parameters: [["拓扑", "SCISSOR / 8 rings"], ["半径范围", "8–9.75 μm"], ["总线宽度", "0.5 μm"]],
    notes: "本地参数化八微环级联结构。每个微环为独立层级单元，共用总线；GDS 已导出并读取核对。光谱性能尚未仿真。",
    events: ["解析环数、半径、间距和总线宽度。", "实例化八个独立微环单元。", "按总线方向展开器件及互连。", "生成总线并连接输入输出光路。", "展开实际图层和单元层级。", "核对几何边界、单元数量与 GDS 可读性。", "导出完整层级 GDS，保留设计参数。"],
  },
] as const;

export const STAGES = [
  { name: "设计参数", english: "Specification", detail: "核对参数与电路拓扑" },
  { name: "器件层级", english: "Hierarchy", detail: "查看光学器件单元" },
  { name: "完整光路", english: "Layout", detail: "显示完整波导及工艺图层" },
  { name: "KLayout 查看", english: "Native GDS", detail: "直接读取 GDS 的原生渲染图" },
] as const;

export type Geometry = {
  report?: { connected: boolean; componentCount: number; armLengths: [number,number][]; markers: { width: unknown[]; space: unknown[] }; gapNm: number|null };
  id: string; cell: string; bounds: [[number, number], [number, number]];
  layers: { id: string; polygons: number[][][]; construction: number[] }[];
  parts: { id: string; kind: string; cell: string; bounds: [[number, number], [number, number]] }[];
  unitMeters: number; polygonCount: number; bytes: number; sha256: string; provenance: string;
};

const LAYERS: Record<string, { color: string; name: string }> = {
  "1/0": { color: "#f07486", name: "WG · 硅波导" },
  "1/10": { color: "#8290aa", name: "辅助标记" },
  "3/0": { color: "#6e94da", name: "SLAB90" },
  "40/0": { color: "#d7bc5c", name: "VIAC" },
  "41/0": { color: "#b7cc69", name: "M1" },
  "43/0": { color: "#71b7ce", name: "VIA2" },
  "44/0": { color: "#b892d6", name: "VIA1" },
  "45/0": { color: "#db975d", name: "M2" },
  "49/0": { color: "#c0c5ce", name: "M3" },
};
export function layerStyle(id: string) { return LAYERS[id] ?? { color: "#a9b3c0", name: "Layer" }; }
export const assetPath = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
