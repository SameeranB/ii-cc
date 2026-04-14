import { useState, useEffect } from “react”;

// ── Design tokens ──────────────────────────────────────────────────────────
const C = {
    bg:     “#0c0f16”,
    panel:  “#10141e”,
    surf:   “#141925”,
    surf2:  “#1a2132”,
    bdr:    “#1e2840”,
    bdr2:   “#28364f”,
    txt:    “#c5d5ee”,
    muted:  “#45607f”,
    muted2: “#1c2a42”,
    accent: “#4493f8”,
    green:  “#3fb950”,
    amber:  “#d4a017”,
    red:    “#f85149”,
    canvas: “#090c13”,
};

// ── Primitive type registry ────────────────────────────────────────────────
const PT = {
    skill: { label:“Skill”, color:”#a78bfa”, icon:“◆” },
    cli: { label:“CLI”, color:”#22d3ee”, icon:”>”
},
    procedure: { label:“Procedure”, color:”#2dd4bf”, icon:“⚙” },
agent: { label:“Agent”, color:”#818cf8”, icon:“◉” },
mcp: { label:“MCP”, color:”#fb923c”, icon:“⬡” },
mode: { label:“Mode”, color:”#f472b6”, icon:“◈” },
hook: { label:“Hook”, color:”#fbbf24”, icon:“⇅” },
command: { label:“Command”, color:”#60a5fa”, icon:”/” },
agentmd: { label:“Agent.md”, color:”#34d399”, icon:“≡” },
trigger: { label:“Trigger”, color:”#5a7090”, icon:“▶” },
condition: { label:“Branch”, color:”#5a7090”, icon:“◇” },
end: { label:“End”, color:”#5a7090”, icon:“◼” },
};

// ── Canvas ─────────────────────────────────────────────────────────────────
const NW = 168, NH = 38, CW = 820, CH = 1310;

const NODES = [
    { id:“start”, type:“trigger”, x: 326, y: 24, label:“Feature Request” },
{ id:“n1”, type:“agentmd”, x: 326, y: 112, label:“project.md” },
{ id:“n2”, type:“procedure”, x: 326, y: 198, label:“context - builder.py” },
{ id:“n3”, type:“skill”, x: 326, y: 284, label:“Ticket Parser” },
{ id:“n4”, type:“condition”, x: 326, y: 370, label:“Spec exists ?” },
{ id:“n5a”, type:“command”, x: 60, y: 468, label:”/spec:create” },
{ id:“n5b”, type:“agent”, x: 592, y: 468, label:“Spec Writer” },
{ id:“n6”, type:“mcp”, x: 326, y: 566, label:“filesystem: write” },
{ id:“n7”, type:“mode”, x: 326, y: 652, label:“Switch → Code” },
{ id:“n8”, type:“hook”, x: 326, y: 738, label:“PreToolCall: Validate” },
{ id:“n9”, type:“agent”, x: 326, y: 824, label:“Implementer” },
{ id:“n10”, type:“hook”, x: 326, y: 910, label:“PostToolCall: Lint” },
{ id:“n11”, type:“condition”, x: 326, y: 996, label:“Lint passes ?” },
{ id:“n12b”, type:“cli”, x: 60, y: 1094, label:“git - commit” },
{ id:“n12a”, type:“agent”, x: 592, y: 1094, label:“Error Fixer” },
{ id:“end”, type:“end”, x: 326, y: 1192, label:“Complete” },
];

const EDGES = [
    { id:“e0”, from:“start”, to:“n1” },
{ id:“e1”, from:“n1”, to:“n2” },
{ id:“e2”, from:“n2”, to:“n3” },
{ id:“e3”, from:“n3”, to:“n4” },
{ id:“e4”, from:“n4”, to:“n5a”, label:“NO”, br:“no” },
{ id:“e5”, from:“n4”, to:“n5b”, label:“YES”, br:“yes” },
{ id:“e6”, from:“n5a”, to:“n6” },
{ id:“e7”, from:“n5b”, to:“n6” },
{ id:“e8”, from:“n6”, to:“n7” },
{ id:“e9”, from:“n7”, to:“n8” },
{ id:“e10”, from:“n8”, to:“n9” },
{ id:“e11”, from:“n9”, to:“n10” },
{ id:“e12”, from:“n10”, to:“n11” },
{ id:“e13”, from:“n11”, to:“n12b”, label:“PASS”, br:“yes” },
{ id:“e14”, from:“n11”, to:“n12a”, label:“FAIL”, br:“no” },
{ id:“e15”, from:“n12b”, to:“end” },
{ id:“e16”, from:“n12a”, to:“n9”, label:“retry”, loop: true },
];

const RUN_SEQ = [“n1”,“n2”,“n3”,“n4”,“n5a”,“n6”,“n7”,“n8”,“n9”,“n10”,“n11”,“n12b”,“end”];

// ── Data ───────────────────────────────────────────────────────────────────
const PRIMS = [
    { id:“sk1”, type:“skill”, name:“Ticket Parser”, desc:“Extract structured spec from Linear / Jira ticket text.Outputs a JSON spec object for downstream agents.”, used: 2 },
{ id:“sk2”, type:“skill”, name:“Code Reviewer”, desc:“Systematic review against project conventions and style patterns.Returns structured feedback.”, used: 1 },
{ id:“sk3”, type:“skill”, name:“Test Strategist”, desc:“Identifies untested code paths from implementation surface and generates test outlines.”, used: 1 },
{ id:“cli1”, type:“cli”, name:“git - commit”, desc:“Staged commit with AI - generated conventional commit message based on diff context.”, used: 2 },
{ id:“cli2”, type:“cli”, name:“pytest - runner”, desc:“Run pytest with coverage, outputs structured JSON report to stdout for downstream parsing.”, used: 2 },
{ id:“cli3”, type:“cli”, name:“ruff - lint”, desc:“Run ruff linter and auto - fix on only the changed files in the current working session.”, used: 1 },
{ id:“pr1”, type:“procedure”, name:“context - builder.py”, desc:“uv script: builds minimal context bundle from project file tree.Prunes to fit token budget.”, used: 2 },
{ id:“pr2”, type:“procedure”, name:“diff - analyzer.py”, desc:“uv script: parses git diff and extracts semantic change summary as structured JSON.”, used: 1 },
{ id:“pr3”, type:“procedure”, name:“token - estimator.py”, desc:“uv script: estimates token cost before Claude call.Gates execution if over threshold.”, used: 3 },
{ id:“ag1”, type:“agent”, name:“Spec Writer”, desc:“Converts ticket into a detailed technical specification.Operates in Architect mode.Writes to.specs /.”, used: 1 },
{ id:“ag2”, type:“agent”, name:“Implementer”, desc:“Core coding agent, constrained to impl - agent.md conventions.Full file write access in Code mode.”, used: 2 },
{ id:“ag3”, type:“agent”, name:“Error Fixer”, desc:“Targeted fix agent for lint / type / test errors.Max 2 retry iterations before surfacing to user.”, used: 2 },
{ id:“mcp1”, type:“mcp”, name:“filesystem”, desc:“Read / write project files with path validation.Sandboxed to allowed directories only.”, used: 2 },
{ id:“mcp2”, type:“mcp”, name:“linear - mcp”, desc:“Query and update Linear issues, projects, cycles.Used for ticket read and status update.”, used: 2 },
{ id:“mcp3”, type:“mcp”, name:“github - mcp”, desc:“PR creation, branch management, review comment posting.Scoped to pulls: write, contents: read.”, used: 1 },
{ id:“md1”, type:“mode”, name:“Architect”, desc:“High - level design and planning mode.File writes are blocked.Used for spec generation phase.”, used: 1 },
{ id:“md2”, type:“mode”, name:“Code”, desc:“Full implementation mode.All write tools enabled.Persona: experienced senior engineer.”, used: 2 },
{ id:“md3”, type:“mode”, name:“Review”, desc:“Read - only analysis mode.Generates structured feedback documents.Blocks all write / bash tools.”, used: 1 },
{ id:“hk1”, type:“hook”, name:“PreToolCall: Validate”, desc:“PreToolCall hook: blocks writes to any path outside the declared allowed directory list.”, used: 2 },
{ id:“hk2”, type:“hook”, name:“PostToolCall: Lint”, desc:“PostToolCall hook: auto - runs ruff + mypy after every file write.Captures exit code and output.”, used: 1 },
{ id:“hk3”, type:“hook”, name:“PostToolCall: Log”, desc:“PostToolCall hook: appends structured JSON entry to run journal on every tool call.”, used: 3 },
{ id:“cmd1”, type:“command”, name:”/spec:create”,          desc:“Slash command: generates spec document from current ticket context. Args: [ticket-id].”,                                    used:1 },
{ id:“cmd2”, type:“command”, name:”/review:pr”,            desc:“Slash command: runs full PR review protocol on current branch diff. Flags: [–strict].”,                                    used:1 },
{ id:“cmd3”, type:“command”, name:”/test:generate”,        desc:“Slash command: generates test suite for staged changes. Flags: [–coverage]. Output: tests/generated /.”, used: 1 },
{ id:“amd1”, type:“agentmd”, name:“project.md”, desc:“Root CLAUDE.md: stack, file structure, conventions, architecture decisions, do -not - touch zones.”, used: 3 },
{ id:“amd2”, type:“agentmd”, name:“spec - agent.md”, desc:“Spec Writer persona: defines output format, quality bar, required sections, and worked examples.”, used: 1 },
{ id:“amd3”, type:“agentmd”, name:“impl - agent.md”, desc:“Implementer constraints: code style rules, forbidden patterns, naming conventions, error handling policy.”, used: 2 },
];

const WORKFLOWS = [
    { id:“wf1”, name:“Feature Scaffold”, nodes: 16, runs: 47, tok:“24.1k”, ok: 94, status:“active”, ago:“12m” },
{ id:“wf2”, name:“PR Review”, nodes: 9, runs: 23, tok:“11.3k”, ok: 100, status:“idle”, ago:“2h” },
{ id:“wf3”, name:“Test Generation”, nodes: 12, runs: 8, tok:“18.7k”, ok: 88, status:“idle”, ago:“1d” },
{ id:“wf4”, name:“Bug Triage”, nodes: 7, runs: 31, tok:“7.2k”, ok: 97, status:“idle”, ago:“4h” },
{ id:“wf5”, name:“CI Gate”, nodes: 6, runs: 104, tok:“5.8k”, ok: 91, status:“active”, ago:“34m” },
];

const RUNS = [
    { id:“r1”, wf:“Feature Scaffold”, trigger:“AE - 247: karma leaderboard”, status:“success”, dur:“4m 12s”, tok:“22.1k”, cost:”$0.18”, ago:“12m” },
{ id:“r2”, wf:“CI Gate”, trigger:“push: feat / karma - calc”, status:“success”, dur:“1m 03s”, tok:“5.2k”, cost:”$0.04”, ago:“34m” },
{ id:“r3”, wf:“Feature Scaffold”, trigger:“AE - 243: subreddit unlock UI”, status:“running”, dur:“2m 41s”, tok:“18.4k”, cost:”…”, ago:“now” },
{ id:“r4”, wf:“PR Review”, trigger:“PR #84: auth refactor”, status:“success”, dur:“2m 55s”, tok:“12.1k”, cost:”$0.10”, ago:“2h” },
{ id:“r5”, wf:“Bug Triage”, trigger:“AE - 251: karma sync race”, status:“failed”, dur:“1m 22s”, tok:“6.8k”, cost:”$0.06”, ago:“4h” },
{ id:“r6”, wf:“Test Generation”, trigger:“feat / booking - flow”, status:“success”, dur:“5m 31s”, tok:“19.2k”, cost:”$0.16”, ago:“1d” },
];

// ── Edge helpers ───────────────────────────────────────────────────────────
function ePath(e) {
    const fn = NODES.find(n => n.id === e.from), tn = NODES.find(n => n.id === e.to);
    if (!fn || !tn) return “”;
    if (e.loop) {
        const fy = fn.y + NH / 2, fx = fn.x + NW;
        const ty = tn.y + NH / 2, tx = tn.x + NW;
        return `M ${fx} ${fy} C ${fx + 80} ${fy} ${tx + 80} ${ty} ${tx} ${ty}`;
    }
    const fx = fn.x + NW / 2, fy = fn.y + NH;
    const tx = tn.x + NW / 2, ty = tn.y;
    const my = (fy + ty) / 2;
    return `M ${fx} ${fy} C ${fx} ${my} ${tx} ${my} ${tx} ${ty}`;
}

function eMid(e) {
    const fn = NODES.find(n => n.id === e.from), tn = NODES.find(n => n.id === e.to);
    if (!fn || !tn) return { x: 0, y: 0 };
    if (e.loop) return { x: fn.x + NW + 52, y: (fn.y + tn.y) / 2 + NH / 2 };
    return { x: (fn.x + tn.x) / 2 + NW / 2, y: (fn.y + NH + tn.y) / 2 };
}

function eSt(e, step) {
    if (step < 0) return “idle”;
    const fi = RUN_SEQ.indexOf(e.from), ti = RUN_SEQ.indexOf(e.to);
    const eff = fi >= 0 ? fi : ti >= 0 ? ti - 1 : -1;
    if (eff < 0) return “idle”;
    if (eff < step - 1) return “done”;
    if (eff === step - 1) return “active”;
    return “pending”;
}

// ── CSS ────────────────────────────────────────────────────────────────────
const CSS = `@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap'); *{box-sizing:border-box;margin:0;padding:0} body{background:#0c0f16} ::-webkit-scrollbar{width:3px;height:3px} ::-webkit-scrollbar-track{background:transparent} ::-webkit-scrollbar-thumb{background:#1e2840;border-radius:2px} ::-webkit-scrollbar-thumb:hover{background:#28364f} @keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}} @keyframes flow{from{stroke-dashoffset:16}to{stroke-dashoffset:0}} @keyframes runGlow{0%,100%{box-shadow:0 0 0 1px rgba(212,160,23,.5)}50%{box-shadow:0 0 0 3px rgba(212,160,23,.4),0 0 14px rgba(212,160,23,.15)}} @keyframes slideR{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:translateX(0)}} @keyframes fadeUp{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}} .act:hover{background:rgba(255,255,255,.06)!important;color:#c5d5ee!important} .node:hover{border-color:#28364f!important;background:#141925!important} .node.sel{background:#141925!important} .prow:hover{background:#141925!important} .wrow:hover{background:#141925!important}`;

// ── App ────────────────────────────────────────────────────────────────────
export default function App() {
    const [view, setView] = useState(“composer”);
    const [selNode, setSelNode] = useState(null);
    const [selPrim, setSelPrim] = useState(null);
    const [primType, setPrimType] = useState(“all”);
    const [running, setRunning] = useState(false);
    const [step, setStep] = useState(-1);
    const [selWf, setSelWf] = useState(“wf1”);

    useEffect(() => {
        if (!running) return;
        if (step >= RUN_SEQ.length) { setTimeout(() => { setRunning(false); setStep(-1); }, 800); return; }
        const t = setTimeout(() => setStep(s => s + 1), step === 0 ? 250 : 950);
        return () => clearTimeout(t);
    }, [running, step]);

    const startRun = () => { setStep(0); setRunning(true); setSelNode(null); };

    return (
        <div style={{ display:“flex”, height:“100vh”, background: C.bg, fontFamily:”‘IBM Plex Sans’, sans- serif”, color:C.txt, overflow:“ hidden” }}>
            <style>{CSS}</style>

```
  {/* ── Activity bar ── */}
  <ActivityBar view={view} setView={setView} />

  {/* ── Sidebar ── */}
  <Sidebar view={view} selWf={selWf} setSelWf={setSelWf} primType={primType} setPrimType={setPrimType} running={running} step={step} />

  {/* ── Main ── */}
  <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", minWidth:0 }}>
    {/* Toolbar */}
    <Toolbar view={view} running={running} step={step} startRun={startRun} selNode={selNode} />

    {/* Content */}
    <div style={{ flex:1, overflow:"hidden", display:"flex" }}>
      {view === "composer" && (
        <Canvas selNode={selNode} setSelNode={setSelNode} running={running} step={step} />
      )}
      {view === "primitives" && (
        <PrimitivesView primType={primType} selPrim={selPrim} setSelPrim={setSelPrim} />
      )}
      {view === "workflows" && <WorkflowsView />}
      {view === "runs"      && <RunsView />}
    </div>

    {/* Status bar */}
    <StatusBar running={running} step={step} />
  </div>
</div>
```

);
}

// ── Activity Bar ───────────────────────────────────────────────────────────
function ActivityBar({ view, setView }) {
    const items = [
        { id:“composer”, icon:“⬡”, tip:“Composer” },
{ id:“primitives”, icon:“◧”, tip:“Primitives” },
{ id:“workflows”, icon:“≋”, tip:“Workflows” },
{ id:“runs”, icon:“⊙”, tip:“Runs” },
];
return (
    <div style={{ width: 44, background: C.panel, borderRight: `1px solid ${C.bdr}`, display:“flex”, flexDirection:“column”, alignItems:“center”, paddingTop: 8, flexShrink: 0 }}>
        {/* Logo */}
        <div style={{ width: 28, height: 28, borderRadius: 6, background:“rgba(68,147,248,.15)”, border:`1px solid rgba(68,147,248,.25)`, display:“flex”, alignItems:“center”, justifyContent:“center”, marginBottom:14 }}>
        <span style={{ fontFamily:”‘IBM Plex Mono’,monospace”, fontSize:9, fontWeight:500, color:C.accent, letterSpacing:”-0.5px” }}>CC</span>
</div >

    ```
  {items.map(it => (
    <button key={it.id} className="act" title={it.tip} onClick={() => setView(it.id)}
      style={{ width:32, height:32, borderRadius:6, border:"none", background:view===it.id?"rgba(68,147,248,.12)":"transparent",
        color:view===it.id?C.accent:C.muted, fontSize:15, cursor:"pointer", marginBottom:2, transition:"all .12s",
        display:"flex", alignItems:"center", justifyContent:"center",
        borderLeft:view===it.id?`2px solid ${ C.accent } `:"2px solid transparent" }}>
      {it.icon}
    </button>
  ))}

  <div style={{ flex:1 }} />
  <button className="act" title="Settings" style={{ width:32, height:32, borderRadius:6, border:"none", background:"transparent", color:C.muted, fontSize:14, cursor:"pointer", marginBottom:8, display:"flex", alignItems:"center", justifyContent:"center" }}>
    ⚙
  </button>
</div>
```

);
}

// ── Sidebar ────────────────────────────────────────────────────────────────
function Sidebar({ view, selWf, setSelWf, primType, setPrimType, running, step }) {
    return (
        <div style={{ width: 196, background: C.panel, borderRight: `1px solid ${C.bdr}`, display:“flex”, flexDirection:“column”, flexShrink: 0, overflow:“hidden” }}>
            {view === “composer”   && <ComposerSidebar selWf={selWf} setSelWf={setSelWf} running={running} step={step} />}
            {view === “primitives” && <PrimsSidebar primType={primType} setPrimType={setPrimType} />}
            {view === “workflows”  && <WfSidebar />}
            {view === “runs”       && <RunsSidebar />}
        </div>
    );
}

function ComposerSidebar({ selWf, setSelWf, running, step }) {
    const wf = WORKFLOWS.find(w => w.id === selWf);
    return (
        <div style={{ display:“flex”, flexDirection:“column”, height:“100%”, overflow:“hidden” }}>
            <div style={{ padding:“12px 12px 8px”, borderBottom:`1px solid ${C.bdr}` }}>
            <div style={{ fontSize: 10, color: C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.08em”, marginBottom:8 }}>WORKFLOWS</div>
{
        WORKFLOWS.map(w => (
<div key={w.id} onClick={() => setSelWf(w.id)} className=“wrow”
style={{ display:“flex”, alignItems:“center”, gap:7, padding:“5px 6px”, borderRadius:5, cursor:“pointer”,
background:w.id===selWf?“rgba(68,147,248,.08)”:“transparent”,
borderLeft:w.id===selWf?`2px solid ${C.accent}`:“2px solid transparent”,
marginBottom:1, transition:“background .1s” }}>
<span style={{ fontSize:7, color:w.status===“active”?C.green:C.muted, animation:running&&w.id===selWf?“pulse 1s ease infinite”:“none” }}>●</span>
<span style={{ fontSize:11, fontWeight:w.id===selWf?500:400, flex:1, overflow:“hidden”, textOverflow:“ellipsis”, whiteSpace:“nowrap”,
color:w.id===selWf?C.txt:C.muted }}>{w.name}</span>
<span style={{ fontSize:9, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.muted }}>{w.nodes}</span>
</div >
))
    }
</div >

        ```
  {wf && (
    <div style={{ padding:"12px", flex:1, overflowY:"auto" }}>
      <div style={{ fontSize:10, color:C.muted, fontFamily:"'IBM Plex Mono',monospace", letterSpacing:"0.08em", marginBottom:10 }}>STATS</div>
      {[
        ["Runs", wf.runs],
        ["Avg tokens", wf.tok],
        ["Success", wf.ok + "%"],
        ["Last run", wf.ago + " ago"],
        ["Nodes", wf.nodes],
      ].map(([k,v]) => (
        <div key={k} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:7 }}>
          <span style={{ fontSize:10, color:C.muted }}>{k}</span>
          <span style={{ fontSize:10, fontFamily:"'IBM Plex Mono',monospace", color:k==="Success"?C.green:C.txt }}>{v}</span>
        </div>
      ))}

      {running && (
        <div style={{ marginTop:12, padding:"8px", background:"rgba(212,160,23,.07)", border:`1px solid rgba(212, 160, 23, .2)`, borderRadius:6 }}>
          <div style={{ fontSize:9, color:C.amber, fontFamily:"'IBM Plex Mono',monospace", marginBottom:4 }}>RUNNING</div>
          <div style={{ fontSize:10, color:C.muted }}>Step {Math.min(step+1, RUN_SEQ.length)} / {RUN_SEQ.length}</div>
          <div style={{ marginTop:6, height:2, background:C.bdr, borderRadius:1 }}>
            <div style={{ height:"100%", width:`${ (Math.min(step + 1, RUN_SEQ.length) / RUN_SEQ.length) * 100 }% `, background:C.amber, borderRadius:1, transition:"width .3s" }} />
          </div>
        </div>
      )}
    </div>
  )}
</div>
```

);
}

function PrimsSidebar({ primType, setPrimType }) {
    const groups = {
“Context”: [“agentmd”],
“Intelligence”: [“agent”,“mode”,“skill”],
“Execution”: [“cli”,“procedure”],
“Tools”: [“mcp”],
“Control”: [“hook”,“command”],
};
return (
<div style={{ padding:“12px 8px”, overflowY:“auto” }}>
<div style={{ fontSize:10, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.08em”, marginBottom:10, paddingLeft:4 }}>PRIMITIVES</div>
<div onClick={() => setPrimType(“all”)} className=“wrow”
style={{ display:“flex”, alignItems:“center”, justifyContent:“space-between”, padding:“5px 8px”, borderRadius: 5, cursor:“pointer”, marginBottom: 6,
    background: primType ===“all”?“rgba(68, 147, 248, .08)”:“transparent”,
borderLeft: primType ===“all”?`2px solid ${C.accent}`:“2px solid transparent” }}>
<span style={{ fontSize:11, color:primType===“all”?C.txt:C.muted, fontWeight:primType===“all”?500:400 }}>All</span>
<span style={{ fontSize:9, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.muted }}>{PRIMS.length}</span>
</div >
{
    Object.entries(groups).map(([grp, types]) => (
        <div key={grp} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 9, color: C.muted2, fontFamily:”‘IBM Plex Mono’,monospace”, padding:“0 8px 4px”, letterSpacing:“0.06em” }}>{grp.toUpperCase()}</div>
{
            types.map(t => {
                const cnt = PRIMS.filter(p => p.type === t).length;
                const active = primType === t;
                return (
<div key={t} onClick={() => setPrimType(t)} className=“wrow”
style={{ display:“flex”, alignItems:“center”, gap:7, padding:“5px 8px”, borderRadius:5, cursor:“pointer”, marginBottom:1,
background:active?“rgba(68,147,248,.06)”:“transparent”,
borderLeft:active?`2px solid ${PT[t].color}`:“2px solid transparent” }}>
<span style={{ fontSize:11, color:PT[t].color, width:14, textAlign:“center”, fontFamily:”‘IBM Plex Mono’,monospace” }}>{PT[t].icon}</span>
<span style={{ fontSize:11, flex:1, color:active?C.txt:C.muted, fontWeight:active?500:400 }}>{PT[t].label}</span>
<span style={{ fontSize:9, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.muted }}>{cnt}</span>
</div >
);
        })
}
</div >
))}
</div >
);
}

function WfSidebar() {
    return (
        <div style={{ padding:“12px 8px” }}>
            <div style={{ fontSize: 10, color: C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.08em”, marginBottom:10, paddingLeft:4 }}>WORKFLOWS</div>
{
        [“active”,“idle”].map(st => (
            <div key={st} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 9, color: C.muted2, fontFamily:”‘IBM Plex Mono’,monospace”, padding:“0 8px 4px” }}>{st.toUpperCase()}</div>
{
                WORKFLOWS.filter(w => w.status === st).map(w => (
                    <div key={w.id} className=“ wrow” style={{ padding:“5px 8px”, borderRadius: 5, cursor:“pointer”, marginBottom: 1 }}>
                        <div style={{ fontSize: 11, color: C.txt, marginBottom: 1 }}>{w.name}</div>
                        <div style={{ fontSize: 9, color: C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>{w.runs} runs · {w.tok}</div>
</div >
))
    }
</div >
))
}
</div >
);
}

function RunsSidebar() {
    const total = RUNS.length;
    const ok = RUNS.filter(r => r.status ===“success”).length;
    return (
        <div style={{ padding:“12px” }}>
            <div style={{ fontSize: 10, color: C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.08em”, marginBottom:12 }}>SUMMARY</div>
{
        [[“Total runs”, total], [“Successful”, ok], [“Failed”, RUNS.filter(r => r.status ===“failed”).length], [“Success rate”, Math.round(ok / total * 100) +”%”]].map(([k, v]) => (
            <div key={k} style={{ display:“flex”, justifyContent:“space- between”, marginBottom:8 }
}>
<span style={{ fontSize:10, color:C.muted }}>{k}</span>
<span style={{ fontSize:10, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.txt }}>{v}</span>
</div >
))}
</div >
);
}

// ── Toolbar ────────────────────────────────────────────────────────────────
function Toolbar({ view, running, step, startRun, selNode }) {
    const titles = { composer:“Feature Scaffold”, primitives:“Primitives Library”, workflows:“Workflows”, runs:“Run History” };
    return (
        <div style={{ height: 40, background: C.panel, borderBottom: `1px solid ${C.bdr}`, display:“flex”, alignItems:“center”, padding:“0 14px”, gap: 8, flexShrink: 0 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: C.txt }}>{titles[view]}</span>
            {view ===“composer” && <span style={{ fontSize: 10, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.muted, background:C.surf, border:`1px solid ${C.bdr}`, borderRadius:4, padding:“1px 6px” }}>v7</span>}
<div style={{ flex: 1 }} />

```
  {view==="composer" && !running && (
    <div style={{ display:"flex", gap:4 }}>
      {[["+ Node",null],["⎇ Branch",null],["✓ Verify",null]].map(([lb]) => (
        <button key={lb} style={{ padding:"3px 10px", background:"transparent", border:`1px solid ${ C.bdr } `, borderRadius:5, color:C.muted, fontSize:11, cursor:"pointer", fontFamily:"'IBM Plex Sans',sans-serif" }}>{lb}</button>
      ))}
      <div style={{ width:1, background:C.bdr, margin:"4px 4px" }} />
      <button onClick={startRun} style={{ padding:"3px 12px", background:"rgba(63,185,80,.1)", border:`1px solid rgba(63, 185, 80, .3)`, borderRadius:5, color:C.green, fontSize:11, fontWeight:500, cursor:"pointer" }}>▶ Run</button>
    </div>
  )}
  {view==="composer" && running && (
    <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:11, color:C.amber }}>
      <span style={{ animation:"pulse 1s ease infinite" }}>●</span>
      <span style={{ fontFamily:"'IBM Plex Mono',monospace" }}>Running step {Math.min(step+1,RUN_SEQ.length)}/{RUN_SEQ.length}</span>
    </div>
  )}
  {view==="primitives" && (
    <button style={{ padding:"3px 12px", background:"rgba(68,147,248,.1)", border:`1px solid rgba(68, 147, 248, .3)`, borderRadius:5, color:C.accent, fontSize:11, fontWeight:500, cursor:"pointer" }}>+ New</button>
  )}
</div>
```

);
}

// ── Canvas ─────────────────────────────────────────────────────────────────
function Canvas({ selNode, setSelNode, running, step }) {
    const done = new Set(RUN_SEQ.slice(0, Math.max(0, step)));
    const activeId = step >= 0 && step < RUN_SEQ.length ? RUN_SEQ[step] : null;

    return (
        <div style={{ flex: 1, display:“flex”, overflow:“hidden” }}>
            {/* Scrollable canvas */}
            <div style={{ flex: 1, overflow:“auto”, background:C.canvas }}>
            <div style={{ position:“relative”, width:CW, height:CH, minWidth:CW, minHeight:CH }}>

            ```
            {/* SVG: grid + edges */}
            <svg style={{ position: "absolute", inset: 0, width: CW, height: CH, pointerEvents: "none" }} overflow="visible">
                <defs>
                    <pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse">
                        <circle cx=".5" cy=".5" r=".5" fill="#131c30" />
                    </pattern>
                    <marker id="ma" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill="#1e2840" /></marker>
                    <marker id="md" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill={C.green} /></marker>
                    <marker id="mr" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill={C.amber} /></marker>
                </defs>
                <rect width="100%" height="100%" fill="url(#g)" />

                {EDGES.map(e => {
                    const st = eSt(e, step);
                    const col = st === "active" ? C.amber : st === "done" ? C.green : "#1e2840";
                    const mk = st === "active" ? "url(#mr)" : st === "done" ? "url(#md)" : "url(#ma)";
                    const mid = eMid(e);
                    return (
                        <g key={e.id}>
                            <path d={ePath(e)} fill="none" stroke={col} strokeWidth={st === "active" ? 1.5 : 1}
                                strokeDasharray={st === "active" ? "10 5" : undefined}
                                style={st === "active" ? { animation: "flow .6s linear infinite" } : {}}
                                markerEnd={mk} opacity={st === "pending" ? .2 : st === "idle" ? .4 : 1} />
                            {e.label && (
                                <g>
                                    <rect x={mid.x - 14} y={mid.y - 8} width={28} height={14} rx={3}
                                        fill={C.canvas} stroke={e.br === "yes" ? C.green : e.br === "no" ? C.red : C.bdr} strokeWidth={0.5} />
                                    <text x={mid.x} y={mid.y + 1} textAnchor="middle" dominantBaseline="middle"
                                        fontSize="8" fill={e.br === "yes" ? C.green : e.br === "no" ? C.red : C.muted}
                                        fontFamily="'IBM Plex Mono',monospace" fontWeight="500">{e.label}</text>
                                </g>
                            )}
                        </g>
                    );
                })}
            </svg>

            {/* Nodes */}
            {NODES.map(node => {
                const t = PT[node.type];
                const isDone = done.has(node.id);
                const isRun = activeId === node.id;
                const isSel = selNode?.id === node.id;
                const isPill = node.type === "trigger" || node.type === "end";

                return (
                    <div key={node.id} className={`node${isSel ? " sel" : ""}`}
                        onClick={() => setSelNode(isSel ? null : node)}
                        style={{
                            position: "absolute", left: node.x, top: node.y, width: NW, height: isPill ? 32 : NH,
                            background: C.surf,
                            border: `1px solid ${isSel ? t.color : C.bdr}`,
                            borderLeft: `2px solid ${isPill ? C.bdr : t.color}`,
                            borderRadius: isPill ? 16 : 6,
                            display: "flex", alignItems: "center", padding: "0 10px 0 9px",
                            cursor: "pointer", transition: "all .12s ease",
                            animation: isRun ? "runGlow 1.2s ease infinite" : "none",
                            opacity: running && !isDone && !isRun ? 0.4 : 1,
                            userSelect: "none",
                        }}>
                        {/* Type icon */}
                        <span style={{
                            fontSize: isPill ? 10 : 11, color: isDone ? C.green : isRun ? C.amber : isPill ? C.muted : t.color,
                            fontFamily: "'IBM Plex Mono',monospace", width: 16, flexShrink: 0, textAlign: "center"
                        }}>
                            {isDone ? "✓" : isRun ? "…" : t.icon}
                        </span>
                        {/* Name */}
                        <span style={{
                            flex: 1, fontSize: 11, fontWeight: isSel ? 500 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                            color: isDone ? C.green : isRun ? C.amber : isPill ? C.muted : C.txt, marginLeft: 7, marginRight: 4
                        }}>
                            {node.label}
                        </span>
                        {/* Type badge - only on non-pill, non-selected */}
                        {!isPill && !isSel && (
                            <span style={{ fontSize: 8, fontFamily: "'IBM Plex Mono',monospace", color: C.muted, flexShrink: 0 }}>
                                {t.label.toLowerCase()}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
  </div >

        {/* Inspector */ }
    { selNode && <NodeInspector node={selNode} onClose={() => setSelNode(null)} /> }
</div >
        ```

);
}

// ── Node Inspector ─────────────────────────────────────────────────────────
function NodeInspector({ node, onClose }) {
const t = PT[node.type];
const cfgMap = {
agentmd:   [[“Path”,“CLAUDE.md”],[“Sections”,“Stack · Conventions · Arch”],[“Reload”,“on session start”]],
procedure: [[“Runtime”,“uv run”],[“Args”,”–depth 3 –focus src/”],[“Output”,“JSON stdout”],[“Timeout”,“30s”]],
skill:     [[“Output”,“JSON spec object”],[“Temp”,“0.2”],[“Max tokens”,“2048”]],
command:   [[“Trigger”,”/spec:create”],[“Args”,”[ticket-id]”],[“Output”,”.specs/{ticket}.md”]],
agent:     [[“Agent.md”,“spec-agent.md”],[“Mode”,“Architect”],[“Max turns”,“12”],[“Tools”,“read · mcp:filesystem”]],
mcp:       [[“Server”,”@anthropic/filesystem”],[“Root”,”./”],[“Allowed”,“src/ · tests/ · .specs/”]],
mode:      [[“Allowed”,“read · mcp:filesystem”],[“Forbidden”,“write · bash”]],
hook:      [[“Event”,“PostToolCall”],[“Filter”,“Write”],[“Script”,“lint-on-write.py”],[“On fail”,“block”]],
cli:       [[“Command”,“ruff check –fix $FILES”],[“CWD”,“project root”],[“Exit on err”,“true”]],
condition: [[“Check”,”.specs/ directory”],[“Yes path”,“Spec Writer”],[“No path”,”/spec:create”]],
trigger:   [[“Source”,“Linear webhook”],[“Filter”,“status: In Progress”]],
end:       [[“Actions”,“Create PR · update Linear”],[“Notify”,”#dev-updates”]],
};
const hints = {
agent:     “Cache spec output if this agent reads the same context repeatedly. Add a hash-check procedure before this node.”,
hook:      “Debounce if files are written in rapid succession. Current avg overhead: +1.2s/write.”,
procedure: “Prune output aggressively — this node sets the token budget for all downstream agents. Target <4k out.”,
condition: “Consider a fast pre-check script before this to make the branch deterministic without a Claude call.”,
};
const conns = EDGES.filter(e => e.from===node.id || e.to===node.id);

return (
<div style={{ width:256, background:C.panel, borderLeft:`1px solid ${ C.bdr } `, display:“flex”, flexDirection:“column”, flexShrink:0, animation:“slideR .15s ease” }}>
{/* Header */}
<div style={{ padding:“10px 12px”, borderBottom:`1px solid ${ C.bdr } `, display:“flex”, alignItems:“center”, gap:10 }}>
<div style={{ width:26, height:26, borderRadius:6, background:`${ t.color } 14`, display:“flex”, alignItems:“center”, justifyContent:“center”, fontSize:13, color:t.color, flexShrink:0 }}>
{t.icon}
</div>
<div style={{ flex:1, minWidth:0 }}>
<div style={{ fontSize:12, fontWeight:500, overflow:“hidden”, textOverflow:“ellipsis”, whiteSpace:“nowrap” }}>{node.label}</div>
<div style={{ fontSize:9, color:t.color, fontFamily:”‘IBM Plex Mono’,monospace”, marginTop:1 }}>{t.label}</div>
</div>
<button onClick={onClose} style={{ background:“transparent”, border:“none”, color:C.muted, cursor:“pointer”, fontSize:16, lineHeight:1, padding:2 }}>×</button>
</div>

```
        < div style = {{ flex: 1, overflowY: "auto", padding: "12px" }
}>
    {/* Config */ }
    < Section label = "CONFIG" >
        {(cfgMap[node.type] || []).map(([k, v]) => (
            <KV key={k} k={k} v={v} />
        ))}
    </Section >

    {/* Connections */ }
{
    conns.length > 0 && (
        <Section label="CONNECTIONS">
            {conns.map(e => {
                const otherId = e.from === node.id ? e.to : e.from;
                const other = NODES.find(n => n.id === otherId);
                const isOut = e.from === node.id;
                if (!other) return null;
                const ot = PT[other.type];
                return (
                    <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                        <span style={{ fontSize: 9, color: C.muted, fontFamily: "'IBM Plex Mono',monospace", width: 10 }}>{isOut ? "→" : "←"}</span>
                        <span style={{ fontSize: 9, color: ot.color }}>{ot.icon}</span>
                        <span style={{ fontSize: 10, color: C.txt, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{other.label}</span>
                        {e.label && (
                            <span style={{
                                fontSize: 8, padding: "1px 5px", borderRadius: 3, background: C.surf2,
                                color: e.br === "yes" ? C.green : e.br === "no" ? C.red : C.muted,
                                fontFamily: "'IBM Plex Mono',monospace", flexShrink: 0
                            }}>{e.label}</span>
                        )}
                    </div>
                );
            })}
        </Section>
    )
}

{/* Hint */ }
{
    hints[node.type] && (
        <Section label="HINT">
            <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.65, borderLeft: `2px solid rgba(212,160,23,.4)`, paddingLeft: 8 }}>
                {hints[node.type]}
            </div>
        </Section>
    )
}
  </div >

    <div style={{ padding: "8px 12px", borderTop: `1px solid ${C.bdr}`, display: "flex", gap: 6 }}>
        <button style={{ flex: 1, padding: "5px", borderRadius: 5, border: `1px solid ${C.bdr}`, background: "transparent", color: C.muted, fontSize: 11, cursor: "pointer" }}>Edit</button>
        <button style={{ flex: 1, padding: "5px", borderRadius: 5, border: `1px solid ${t.color}30`, background: `${t.color}10`, color: t.color, fontSize: 11, cursor: "pointer", fontWeight: 500 }}>Configure</button>
    </div>
</div >
    ```

);
}

function Section({ label, children }) {
return (
<div style={{ marginBottom:16 }}>
<div style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.08em”, marginBottom:7 }}>{label}</div>
{children}
</div>
);
}

function KV({ k, v }) {
return (
<div style={{ display:“flex”, flexDirection:“column”, marginBottom:6 }}>
<span style={{ fontSize:9, color:C.muted, marginBottom:2 }}>{k}</span>
<span style={{ fontSize:10, fontFamily:”‘IBM Plex Mono’,monospace”, color:C.txt, background:C.surf, border:`1px solid ${ C.bdr } `, borderRadius:4, padding:“3px 7px”, wordBreak:“break-all” }}>{v}</span>
</div>
);
}

// ── Primitives View ────────────────────────────────────────────────────────
function PrimitivesView({ primType, selPrim, setSelPrim }) {
const filtered = primType===“all” ? PRIMS : PRIMS.filter(p => p.type===primType);
const sel = PRIMS.find(p => p.id===selPrim);

return (
<div style={{ flex:1, display:“flex”, overflow:“hidden” }}>
{/* List */}
<div style={{ flex:1, overflowY:“auto”, padding:“8px” }}>
{filtered.map((p, i) => {
const t = PT[p.type];
const active = selPrim===p.id;
return (
<div key={p.id} className=“prow” onClick={() => setSelPrim(active?null:p.id)}
style={{ display:“flex”, alignItems:“center”, gap:10, padding:“8px 10px”, borderRadius:6, cursor:“pointer”,
background:active?“rgba(68,147,248,.06)”:C.surf, border:`1px solid ${ active ? C.bdr2 : C.bdr } `,
borderLeft:`2px solid ${ active ? t.color : C.bdr } `,
marginBottom:4, transition:“all .1s”, animation:“fadeUp .2s ease both”, animationDelay:`${ i * .02 } s` }}>
<span style={{ fontSize:13, color:t.color, width:18, textAlign:“center”, fontFamily:”‘IBM Plex Mono’,monospace”, flexShrink:0 }}>{t.icon}</span>
<div style={{ flex:1, minWidth:0 }}>
<div style={{ fontSize:12, fontWeight:500, marginBottom:1, overflow:“hidden”, textOverflow:“ellipsis”, whiteSpace:“nowrap” }}>{p.name}</div>
<div style={{ fontSize:10, color:C.muted, overflow:“hidden”, textOverflow:“ellipsis”, whiteSpace:“nowrap” }}>{p.desc.slice(0,80)}…</div>
</div>
<div style={{ display:“flex”, flexDirection:“column”, alignItems:“flex-end”, gap:4, flexShrink:0 }}>
<span style={{ fontSize:9, padding:“1px 6px”, borderRadius:3, background:`${ t.color } 12`, color:t.color, fontFamily:”‘IBM Plex Mono’,monospace” }}>{t.label}</span>
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>×{p.used}</span>
</div>
</div>
);
})}
</div>

```
{/* Detail */ }
{
    sel && (
        <div style={{ width: 300, background: C.panel, borderLeft: `1px solid ${C.bdr}`, padding: "14px", overflowY: "auto", animation: "slideR .15s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, paddingBottom: 12, borderBottom: `1px solid ${C.bdr}` }}>
                <div style={{ width: 32, height: 32, borderRadius: 7, background: `${PT[sel.type].color}12`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: PT[sel.type].color }}>
                    {PT[sel.type].icon}
                </div>
                <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{sel.name}</div>
                    <div style={{ fontSize: 10, color: PT[sel.type].color, fontFamily: "'IBM Plex Mono',monospace", marginTop: 1 }}>{PT[sel.type].label}</div>
                </div>
            </div>
            <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.7, marginBottom: 14 }}>{sel.desc}</div>
            <Section label="USED IN">
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {["Feature Scaffold", "Test Generation", "PR Review", "CI Gate"].slice(0, sel.used).map(wf => (
                        <span key={wf} style={{ fontSize: 9, padding: "2px 7px", borderRadius: 3, background: C.surf, border: `1px solid ${C.bdr}`, color: C.muted, fontFamily: "'IBM Plex Mono',monospace" }}>{wf}</span>
                    ))}
                </div>
            </Section>
            <div style={{ display: "flex", gap: 6, marginTop: 16 }}>
                <button style={{ flex: 1, padding: "6px", borderRadius: 5, border: `1px solid ${C.bdr}`, background: "transparent", color: C.muted, fontSize: 11, cursor: "pointer" }}>Edit</button>
                <button style={{ flex: 1, padding: "6px", borderRadius: 5, border: `1px solid rgba(68,147,248,.3)`, background: "rgba(68,147,248,.08)", color: C.accent, fontSize: 11, cursor: "pointer" }}>Use in workflow</button>
            </div>
        </div>
    )
}
</div >
    ```

);
}

// ── Workflows View ─────────────────────────────────────────────────────────
function WorkflowsView() {
return (
<div style={{ flex:1, overflowY:“auto”, padding:“12px” }}>
<div style={{ display:“flex”, flexDirection:“column”, gap:6 }}>
{WORKFLOWS.map((w, i) => (
<div key={w.id} className=“wrow” style={{ display:“flex”, alignItems:“center”, gap:14, padding:“10px 14px”, borderRadius:7,
background:C.surf, border:`1px solid ${ C.bdr } `, cursor:“pointer”, transition:“background .1s”,
animation:“fadeUp .2s ease both”, animationDelay:`${ i * .04 } s` }}>
<span style={{ fontSize:8, color:w.status===“active”?C.green:C.muted }}>{w.status===“active”?“●”:“○”}</span>
<div style={{ flex:1 }}>
<div style={{ fontSize:12, fontWeight:500, marginBottom:2 }}>{w.name}</div>
<div style={{ fontSize:10, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>{w.nodes} nodes · {w.runs} runs · last {w.ago}ago</div>
</div>
<div style={{ display:“flex”, gap:16 }}>
{[[“avg tokens”,w.tok],[”%”,w.ok+”%”]].map(([k,v])=>(
<div key={k} style={{ textAlign:“right” }}>
<div style={{ fontSize:13, fontWeight:600, fontFamily:”‘IBM Plex Mono’,monospace”, color:k===”%”?C.green:C.txt }}>{v}</div>
<div style={{ fontSize:8, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>{k.toUpperCase()}</div>
</div>
))}
</div>
<button style={{ padding:“3px 10px”, borderRadius:4, border:`1px solid ${ C.bdr } `, background:“transparent”, color:C.muted, fontSize:10, cursor:“pointer” }}>Open</button>
</div>
))}
</div>
</div>
);
}

// ── Runs View ──────────────────────────────────────────────────────────────
function RunsView() {
const sc = s => s===“success”?C.green:s===“running”?C.amber:C.red;
return (
<div style={{ flex:1, overflowY:“auto”, padding:“12px” }}>
<div style={{ background:C.surf, border:`1px solid ${ C.bdr } `, borderRadius:7, overflow:“hidden” }}>
<div style={{ display:“grid”, gridTemplateColumns:“1fr 130px 70px 70px 60px 62px”, padding:“7px 14px”, borderBottom:`1px solid ${ C.bdr } ` }}>
{[“Trigger”,“Workflow”,“Status”,“Duration”,“Tokens”,“Cost”].map(h=>(
<span key={h} style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, letterSpacing:“0.06em” }}>{h.toUpperCase()}</span>
))}
</div>
{RUNS.map((r,i)=>(
<div key={r.id} className=“rrow prow” style={{ display:“grid”, gridTemplateColumns:“1fr 130px 70px 70px 60px 62px”, padding:“8px 14px”,
borderBottom:i<RUNS.length-1?`1px solid ${ C.bdr } `:“none”, cursor:“pointer”, transition:“background .1s” }}>
<div>
<div style={{ fontSize:11, overflow:“hidden”, textOverflow:“ellipsis”, whiteSpace:“nowrap”, marginBottom:1 }}>{r.trigger}</div>
<div style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>{r.ago}</div>
</div>
<div style={{ fontSize:10, color:C.muted, display:“flex”, alignItems:“center” }}>{r.wf}</div>
<div style={{ display:“flex”, alignItems:“center”, gap:5 }}>
<span style={{ fontSize:7, color:sc(r.status), animation:r.status===“running”?“pulse 1s ease infinite”:“none” }}>●</span>
<span style={{ fontSize:10, color:sc(r.status), fontFamily:”‘IBM Plex Mono’,monospace” }}>{r.status}</span>
</div>
<div style={{ fontSize:10, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, display:“flex”, alignItems:“center” }}>{r.dur}</div>
<div style={{ fontSize:10, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, display:“flex”, alignItems:“center” }}>{r.tok}</div>
<div style={{ fontSize:10, color:C.txt,  fontFamily:”‘IBM Plex Mono’,monospace”, display:“flex”, alignItems:“center” }}>{r.cost}</div>
</div>
))}
</div>
</div>
);
}

// ── Status Bar ─────────────────────────────────────────────────────────────
function StatusBar({ running, step }) {
return (
<div style={{ height:22, background:C.panel, borderTop:`1px solid ${ C.bdr } `, display:“flex”, alignItems:“center”, padding:“0 12px”, gap:16, flexShrink:0 }}>
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, display:“flex”, alignItems:“center”, gap:4 }}>
<span style={{ color:C.green, fontSize:7 }}>●</span> AlphaEngage
</span>
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>3 sessions</span>
<span style={{ fontSize:9, color:running?C.amber:C.muted, fontFamily:”‘IBM Plex Mono’,monospace”, display:“flex”, alignItems:“center”, gap:4 }}>
{running && <span style={{ animation:“pulse 1s ease infinite” }}>●</span>}
{running ? `step ${ Math.min(step + 1, RUN_SEQ.length) }/${RUN_SEQ.length}` : “idle”}
</span >
<div style={{ flex:1 }} />
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>148k tok today</span>
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>$0.86</span>
<span style={{ fontSize:9, color:C.muted, fontFamily:”‘IBM Plex Mono’,monospace” }}>5 workflows</span>
</div >
);
}
