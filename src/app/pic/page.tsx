import type { Metadata } from "next";
import { PicWorkbench } from "@/components/demo/pic-workbench";
import "./pic.css";
import "./engineering.css";
import "./lab.css";

export const metadata: Metadata = {
  title: "光子芯片设计与布线验证",
  description: "参数化光子器件与波导修复实验，真实 GDS 案例、分层预览与可下载设计产物。",
};

export default function PicPage() {
  return <PicWorkbench />;
}
