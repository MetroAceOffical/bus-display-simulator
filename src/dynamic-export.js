import { frameProject, programBounds, validateProgram } from './dynamic-program.js?v=v3-69';
import { DEFAULT_GIF_FPS, GifEncoder, frameSchedule } from './gif-encode.js?v=v3-87';
import { renderProject } from './render-project.js?v=v3-83';

// 指定裁剪框始终以节目坐标为基准，确保所有帧的画面大小和位置一致。
export async function exportProgramGif(program,{start=0,end=program.duration,fps=DEFAULT_GIF_FPS,crop=programBounds(program),scale=1,background=null,bitmapFonts=[],userFontReady=false,onProgress=()=>{},signal}={}) {
  if(!validateProgram(program).ok || end>program.duration || !crop)throw new Error('节目或导出范围无效');
  if(background!==null && !/^#[0-9a-f]{6}$/i.test(background))throw new Error('背景颜色无效');
  frameProject(program,start,crop);
  if(!Number.isInteger(scale) || scale<1 || scale>8 || crop.width*scale>4096 || crop.height*scale>4096)throw new Error('导出放大后的宽高不能超过 4096 像素');
  if(Number.isFinite(fps) && crop.width*crop.height*scale*scale*Math.ceil((end-start)*Math.min(fps,100))>300000000)throw new Error('导出内容过大，请缩小范围、缩短时间或降低帧率');
  const schedule=frameSchedule(start,end,fps);
  const colors=new Set(background?[background]:[]),add=region=>{colors.add(region.on);colors.add(region.off);colors.add(region.background);};
  if(program.kind==='bus-display-region-program')program.segments.forEach(part=>add(part.region));
  else for(const clip of program.clips){clip.project.regions.forEach(add);for(const track of clip.tracks)for(const part of track.clips)add(part.region);}
  const canvas=document.createElement('canvas'),scaled=document.createElement('canvas'),encoder=new GifEncoder(crop.width*scale,crop.height*scale,program.loop,colors);scaled.width=crop.width*scale;scaled.height=crop.height*scale;
  for(let i=0;i<schedule.length;i++){
    if(signal?.aborted)throw new DOMException('已取消导出','AbortError');
    const frame=frameProject(program,schedule[i].time,crop);
    if(frame.regions.some(region=>region.bitmapFontId && !bitmapFonts.some(font=>font.id===region.bitmapFontId)))throw new Error('缺少点阵字库，请先导入后再导出');
    if(!userFontReady && frame.regions.some(region=>region.font==='custom'))throw new Error('本地字体未加载，请先加载字体后再导出');
    renderProject(canvas,frame,bitmapFonts);
    const context=canvas.getContext('2d');
    if(background){context.save();context.globalCompositeOperation='destination-over';context.fillStyle=background;context.fillRect(0,0,crop.width,crop.height);context.restore();}
    let output=context;if(scale!==1){output=scaled.getContext('2d');output.clearRect(0,0,scaled.width,scaled.height);output.imageSmoothingEnabled=false;output.drawImage(canvas,0,0,scaled.width,scaled.height);}
    encoder.addFrame(output.getImageData(0,0,crop.width*scale,crop.height*scale).data,schedule[i].delay);onProgress((i+1)/schedule.length);
    if(i%5===4)await new Promise(resolve=>setTimeout(resolve,0));
  }
  return encoder.finish();
}
