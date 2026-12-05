import { REGIONS, DEFAULT_FIELDS } from './model.js';

export const LIMIT = 4096;
export const FONT_NAMES = ['song','hei','digits','kai','fang','deng','yahei','youyuan','stxihei','stzhongsong','fzyaoti','fzmeihei','fzpixel12','fzpixel15','fzpixel18','fzpixel24','fzpixelduoba','arial','arialn','custom'];
function gridSize(r) {
  return { width: r.cols * r.dot + (r.cols - 1) * r.gapX, height: r.rows * r.dot + (r.rows - 1) * r.gapY };
}
export function regionSize(r) {
  const size=gridSize(r);
  return {width:r.boxWidth ?? size.width,height:r.boxHeight ?? size.height};
}
export function gridOffset(r) {
  const bounds=regionSize(r), grid=gridSize(r);
  return {x:Math.floor((bounds.width-grid.width)/2),y:Math.floor((bounds.height-grid.height)/2)};
}
export function duplicateRegion(source, anchor, id) {
  return {...source,id,x:anchor.x+regionSize(anchor).width,y:anchor.y};
}
export function copyRegionSettings(source, target) {
  return {...source,id:target.id,x:target.x,y:target.y,text:target.text};
}
export function sceneBounds(project) {
  let left=0,top=0,right=project.width,bottom=project.height;
  for(const r of project.regions){const s=regionSize(r);left=Math.min(left,r.x);top=Math.min(top,r.y);right=Math.max(right,r.x+s.width);bottom=Math.max(bottom,r.y+s.height);}
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}
export function exportRegions(project) {
  if(!project.regions.length)return null;
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const r of project.regions){const s=regionSize(r);left=Math.min(left,r.x);top=Math.min(top,r.y);right=Math.max(right,r.x+s.width);bottom=Math.max(bottom,r.y+s.height);}
  return {...project,width:right-left,height:bottom-top,regions:project.regions.map(r=>({...r,x:r.x-left,y:r.y-top}))};
}
export function exportLayout(project, expand) {
  if(!expand)return {...project,regions:project.regions.map(r=>({...r}))};
  const b=sceneBounds(project);
  return {...project,width:b.width,height:b.height,regions:project.regions.map(r=>({...r,x:r.x-b.left,y:r.y-b.top}))};
}
export function resizeFromCorner(r, corner, dx, dy) {
  const result={...r}, bounds=regionSize(r);
  const cols=Math.max(1,r.cols+Math.round((corner.includes('w')?-dx:dx)/(r.dot+r.gapX)));
  const rows=Math.max(1,r.rows+Math.round((corner.includes('n')?-dy:dy)/(r.dot+r.gapY)));
  if(cols!==r.cols){result.cols=cols;delete result.boxWidth;if(corner.includes('w'))result.x=r.x+bounds.width-regionSize(result).width;}
  if(rows!==r.rows){result.rows=rows;delete result.boxHeight;if(corner.includes('n'))result.y=r.y+bounds.height-regionSize(result).height;}
  return result;
}
function overlaps(a,b) {
  const x=regionSize(a),y=regionSize(b);
  return a.x<b.x+y.width && a.x+x.width>b.x && a.y<b.y+y.height && a.y+x.height>b.y;
}
export function pasteIntoSpace(project,source,anchor,id) {
  const size=regionSize(source), anchorSize=regionSize(anchor);
  const maxX=project.width-size.width,maxY=project.height-size.height;
  const xs=new Set([0,maxX,anchor.x,anchor.x+anchorSize.width,anchor.x-size.width]);
  const ys=new Set([0,maxY,anchor.y,anchor.y+anchorSize.height,anchor.y-size.height]);
  for(const r of project.regions){const s=regionSize(r);xs.add(r.x-size.width);xs.add(r.x+s.width);ys.add(r.y-size.height);ys.add(r.y+s.height);}
  let best=null;
  if(maxX>=0 && maxY>=0)for(const x of xs)for(const y of ys){
    if(x<0 || y<0 || x>maxX || y>maxY)continue;
    const candidate={...source,id,x,y};
    if(project.regions.some(r=>overlaps(candidate,r)))continue;
    const distance=Math.abs(x-anchor.x)+Math.abs(y-anchor.y);
    const priority=x>=anchor.x+anchorSize.width && y===anchor.y?0:1;
    if(!best || distance<best.distance || distance===best.distance && priority<best.priority)best={candidate,distance,priority};
  }
  if(best)return {mode:'space',project:{...project,regions:[...project.regions.map(r=>({...r})),best.candidate]}};
  const copy=duplicateRegion(source,anchor,id), regions=project.regions.map(r=>({...r}));
  const queue=[copy];let steps=0;
  while(queue.length){
    const block=queue.shift(), end=block.x+regionSize(block).width;
    for(const r of regions) {
      if(r===block || r.id===anchor.id || !overlaps(block,r))continue;
      r.x=end;queue.push(r);
      if(++steps>10000)return {error:'limit'};
    }
  }
  const candidate={...project,regions:[...regions,copy]};
  const result=validateLayout(candidate,{allowOverflow:true});
  return result.ok?{mode:'insert',project:candidate}:{error:result.reason};
}
export function resizeForSpacing(r, changes) {
  const bounds=regionSize(r), next={...r,...changes,boxWidth:bounds.width,boxHeight:bounds.height};
  if ('gapX' in changes || 'dot' in changes) next.cols=Math.floor((bounds.width+next.gapX)/(next.dot+next.gapX));
  if ('gapY' in changes || 'dot' in changes) next.rows=Math.floor((bounds.height+next.gapY)/(next.dot+next.gapY));
  return next.cols<1 || next.rows<1 ? null : next;
}
export function makePreset() {
  return {version: 1, width: 1376, height: 224, regions: REGIONS.map(r => ({
    id:r.key, name:r.label, text:DEFAULT_FIELDS[r.key], x:17+r.x*6, y:18+r.y*6,
    cols:r.width, rows:r.height, dot:4, gapX:2, gapY:2, shape:'pixel',
    on:'#ffff28', off:'#50503c', background:'#1e1e1e', font:r.key === 'route' ? 'digits' : 'song', size:r.size,
    align:r.align || 'center', fit:!!r.fit, route:r.key === 'route'
  }))};
}
export function makeRegion(id, x=0, y=0) {
  return {id, name:'新分区', text:'文字', x, y, cols:16, rows:16, dot:4, gapX:2, gapY:2,
    shape:'pixel', on:'#ffff28', off:'#50503c', background:'#1e1e1e',
    font:'song', size:16, align:'center', fit:true, route:false};
}
export function makeNewProject() {
  return {version:1, width:768, height:96, regions:[{...makeRegion('example'),name:'示例分区'}]};
}
export const TEMPLATES=[
  {id:'124',name:'124 多分区示例',description:'线路号、方向与站点分区',meta:'1376 × 224 · 5 个分区'},
  {id:'route',position:'前屏',name:'线路号 + 终点',description:'适合横向前屏的通用布局',meta:'768 × 96 · 2 个分区'},
  {id:'two-line',name:'双行站名',description:'上下两行分别编辑',meta:'768 × 144 · 2 个分区'},
  {id:'single',name:'整屏自由文字',description:'单分区，适合自由排版',meta:'768 × 96 · 1 个分区'},
  {id:'nanjing',province:'江苏省',city:'南京市',name:'南京 · 路号与终点',description:'参考“线路号 → 终点”布局',meta:'布局参考 · 尺寸和字体待核实',source:'https://finance.sina.com.cn/consume/2016-11-24/doc-ifxyawmp0038942.shtml'},
  {id:'jintan',province:'江苏省',city:'常州市',name:'常州金坛 · 32 点阵',description:'参考 2020 年车辆采购要求',meta:'高度参考 · 分区和字体待核实',source:'https://www.chinabuses.com/uploadfile/2020/1013/20201013085124755.pdf'},
  {id:'shanghai',province:'上海市',city:'上海市',name:'上海闵行 · 32 点阵',description:'参考 2024 年车辆采购要求',meta:'高度参考 · 分区和字体待核实',source:'https://sh-gov-open-doc.oss-cn-shanghai.aliyuncs.com/1108QZ/2a291890-43b2-4494-b1d1-8ccc41d56dcc.pdf'},
  {id:'huaian19',province:'江苏省',city:'淮安市',routes:'19路',name:'淮安 19 路 · 示例',description:'参考 2022 年实车照片内容',meta:'示意排版 · 点数、颜色和字体待核实',source:'https://zx.huaian.gov.cn/col/12916_143334/art/16645536/1666228969907MjsmCyH2.html'},
  {id:'changzhou-u18',province:'江苏省',city:'常州市',position:'侧屏',name:'常州 U18 · 侧牌示意',description:'参考侧牌显示线路号',meta:'显示内容参考 · 尺寸与字体待核实',source:'https://weibo.com/ttarticle/p/show?id=2309404735066273088161'},
  {id:'nanjing-d59',province:'江苏省',city:'南京市',routes:'D59',name:'南京 D59 · 发车示意',description:'参考实车发车时间显示',meta:'内容参考 · 点数、颜色与字体待核实',source:'https://www.chinabuses.com/keyun/2026/0428/article_118867.html'},
  {id:'shanghai-974',province:'上海市',city:'上海市',routes:'974路',name:'上海 974 路 · 发车示意',description:'参考实车发车时间显示',meta:'内容参考 · 点数、颜色与字体待核实',source:'https://www.jfdaily.com.cn/wx/detail.do?id=1096115'}
];
export function makeTemplate(id) {
  if(id==='124')return makePreset();
  const region=(id,name,text,x,y,cols,rows,extra={})=>({...makeRegion(id,x,y),name,text,cols,rows,...extra});
  if(id==='route')return {version:1,width:768,height:96,regions:[region('route','线路号','124',0,0,18,16,{font:'digits',route:true}),region('destination','终点','开往 终点站',108,0,110,16)]};
  if(id==='two-line')return {version:1,width:768,height:144,regions:[region('upper','上行文字','开往 终点站',0,0,128,12,{size:12}),region('lower','下行文字','途经 主要站点',0,72,128,12,{size:12})]};
  if(id==='single')return {version:1,width:768,height:96,regions:[region('text','显示文字','欢迎乘坐公共交通',0,0,128,16)]};
  if(id==='nanjing')return {version:1,width:768,height:96,regions:[region('route','线路号','124',0,0,24,16,{font:'digits',route:true}),region('destination','方向与终点','→ 终点站',144,0,104,16)]};
  if(id==='jintan')return {version:1,width:1056,height:192,regions:[region('route','线路号','101',0,0,32,32,{font:'digits',size:28,route:true}),region('destination','方向与站名','开往 终点站',192,0,144,32,{size:28})]};
  if(id==='shanghai')return {version:1,width:1056,height:192,regions:[region('route','线路号','71',0,0,32,32,{font:'digits',size:28,route:true,on:'#ff3030'}),region('destination','方向与站名','终点站',192,0,144,32,{font:'hei',size:28})]};
  if(id==='huaian19')return {version:1,width:768,height:96,regions:[region('route','线路号','19',0,0,24,16,{font:'digits',route:true}),region('destination','站名','淮安学院',144,0,104,16)]};
  if(id==='changzhou-u18')return {version:1,width:288,height:96,regions:[region('route','线路号','B1',0,0,48,16,{font:'digits',route:true})]};
  if(id==='nanjing-d59')return {version:1,width:768,height:96,regions:[region('route','线路号','D59',0,0,32,16,{font:'digits',route:true}),region('departure','发车时间','本班 16:05 发车',192,0,96,16)]};
  if(id==='shanghai-974')return {version:1,width:768,height:96,regions:[region('route','线路号','974路',0,0,40,16,{font:'hei'}),region('departure','发车时间','11:01 开',240,0,88,16,{font:'hei'})]};
  throw new Error('Unknown template');
}
export function validateLayout(project,{allowOverflow=false}={}) {
  if (!project || !Number.isInteger(project.width) || !Number.isInteger(project.height) || project.width<1 || project.height<1 || project.width>LIMIT || project.height>LIMIT || !Array.isArray(project.regions) || project.regions.length>100) return {ok:false,reason:'invalid'};
  const ids = new Set();
  for (const r of project.regions) {
    if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) return {ok:false,reason:'invalid'};
    ids.add(r.id);
    for (const key of ['x','y','cols','rows','dot','gapX','gapY','size']) {
      const minimum=['x','y'].includes(key)?-LIMIT:['gapX','gapY'].includes(key)?0:1;
      if (!Number.isInteger(r[key]) || r[key]<minimum || r[key] > LIMIT) return {ok:false,reason:'invalid'};
    }
    if (r.cols*r.rows>100000 || typeof r.name !== 'string' || typeof r.text !== 'string' || r.text.length>1000 ||
      !['pixel','circle'].includes(r.shape) || !FONT_NAMES.includes(r.font) || !['left','center','right'].includes(r.align) ||
      (r.wrap !== undefined && typeof r.wrap !== 'boolean') ||
      (r.bold !== undefined && typeof r.bold !== 'boolean') ||
      (r.boldLevel !== undefined && !['0','1','2'].includes(r.boldLevel)) ||
      (r.autoFit !== undefined && typeof r.autoFit !== 'boolean') ||
      (r.italic !== undefined && typeof r.italic !== 'boolean') ||
      (r.bitmapFontId !== undefined && (typeof r.bitmapFontId !== 'string' || r.bitmapFontId.length>100)) ||
      (r.bitmapSpacing !== undefined && (!Number.isInteger(r.bitmapSpacing) || r.bitmapSpacing<0 || r.bitmapSpacing>LIMIT)) ||
      (r.textSpacing !== undefined && (!Number.isInteger(r.textSpacing) || r.textSpacing< -LIMIT || r.textSpacing>LIMIT)) ||
      (r.textScaleX !== undefined && (!Number.isInteger(r.textScaleX) || r.textScaleX<10 || r.textScaleX>300)) ||
      (r.textScaleY !== undefined && (!Number.isInteger(r.textScaleY) || r.textScaleY<10 || r.textScaleY>300)) ||
      (r.textOffsetX !== undefined && (!Number.isInteger(r.textOffsetX) || Math.abs(r.textOffsetX)>LIMIT)) ||
      (r.textOffsetY !== undefined && (!Number.isInteger(r.textOffsetY) || Math.abs(r.textOffsetY)>LIMIT)) ||
      typeof r.fit !== 'boolean' || typeof r.route !== 'boolean' || !['on','off','background'].every(k=>/^#[0-9a-f]{6}$/i.test(r[k]))) return {ok:false,reason:'invalid'};
    const grid=gridSize(r);
    for (const [key,min] of [['boxWidth',grid.width],['boxHeight',grid.height]]) {
      if (r[key]!==undefined && (!Number.isInteger(r[key]) || r[key]<min || r[key]>LIMIT)) return {ok:false,reason:'invalid'};
    }
    const {width,height}=regionSize(r);
    if (!allowOverflow && (r.x<0 || r.y<0 || r.x+width>project.width || r.y+height>project.height)) return {ok:false,reason:'bounds',id:r.id, width:r.x+width,height:r.y+height};
  }
  for (let i=0;i<project.regions.length;i++) for (let j=0;j<i;j++) {
    const a=project.regions[i], b=project.regions[j], as=regionSize(a), bs=regionSize(b);
    if (a.x<b.x+bs.width && a.x+as.width>b.x && a.y<b.y+bs.height && a.y+as.height>b.y)
      return {ok:false,reason:'overlap',id:a.id,other:b.id};
  }
  if(allowOverflow){const b=sceneBounds(project);if(b.width>LIMIT || b.height>LIMIT)return {ok:false,reason:'limit'};}
  return {ok:true};
}
export function fitRegion(r, screen) {
  const width=Math.min(regionSize(r).width,screen.width-r.x),height=Math.min(regionSize(r).height,screen.height-r.y);
  const cols=Math.min(r.cols, Math.floor((width+r.gapX)/(r.dot+r.gapX)));
  const rows=Math.min(r.rows, Math.floor((height+r.gapY)/(r.dot+r.gapY)));
  return cols<1 || rows<1 ? null : {...r, cols, rows, boxWidth:width, boxHeight:height};
}
function compatibleGrids(a,b) {
  return a.dot===b.dot && a.gapX===b.gapX && a.gapY===b.gapY && a.shape===b.shape;
}
function gridInsets(r) {
  const size=regionSize(r),grid=gridSize(r),start=gridOffset(r);
  return {left:start.x,top:start.y,right:size.width-grid.width-start.x,bottom:size.height-grid.height-start.y};
}
function intersectsAxis(a,b,axis,threshold=0) {
  const sizeA=regionSize(a),sizeB=regionSize(b),length=axis==='x'?'width':'height';
  return a[axis]<b[axis]+sizeB[length]+threshold && b[axis]<a[axis]+sizeA[length]+threshold;
}
export function previewSeamBridges(regions) {
  const bridges=[],horizontalBridges=[],verticalBridges=[];
  for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++) {
    const a=regions[i],b=regions[j];if(!compatibleGrids(a,b) || a.background.toLowerCase()!==b.background.toLowerCase())continue;
    const as=regionSize(a),bs=regionSize(b),ao=gridOffset(a),bo=gridOffset(b);
    const horizontal=(l,ls,lo,r,rs,ro)=>{
      const gap=r.x-(l.x+ls.width),start=Math.max(l.y,r.y),end=Math.min(l.y+ls.height,r.y+rs.height);
      const litGap=r.x+ro.x-(l.x+lo.x+(l.cols-1)*(l.dot+l.gapX)+l.dot);
      if(gap>0 && end>start && litGap===l.gapX && (r.y+ro.y-l.y-lo.y)%(l.dot+l.gapY)===0)
        horizontalBridges.push({x:l.x+ls.width,y:start,width:gap,height:end-start,color:l.background});
    };
    const vertical=(t,ts,to,b,bs,bo)=>{
      const gap=b.y-(t.y+ts.height),start=Math.max(t.x,b.x),end=Math.min(t.x+ts.width,b.x+bs.width);
      const litGap=b.y+bo.y-(t.y+to.y+(t.rows-1)*(t.dot+t.gapY)+t.dot);
      if(gap>0 && end>start && litGap===t.gapY && (b.x+bo.x-t.x-to.x)%(t.dot+t.gapX)===0)
        verticalBridges.push({x:start,y:t.y+ts.height,width:end-start,height:gap,color:t.background});
    };
    horizontal(a,as,ao,b,bs,bo);horizontal(b,bs,bo,a,as,ao);
    vertical(a,as,ao,b,bs,bo);vertical(b,bs,bo,a,as,ao);
  }
  bridges.push(...horizontalBridges,...verticalBridges);
  for(const h of horizontalBridges)for(const v of verticalBridges) {
    if(h.color.toLowerCase()!==v.color.toLowerCase())continue;
    const touchesX=v.x===h.x+h.width || v.x+v.width===h.x;
    const touchesY=h.y===v.y+v.height || h.y+h.height===v.y;
    if(touchesX && touchesY)bridges.push({x:h.x,y:v.y,width:h.width,height:v.height,color:h.color});
  }
  return bridges;
}
export function seamWarnings(r,project) {
  if(!r)return [];
  const own=regionSize(r),inset=gridInsets(r),warnings=[];
  for(const other of project.regions) {
    if(other.id===r.id || !compatibleGrids(r,other))continue;
    const size=regionSize(other),edge=gridInsets(other);
    const horizontal=intersectsAxis(r,other,'y') && ((r.x===other.x+size.width && edge.right+inset.left>r.gapX) || (other.x===r.x+own.width && inset.right+edge.left>r.gapX));
    const vertical=intersectsAxis(r,other,'x') && ((r.y===other.y+size.height && edge.bottom+inset.top>r.gapY) || (other.y===r.y+own.height && inset.bottom+edge.top>r.gapY));
    if(horizontal||vertical)warnings.push(other.name);
  }
  return warnings;
}
export function snapPosition(r, project, threshold=6) {
  const s=regionSize(r), xs=[0,project.width-s.width], ys=[0,project.height-s.height], candidates=[];
  const own=gridInsets(r);
  for (const other of project.regions) if (other.id!==r.id) {
    const o=regionSize(other);
    xs.push(other.x,other.x+o.width,other.x-s.width,other.x+o.width-s.width);
    ys.push(other.y,other.y+o.height,other.y-s.height,other.y+o.height-s.height);
    if(!compatibleGrids(r,other))continue;
    const edge=gridInsets(other);
    const add=(axis,position,orth,base,pitch)=>{
      if(Math.abs(position-r[axis])>threshold || !intersectsAxis(r,other,orth,threshold))return;
      const shift=base+Math.round((r[orth]-base)/pitch)*pitch;
      const aligned=Math.abs(shift-r[orth])<=threshold?shift:r[orth];
      const moved={...r,[axis]:position,[orth]:aligned};
      if(project.regions.some(item=>item.id!==r.id && overlaps(moved,item)))return;
      candidates.push({x:moved.x,y:moved.y,distance:Math.hypot(moved.x-r.x,moved.y-r.y)});
    };
    const xOffset=r.gapX-edge.right-own.left, xReverse=r.gapX-own.right-edge.left;
    const yOffset=r.gapY-edge.bottom-own.top, yReverse=r.gapY-own.bottom-edge.top;
    const offsetR=gridOffset(r),offsetO=gridOffset(other);
    if(xOffset>=0)add('x',other.x+o.width+xOffset,'y',other.y+offsetO.y-offsetR.y,r.dot+r.gapY);
    if(xReverse>=0)add('x',other.x-s.width-xReverse,'y',other.y+offsetO.y-offsetR.y,r.dot+r.gapY);
    if(yOffset>=0)add('y',other.y+o.height+yOffset,'x',other.x+offsetO.x-offsetR.x,r.dot+r.gapX);
    if(yReverse>=0)add('y',other.y-s.height-yReverse,'x',other.x+offsetO.x-offsetR.x,r.dot+r.gapX);
  }
  if(candidates.length){candidates.sort((a,b)=>a.distance-b.distance);return {x:candidates[0].x,y:candidates[0].y};}
  const snap=(value, candidates)=>candidates.reduce((best,n)=>Math.abs(n-value)<Math.abs(best-value) && Math.abs(n-value)<=threshold ? n : best, value+threshold+1);
  const choose=(v,c)=>{const n=snap(v,c); return Math.abs(n-v)<=threshold?n:v;};
  return {x:choose(r.x,xs),y:choose(r.y,ys)};
}
export function parseProject(json) {
  const p=JSON.parse(json);
  if (p.version!==1 || !validateLayout(p,{allowOverflow:true}).ok) throw new Error('Invalid project');
  return p;
}
