export const DEFAULT_GIF_FPS=50;
// GIF 的延迟单位是百分之一秒；累计取整避免帧时长的长期漂移。
export function frameDelays(count,fps) {
  if(!Number.isInteger(count) || count<1 || !Number.isFinite(fps) || fps<=0 || fps>100)throw new Error('无效的帧率或帧数');
  return Array.from({length:count},(_,i)=>Math.round((i+1)*100/fps)-Math.round(i*100/fps));
}
export function frameSchedule(start,end,fps=DEFAULT_GIF_FPS) {
  if(!Number.isFinite(start) || !Number.isFinite(end) || start<0 || end<=start || !Number.isFinite(fps) || fps<=0 || fps>120)throw new Error('无效的导出时间或帧率');
  fps=Math.min(fps,100);
  const total=Math.round((end-start)*100);if(total<1)throw new Error('导出时间过短');
  const schedule=[];let previous=0;
  for(let i=0;previous<total;i++){
    const next=Math.min(total,Math.round((i+1)*100/fps)),delay=next-previous;
    if(delay>0)schedule.push({time:start+i/fps,delay});previous=next;
  }
  // A 10 ms tail can be played as 100 ms. Hold the previous frame instead.
  if(fps===50 && schedule.at(-1).delay===1){
    if(schedule.length===1)schedule[0].delay=2;
    else {schedule.pop();schedule.at(-1).delay++;}
  }
  return schedule;
}
function word(value){return [value&255,(value>>8)&255];}
const ascii=value=>[...value].map(char=>char.charCodeAt(0));
function palette(colors){
  const data=[0,0,0];
  for(let index=0;index<255;index++){const q=Math.round(index*255/254);data.push(Math.round(((q>>5)&7)*255/7),Math.round(((q>>2)&7)*255/7),Math.round((q&3)*255/3));}
  const exact=new Map(),used=new Set();
  for(const color of colors){
    if(typeof color!=='string' || !/^#[0-9a-f]{6}$/i.test(color))continue;
    const value=parseInt(color.slice(1),16);if(exact.has(value))continue;
    const r=value>>16,g=(value>>8)&255,b=value&255;let best=0,distance=Infinity;
    for(let i=1;i<256;i++){if(used.has(i))continue;const d=(data[i*3]-r)**2+(data[i*3+1]-g)**2+(data[i*3+2]-b)**2;if(d<distance){best=i;distance=d;}}
    if(!best)break;used.add(best);exact.set(value,best);data.splice(best*3,3,r,g,b);
  }
  return {data,exact};
}
function pixelsToCodes(rgba,exact){
  const bytes=[],dictionary=new Map();let bits=0,buffer=0,width=9,decoderNext=258,decoderHasPrevious=false,next=258;
  // 根据解码器的字典进度决定位宽，避免阈值处编码与解码不同步。
  const write=code=>{
    buffer|=code<<bits;bits+=width;while(bits>=8){bytes.push(buffer&255);buffer>>>=8;bits-=8;}
    if(code===256){width=9;decoderNext=258;decoderHasPrevious=false;}
    else if(code!==257){if(decoderHasPrevious && decoderNext<4096){decoderNext++;if(decoderNext===(1<<width) && width<12)width++;}decoderHasPrevious=true;}
  };
  const colorAt=i=>{
    const q=(rgba[i]>>5)<<5 | (rgba[i+1]>>5)<<2 | (rgba[i+2]>>6);
    const color=rgba[i]<<16 | rgba[i+1]<<8 | rgba[i+2];
    return rgba[i+3]<128?0:exact.get(color)??1+Math.round(q*254/255);
  };
  write(256);let prefix=colorAt(0);
  for(let i=4;i<rgba.length;i+=4){
    const pixel=colorAt(i),key=prefix*256+pixel,known=dictionary.get(key);
    if(known!==undefined){prefix=known;continue;}
    write(prefix);
    if(next<4096)dictionary.set(key,next++);else{write(256);dictionary.clear();next=258;}
    prefix=pixel;
  }
  write(prefix);write(257);if(bits)bytes.push(buffer&255);return bytes;
}
export class GifEncoder {
  constructor(width,height,loop=true,colors=[]) {
    if(!Number.isInteger(width) || width<1 || width>65535 || !Number.isInteger(height) || height<1 || height>65535)throw new Error('无效的 GIF 画面');
    const selected=palette(colors);this.exact=selected.exact;this.width=width;this.height=height;this.count=0;this.chunks=[Uint8Array.from([...ascii('GIF89a'),...word(width),...word(height),0xf7,0,0,...selected.data])];
    if(loop)this.chunks.push(Uint8Array.from([0x21,0xff,11,...ascii('NETSCAPE2.0'),3,1,0,0,0]));
  }
  addFrame(frame,delay) {
    if(!frame || frame.length!==this.width*this.height*4 || !Number.isInteger(delay) || delay<1 || delay>65535)throw new Error('无效的 GIF 帧');
    const compressed=pixelsToCodes(frame,this.exact),data=[0x21,0xf9,4,9,...word(delay),0,0,0x2c,0,0,0,0,...word(this.width),...word(this.height),0,8];
    for(let at=0;at<compressed.length;at+=255){const size=Math.min(255,compressed.length-at);data.push(size,...compressed.slice(at,at+size));}
    data.push(0);this.chunks.push(Uint8Array.from(data));this.count++;
  }
  finish() {
    if(!this.count)throw new Error('GIF 没有画面');
    const chunks=[...this.chunks,Uint8Array.of(0x3b)],output=new Uint8Array(chunks.reduce((sum,chunk)=>sum+chunk.length,0));let at=0;for(const chunk of chunks){output.set(chunk,at);at+=chunk.length;}return output;
  }
}
export function encodeGif({width,height,frames,fps=DEFAULT_GIF_FPS,loop=true,delays:customDelays,colors=[]}) {
  if(!Array.isArray(frames))throw new Error('无效的 GIF 画面');
  const delays=customDelays??frameDelays(frames.length,fps);if(!Array.isArray(delays) || delays.length!==frames.length)throw new Error('无效的 GIF 帧延迟');
  const encoder=new GifEncoder(width,height,loop,colors);for(let i=0;i<frames.length;i++)encoder.addFrame(frames[i],delays[i]);return encoder.finish();
}
