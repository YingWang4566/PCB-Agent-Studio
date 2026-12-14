"use client";

import { useEffect, useState } from "react";
import { assetPath } from "./pic-design-data";

type Arms = [number, number];
type Box = [[number, number], [number, number]];
type Route = {
  id: string; span: number; shift: number; gap: number; delta: number; xor: number;
  lengths: Arms; connected: boolean; radius: number|null; drc: number;
  paths: number[][][]; markers: {width: Box[]; space: Box[]};
};

const colors = ["#bdf455","#66cfff","#ffb16c","#ceacff"];
const phase = (um: number, nm: number) => 2*Math.PI*um*2.4*1000/nm;
const power = ([upper, lower]: Arms, nm: number) => (1+Math.cos(phase(upper-lower,nm)))/2;

export function Transfer({ lengths }: { lengths: Arms[] }) {
  const [nm,setNm]=useState(1550);
  const waves=Array.from({length:401},(_,i)=>1500+i/4);
  const csv=["nm,"+lengths.map((_,i)=>"CH"+(i+1)).join(","),
    ...waves.map(w=>[w,...lengths.map(pair=>power(pair,w))].join(","))].join("\n");
  return <section className="transfer">
    <h3>理想干涉响应 · 归一化功率</h3>
    <svg viewBox="0 0 610 260" role="img" aria-label="1500 到 1600 纳米理想干涉功率">
      {[0,.25,.5,.75,1].map(v=><g key={v}><path d={"M45 "+(225-200*v)+"h540"} stroke="#31453f"/><text x={4} y={230-200*v}>{v}</text></g>)}
      {[1500,1525,1550,1575,1600].map(w=><text key={w} x={45+5.4*(w-1500)} y={250} textAnchor="middle">{w}</text>)}
      {lengths.map((pair,i)=><polyline key={i} fill="none" strokeWidth="2.5" stroke={colors[i]} points={waves.map((w,j)=>[45+j*1.35,225-200*power(pair,w)].join(",")).join(" ")}/>)}
      <path d={"M"+(45+5.4*(nm-1500))+" 25v200"} stroke="white" strokeDasharray="4 4"/>
    </svg>
    <label>波长 {nm.toFixed(2)} nm <input aria-label="光谱波长" type="range" min="1500" max="1600" step=".25" value={nm} onChange={e=>setNm(+e.target.value)}/></label>
    {lengths.map(([u,l],i)=><div key={i} style={{color:colors[i]}}>CH{i+1}　ΔL {(u-l).toFixed(3)} μm　P {power([u,l],nm).toFixed(4)}</div>)}
    <p>由设计中心线长度计算。假设无损、等分束、恒定有效折射率 2.4，忽略色散、弯曲损耗与串扰。未做电磁仿真或实测校准。</p>
    <a download="ideal-amzi.csv" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(csv)}>下载 401 点光谱 CSV ↓</a>
  </section>;
}

function Diagram({base,row,detail}:{base:Route;row:Route;detail:boolean}) {
  const path = (r:Route)=>r.paths.map(p=>"M"+p.map(([x,y])=>x+","+-y).join("L")+"Z").join("");
  return <svg className="route-map" viewBox={detail?"100 -24 14 4":"-6 -45 272 64"} role="img" aria-label={detail?"左侧过渡弯局部叠图":"完整监测线与干涉器"}>
    <path d={path(base)} fill="#ff798c"/>
    <path d={path(row)} fill="#65dce5" opacity=".85"/>
    {[...row.markers.width,...row.markers.space].map(([[x,y],[u,v]],i)=>
      <rect key={i} x={x} y={-v} width={u-x} height={v-y} fill="none" stroke="#ffc568" strokeWidth={detail?.035:.7}/>)}
    {!detail&&<rect x="100" y="-24" width="14" height="4" fill="none" stroke="#bdf455" strokeWidth=".6"/>}
  </svg>;
}

