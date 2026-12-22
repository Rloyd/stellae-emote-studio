/* 星黎 2D 绑定引擎：图层网格 + 参数变形 + 弹簧物理 + WebGL2 渲染。坐标系 = J 立绘原图像素（1254×1254） */
(function(){
'use strict';
const S=1254, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
/* ---------- 参数表：[参数名, 显示名, 最小, 最大, 默认] ---------- */
const PARAMS=[
 ['姿态',[['ParamAngleX','角度 X',-30,30,0],['ParamAngleY','角度 Y',-30,30,0],['ParamAngleZ','角度 Z',-30,30,0],['ParamBodyAngleX','身体旋转 X',-10,10,0],['ParamBodyAngleZ','身体旋转 Z',-10,10,0],['ParamBreath','呼吸',0,1,0]]],
 ['眼睛',[['ParamEyeLOpen','左眼 开闭',0,1.2,1],['ParamEyeROpen','右眼 开闭',0,1.2,1],['ParamEyeLSmile','左眼 微笑',0,1,0],['ParamEyeRSmile','右眼 微笑',0,1,0],['ParamEyeBallX','眼珠 X',-1,1,0],['ParamEyeBallY','眼珠 Y',-1,1,0],['ParamEyeBallForm','眼珠 缩放',-1,1,0]]],
 ['眉毛',[['ParamBrowLY','左眉 上下',-1,1,0],['ParamBrowRY','右眉 上下',-1,1,0],['ParamBrowLAngle','左眉 角度',-1,1,0],['ParamBrowRAngle','右眉 角度',-1,1,0],['ParamBrowLForm','左眉 变形',-1,1,0],['ParamBrowRForm','右眉 变形',-1,1,0]]],
 ['嘴·脸颊',[['ParamMouthForm','嘴 变形',-1,1,0],['ParamMouthOpenY','嘴 开合',0,1,0],['ParamCheek','脸红',0,1,0]]],
 ['摇动（物理输出）',[['ParamHairFront','刘海 摇动',-1,1,0],['ParamHairSide','侧发 摇动',-1,1,0],['ParamHairBack','后发 摇动',-1,1,0],['ParamRibbon','领结 摇动',-1,1,0],['ParamBadge','工作牌 摇动',-1,1,0],['ParamCord','饰绳 摇动',-1,1,0]]],
];
const DEF={}; PARAMS.forEach(g=>g[1].forEach(p=>DEF[p[0]]={name:p[1],min:p[2],max:p[3],def:p[4]}));
const IDS=Object.keys(DEF);
/* ---------- 表情：想加新表情，照着加一行就行 ---------- */
const E2=(o)=>{const r={};for(const k in o){if(k==='Eye'){r.ParamEyeLOpen=r.ParamEyeROpen=o[k]}else if(k==='Smile'){r.ParamEyeLSmile=r.ParamEyeRSmile=o[k]}else if(k==='BrowY'){r.ParamBrowLY=r.ParamBrowRY=o[k]}else if(k==='BrowA'){r.ParamBrowLAngle=r.ParamBrowRAngle=o[k]}else if(k==='BrowF'){r.ParamBrowLForm=r.ParamBrowRForm=o[k]}else r['Param'+k]=o[k]}return r};
const EXPR={
 '通常':E2({}),
 '微笑':E2({Smile:.85,Eye:.8,MouthForm:1,BrowY:.22,BrowF:.35,Cheek:.4,AngleY:1.5,AngleZ:2.5}),
 '大笑':E2({Smile:1,Eye:0,MouthForm:1,MouthOpenY:1,BrowY:.5,BrowF:.5,Cheek:.72,AngleY:4,AngleZ:-2}),
 '闭眼':E2({Eye:0,MouthForm:.25,AngleY:-3,BrowY:-.1}),
 '惊讶':E2({Eye:1.2,BrowY:1,BrowF:.8,MouthOpenY:.72,MouthForm:-.15,EyeBallForm:-.65,AngleY:6}),
 '害羞':E2({Cheek:1,AngleY:-9.5,AngleX:7,AngleZ:-6.5,Eye:.7,Smile:.26,MouthForm:.36,EyeBallX:.6,EyeBallY:-.28,BrowY:-.05,BrowA:.6,BodyAngleX:2.2}),
 '悲伤':E2({AngleY:-10.5,AngleZ:-4.5,BrowY:.1,BrowA:1,BrowF:-.6,MouthForm:-.75,Eye:.66,EyeBallY:-.4}),
 '半睁眼':E2({Eye:.48,BrowY:-.55,BrowA:-.25,MouthForm:-.45,EyeBallX:.25,AngleZ:3}),
};
/* ---------- 动作：时间为秒，值为叠加量；eye 为开闭乘数 ---------- */
const MOTION={
 '点头':{d:1.5,k:{ParamAngleY:[[0,0],[.28,-17],[.58,5],[.88,-12],[1.2,1.5],[1.5,0]],ParamBodyAngleX:[[0,0],[.5,1],[1.5,0]]}},
 '歪头':{d:2.4,k:{ParamAngleZ:[[0,0],[.5,17],[1.7,16],[2.4,0]],ParamAngleX:[[0,0],[.5,-6],[1.7,-5],[2.4,0]],ParamBodyAngleZ:[[0,0],[.6,2.5],[1.7,2.5],[2.4,0]],ParamMouthForm:[[0,0],[.5,.5],[1.7,.5],[2.4,0]]}},
 '风':{d:3.6,wind:1,k:{ParamAngleX:[[0,0],[.6,-5],[2.4,-4],[3.6,0]],ParamAngleZ:[[0,0],[.7,3],[2.6,2],[3.6,0]]},eye:[[0,1],[.35,1],[.6,.8],[2.4,.84],[3.2,1]]},
 '眨眼':{d:.95,k:{},eye:[[0,1],[.09,0],[.16,0],[.32,1],[.5,1],[.59,0],[.66,0],[.86,1],[.95,1]]},
 '深呼吸':{d:4.2,k:{ParamBreath:[[0,0],[1.5,1.6],[2.1,1.6],[3.6,-.4],[4.2,0]],ParamAngleY:[[0,0],[1.5,7],[2.1,7],[3.4,-5],[4.2,0]]},eye:[[0,1],[.9,1],[1.4,0],[2.9,0],[3.3,1]]},
 '注视':{d:3,gaze:1,k:{ParamEyeBallForm:[[0,0],[.5,.5],[2.4,.5],[3,0]],ParamAngleY:[[0,0],[.6,4],[2.4,4],[3,0]],ParamMouthForm:[[0,0],[.6,.45],[2.4,.45],[3,0]],ParamCheek:[[0,0],[1,.5],[2.4,.5],[3,0]]}},
 _head:{d:2.3,k:{ParamAngleY:[[0,0],[.35,-7],[1.7,-6],[2.3,0]],ParamAngleZ:[[0,0],[.5,3.5],[1.1,-3],[1.7,2],[2.3,0]],ParamMouthForm:[[0,0],[.3,.8],[1.8,.8],[2.3,0]],ParamCheek:[[0,0],[.4,.5],[1.8,.5],[2.3,0]],ParamEyeLSmile:[[0,0],[.16,1],[1.9,1],[2.3,0]],ParamEyeRSmile:[[0,0],[.16,1],[1.9,1],[2.3,0]]},eye:[[0,1],[.2,0],[1.75,0],[2.05,1]]},
 _cheekL:{d:2.5,k:{ParamCheek:[[0,0],[.25,1],[2,1],[2.5,0]],ParamEyeBallX:[[0,0],[.3,.8],[1.9,.8],[2.4,0]],ParamEyeBallY:[[0,0],[.3,-.35],[1.9,-.35],[2.4,0]],ParamAngleX:[[0,0],[.4,9],[1.9,8],[2.5,0]],ParamAngleY:[[0,0],[.4,-6],[1.9,-5],[2.5,0]],ParamBrowLAngle:[[0,0],[.3,.7],[1.9,.7],[2.5,0]],ParamBrowRAngle:[[0,0],[.3,.7],[1.9,.7],[2.5,0]]},eye:[[0,1],[.1,.35],[.35,.8],[2,.8],[2.4,1]]},
 _hairclip:{d:2.2,k:{ParamAngleZ:[[0,0],[.4,-14],[1.5,-13],[2.2,0]],ParamAngleX:[[0,0],[.4,7],[1.5,6],[2.2,0]],ParamEyeBallX:[[0,0],[.25,.6],[1.5,.6],[2.1,0]],ParamEyeBallY:[[0,0],[.25,.5],[1.5,.5],[2.1,0]],ParamMouthForm:[[0,0],[.4,.6],[1.6,.6],[2.2,0]]}},
 _bow:{d:2.3,bow:1,k:{ParamAngleY:[[0,0],[.35,-17],[1.5,-15],[2.3,0]],ParamEyeBallY:[[0,0],[.25,-.8],[1.5,-.8],[2.1,0]],ParamMouthOpenY:[[0,0],[.3,.5],[1.3,.4],[1.9,0]],ParamMouthForm:[[0,0],[.3,-.2],[1.3,-.1],[2,0]],ParamBrowLY:[[0,0],[.25,.8],[1.4,.7],[2.1,0]],ParamBrowRY:[[0,0],[.25,.8],[1.4,.7],[2.1,0]],ParamCheek:[[0,0],[.5,.6],[1.6,.6],[2.3,0]]}},
 _badge:{d:2.2,badge:1,k:{ParamAngleY:[[0,0],[.4,-12],[1.5,-11],[2.2,0]],ParamAngleX:[[0,0],[.4,12],[1.5,11],[2.2,0]],ParamEyeBallX:[[0,0],[.25,.6],[1.5,.6],[2,0]],ParamEyeBallY:[[0,0],[.25,-.7],[1.5,-.7],[2,0]],ParamMouthForm:[[0,0],[.4,.7],[1.6,.7],[2.2,0]]}},
 _shoulderL:{d:2.2,k:{ParamAngleX:[[0,0],[.4,-21],[1.5,-19],[2.2,0]],ParamAngleY:[[0,0],[.4,-6],[1.5,-6],[2.2,0]],ParamEyeBallX:[[0,0],[.2,-.9],[1.5,-.8],[2.1,0]],ParamBodyAngleX:[[0,0],[.5,-4],[1.5,-4],[2.2,0]]}},
 _shoulderR:{d:2.2,k:{ParamAngleX:[[0,0],[.4,21],[1.5,19],[2.2,0]],ParamAngleY:[[0,0],[.4,-6],[1.5,-6],[2.2,0]],ParamEyeBallX:[[0,0],[.2,.9],[1.5,.8],[2.1,0]],ParamBodyAngleX:[[0,0],[.5,4],[1.5,4],[2.2,0]]}},
};
MOTION._cheekR={...MOTION._cheekL,k:{...MOTION._cheekL.k,ParamEyeBallX:MOTION._cheekL.k.ParamEyeBallX.map(([t,v])=>[t,-v]),ParamAngleX:MOTION._cheekL.k.ParamAngleX.map(([t,v])=>[t,-v])}};
/* 单调三次插值，时间轴曲线与动作共用 */
function curve(ks,t){const n=ks.length;if(!n)return 0;if(t<=ks[0][0])return ks[0][1];if(t>=ks[n-1][0])return ks[n-1][1];let i=0;while(t>ks[i+1][0])i++;
 const sl=j=>(ks[j+1][1]-ks[j][1])/Math.max(1e-6,ks[j+1][0]-ks[j][0]),m=j=>{if(j<=0||j>=n-1)return 0;const a=sl(j-1),b=sl(j);return a*b<=0?0:2*a*b/(a+b)};
 const h=ks[i+1][0]-ks[i][0],u=(t-ks[i][0])/h,u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*ks[i][1]+(u3-2*u2+u)*h*m(i)+(-2*u3+3*u2)*ks[i+1][1]+(u3-u2)*h*m(i+1)}

class Rig{
 constructor(canvas,data,images){this.cv=canvas;this.setup(data,images);
  this.v={};this.auto={};this.over={};IDS.forEach(k=>{this.v[k]=DEF[k].def;this.auto[k]=DEF[k].def});
  this.expr='通常';this.ex={};IDS.forEach(k=>this.ex[k]=DEF[k].def);this.motions=[];this.t=0;this.look={x:0,y:0,on:false};this.lk={hx:0,hy:0,ex:0,ey:0,vx:0,vy:0};
  this.flags={mesh:false,grid:true,physics:true,idle:true};this.view={zoom:1,x:0,y:0};this.vt={zoom:1,x:0,y:0};this.track=null;this.seed=20261221;this.nextBlink=2.2;this.blinkT=-1;this.glow=0;
  this.spr={};for(const k of ['front','side','side2','back','back2','bow','badge','cord','star'])this.spr[k]={p:0,v:0};this.wind=0;this.kick={bow:0,badge:0};this.initEyes();this.initGL()}
 setup(data,images){this.data=data;this.htop=data.top??62;this.images={...images};this.eyes=data.eyes;this.line=data.line;this.round=!!data.round;this.sarc=data.sarc||15.5;this.lw=data.lw||1.3;this.R={rx:226,up:352,dn:300,b:150,near:20,...data.turn};this.mth={x:0,y:0,w:1,c:1,lip:1,mid:[202,104,108],end:[74,20,30],sm:13,ws:1.04,up:3,big:1,in:['#a8202e','#c5333f','#f07a7a'],...data.mouth};this.mk=null;this.layers=data.layers.map(l=>({...l}));this.layers.forEach(l=>{if(/^crease/.test(l.id))l.hidden=true});this.outfit=data.outfit||'J';this.vis={};this.layers.forEach(l=>this.vis[l.id]=true);this.vis.mouth=true;this.vis0={...this.vis}}
 /* 换图层后重新载入，保留当前表情和参数 */
 load(data,images){const o=this.outfit,v=this.vis;for(const l of this.draw)if(l.tex){this.gl.deleteTexture(l.tex);[l.b,l.i,l.li].forEach(b=>this.gl.deleteBuffer(b))}this.setup(data,images);this.outfit=o;for(const k in v)if(k in this.vis)this.vis[k]=v[k];this.initEyes();this.initGL();this.mk=null}
 rnd(){this.seed=(this.seed*1664525+1013904223)>>>0;return this.seed/4294967296}
 /* ---------- 眼睑曲线 ---------- */
 initEyes(){this.eye={};for(const s of ['L','R']){const e=this.eyes[s],N=26,x0=e.U[0][0],x1=e.U[e.U.length-1][0],U=[],L=[],X=[];const low=e.L;
   const f=(pts,x)=>{for(let i=0;i<pts.length-1;i++)if(x<=pts[i+1][0]+1e-6&&pts[i+1][0]>pts[i][0])return curve(pts,x);return pts[pts.length-1][1]};
   const mono=p=>{const o=[p[0]];for(const q of p.slice(1))if(q[0]>o[o.length-1][0]+.01)o.push(q);else o[o.length-1]=[o[o.length-1][0],q[1]];return o};const um=mono(e.U),lm=mono(low);
   for(let i=0;i<=N;i++){const x=lerp(x0,x1,.5-.5*Math.cos(Math.PI*i/N));X.push(x);U.push(f(um,x));L.push(Math.max(f(lm,x),U[i]))}
   this.eye[s]={X,U,L,N,x0,x1,c0:e.U[0][1],c1:e.U[e.U.length-1][1],cx:e.cx,cy:e.cy}}}
 lidAt(s,x){const e=this.eye[s],open=this.v[s==='L'?'ParamEyeLOpen':'ParamEyeROpen'],sml=this.v[s==='L'?'ParamEyeLSmile':'ParamEyeRSmile'];
  const xx=clamp(x,e.x0,e.x1);let i=0;while(i<e.N-1&&e.X[i+1]<xx)i++;const u=clamp((xx-e.X[i])/(e.X[i+1]-e.X[i]),0,1),U=lerp(e.U[i],e.U[i+1],u),L=lerp(e.L[i],e.L[i+1],u);
  const t=(xx-e.x0)/(e.x1-e.x0),arc=Math.sin(Math.PI*clamp(t,0,1)),base=lerp(e.c0,e.c1,t),oc=s==='L'?1-t:t,ic=(1-oc)*6;
  const kd=base+9+arc*14+oc*3+ic, ku=base+18-arc*this.sarc+oc*3+ic*.5, K=lerp(kd,ku,sml);let Lw=L-sml*(3+(L-U)*.11)*Math.pow(arc,.7)*clamp(open*1.4,0,1);const ba=Math.max(0,this.v[s==='L'?'ParamBrowLAngle':'ParamBrowRAngle']);
  let C=open<=1?lerp(K,U,open):U-(open-1)*26*arc;if(ba>0&&open<1)C=Math.max(U,C+ba*(oc*17-9)*4*open*(1-open)*(1-sml));Lw=lerp(K,Lw,sm(open*2.2));return {U,C,L:Math.max(Lw,Math.min(C,K)),K,open}}
 /* ---------- 变形 ---------- */
 pre(){const v=this.v,d=Math.PI/180;const p=this.pr={};p.yaw=v.ParamAngleX/30*.45;p.pit=v.ParamAngleY/30*.40;p.rz=v.ParamAngleZ*.52*d;p.sy=Math.sin(p.yaw);p.cy=Math.cos(p.yaw);p.sp=Math.sin(p.pit);p.cp=Math.cos(p.pit);p.bx=v.ParamBodyAngleX+v.ParamAngleX*.07;p.bz=v.ParamBodyAngleZ*.42*d;p.br=v.ParamBreath;
  const o=this.body(637,700);p.hx=o[0]-637+v.ParamAngleX*.3;p.hy=o[1]-700-p.br*1.2-v.ParamAngleY*.34;p.hr=p.rz+p.bz*.9;p.chr=Math.cos(p.hr);p.shr=Math.sin(p.hr);p.c2=Math.cos(p.hr*.35);p.s2=Math.sin(p.hr*.35)}
 body(x,y){const p=this.pr,w=sm((1254-y)/430),b=p.br;let X=x,Y=y;X=637+(X-637)*(1+.006*b*Math.exp(-Math.pow((y-930)/170,2)));Y-=4.6*b*w;
  const u=(x-637)/480,cyl=Math.sqrt(Math.max(0,1-u*u));X+=p.bx*(1.7*w+cyl*1.5*sm((1254-y)/200));Y+=Math.abs(p.bx)*.12*w;
  const a=p.bz*w,c=Math.cos(a),s=Math.sin(a),dx=X-637,dy=Y-1254;return [637+dx*c-dy*s,1254+dx*s+dy*c]}
 /* 头部转动。参考 LivLiv Player（Apache-2.0）公开的思路，代码为自写：
    脸是有前后深度的曲面，转头时近侧展开、远侧收窄；头发越靠外轮廓越不压扁（后脑勺会补进来），下巴和鼻子一起走；垂到身上的长发只跟一部分。
    k=曲面强度，z=额外前后位置（正数更靠前），hang=头发垂坠，hair=按头发处理 */
 depth(x,y){const u=(x-637)/this.R.rx,v=y<392?(392-y)/this.R.up:(y-392)/this.R.dn,a=Math.max(0,1-Math.pow(Math.abs(u),2.2)),f=(a+Math.sqrt(a*a+.004)-.063)/1.94,g=1-Math.pow(Math.min(1,v),y<392?2.4:3)*(y<392?1:.2);return f*g}
 head(x,y,k,z,hang,hair){const p=this.pr,cx=637,cy=392;let yy=y,ext=0,rest=1;if(hang&&y>470){ext=y-470;yy=470;rest=1-.62*sm((y-560)/230)}
  const dx0=x-cx,au=Math.abs(dx0)/this.R.rx,d=this.depth(x,yy),Z=d*this.R.b*k+z*(hair&&z>0?.25+.75*d:1);
  /* 近侧脸缘往耳朵方向留，远侧收进去 */
  const near=hair||!k?0:-Math.sign(p.sy*dx0)>0?this.R.near*sm((au-.5)/.32)*Math.abs(p.sy)*Math.sign(p.sy):0;
  const c=hair?lerp(p.cy,1+(1-p.cy)*.25,sm((au-.55)/.5)):p.cy;
  const sx=Z*p.sy*rest-near,z2=Z*p.cy-dx0*p.sy*(k?.55:.2)*(hair?1-sm((au-.6)/.5):1);
  let X=cx+dx0*c+sx,Y=cy+(yy-cy)*p.cp-z2*p.sp;const px=637,py=668;let dx=X-px,dy=Y-py;X=px+dx*p.chr-dy*p.shr;Y=py+dx*p.shr+dy*p.chr;
  if(ext){X+=-ext*p.s2;Y+=ext*p.c2}return [X+p.hx,Y+p.hy]}
 deform(l,x,y){const v=this.v,q=this.sw,id=l.base||l.id;if(l.soft)for(const s of l.soft){const u=(x-s.x)/s.r;if(u*u<1&&y>s.y0){const t=clamp((y-s.y0)/(s.y1-s.y0),0,1),w=(1-u*u)*(1-u*u)*t*t*(3-2*t)*(y>s.y1?Math.max(0,1-(y-s.y1)/(s.fade||60)):1);x+=q[s.k]*s.a*w;y+=-Math.abs(q[s.k])*s.a*.22*w}}switch(id){
  case 'hair_back':{const w=sm((y-300)/520),w2=w*w;const fl=this.wind*w2*Math.sin(this.t*6.1-y*.010+x*.013)*7;return this.head(x+q.back*w*16+q.back2*w2*16+fl,y-Math.abs(q.back)*w2*4,-.1,-46,1,1)}
  case 'hair_sideL':case 'hair_sideR':{const s=(y-300)/520,w=clamp(s,0,1),inner=y<530&&(id==='hair_sideL'?x>430:x<830)?1:0;const ww=w*w*(3-2*w),fl=this.wind*ww*Math.sin(this.t*7.3-y*.011+x*.018)*6;return this.head(x+q.side*ww*20+q.side2*ww*w*20+fl,y-Math.abs(q.side)*ww*4.5-Math.abs(q.side2)*ww*w*3,1,22,1,1)}
  case 'hair_bangs':{let w=sm((y-240)/190);if(l.edge)w*=sm((x-440)/90)*sm((820-x)/90);const c=1+.25*Math.sin(x*.021),fl=this.wind*w*Math.sin(this.t*8.1+x*.03)*2.2;return this.head(x+q.front*w*13*c+fl,y-Math.abs(q.front)*w*1.5,1,34,1,1)}
  case 'shade':{const w=sm((y-240)/190);return this.head(x+q.front*w*9,y,1,8,0)}
  case 'hair_top':return this.head(x,y,1,28,0,1);
  case 'bunny':case 'pin':{const cx=l.c?l.c[0]:id==='bunny'?790:463,cy=l.c?l.c[1]:id==='bunny'?225:285,a=(l.c?l.sw||0:id==='bunny'?.06:0)*q.front*sm((y-cy+10)/90);const o=this.head(cx,cy,1,30,0,1),e=this.head(cx+20,cy,1,30,0,1),f=this.head(cx,cy+20,1,30,0,1);const dx=x-cx+a*-(y-cy)*1.4,dy=y-cy,ex=(e[0]-o[0])/20,ey=(e[1]-o[1])/20,q0=Math.hypot(ex,ey)||1,q1=clamp(q0,.8,1.04)/q0;return [o[0]+ex*q1*dx+(f[0]-o[0])/20*dy,o[1]+ey*q1*dx+(f[1]-o[1])/20*dy]}
  /* 帽子、护目镜这类头饰：跟着头转，帽尖按高度晃一点 */
  case 'hat':{const t=clamp((l.tip-y)/(l.tip-l.y+1),0,1),w=t*t*(l.sw||0);return this.head(x+q.front*w*22,y+Math.abs(q.front)*w*5,1,l.z===undefined?34:l.z,0,1)}
  case 'charm':{const t=sm((y-l.cy)/Math.max(30,l.y+l.h-l.cy));return this.head(x+q.side*t*(l.sw||10),y-Math.abs(q.side)*t*2,1,l.z===undefined?30:l.z,0,1)}
  case 'ears':return this.head(x,y,.78,-3,0);
  case 'face':return this.head(x,y,1,0,0);
  case 'blush':return this.head(x,y,1,2,0);
  case 'nose':return this.head(x,y,1,26,0);
  case 'mouth':return this.head(x,y,1,9,0);
  case 'browL':case 'browR':{const L=id==='browL',c=L?558:726,h=L?40:38,t=clamp((x-c)/h,-1,1)*(L?1:-1);const by=v[L?'ParamBrowLY':'ParamBrowRY'],ba=v[L?'ParamBrowLAngle':'ParamBrowRAngle'],bf=v[L?'ParamBrowLForm':'ParamBrowRForm'];
    let Y=y-by*11-ba*t*7.5-ba*1.5;Y+=-bf*(1-t*t)*4+bf*1.6;return this.head(x+(L?1:-1)*(ba>0?ba*1.5:-ba*2),Y,1,11,0)}
  case 'lashL':case 'lashR':{const s=id[4],e=this.lidAt(s,x),dy=e.C-e.U,o=clamp(e.open,0,1),r=y-e.U;let Y=e.C+r*lerp(.4,1,Math.pow(o,1.5));const oc=s==='L'?clamp((e0=>(e0-x)/30)(this.eye.L.x0+12),0,1):clamp((x-(this.eye.R.x1-12))/30,0,1);if(r>0)Y=e.C+r*lerp(.45,1,o);Y+=oc*(1-o)*3;return this.head(x,Y,1,5,0)}
  case 'creaseL':case 'creaseR':{const e=this.lidAt(id[6],x);return this.head(x,y+(e.C-e.U)*.6,1,5,0)}
  case 'neck':{const w=sm((700-y)/88);const b=this.body(x,y),h=this.head(x,y,0,26,0);return [lerp(b[0],h[0],w),lerp(b[1],h[1],w)]}
  case 'body':{const b=this.body(x,y),w=.34*sm((735-y)/85)*sm(1-Math.abs(x-637)/130);if(w>0){const h=this.head(x,y,0,26,0);return [lerp(b[0],h[0],w),lerp(b[1],h[1],w)]}return b}
  case 'bodyT':{const b=this.body(x,y),n=l.nk||[700,88,98,32],w=sm((n[0]-y)/n[1])*sm((n[2]-Math.abs(x-635))/n[3]);if(w>0){const h=this.head(x,y,0,26,0);return [lerp(b[0],h[0],w),lerp(b[1],h[1],w)]}return b}
  case 'bow':{const u=(x-637)/140,w=Math.min(1,Math.abs(u)),t=sm((y-800)/200),b=q.bow;return this.body(x+b*t*13,y+b*u*w*7-Math.abs(b)*w*t*5)}
  case 'star':return this.hang(x,y,637,836,q.star*.20+q.bow*.02,q.bow*2);
  case 'badge':{const t=sm((y-838)/40);return this.hang(x,y,850,838,q.badge*.13*t,0)}
  case 'chain':{const t=clamp((x-450)/175,0,1),w=y>965?Math.sin(Math.PI*t):0;return this.body(x+q.cord*w*7,y+Math.abs(q.cord)*w*3)}
  case 'cordL':case 'cordR':{const w=sm((y-812)/140),sgn=id==='cordL'?1:-1;return this.body(x+q.cord*w*11,y-q.cord*sgn*w*2)}
  case 'lineL':case 'lineR':{const s=id[4],e=this.lidAt(s,x);return this.head(x,e.C+(y-(this.images['lid'+s]?24:12.9))+(this.images['lid'+s]?3.5:1),1,5,0)}
  case 'lowL':case 'lowR':{const e=this.lidAt(id[3],x);return this.head(x,e.L+(y-6),1,4,0)}
  default:return this.body(x,y)}}
 hang(x,y,ax,ay,a,ox){const c=Math.cos(a),s=Math.sin(a),dx=x-ax,dy=y-ay,o=this.body(ax,ay);return [o[0]+ox+dx*c-dy*s,o[1]+dx*s+dy*c]}
 /* ---------- 每帧更新 ---------- */
 play(name){const m=MOTION[name];if(!m)return;this.motions=this.motions.filter(a=>a.n!==name&&!(name[0]==='_'&&a.n[0]==='_'));this.motions.push({n:name,m,t:0});if(m.bow)this.kick.bow=1;if(m.badge)this.kick.badge=1;if(name==='眨眼')this.blinkT=-1}
 setExpr(n){if(EXPR[n])this.expr=n}
 step(dt){dt=Math.min(dt,.05);this.t+=dt;const t=this.t,A=this.auto,fx=this.flags,ease=r=>1-Math.exp(-r*dt);
  const E=EXPR[this.expr];for(const k of IDS){const tg=E[k]!==undefined?E[k]:DEF[k].def;this.ex[k]+=(tg-this.ex[k])*ease(k.includes('Eye')||k.includes('Mouth')?11:7)}
  for(const k of IDS)A[k]=this.ex[k];
  /* 待机 */
  if(fx.idle){const s=Math.sin;A.ParamBreath+=.5-.5*Math.cos(t*2*Math.PI/3.6);if(!this.track||!this.track.playing){A.ParamAngleX+=s(t*.71)*1.7+s(t*1.33+1)*.8;A.ParamAngleY+=s(t*.59+2)*1.4+s(t*1.12)*.6;A.ParamAngleZ+=s(t*.47+.6)*1.8+s(t*.93+2)*.6;A.ParamBodyAngleX+=s(t*.52+.4)*.8;A.ParamBodyAngleZ+=s(t*.41)*.5;A.ParamEyeBallX+=s(t*.83+2)*.05}}
  /* 视线跟随：头慢、眼快 */
  const lk=this.lk,on=this.look.on&&!(this.track&&this.track.playing);let gx=on?this.look.x:0,gy=on?this.look.y:0;if(this.motions.some(m=>m.m.gaze)){gx*=.1;gy*=.1}
  const kH=42,cH=11.5;lk.vx+=((gx-lk.hx)*kH-lk.vx*cH)*dt;lk.vy+=((gy-lk.hy)*kH-lk.vy*cH)*dt;lk.hx+=lk.vx*dt;lk.hy+=lk.vy*dt;lk.ex+=(gx-lk.ex)*ease(13);lk.ey+=(gy-lk.ey)*ease(13);
  let damp=1;for(const m of this.motions)if(m.n[0]==='_')damp=Math.min(damp,1-.75*sm(Math.min(m.t/.3,(m.m.d-m.t)/.4)));
  A.ParamAngleX+=lk.hx*24*damp;A.ParamAngleY+=lk.hy*19*damp;A.ParamAngleZ+=(-lk.hx*lk.hy*5+lk.hx*2.5)*damp;A.ParamBodyAngleX+=lk.hx*4.2*damp;A.ParamBodyAngleZ+=lk.hx*1.2*damp;A.ParamEyeBallX+=lk.ex*.78*damp;A.ParamEyeBallY+=lk.ey*.7*damp;
  /* 眨眼 */
  let eye=1;if(this.blinkT>=0){this.blinkT+=dt;const b=this.blinkT;eye=b<.075?1-b/.075:b<.115?0:b<.26?(b-.115)/.145:1;if(b>.26){this.blinkT=-1;this.nextBlink=t+1.8+this.rnd()*3.4;if(this.rnd()<.18)this.nextBlink=t+.12}}else if(fx.idle&&t>this.nextBlink&&A.ParamEyeLOpen>.3)this.blinkT=0;
  /* 动作 */
  let wind=0;for(const a of this.motions){a.t+=dt;const m=a.m;for(const k in m.k)A[k]+=curve(m.k[k],a.t);if(m.eye)eye=Math.min(eye,curve(m.eye,a.t));if(m.wind)wind=Math.max(wind,sm(Math.min(a.t/.5,(m.d-a.t)/1.1)))}this.motions=this.motions.filter(a=>a.t<a.m.d);
  /* 时间轴 */
  const tr=this.track;if(tr&&(tr.playing||tr.scrub)){for(const c of tr.tracks)A[c.id]=(c.id==='ParamBreath'?0:DEF[c.id].def)+curve(c.keys,tr.time)+(E[c.id]!==undefined&&c.id.includes('Mouth')?this.ex[c.id]:0)}
  const lid=1+Math.min(0,A.ParamEyeBallY)*.26;A.ParamEyeLOpen*=eye*lid;A.ParamEyeROpen*=eye*lid;
  /* 数值来源切换（手动锁定／时间轴／待机）时，把差值留作偏移再衰减，避免瞬移 */
  const base=(tr&&(tr.playing||tr.scrub)?2:0)+(fx.idle?1:0);this.off=this.off||{};this.src=this.src||{};
  for(const k of IDS){const ov=this.over[k]!==undefined,x=clamp(ov?this.over[k]:A[k],DEF[k].min,DEF[k].max),sc=ov?9:base;if(this.src[k]!==undefined&&(this.src[k]!==sc||this.resync)&&!/Open$/.test(k))this.off[k]=this.v[k]-x;this.src[k]=sc;const of=(this.off[k]||0);this.off[k]=Math.abs(of)<1e-4?0:of*Math.exp(-(ov?15:8.5)*dt);this.v[k]=clamp(x+this.off[k],DEF[k].min,DEF[k].max)}this.resync=false;
  /* 物理 */
  this.wind+=(wind-this.wind)*ease(5);const v=this.v,W=this.wind,gust=W*(.75+.35*Math.sin(t*5.1)+.25*Math.sin(t*8.3+1)+.18*Math.sin(t*13.1)),amb=fx.idle?Math.sin(t*1.15)*.05+Math.sin(t*1.9+1)*.03:0;
  const drv=v.ParamAngleX*.060+v.ParamAngleZ*.075+v.ParamBodyAngleX*.06,bdv=v.ParamBodyAngleX*.16+v.ParamBodyAngleZ*.14+v.ParamAngleX*.012,sp=this.spr;
  const go=(s,tg,k,c)=>{if(!fx.physics){s.p=tg;s.v=0;return}const n=3;for(let i=0;i<n;i++){s.v+=((tg-s.p)*k-s.v*c)*dt/n;s.p+=s.v*dt/n}};
  go(sp.front,drv,150,9);go(sp.side,drv,70,5.2);go(sp.side2,sp.side.p,55,4.6);go(sp.back,drv,46,4.8);go(sp.back2,sp.back.p,36,4);
  sp.bow.v+=this.kick.bow*9;sp.badge.v+=this.kick.badge*13;sp.star.v+=this.kick.bow*14;this.kick.bow=this.kick.badge=0;
  go(sp.bow,bdv-v.ParamBreath*.1,95,5);go(sp.badge,bdv,38,2.1);go(sp.cord,bdv-v.ParamBreath*.15,60,3.2);go(sp.star,bdv,75,2.6);
  const c1=(x)=>clamp(x,-2.8,2.8),ph=fx.physics?1:0,q={front:c1((sp.front.p-drv)*1.1*ph-gust*1.55+amb*.6),side:c1((sp.side.p-drv)*1.0*ph-gust*2.1+amb),side2:c1((sp.side2.p-sp.side.p)*1.3*ph-W*(1.0*Math.sin(t*5.1-.9)+.8)+amb),back:c1((sp.back.p-drv)*.9*ph-gust*1.8+amb),back2:c1((sp.back2.p-sp.back.p)*1.2*ph-W*(.9*Math.sin(t*4.6-1.2)+.7)+amb),bow:c1((sp.bow.p-bdv)*1.7*ph-gust*.6+amb*.4),badge:c1((sp.badge.p-bdv)*2.1*ph-gust*1.1+amb*.8),cord:c1((sp.cord.p-bdv)*2*ph-gust*1.0+amb),star:c1((sp.star.p-bdv)*2.2*ph-gust*1.2+amb)};
  const map={ParamHairFront:['front'],ParamHairSide:['side','side2'],ParamHairBack:['back','back2'],ParamRibbon:['bow','star'],ParamBadge:['badge'],ParamCord:['cord']};
  for(const k in map){if(this.over[k]!==undefined)map[k].forEach(n=>q[n]=this.over[k]*1.3);else{v[k]=clamp(q[map[k][0]]/1.3,-1,1);A[k]=v[k]}}
  this.sw=q;const vw=this.view,vt=this.vt,r=ease(9);vw.zoom+=(vt.zoom-vw.zoom)*r;vw.x+=(vt.x-vw.x)*r;vw.y+=(vt.y-vw.y)*r;this.pre()}
 /* ---------- 画嘴：线条形状由 变形/开合 决定 ---------- */
 drawMouth(){const f=this.v.ParamMouthForm,o=this.v.ParamMouthOpenY,key=f.toFixed(3)+o.toFixed(3);if(key===this.mk)return false;this.mk=key;const K=4,c=this.mc,g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(K,0,0,K,-this.mb.x*K,-this.mb.y*K);g.lineCap='round';g.lineJoin='round';
  const Q=this.mth,p=(f+1)/2,sp=sm(p),oo=sm(o*3.2),cx=642.5+Q.x,
   hwC=Q.w*(f>0?lerp(38.5,39.5*Q.ws,f):lerp(38.5,25,-f)),hwO=lerp(lerp(12,17,o),lerp(27,44,o)*Q.big,sm((f+.35)/1.35)),hw=lerp(hwC,hwO,oo),
   cvC=f>=0?lerp(9*Q.c,Q.sm,f):lerp(9*Q.c,-8,-f),cvO=lerp(-9,lerp(6,2.2,o),sm((f+.45)/1.1)),cv=lerp(cvC,cvO,oo),
   yc=558+Q.y-(f>0?f*Q.up:f*3.2)-oo*lerp(3,9,sp)*(.45+.55*o),H=o*lerp(34,lerp(38,51,o),sp)*lerp(1,Q.big,.7);
  /* 上唇：中间平、两端圆润上提；下唇：饱满的半圆 */
  const top=u=>{const a=Math.abs(u),s=1-Math.pow(a,lerp(f>0?2+f*.25:2,3,oo));return yc+cv*s},bot=u=>top(u)+H*Math.pow(Math.max(0,1-Math.pow(Math.abs(u),lerp(2,2.25,sp))),lerp(.5,.6,sp));
  if(o>.012){const path=()=>{g.beginPath();for(let i=0;i<=48;i++){const u=-Math.cos(Math.PI*i/48);i?g.lineTo(cx+u*hw,top(u)):g.moveTo(cx+u*hw,top(u))}for(let i=48;i>=0;i--){const u=-Math.cos(Math.PI*i/48);g.lineTo(cx+u*hw,bot(u))}g.closePath()},mid=yc+cv;
   g.save();path();g.clip();const gr=g.createLinearGradient(0,mid-2,0,mid+H);gr.addColorStop(0,Q.in[0]);gr.addColorStop(1,Q.in[1]);g.fillStyle=gr;g.fillRect(this.mb.x,this.mb.y,this.mb.w,this.mb.h);
   g.fillStyle=Q.in[2];g.beginPath();g.ellipse(cx,mid+H*1.08,hw*.86,H*.72,0,0,7);g.fill();
   const tk=sm((f-.15)/.5)*sm((H-9)/12);if(tk>0){g.fillStyle='#fffaf7';g.beginPath();for(let i=0;i<=30;i++){const u=-1+i/15;i?g.lineTo(cx+u*hw,top(u)-2):g.moveTo(cx+u*hw,top(u)-2)}for(let i=30;i>=0;i--){const u=-1+i/15;g.lineTo(cx+u*hw,top(u)+tk*Math.min(9,H*.18)*(1-Math.pow(Math.abs(u),5)*.35))}g.closePath();g.fill()}g.restore();
   g.strokeStyle=`rgba(${Q.end.map((v,i)=>lerp(v,Q.mid[i],.25)|0)},${sm(o*7)})`;g.lineWidth=1.7;g.beginPath();for(let i=0;i<=48;i++){const u=-Math.cos(Math.PI*i/48);i?g.lineTo(cx+u*hw,bot(u)):g.moveTo(cx+u*hw,bot(u))}g.stroke()}
  /* 唇线：闭嘴时两端深、中间浅，嘴角收细；张嘴时均匀 */
  const N=64;for(let i=0;i<N;i++){const u=-1+2*i/N,u2=u+2/N,e=Math.abs(u+1/N),k=sm((e-.12)/.62),m=lerp(k,.9,oo*.85),tip=1-.62*sm((e-.86)/.14);g.strokeStyle=`rgb(${[0,1,2].map(i=>lerp(Q.mid[i],Q.end[i],m)|0)})`;g.lineWidth=lerp(lerp(1.5,2.7,k)*tip,2.1,oo);g.beginPath();g.moveTo(cx+u*hw,top(u));g.lineTo(cx+u2*hw,top(u2));g.stroke()}
  const ly=yc+cv+(o>.012?H:0)+4,al=lerp(.5,.3,oo)*Q.lip;const lg=g.createRadialGradient(cx,ly,1,cx,ly,17);lg.addColorStop(0,`rgba(243,160,160,${al})`);lg.addColorStop(1,'rgba(243,160,160,0)');g.save();g.translate(0,ly);g.scale(1,.24);g.translate(0,-ly);g.fillStyle=lg;g.fillRect(cx-20,ly-20,40,40);g.restore();return true}
 /* ---------- WebGL ---------- */
 lineTex(s){const c=document.createElement('canvas');c.width=440;c.height=140;const g=c.getContext('2d'),X=u=>s==='L'?20+(1-u)*400:20+u*400,mid=50;g.fillStyle=g.strokeStyle=this.line||'#4b1a27';g.lineCap='round';
  const th=u=>1.5+Math.pow(Math.sin(Math.PI*Math.min(1,u*.62+.03)),1.1)*8.6*this.lw*(u>.93?Math.max(.12,1-(u-.93)/.07):1);g.beginPath();for(let i=0;i<=60;i++){const u=i/60;g[i?'lineTo':'moveTo'](X(u),mid-th(u)*.75)}for(let i=60;i>=0;i--){const u=i/60;g.lineTo(X(u),mid+th(u)*.75)}g.closePath();g.fill();
  for(const [u,du,l,w] of [[.60,.018,15,3.4],[.72,.034,24,4.4],[.835,.052,31,5.2],[.93,.075,33,5.4]]){const a=[X(u-.012),mid+2*this.lw],b=[X(u+du),mid+l*lerp(1,this.lw,.6)],n=s==='L'?-1:1;g.beginPath();g.moveTo(a[0]-n*w,a[1]);g.quadraticCurveTo((a[0]+b[0])/2-n*w*.9,(a[1]+b[1])/2+3,b[0],b[1]);g.quadraticCurveTo((a[0]+b[0])/2+n*w*.7,(a[1]+b[1])/2-3,a[0]+n*w,a[1]);g.fill()}return c}
 lowTex(s){const c=document.createElement('canvas');c.width=400;c.height=48;const g=c.getContext('2d'),X=u=>s==='L'?400-u*400:u*400;g.fillStyle=this.line||'#4b1a27';g.beginPath();const th=u=>.6+3.1*Math.pow(Math.sin(Math.PI*clamp((u-.12)/.86,0,1)),.8);for(let i=0;i<=50;i++){const u=.12+.86*i/50;g[i?'lineTo':'moveTo'](X(u),24-th(u))}for(let i=50;i>=0;i--){const u=.12+.86*i/50;g.lineTo(X(u),24+th(u))}g.fill();return c}
 initGL(){const gl=this.gl=this.cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)throw new Error('当前浏览器不支持 WebGL2');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o},pg=(a,b)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,a));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,b));gl.linkProgram(p);return p};
  this.p=pg(`#version 300 es
in vec2 a;in vec2 t;uniform vec4 m;out vec2 v;void main(){v=t;gl_Position=vec4(a*m.xy+m.zw,0.,1.);}`,`#version 300 es
precision highp float;in vec2 v;uniform sampler2D s;uniform float o;uniform float gl;uniform vec2 gc;uniform vec2 gr;uniform vec4 sd;uniform vec3 st;out vec4 c;void main(){vec4 k=texture(s,v);k*=o;if(sd.z!=0.){float q=(sd.x+v.x*sd.y)*sign(sd.z),a=abs(sd.z);k.rgb*=mix(vec3(1.),st,smoothstep(.05,1.,q)*a);k.rgb=min(k.rgb*(1.+sd.w*a*smoothstep(.1,.9,-q)),vec3(k.a));}if(gl>0.){vec2 d=(v-gc)/gr;float g=exp(-dot(d,d)*2.2)*gl;k.rgb+=vec3(1.,.72,.96)*g*k.a*.75;}c=k;}`);
  this.pl=pg(`#version 300 es
in vec2 a;uniform vec4 m;void main(){gl_Position=vec4(a*m.xy+m.zw,0.,1.);}`,`#version 300 es
precision mediump float;uniform vec4 k;out vec4 c;void main(){c=k;}`);
  const u=(p,n)=>gl.getUniformLocation(p,n);this.u={m:u(this.p,'m'),o:u(this.p,'o'),gl:u(this.p,'gl'),gc:u(this.p,'gc'),gr:u(this.p,'gr'),sd:u(this.p,'sd'),st:u(this.p,'st'),lm:u(this.pl,'m'),lk:u(this.pl,'k')};
  const tex=(img,mip)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,4)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t};
  this.mb={x:568,y:520,w:150,h:104};this.mc=document.createElement('canvas');this.mc.width=this.mb.w*4;this.mc.height=this.mb.h*4;
  const list=[];for(const l of this.layers){list.push(l);if(l.id==='nose')list.push({id:'mouth',name:'嘴',group:'脸',...this.mb});if(l.id==='lashR')for(const s of ['L','R']){const e=this.eye[s];list.push({id:'line'+s,x:e.x0-6,y:0,w:e.x1-e.x0+12,h:this.images['lid'+s]?44:36,hidden:true},{id:'low'+s,x:e.x0,y:0,w:e.x1-e.x0,h:12,hidden:true})}}this.draw=list;
  const step={bodyT:22,lineL:6,lineR:6,lowL:6,lowR:6,face:20,body:24,hair_back:24,lashL:5,lashR:5,browL:7,browR:7,mouth:12,nose:14,star:10,bow:14,chain:14,neck:14,shade:18,blush:16,bunny:16,pin:16,ears:14,badge:16,cordL:14,cordR:14};
  this.prep=l=>{l.tex=tex(l.id==='mouth'?this.mc:/^line/.test(l.id)?this.images['lid'+l.id[4]]||this.lineTex(l.id[4]):/^low/.test(l.id)?this.lowTex(l.id[3]):this.images[l.id],true);const strip=/^(white|iris)/.test(l.id);l.strip=strip;const st=l.st||step[l.base||l.id]||18,nx=strip?this.eye[l.id.slice(-1)].N:Math.max(2,Math.ceil(l.w/st)),ny=strip?4:Math.max(2,Math.ceil(l.h/st));l.nx=nx;l.ny=ny;const n=(nx+1)*(ny+1);l.vb=new Float32Array(n*4);l.rest=new Float32Array(n*2);
   const ix=[],ln=[],id=(i,j)=>j*(nx+1)+i,full=strip||l.id==='mouth'||/^(line|low)/.test(l.id),im=full?null:this.images[l.id];let A=null;if(im){const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);A=g.getImageData(0,0,c.width,c.height)}
   const used=(i,j)=>{if(!A)return true;if(i<0||j<0||i>=nx||j>=ny)return false;const x0=Math.max(0,Math.floor(A.width*i/nx)-1),x1=Math.min(A.width,Math.ceil(A.width*(i+1)/nx)+1),y0=Math.max(0,Math.floor(A.height*j/ny)-1),y1=Math.min(A.height,Math.ceil(A.height*(j+1)/ny)+1);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(A.data[(y*A.width+x)*4+3]>2)return true;return false},U=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)U.push(used(i,j));const u=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&U[j*nx+i];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=l.x+l.w*i/nx,y=l.y+l.h*j/ny,k=id(i,j);l.rest[k*2]=x;l.rest[k*2+1]=y;l.vb[k*4+2]=i/nx;l.vb[k*4+3]=j/ny;if(u(i,j)){if((i+j)&1)ix.push(id(i,j),id(i+1,j),id(i,j+1),id(i+1,j),id(i+1,j+1),id(i,j+1));else ix.push(id(i,j),id(i+1,j),id(i+1,j+1),id(i,j),id(i+1,j+1),id(i,j+1))}if(u(i,j)||u(i,j-1))ln.push(k,id(i+1,j));if(u(i,j)||u(i-1,j))ln.push(k,id(i,j+1));if(u(i,j))((i+j)&1)?ln.push(id(i+1,j),id(i,j+1)):ln.push(k,id(i+1,j+1))}
   l.n=ix.length;l.nl=ln.length;l.b=gl.createBuffer();l.i=gl.createBuffer();l.li=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.li);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ln),gl.STATIC_DRAW)};
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
 /* 缩略图画完就放掉这套衣服的贴图，省显存 */
 free(id){const gl=this.gl;for(const l of this.draw)if(l.outfit===id&&l.tex){gl.deleteTexture(l.tex);[l.b,l.i,l.li].forEach(b=>gl.deleteBuffer(b));l.tex=null}}
 /* 有的造型会收起原来的发卡（hide），免得和帽子打架 */
 off_(l){const o=(this.data.outfits||[]).find(o=>o.id===this.outfit);return !!(o&&o.hide&&o.hide.includes(l.id))}
 mesh(l){const b=l.vb,r=l.rest;if(l.strip){const s=l.id.slice(-1),e=this.eye[s],iris=l.id[0]==='i',v=this.v,sc=1+v.ParamEyeBallForm*.14,ox=v.ParamEyeBallX*(v.ParamEyeBallX*(s==='L'?-1:1)>0?12.5:11.5),oy=-v.ParamEyeBallY*8.5;let k=0;
   for(let j=0;j<=l.ny;j++)for(let i=0;i<=l.nx;i++,k+=4){const x=e.X[i],q=this.lidAt(s,x),top=q.C-(q.open>.02?1.2:0),y=lerp(top,q.L,j/l.ny),p=this.head(x,y,1,iris?3:2,0);b[k]=p[0];b[k+1]=p[1];let tx,ty;if(iris){tx=e.cx+(x-e.cx-ox)/sc;ty=e.cy+(y-e.cy-oy)/sc}else{tx=x;ty=q.U+(y-q.C)}b[k+2]=(tx-l.x)/l.w;b[k+3]=(ty-l.y)/l.h}return}
  for(let k=0,n=r.length/2;k<n;k++){const p=this.deform(l,r[k*2],r[k*2+1]);b[k*4]=p[0];b[k*4+1]=p[1]}}
 /* 视图：100% 时头顶到胸口占满舞台，与参考界面取景一致 */
 matrix(){const w=this.cv.width,h=this.cv.height,t=this.top(),z=this.view.zoom,d=1042-t,D=w<h*1.25?Math.max(d,lerp(this.wide(),d,sm((z-1.28)/.32))):d,base=h/D*z,cx=w/2+this.view.x*w,ty=h*.022+this.view.y*h;return {s:base,ox:cx-637*base,oy:ty-t*base+(D-d)*.4*base}}
 /* 帽檐很宽的造型，在方形画面里要按宽度取景 */
 wide(){const o=this.nofit?null:(this.data.outfits||[]).find(o=>o.id===this.outfit);return o&&o.wide||0}
 /* 导出方图时，宽帽檐左右再留一点，歪头也不会碰边 */
 fit(z){const o=(this.data.outfits||[]).find(o=>o.id===this.outfit);return o&&o.wide?Math.min(z,Math.max(1042-Math.min(this.htop,o.top??62),o.wide)/(o.wide+150)):z}
 /* 画面顶端对应的立绘高度：戴高帽子时往上留，放大看脸时不留 */
 top(){const o=this.nofit?null:(this.data.outfits||[]).find(o=>o.id===this.outfit),t=this.nofit?62:Math.min(this.htop,o&&o.top!==undefined?o.top:62);return lerp(t,62,sm((this.view.zoom-1.28)/.32))}
 toImage(px,py){const m=this.matrix();return [(px-m.ox)/m.s,(py-m.oy)/m.s]}
 render(){const gl=this.gl,w=this.cv.width,h=this.cv.height,M=this.matrix(),m=[2*M.s/w,-2*M.s/h,2*M.ox/w-1,1-2*M.oy/h];gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(this.p);gl.uniform4fv(this.u.m,m);if(this.drawMouth()){const l=this.draw.find(l=>l.id==='mouth');if(!l.tex)this.prep(l);gl.bindTexture(gl.TEXTURE_2D,l.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.mc);gl.generateMipmap(gl.TEXTURE_2D)}
  for(const l of this.draw){if(l.none||l.outfit&&l.outfit!==this.outfit||this.off_(l)){l.on=false;continue}let o=l.id==='shade'?(this.vis.hair_bangs&&this.vis.face?1:0):this.vis[l.id.replace('hatb_','hat_')]?1:0;if(l.id==='blush')o*=this.v.ParamCheek;const em=/^(lash|line|crease|low)([LR])$/.exec(l.id);if(em){const op=this.v['ParamEye'+em[2]+'Open'];if(em[1]==='crease')o=this.vis['lash'+em[2]]?.35+.65*sm(op/.6):0;else if(em[1]==='low')o=this.vis['lash'+em[2]]?.62*sm((this.v['ParamEye'+em[2]+'Smile']-.15)/.6)*sm((op-.3)/.3):0;else if(em[1]==='line')o=this.vis['lash'+em[2]]?1-sm((op-.25)/.07):0;else o*=sm((op-.23)/.06)}if(o<=.003){l.on=false;continue}l.on=true;if(!l.tex)this.prep(l);this.mesh(l);gl.uniform1f(this.u.gl,0);{const B=l.base||l.id,hr=/^(hair|bunny|pin|hat|charm)/.test(B),fc=/^(face|ears|nose|white)/.test(B);if((hr||fc)&&!l.strip){gl.uniform4f(this.u.sd,(l.x-637)/226,l.w/226,this.pr.sy,hr?.16:.03);gl.uniform3f(this.u.st,...(/^(bunny|pin|hat|charm)/.test(B)?[.86,.82,.86]:hr?[.74,.60,.68]:[.86,.68,.70]))}else gl.uniform4f(this.u.sd,0,0,0,0)}gl.uniform1f(this.u.o,o);gl.bindTexture(gl.TEXTURE_2D,l.tex);gl.bindBuffer(gl.ARRAY_BUFFER,l.b);gl.bufferData(gl.ARRAY_BUFFER,l.vb,gl.DYNAMIC_DRAW);const a=gl.getAttribLocation(this.p,'a'),t=gl.getAttribLocation(this.p,'t');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(t);gl.vertexAttribPointer(t,2,gl.FLOAT,false,16,8);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.i);gl.drawElements(gl.TRIANGLES,l.n,gl.UNSIGNED_SHORT,0)}
  if(this.flags.mesh){gl.useProgram(this.pl);gl.uniform4fv(this.u.lm,m);for(const l of this.draw){if(!l.on||l.id==='shade'||l.id==='blush'||/^(line|low|crease|white)/.test(l.id))continue;const hi=this.hover===l.id;gl.uniform4fv(this.u.lk,hi?[.93*.8,.28*.8,.5*.8,.8]:[.13*.32,.33*.32,.74*.32,.32]);gl.bindBuffer(gl.ARRAY_BUFFER,l.b);const a=gl.getAttribLocation(this.pl,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,16,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.li);gl.drawElements(gl.LINES,l.nl,gl.UNSIGNED_SHORT,0)}}}
 /* ---------- 点击判定：把指针换回立绘坐标 ---------- */
 hit(px,py){const [x,y]=this.toImage(px,py),p=this.pr;let X=x-p.hx-637,Y=y-p.hy-668;const hx=637+X*p.chr+Y*p.shr-p.sy*110,hy=668-X*p.shr+Y*p.chr+p.sp*110,inn=(a,b,rx,ry,u=hx,v=hy)=>((u-a)/rx)**2+((v-b)/ry)**2<1;
  if(inn(792,238,68,92)||inn(463,284,50,40))return 'clip';if(inn(520,500,62,52))return 'cheekL';if(inn(760,500,62,52))return 'cheekR';if(hy<400&&inn(637,330,292,280))return 'head';if(this.outfit==='J'?inn(637,880,150,125,x,y):inn(635,700,72,48,x,y))return 'bow';if(inn(862,1000,80,170,x,y)&&this.vis.badge&&this.outfit==='J')return 'badge';if(this.outfit==='J'&&inn(448,945,48,60,x,y))return 'pin';if(inn(637,430,230,220))return 'face';if(y>750&&y<1010&&x<470&&x>190)return 'shoulderL';if(y>750&&y<1010&&x>800&&x<1080)return 'shoulderR';if(inn(637,560,345,300))return 'hair';if(hy<130&&Math.abs(hx-637)<330&&hy>this.top())return 'head';return null}
}
window.XRig={Rig,PARAMS,DEF,EXPR,MOTION,curve,clamp,lerp,sm};
})();
