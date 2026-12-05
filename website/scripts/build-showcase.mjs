// Run with node scripts/build-showcase.mjs. The published pages need no build runtime.
import {mkdirSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const tools=[
 {id:'display',name:'电显模拟器',en:'LED DISPLAY',intro:'从线路号到终点站，逐颗灯珠编排公交电显。调整字形与分区，让站名静止、滚动，再导出成品。',tags:['点阵字库','分区编辑','PNG / GIF'],fig:'电显编辑与实际输出'},
 {id:'route-planner',name:'线路规划器',en:'ROUTE PLANNER',intro:'从一座公交站出发，在地图上展开经停线路。看看每班车开往哪里，选一个方向去漫游城市。',tags:['站台漫游','线路走向','上下行切换'],fig:'线路走向示意',detail:'这一工具计划用于编排公交线路的起讫点、途经站与行驶方向。'},
 {id:'announcements',name:'报站模拟器',en:'ANNOUNCEMENTS',intro:'让每一站都有声音。沿着行驶顺序，编排进站、到站与换乘提示，预听一段完整的报站。',tags:['到站播报','语音顺序'],fig:'报站音轨示意',detail:'这一工具计划用于组织报站内容，预听站名和乘车提示的衔接。'},
 {id:'stop-signs',name:'站牌模拟器',en:'STOP SIGNAGE',intro:'把站名、线路号与行车方向排进一块站牌，让候车的人一眼找到要搭的那班车。',tags:['站名排版','候车信息'],fig:'站牌版式示意',detail:'这一工具计划用于设计站牌版面，预览候车时看到的站点与线路信息。'},
 {id:'line-maps',name:'线路图模拟器',en:'LINE DIAGRAMS',intro:'用线条串起站点，用节点标出换乘。把一条线路的停靠关系整理成清晰的线路图。',tags:['线路示意','换乘节点'],fig:'换乘节点示意',detail:'这一工具计划用于绘制线路示意图，展示站点排列、分支与换乘关系。'}
];
const n=i=>String(i+1).padStart(2,'0');
const svg=(body,cls='ui-icon')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const arrow=svg('<path d="M4 12h15m-6-6 6 6-6 6"/>');
const sun=svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>','theme-sun ui-icon');
const moon=svg('<path d="M20.5 14.3A8.8 8.8 0 0 1 9.7 3.5a8.9 8.9 0 1 0 10.8 10.8Z"/>','theme-moon ui-icon');
function header(p){return `<header class="top"><a class="brand" href="${p||'./'}" aria-label="MetroAce 首页"><img class="brand-mark" src="${p}assets/metroace-avatar.jpg" alt="" width="36" height="36"><span class="brand-name">MetroAce<small>公交工具</small></span></a><div class="top-actions"><nav aria-label="工具目录"><details class="tool-menu"><summary>工具目录 <span aria-hidden="true">⌄</span></summary><div class="tool-menu-list">${tools.map((t,i)=>`<a href="${p}#${t.id}"><span>${n(i)}</span>${t.name}</a>`).join('')}</div></details></nav><button id="theme-toggle" aria-label="切换主题" title="切换主题" type="button">${sun}${moon}</button></div></header>`;}
function wrap(title,desc,p,body){return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="${desc}"><script src="${p}src/showcase-theme.js?v=1"></script><link rel="stylesheet" href="${p}style.css?v=v3-81"><link rel="stylesheet" href="${p}components.css?v=v3-81"><link rel="stylesheet" href="${p}showcase.css?v=v3-81${p?'':'-contacts'}">${p?'':'<link rel="stylesheet" href="assets/showcase/atlas-v1/card.css"><script defer src="src/showcase-carousel.js?v=3"></script>'}</head>
<body class="showcase${p?'':' showcase-home'}"><a class="skip ui-skip-link" href="#content">跳到正文</a>${header(p)}${body}</body></html>\n`;}
function plate(t,i,p){return `<figure class="drawing"><div class="plate-top"><span>METROACE / STUDIES</span><span>FIG. ${n(i)}</span></div><svg class="plan-art" viewBox="0 0 600 340" aria-hidden="true"><use href="${p}assets/showcase/plates.svg#${t.id}"/></svg><figcaption>${t.fig}<span>概念示意</span></figcaption></figure>`;}
function collage(){return `<figure class="collage" aria-label="电显模拟器界面与三张 PNG 输出拼图">
<figure class="capture editor-shot"><figcaption><b>01</b> 江宁 836 · 编辑工作台<span>EDITOR</span></figcaption><img src="assets/showcase/jiangning-836-editor.jpg" width="1684" height="927" fetchpriority="high" alt="江宁公交 836 路开往土桥东站，编辑工作台的电显预览与分区设置"></figure>
<figure class="capture library-shot"><figcaption><b>02</b> 南京公交模板库<span>LIBRARY</span></figcaption><img src="assets/showcase/nanjing-template-library.jpg" width="1498" height="638" alt="项目模板库中的南京江南、江宁东山、南京扬子公交分组及 20 路发车电显"></figure>
<figure class="export-sheet"><figcaption><b>03</b> 电显输出<span>PNG</span></figcaption>${[['836','江宁 836 路土桥东站'],['20','南京 20 路本班 9:04 发车'],['702','江宁 702 路江宁公交集团']].map(([id,alt])=>`<img src="assets/showcase/led-current-${id}.png" alt="${alt}的点阵电显导出图">`).join('')}</figure></figure>`;}
function atlasShots(){return `<figure class="collage atlas-shots" aria-label="南京区市民广场公交漫游地图真实使用截图">
<figure class="capture atlas-map"><figcaption><b>01</b> 南京江宁 · 线路总览<span>MAP</span></figcaption><img src="assets/showcase/atlas-v1/map.webp" width="965" height="620" alt="在高德地图上查看南京区市民广场的经停线路，不同颜色表示各线路的实际走向"></figure>
<figure class="capture atlas-detail"><figcaption><b>02</b> 区市民广场<span>STATION</span></figcaption><img src="assets/showcase/atlas-v1/station.webp" width="385" height="298" alt="南京区市民广场站台详情，列出 8 条线路，包含 816 路和 819 路"></figure>
<figure class="capture atlas-detail"><figcaption><b>03</b> 819 路 · 行车方向<span>STOPS</span></figcaption><img src="assets/showcase/atlas-v1/sequence.webp" width="385" height="287" alt="819 路开往新华公寓场站，共 37 站，图中显示换方向按钮及前七站站序"></figure>
</figure>`}
function panel(t,i){const id=t.id,atlas=id==="route-planner",ready=!i||atlas;return `<section class="exhibit exhibit-${id}" id="${id}" aria-roledescription="幻灯片" aria-labelledby="title-${id}">
<div class="exhibit-inner"><div class="panel-meta"><span><i></i> METROACE <em>/</em> 公交工具集</span><span class="panel-counter">${n(i)} <em>/</em> 05</span></div>
<div class="feature"><div class="feature-copy"><p class="tool-en">${t.en}</p><${i?'h2':'h1'} id="title-${id}">${t.name}</${i?'h2':'h1'}><p class="intro-copy">${t.intro}</p><p class="feature-tags">${t.tags.map(s=>`<span>${s}</span>`).join('')}</p><div class="feature-action"><a class="show-link ${ready?'launch':''}" href="${atlas?'tools/route-planner/':i?'tools/'+id+'.html':'display.html'}">${atlas?'进入公交漫游地图':i?'查看预告':'进入电显模拟器'}${arrow}</a><span class="tool-state ${ready?'available':''}">${ready?'现已开放':'即将推出'}</span></div></div>
${atlas?atlasShots():i?plate(t,i,''):collage()}</div>
</div></section>`;}
const contacts=[
 ['qq','QQ 2032533960','https://wpa.qq.com/msgrd?v=3&amp;uin=2032533960&amp;site=qq&amp;menu=yes'],
 ['xiaohongshu','小红书','https://www.xiaohongshu.com/user/profile/663cdacc00000000030325ee'],
 ['bilibili','B站','https://space.bilibili.com/1447208464?spm_id_from=333.1007.0.0'],
 ['github','GitHub','https://github.com/MetroAceOffical?tab=repositories']
];
function carouselControls(){
 const dots=tools.map((t,i)=>`<a class="slide-dot" href="#${t.id}" aria-label="第 ${i+1} 屏，${t.name}" title="${t.name}"${i===0?' aria-current="true"':''}><span aria-hidden="true"></span></a>`).join('');
 const links=contacts.map(([id,label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="assets/showcase/contact-icons.svg#${id}"/></svg></a>`).join('');
 return `<div class="carousel-nav"><div class="carousel-nav-inner">
<nav class="carousel-pagination" aria-label="切换展示工具"><div class="carousel-pages">${dots}</div><span class="carousel-status" aria-live="polite" aria-atomic="true">01 / 05 · 电显模拟器</span></nav>
<nav class="contact-links" aria-labelledby="contact-title"><span id="contact-title">联系我们</span>${links}</nav>
</div></div>`;
}
function preview(t,i){return wrap(t.name+' · 开发预告 | MetroAce',t.detail,'../',`<main id="content" class="announcement exhibit exhibit-${t.id}"><div class="exhibit-inner"><div class="panel-meta"><span><i></i> METROACE <em>/</em> 工具预告</span><span>${n(i)} / 05</span></div><div class="feature"><div class="feature-copy"><p class="tool-en">${t.en}</p><h1>${t.name}</h1><p class="intro-copy">${t.detail}</p><p class="preview-notice"><strong>即将推出</strong>工具开放后可从这里进入。</p><a class="show-link" href="../#${t.id}">返回工具展示 ${arrow}</a></div>${plate(t,i,'../')}</div></div></main>`);}
mkdirSync(new URL('tools/',root),{recursive:true});
writeFileSync(new URL('index.html',root),wrap('MetroAce 公交工具集','探索电显模拟器、线路规划器、报站模拟器、站牌模拟器和线路图模拟器。','',`<main id="content" class="showcase-main"><div id="tool-carousel" role="region" aria-roledescription="轮播图" aria-label="公交工具展示" tabindex="0">${tools.map(panel).join('\n')}</div>${carouselControls()}</main>`));
tools.slice(1).forEach((t,i)=>writeFileSync(new URL('tools/'+t.id+'.html',root),t.id==='route-planner'?"<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta http-equiv=\"refresh\" content=\"0;url=./route-planner/\"><link rel=\"canonical\" href=\"https://metroace.cn/tools/route-planner/\"><title>公交漫游地图 · MetroAce</title></head><body><p><a href=\"./route-planner/\">进入公交漫游地图</a></p><a href=\"../#route-planner\">返回工具首页</a></body></html>\n":preview(t,i+1)));