function Search({rows}:{rows:Route[]}) {
  const [limit,setLimit]=useState(30);
  const [margin,setMargin]=useState(50);
  const [selected,setSelected]=useState("");
  const base=rows[0];
  function reasons(r:Route) {
    return [r.drc>0&&"几何违规",!r.connected&&"网络异常",r.gap<200+margin&&"间距余量不足",
      r.radius!==null&&r.radius<10&&"弯曲半径不足",Math.abs(phase(r.delta,1550))*1000>limit&&"相位超限"].filter(Boolean).join(" · ");
  }
  const candidates=rows.slice(1);
  const valid=candidates.filter(r=>!reasons(r)).sort((a,b)=>a.xor-b.xor);
  const best=valid[0];
  const row=candidates.find(r=>r.id===selected)??best??candidates[0];
  const url=(r:Route,ext:string)=>assetPath("/pic/routes/"+r.id+"."+ext);
  return <>
    <div className="route-controls">
      <label>额外间距余量 <b>{margin} nm</b><input type="range" min="0" max="450" step="10" value={margin} onChange={e=>{setMargin(+e.target.value);setSelected("");}}/></label>
      <label>相位变化上限 <b>{limit} mrad</b><input type="range" min="0" max="400" step="5" value={limit} onChange={e=>{setLimit(+e.target.value);setSelected("");}}/></label>
      <button disabled={!best} onClick={()=>setSelected("")}>{best?"定位最小改动方案":"无可行解 · 保留原版"}</button>
    </div>
    <div className="route-grid">
      <div className="route-plots">
        <h3>全局光路　<span>监测线 / AMZI · 绿色框为下方视野</span></h3>
        <Diagram base={base} row={row} detail={false}/>
        <h3>过渡弯入口　<span>14 × 4 μm · 等比例</span></h3>
        <Diagram base={base} row={row} detail/>
        <div className="route-key"><span style={{color:"#ff798c"}}>■ 原始轮廓</span><span style={{color:"#65dce5"}}>■ 候选叠层</span><span style={{color:"#ffc568"}}>□ 当前违规框</span></div>
      </div>
      <div className="route-stats">
        <small>OFFSET {row.shift} nm　/　SPAN {row.span} μm</small>
        <h3 aria-live="polite" className={reasons(row)?"warn":""}>{reasons(row)|| (best===row?"可行 · 最小差分面积":"可行 · 备选")}</h3>
        {[
          ["最小网间距",base.gap+" → "+row.gap+" nm"],
          ["线宽 + 间距标记",base.drc+" → "+row.drc],
          ["探针网络分区",row.connected?"一致":"异常"],
          ["过渡弯设计 Rmin",row.radius?.toFixed(2)+" μm"],
          ["掩膜异或面积",row.xor.toFixed(3)+" μm²"],
          ["上臂长度变化",(1000*row.delta).toFixed(2)+" nm"],
          ["Δφ @ 1550 nm",(1000*phase(row.delta,1550)).toFixed(2)+" mrad"],
          ["理想输出功率",power(base.lengths,1550).toFixed(4)+" → "+power(row.lengths,1550).toFixed(4)]
        ].map(([label,value])=><div key={label}>{label}<b>{value}</b></div>)}
        <nav><a href={url(base,"gds")} download>原版 GDS</a><a href={url(row,"gds")} download>候选 GDS</a><a href={url(row,"json")} download>检查 JSON</a></nav>
      </div>
    </div>
    <h3>候选矩阵 · {valid.length} / {candidates.length} 可行　<span>逐项点击复核，按几何异或面积最小推荐</span></h3>
    <div className="route-matrix">{candidates.map(r=><button key={r.id} aria-pressed={r===row} data-ok={!reasons(r)} onClick={()=>setSelected(r.id)}>
      {r.shift} nm / {r.span} μm<small>{reasons(r).split(" · ")[0]||(r===best?"推荐":"可行")}</small>
    </button>)}</div>
    <p>上臂内移量 / 单侧余弦过渡长度。滑块在离线 GDS 候选中实时筛选。KLayout 检查 WG 1/0 线宽 ≥ 400 nm、间距 ≥ 200 nm 和探针连通分区。过渡弯解析半径 ≥ 10 μm。相位仅按中心线长度与 n_eff = 2.4 估算，未计邻线耦合。测试规则不代表工艺签核。</p>
  </>;
}

export function RouteLab() {
  const [rows,setRows]=useState<Route[]>([]);
  const [error,setError]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    fetch(assetPath("/pic/routes/index.json"),{signal:c.signal}).then(r=>{
      if(!r.ok)throw Error();return r.json();
    }).then(d=>{
      if(!Array.isArray(d)||d.length<2||!d.every(r=>r?.paths?.length&&r.markers?.space&&r.markers?.width&&r.lengths?.length===2))throw Error();
      setRows(d);
    }).catch(()=>{if(!c.signal.aborted)setError(true);});
    return ()=>c.abort();
  },[]);
  return <section id="route-lab" className="route-lab">
    <small>ROUTING / 01　·　AMZI + MONITOR</small><h2>波导修复实验</h2>
    <p>监测线靠近干涉器上臂，最小间距仅 100 nm。保持端口和监测线不动，调整上臂绕行，同时限制相位漂移。</p>
    {error?<p role="alert">候选记录加载失败，请刷新重试。</p>:rows.length?<Search rows={rows}/>:<p>加载 GDS 检查记录…</p>}
  </section>;
}
