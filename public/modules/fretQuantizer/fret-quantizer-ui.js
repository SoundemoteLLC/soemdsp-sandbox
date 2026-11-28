// Fret Quantizer display. All visible drawing is WebGL; this file only keeps
// a short pitch history and submits GL primitives to the shared line renderer.
function createNodeGraphFretQuantizerFace(nodeOrId) {
  const nodeId = String(nodeOrId?.dataset?.node || nodeOrId?.id || nodeOrId || "");
  const section = document.createElement("div");
  section.className = "node-module-scope-window node-fret-quantizer-face";
  section.dataset.node = nodeId;
  section.dataset.nodeType = "fretQuantizer";
  section.setAttribute("aria-label", "Fret Quantizer pitch grid and transfer curve");
  if (typeof tagNodeGraphModuleBand === "function") tagNodeGraphModuleBand(section, "face");
  const canvas = nodeGraphDisplayCanvasCreate("node-fret-quantizer-canvas");
  section.append(canvas);
  const history = new Float32Array(192);
  history.fill(NaN);
  let head = 0, count = 0, onScreen = false, raf = 0;
  const read = (port, fallback) => Number(nodeGraphModuleScopeLatestOutputValue?.(nodeId, port, fallback));
  function onPointerDown(event) {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || event.clientX > rect.left + rect.width * 0.78) return;
    event.preventDefault(); event.stopPropagation();
    if (nodeGraphPitchQuantizerScaleJackConnected?.(nodeId)) return;
    const pc = Math.max(0, Math.min(11, Math.floor(((rect.bottom - event.clientY) / rect.height) * 12)));
    toggleNodeGraphPitchQuantizerKey?.(nodeId, pc, event);
  }
  section._pqPointerDown = onPointerDown;
  section.addEventListener("pointerdown", onPointerDown);
  const draw = () => {
    raf = 0;
    if (!onScreen || !section.isConnected) return;
    const size = nodeGraphDisplayCanvasSize(section, canvas);
    if (!size) return arm();
    const w = Math.max(1, size.width), h = Math.max(1, size.height);
    const patchNode = nodeGraphPatchNode?.(nodeId);
    const settings = normalizeNodeGraphPitchQuantizerFaceSettings?.(patchNode?.traceDisplaySettings) || {};
    const bg = nodeGraphPitchQuantizerRgbaFromHex?.(settings.naturalColor, [0.06,0.08,0.11,1]) || [0.06,0.08,0.11,1];
    const grid = nodeGraphPitchQuantizerRgbaFromHex?.(settings.sharpColor, [0.95,0.93,0.88,0.28]) || [0.95,0.93,0.88,0.28];
    const fret = nodeGraphPitchQuantizerRgbaFromHex?.(settings.enabledColor, [0.24,1,0.82,0.72]) || [0.24,1,0.82,0.72];
    const trace = nodeGraphPitchQuantizerRgbaFromHex?.(settings.playingColor, [1,0.81,0.42,1]) || [1,0.81,0.42,1];
    const batch = nodeGraphGlLinesBegin(canvas, bg);
    if (!batch) return arm();
    const live = read("Pitch", NaN);
    if (Number.isFinite(live)) {
      history[head] = ((live % 12) + 12) % 12; head = (head + 1) % history.length; count = Math.min(history.length, count + 1);
    }
    const graphW = w * 0.78, curveX = graphW + 1, curveW = w - curveX;
    const rowH = h / 12;
    const mask = nodeGraphPitchQuantizerDisplayMaskForNode?.(patchNode) ?? 2741;
    for (let i=0;i<=12;i++) {
      const y = Math.round(i*rowH);
      nodeGraphGlLinesRect(batch,0,y,graphW,1,grid);
      if (i<12 && (mask & (1<<i))) nodeGraphGlLinesRect(batch,0,Math.round(h-(i+0.5)*rowH)-1,graphW,2,fret);
    }
    nodeGraphGlLinesRect(batch,Math.round(graphW),0,1,h,grid);
    const points=[];
    for(let i=0;i<count;i++){
      const idx=(head-count+i+history.length)%history.length, v=history[idx];
      if(!Number.isFinite(v)) continue;
      points.push([count<=1?0:(i/(count-1))*graphW, h-(v/12)*h]);
    }
    if(points.length>1) nodeGraphGlLinesPolyline(batch,points,Math.max(1,size.pixelRatio||1),1,trace,0);
    const stick=Math.max(0,Math.min(1,Number(patchNode?.params?.stick)||0));
    const scale=[];
    for(let i=0;i<=144;i++){
      const x=i/12, pc=((x%12)+12)%12;
      let lo=pc,hi=pc;
      for(let d=0;d<=12;d++){
        const l=Math.floor(pc)-d, u=Math.ceil(pc)+d;
        if(((mask>>(((l%12)+12)%12))&1)!==0){lo=l;break;}
      }
      for(let d=0;d<=12;d++){
        const u=Math.ceil(pc)+d;
        if(((mask>>(((u%12)+12)%12))&1)!==0){hi=u;break;}
      }
      const t=hi===lo?0:(pc-lo)/(hi-lo);
      let y=pc;
      if(stick>=1)y=t<0.5?lo:hi;
      else if(stick>0){const k=10*stick/(1-stick);y=lo+(hi-lo)*(0.5+0.5*Math.tanh(k*(2*t-1))/Math.tanh(k));}
      scale.push([curveX+(i/144)*curveW,h-((((y%12)+12)%12)/12)*h]);
    }
    if(scale.length>1) nodeGraphGlLinesPolyline(batch,scale,Math.max(1,size.pixelRatio||1),1,grid,0);
    nodeGraphGlLinesRect(batch,curveX,0,1,h,grid);
    nodeGraphGlLinesEnd(batch);
    arm();
  };
  function arm(){ if(!raf&&onScreen&&section.isConnected) raf=requestAnimationFrame(draw); }
  const ro=typeof ResizeObserver==="function"?new ResizeObserver(draw):null; ro?.observe(section);
  const io=typeof IntersectionObserver==="function"?new IntersectionObserver((entries)=>{onScreen=entries.some(e=>e.isIntersecting); if(onScreen)arm(); else {cancelAnimationFrame(raf);raf=0;}}):null;
  if(io) io.observe(section); else {onScreen=true;arm();}
  section._fretQuantizerDispose=()=>{cancelAnimationFrame(raf);ro?.disconnect();io?.disconnect();};
  return section;
}
if(typeof registerNodeGraphModuleFaceCreator==="function") registerNodeGraphModuleFaceCreator("fretQuantizerFace",createNodeGraphFretQuantizerFace);
