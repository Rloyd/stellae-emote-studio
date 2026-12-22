/* 纯前端 GIF 编码：全局调色板（中位切分）+ 透明色 + LZW。不依赖第三方库，不上传任何数据 */
(function(){
'use strict';
function palette(frames,max){const H=new Map;for(const f of frames)for(let i=0;i<f.length;i+=4){if(f[i+3]<128)continue;const k=(f[i]>>2)<<12|(f[i+1]>>2)<<6|f[i+2]>>2,e=H.get(k);if(e){e[0]++;e[1]+=f[i];e[2]+=f[i+1];e[3]+=f[i+2]}else H.set(k,[1,f[i],f[i+1],f[i+2]])}
 const P=[...H.values()].map(e=>({n:e[0],w:Math.pow(e[0],.6),c:[e[1]/e[0],e[2]/e[0],e[3]/e[0]]}));
 const mk=p=>{let lo=[255,255,255],hi=[0,0,0],w=0;for(const q of p){w+=q.w;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q.c[k]);hi[k]=Math.max(hi[k],q.c[k])}}const d=[(hi[0]-lo[0])*.9,(hi[1]-lo[1])*1.15,(hi[2]-lo[2])*.7],a=d.indexOf(Math.max(...d));return {p,a,s:p.length>1?d[a]*Math.sqrt(w):0}};
 const B=[mk(P)];while(B.length<max){let b=0;for(let i=1;i<B.length;i++)if(B[i].s>B[b].s)b=i;const x=B[b];if(!x.s)break;x.p.sort((m,n)=>m.c[x.a]-n.c[x.a]);let T=0,t=0,i=0;for(const q of x.p)T+=q.w;while(i<x.p.length-1&&t+x.p[i].w<=T/2)t+=x.p[i++].w;i=Math.max(1,Math.min(x.p.length-1,i));B.splice(b,1,mk(x.p.slice(0,i)),mk(x.p.slice(i)))}
 return B.map(b=>{let n=0,c=[0,0,0];for(const q of b.p){n+=q.n;for(let k=0;k<3;k++)c[k]+=q.c[k]*q.n}return c.map(v=>Math.round(v/n))})}
function lzw(ix,bits,out){const clr=1<<bits,end=clr+1;let size=bits+1,next=end+1,buf=0,nb=0,blk=[];const T=new Map;const put=c=>{buf|=c<<nb;nb+=size;while(nb>=8){blk.push(buf&255);buf>>>=8;nb-=8;if(blk.length===255){out.push(255,...blk);blk=[]}}};
 out.push(bits);put(clr);let cur=ix[0];for(let i=1;i<ix.length;i++){const k=cur<<8|ix[i],h=T.get(k);if(h!==undefined){cur=h;continue}put(cur);if(next<4096){if(next===1<<size)size++;T.set(k,next++)}else{put(clr);T.clear();next=end+1;size=bits+1}cur=ix[i]}
 put(cur);if(next===1<<size&&size<12)size++;put(end);if(nb>0)blk.push(buf&255);if(blk.length)out.push(blk.length,...blk);out.push(0)}
/* frames: [Uint8ClampedArray RGBA]，返回 Blob */
function encode(frames,w,h,fps,colors,note){const pal=palette(frames,Math.min(255,colors-1)),tr=pal.length;let bits=2;while(1<<bits<tr+1)bits++;const n=1<<bits,out=[],s=t=>{for(const c of t)out.push(c.charCodeAt(0))},u=v=>out.push(v&255,v>>8);
 s('GIF89a');u(w);u(h);out.push(0xF0|bits-1,tr,0);for(let i=0;i<n;i++)out.push(...(pal[i]||[0,0,0]));out.push(0x21,0xFF,11);s('NETSCAPE2.0');out.push(3,1,0,0,0);if(note){out.push(0x21,0xFE,note.length);s(note);out.push(0)}
 const L=new Int16Array(262144).fill(-1),near=(r,g,b)=>{const k=(r>>2)<<12|(g>>2)<<6|b>>2;if(L[k]>=0)return L[k];let m=1e9,j=0;for(let i=0;i<tr;i++){const p=pal[i],d=(p[0]-r)**2*.8+(p[1]-g)**2*1.3+(p[2]-b)**2*.6;if(d<m){m=d;j=i}}return L[k]=j};
 const chunks=[new Uint8Array(out.splice(0))];frames.forEach((f,q)=>{const d=Math.round((q+1)*100/fps)-Math.round(q*100/fps),ix=new Uint8Array(w*h);let x0=w,y0=h,x1=0,y1=0;for(let i=0,p=0;i<ix.length;i++,p+=4){if(f[p+3]<128)ix[i]=tr;else{ix[i]=near(f[p],f[p+1],f[p+2]);const x=i%w,y=i/w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<x0){x0=y0=x1=y1=0}const ww=x1-x0+1,hh=y1-y0+1,c=new Uint8Array(ww*hh);for(let y=0;y<hh;y++)c.set(ix.subarray((y+y0)*w+x0,(y+y0)*w+x0+ww),y*ww);
  out.push(0x21,0xF9,4,2<<2|1);u(d);out.push(tr,0,0x2C);u(x0);u(y0);u(ww);u(hh);out.push(0);lzw(c,bits,out);chunks.push(new Uint8Array(out.splice(0)))});
 chunks.push(new Uint8Array([0x3B]));return new Blob(chunks,{type:'image/gif'})}
window.XGIF={encode};
})();
