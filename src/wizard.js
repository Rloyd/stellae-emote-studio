/* 「做我的角色」向导：拼提示词 → 收回 AI 画的四张图 → 自动抠绿、对齐、检查 → 交给 ui.js 组装成会动的角色。
   图片只在浏览器里处理，不上传。 */
(function(){
'use strict';
const $=s=>document.querySelector(s),KS=['整图','前发','后发','身体'],sleep=()=>new Promise(r=>setTimeout(r)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const h=(t,p={},...k)=>{const e=document.createElement(t);for(const a in p){if(a==='on')for(const n in p.on)e.addEventListener(n,p.on[n]);else if(a in e&&a!=='list')e[a]=p[a];else e.setAttribute(a,p[a])}e.append(...k.filter(x=>x!==null&&x!==undefined&&x!==false));return e};
const icon=d=>{const s=h('span');s.innerHTML=`<svg class="ic" viewBox="0 0 20 20"><path d="${d}"/></svg>`;return s.firstChild},UP='M10 13V4M6.5 7.5L10 4l3.5 3.5M4 13v3h12v-3';
/* ---------- 可以用的 AI ---------- */
const AIS={
 '豆包':{url:'https://www.doubao.com/chat/',how:'一张一张来，电脑和手机都能用'},
 'WorkBuddy':{url:'https://www.codebuddy.cn/work/',how:'发一个素材包，让它把四张都做完',all:true},
 'ChatGPT':{url:'https://chatgpt.com/',how:'一张一张来'},
 '其他 AI':{how:'只要能发图、能照着图改就行'}};
/* ---------- 提示词 ---------- */
const HEAD='这是动态立绘拆层用的',BG='背景是纯绿色 #00FF00',LAST='就是上一步生成的整图';
const who=d=>{const L=[['发型和发色',d.hair],['眼睛颜色',d.eyes],['头饰',d.acc],['衣服',d.cloth],['气质',d.mood]].filter(x=>x[1]).map(x=>`- ${x[0]}：${x[1]}`);if(d.ref)L.unshift('- 长相、发型、配色和服装以图2（我的角色设定图）为准，不要改设计');return L.length?L.join('\n'):'（写你的角色：发型、发色、瞳色、头饰、衣服。有设定图就一起上传，写「以图2为准」）'};
const PROMPT={
 整图:d=>`图1 是动态立绘模板。请把图1里的人物换成另一个角色，得到同一构图的正面半身立绘，1:1 正方形。

【必须和图1一致】头的大小和位置、脸的轮廓、下巴、双眼、眉毛、鼻子、嘴的位置和大小，脖子、肩宽和肩高，都和图1逐点对齐，不放大、不缩小、不移动。正脸，双眼睁开看镜头，嘴闭着微笑，手臂自然下垂，手不入画，画面底边切在胸口下方。

【换成什么】
${who(d)}

【要求】头发、头饰、耳朵都要完整画在画面里，不要被边缘切掉。头发不要挡住眼睛和脸颊中间。画风是干净细线的二次元赛璐璐加细腻渐变，精度和图1一样。造型大方得体，不强调胸部。背景是纯色平铺绿色 #00FF00，没有投影、文字、水印。角色身上不使用绿色。`,
 前发:()=>`${HEAD}「前发层」。请编辑图1（${LAST}）：只留下脸前面的头发，其他全部去掉，变成纯绿色 #00FF00 背景，1:1 正方形。
- 留下：头顶、刘海、脸两侧垂到身前的发束，以及戴在头上的所有东西：发饰、头饰、帽子、兽耳、耳机（连同两侧的耳罩和话筒）、眼镜框。
- 去掉：脸、五官、脖子、身体、露出来的人耳朵，以及披在脑后、从脖子和肩膀后面露出来的后发。
- 额头、脸和脖子所在的位置要变成干净的纯绿色，不能留下肤色或五官痕迹。
- 留下的每一缕头发和每件饰品，位置、大小、颜色、线条都和图1完全一样，不移动、不缩放。`,
 后发:()=>`${HEAD}「后发层」。请编辑图1（${LAST}）：只留下脑后的头发，其他全部去掉，变成纯绿色 #00FF00 背景，1:1 正方形。
- 去掉：脸、五官、脖子、身体、衣服、刘海、脸两侧垂到身前的发束，以及所有戴在头上的东西（发饰、头饰、帽子、兽耳、耳机）。
- 把原来被头、脖子和身体挡住的后发补画完整：从头顶一直连到发尾，是一整片连续的头发，中间没有空洞。里层颜色比外层暗一些。
- 后发的外轮廓、长度、位置和图1露出来的部分对齐，不移动、不缩放。`,
 身体:()=>`${HEAD}「身体层」。请编辑图1（${LAST}）：把头、脸、耳朵、所有头发、头饰、帽子和耳机去掉，只留下脖子、身体和衣服，${BG}，1:1 正方形。
- 脖子向上画成一段干净的肤色圆柱，顶端平齐，延伸到原来下巴上方，不要下巴阴影。
- 原来被头发挡住的领子、肩膀、衣服和配饰补画完整。没被挡住的部分，细节、位置、颜色都和图1完全一样。
- 不能留下任何头发或头发的影子。`};
const CHECK=`检查要点
- 四张图都是 1:1 正方形，同一个部位在四张图里位置完全一样。对不上就重新生成那一张。
- 背景是均匀的纯绿色 #00FF00，角色身上没有绿色。
- 前发：脸的位置是干净的绿色。后发：中间没有空洞。身体：没有头和头发，脖子够长。
- 脸型、眼形和嘴会用模板的，瞳色、眉毛颜色和肤色会自动跟着整图走。`;
const doc=(d={},keep)=>['做一个新角色：'+(keep?'三':'四')+'张图',`按下面的顺序，用能「看图改图」的 AI 依次生成。文件名写成「${d.name||'角色名'}_整图」「${d.name||'角色名'}_前发」这样，做好后一起拖进网页。`,...KS.filter(k=>!(keep&&k==='身体')).map((k,i)=>`${'一二三四'[i]}、${k}（图1 用${k==='整图'?'素材包里的 template.png':'刚做好的整图'}）\n----------------------------------------\n${PROMPT[k](d)}`),CHECK].join('\n\n').replace(/\n/g,'\r\n');
const TELL=(n,keep)=>`素材包里有一份说明 guide.txt 和一张模板图 template.png。请按说明依次生成${keep?'三':'四'}张图，存成 PNG，文件名是：${KS.filter(k=>!(keep&&k==='身体')).map(k=>n+'_'+k).join('、')}。

第一张以 template.png 为底图来改，后面${keep?'两':'三'}张都以你刚生成的整图为底图来改，要用图片编辑，不要重新画一个人。每做完一张，先对照说明最后的「检查要点」看一遍，不合格就重做那一张。全部完成后告诉我文件放在哪里。`;
const FIX={bg:'背景请换成纯色平铺的绿色 #00FF00，没有渐变、投影、文字和水印，人物完全不变，1:1 正方形。',pos:'位置和图1对不上。请以图1为底图重新改，头、脸和肩膀的位置、大小都和图1完全一样，不放大、不缩小、不移动。',top:'头顶被画面边缘切掉了。请把头发和头饰完整画出来，头和脸的位置、大小不变。',face:'脸、五官或脖子还在。请把这些位置也变成纯绿色 #00FF00，头发和头饰完全不动。',torso:'身体和衣服还在。请把它们也变成纯绿色 #00FF00，头发和头饰完全不动。',hole:'后发中间有空洞。请把头、脖子原来所在的位置补成一整片连续的深色头发，外轮廓不变。',skin:'脸还在。请把脸和五官去掉，那个位置补成一整片深色的后发，外轮廓不变。',head:'头或头发还在。请把头、脸和所有头发都变成纯绿色 #00FF00，只留脖子、身体和衣服，位置不变。',neck:'脖子太短。请把脖子向上延长成一段干净的肤色圆柱，顶端平齐，到原来下巴上方，其他部分不变。'};
const IDEAS=[['雾野','蓝灰色中长发，发尾微微外翘，耳后编一条细辫子','琥珀色','一对小鹿角，黄铜星星发夹','米白高领毛衣，外面搭深蓝短斗篷，黄铜搭扣','安静，有点神秘'],['可可','奶茶色双低马尾，厚刘海','焦糖棕','棕色贝雷帽，小饼干发夹','奶油色衬衫，巧克力色背带裙，格子领结','元气，爱笑'],['夜航','黑色短发，挑染一缕银白','冰蓝色','银色耳麦，左侧一枚月牙发夹','藏蓝色立领制服，银色肩章和绶带','冷静，可靠'],['绯樱','白色长直发，发尾渐变到浅粉','绯红色','狐狸耳朵，红绳铃铛发饰','白色和红色的改良和服，金色腰扣','俏皮，有点傲气']];
/* ---------- 图片处理 ---------- */
let XL,N,W;
const fresh=()=>({i:0,d:{name:'',hair:'',eyes:'',acc:'',cloth:'',mood:'',ref:false},ai:'豆包',keep:false,raw:{},img:{},busy:{},n:0,res:null});
const gx=c=>c.getContext('2d',{willReadFrequently:true}),blank=(w=N,q=w)=>{const c=XL.cnv(w,q);gx(c).imageSmoothingQuality='high';return c};
let tplP=null;const template=()=>tplP||(tplP=XL.restImage('xl','J'));
const url=(c,t='image/webp')=>new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b)),t,.92));
async function read(f){let im;try{im=await createImageBitmap(f)}catch(e){throw new Error('这个文件不是能识别的图片')}
 const a=im.width/im.height;if(a>1.8||a<.55)throw new Error('图片太长或太扁了，请让 AI 按 1:1 正方形重新出图');const c=blank(),g=gx(c);
 if(Math.abs(a-1)>.01){const t=XL.cnv(1,1),q=gx(t);q.drawImage(im,2,2,1,1,0,0,1,1);g.fillStyle=`rgb(${[...q.getImageData(0,0,1,1).data].slice(0,3)})`;if(q.getImageData(0,0,1,1).data[3]>250)g.fillRect(0,0,N,N)}
 const k=N/Math.max(im.width,im.height),w=im.width*k,q=im.height*k;g.drawImage(im,(N-w)/2,(N-q)/2,w,q);return c}
/* 去掉和主体不相连的碎块（抠绿后的杂点），在 1/3 尺寸上找连通块 */
function debris(c){const r=418,s=blank(r),g=gx(s);g.drawImage(c,0,0,r,r);const x=g.getImageData(0,0,r,r).data,id=new Int32Array(r*r),sz=[0],st=[];for(let i=0;i<r*r;i++){if(id[i]||x[i*4+3]<60)continue;const n=sz.length;let m=0;id[i]=n;st.push(i);while(st.length){const p=st.pop(),X=p%r,Y=p/r|0;m++;for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const a=X+dx,b=Y+dy,q=b*r+a;if(a>=0&&b>=0&&a<r&&b<r&&!id[q]&&x[q*4+3]>=60){id[q]=n;st.push(q)}}}sz.push(m)}
 const mx=Math.max(...sz),bad=sz.map(v=>v<mx*.012);if(!bad.some((v,i)=>i&&v))return;const G=gx(c),d=G.getImageData(0,0,N,N),y=d.data;for(let q=0;q<r*r;q++)if(id[q]&&bad[id[q]]){const X=q%r*3,Y=(q/r|0)*3;for(let b=Math.max(0,Y-2);b<Math.min(N,Y+5);b++)for(let a=Math.max(0,X-2);a<Math.min(N,X+5);a++)y[(b*N+a)*4+3]=0}G.putImageData(d,0,0)}
/* 变换：以脸中心缩放 s，再平移 dx、dy（整张画布的像素） */
const CX=637,CY=540,warp=(c,T)=>{if(Math.abs(T.s-1)<.004&&Math.hypot(T.x,T.y)<2)return c;const o=blank();gx(o).drawImage(c,CX-CX*T.s+T.x,CY-CY*T.s+T.y,N*T.s,N*T.s);return o};
const pix=(c,r,s)=>{const o=blank(r),g=gx(o),k=r/N;g.drawImage(c,(CX-CX*s)*k,(CY-CY*s)*k,r*s,r*s);return g.getImageData(0,0,r,r).data};
const grad=(d,r)=>{const L=new Float32Array(r*r),G=new Float32Array(r*r);for(let i=0;i<r*r;i++){const a=d[i*4+3]/255;L[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)*a+255*(1-a)}for(let y=1;y<r-1;y++)for(let x=1;x<r-1;x++){const i=y*r+x;G[i]=Math.min(90,Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+r]-L[i-r]))}return G};
/* 整图对模板：比较脸部线条（眼睛、嘴、下颌），返回变换和相似度 */
async function regFace(c,ref){const box=[468,372,806,704];let B={s:1,x:0,y:0,v:-1};
 const pass=async(r,S,R,cx,cy)=>{const k=r/N,A=grad(pix(ref,r,1),r),[x0,y0,x1,y1]=box.map(v=>Math.round(v*k)),n=(x1-x0)*(y1-y0);let ma=0,va=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)ma+=A[y*r+x];ma/=n;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)va+=(A[y*r+x]-ma)**2;let b={v:-1};const ox=Math.round(cx*k),oy=Math.round(cy*k);
  for(const s of S){const G=grad(pix(c,r,s),r);for(let dy=oy-R;dy<=oy+R;dy++)for(let dx=ox-R;dx<=ox+R;dx++){let m=0,q=0,p=0;for(let y=y0;y<y1;y++){const Y=y-dy;if(Y<0||Y>=r)continue;for(let x=x0;x<x1;x++){const v=G[Y*r+x-dx]||0;m+=v;q+=v*v;p+=v*A[y*r+x]}}const cv=p-m*ma,vv=q-m*m/n,z=cv/Math.sqrt(va*vv+1e-6);if(z>b.v)b={v:z,s,x:dx/k,y:dy/k}}await sleep()}return b};
 const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));B=await pass(157,span(.7,1.42,19),12,0,0);B=await pass(314,span(B.s-.03,B.s+.03,7),4,B.x,B.y);const C=await pass(627,span(B.s-.008,B.s+.008,5),3,B.x,B.y);return {...C,v:B.v}}
/* 拆层对整图：同一处颜色应该一样；允许 AI 有一点点漂移 */
async function regLayer(c,full,T0){const pass=async(r,S,R,cx,cy,s0,cx0,cy0)=>{const k=r/N,F=pix(full,r,1),ox=Math.round(cx*k),oy=Math.round(cy*k),st=r>200?2:1;let b={v:9};
  for(const s of S){const d=pix(c,r,s),P=[];for(let y=0;y<r;y+=st)for(let x=0;x<r;x+=st){const i=y*r+x;if(d[i*4+3]>200)P.push(x,y,d[i*4],d[i*4+1],d[i*4+2])}if(P.length<500)continue;for(let dy=oy-R;dy<=oy+R;dy++)for(let dx=ox-R;dx<=ox+R;dx++){let e=0,n=0;for(let i=0;i<P.length;i+=5){const x=P[i]+dx,y=P[i+1]+dy;if(x<0||y<0||x>=r||y>=r)continue;const j=(y*r+x)*4;n++;e+=F[j+3]<128?1:Math.min(1,(Math.abs(F[j]-P[i+2])+Math.abs(F[j+1]-P[i+3])+Math.abs(F[j+2]-P[i+4]))/70)}e/=Math.max(1,n);const v=e+1.6*Math.abs(s/s0-1)+7e-4*Math.hypot(dx/k-cx0,dy/k-cy0);if(v<b.v)b={v,e,s,x:dx/k,y:dy/k}}await sleep()}return b};
 const run=async t=>{const a=await pass(157,[-.06,-.04,-.02,0,.02,.04,.06].map(q=>t.s*(1+q)),6,t.x,t.y,t.s,t.x,t.y);return pass(314,[-.01,-.005,0,.005,.01].map(q=>a.s*(1+q)),3,a.x,a.y,t.s,t.x,t.y)};
 let A=await run(T0);if(Math.abs(T0.s-1)>.012||Math.hypot(T0.x,T0.y)>6){const b=await run({s:1,x:0,y:0});if(b.v<A.v)A=b}return A}
/* 对齐之后有多少地方颜色一样：缩小到 1/8 再比，细发丝的差别不算 */
const same=(c,full,T)=>{const r=157,d=pix(warp(c,T),r,1),F=pix(full,r,1);let n=0,m=0;for(let i=0;i<r*r;i++)if(d[i*4+3]>200){n++;if(F[i*4+3]>128&&Math.abs(F[i*4]-d[i*4])+Math.abs(F[i*4+1]-d[i*4+1])+Math.abs(F[i*4+2]-d[i*4+2])<84)m++}return m/Math.max(1,n)};
const cover=(c,x0,y0,x1,y1)=>{const d=gx(c).getImageData(x0,y0,x1-x0,y1-y0).data;let n=0;for(let p=3;p<d.length;p+=4)if(d[p]>140)n++;return n/(d.length/4)},mean=(c,x0,y0,x1,y1)=>{const d=gx(c).getImageData(x0,y0,x1-x0,y1-y0).data,m=[0,0,0];let n=0;for(let p=0;p<d.length;p+=4)if(d[p+3]>200){n++;for(let k=0;k<3;k++)m[k]+=d[p+k]}return m.map(v=>v/Math.max(1,n))};
const moved=T=>{const a=[];if(Math.abs(T.s-1)>=.02)a.push((T.s>1?'放大 ':'缩小 ')+Math.round(Math.abs(T.s-1)*100)+'%');if(Math.hypot(T.x,T.y)>=12)a.push('移动 '+Math.round(Math.hypot(T.x,T.y))+' 像素');return a.length?'，已自动'+a.join('、'):''};
async function process(k){const src=W.raw[k],R={ok:false,ck:[]},add=(ok,t,fix)=>{R.ck.push({ok,t,fix})};const c=blank(),g=gx(c);g.drawImage(src,0,0);const d=g.getImageData(0,0,N,N),b=XL.clean(d,false);await sleep();
 if(b.solid||b.empty){add(false,b.empty?'抠完背景什么都没剩下':'背景不是纯绿色，也不是透明的',FIX.bg);R.url=await url(src);return R}
 g.putImageData(d,0,0);debris(c);add(true,'背景抠干净了');let o=c;
 if(k==='整图'){const T=await regFace(c,await template());R.T=T;R.v=T.v;if(T.v<.3)add(false,'脸的位置和模板对不上',FIX.pos);else{o=warp(c,T);add(true,'脸对准模板了'+moved(T))}if(cover(c,300,0,960,3)>.05)add(false,'头顶被画面切掉了',FIX.top)}
 else{const T=await regLayer(c,W.img.整图.c,W.img.整图.T);const q=same(c,W.img.整图.c,T);R.T=T;R.v=q;if(q<(k==='后发'?.32:.65))add(false,'和整图对不上，像是重新画了一个人',FIX.pos);else{o=warp(c,T);add(true,'和整图对齐了'+moved(T))}
  if(k==='前发'){const f=cover(o,598,480,676,640);add(f<.12,f<.12?'脸的位置是空的':'脸没有去干净',f<.12?null:FIX.face);if(cover(o,560,900,714,1200)>.5)add(false,'身体没有去掉',FIX.torso)}
  if(k==='后发'){const f=cover(o,540,240,734,520),m=mean(o,604,470,672,540),s=mean(W.img.整图.c,604,482,680,528),sk=Math.abs(m[0]-s[0])+Math.abs(m[1]-s[1])+Math.abs(m[2]-s[2])<46;if(sk&&f>.5)add(false,'脸还留在上面',FIX.skin);else add(f>.9,f>.9?'后发是完整的一片':'后发中间有空洞',f>.9?null:FIX.hole)}
  if(k==='身体'){const f=cover(o,520,200,754,430),q=cover(o,606,612,668,660);if(f>.08)add(false,'头或头发还在',FIX.head);else add(q>.75,q>.75?'头去掉了，脖子够长':'脖子太短，转头会露出缺口',q>.75?null:FIX.neck)}}
 R.c=o;R.ok=R.ck.every(x=>x.ok);R.use=!!R.c&&!R.ck.some(x=>x.fix===FIX.pos);R.url=await url(o);return R}
/* 收图：整图先处理，其他三张以它为准 */
let job=Promise.resolve();const take=files=>{job=job.then(async()=>{for(const [k,f] of files){try{W.raw[k]=await read(f)}catch(e){W.img[k]={ok:false,ck:[{ok:false,t:e.message}]};delete W.raw[k]}}
  const todo=KS.filter(k=>W.raw[k]&&(files.some(f=>f[0]===k)||files.some(f=>f[0]==='整图')||!W.img[k]));for(const k of todo){if(k!=='整图'&&!(W.img.整图&&W.img.整图.c))continue;W.busy[k]=true;draw();await sleep();try{W.img[k]=await process(k)}catch(e){console.error(e);W.img[k]={ok:false,ck:[{ok:false,t:'处理失败：'+e.message}]}}W.busy[k]=false;draw()}W.res=null;draw()});return job};
/* ---------- 界面 ---------- */
const steps=()=>AIS[W.ai].all?['想好角色','交给 AI','动起来']:['想好角色','整图','前发','后发',...(W.keep?[]:['身体']),'动起来'],need=()=>KS.filter(k=>!(W.keep&&k==='身体')),usable=k=>W.img[k]&&W.img[k].use,nameOf=()=>(W.d.name.trim().replace(/[\\/:*?"<>|_\s]/g,'')||'新角色').slice(0,8);
const kOf=i=>AIS[W.ai].all?null:KS.includes(steps()[i])?steps()[i]:null,can=i=>i===0||(i<=steps().length-1&&(AIS[W.ai].all?(i===1||need().every(usable)):need().slice(0,i-1).every(usable)));
const flash=(b,t)=>{const o=b.textContent;b.textContent=t;setTimeout(()=>b.textContent=o,1500)},copy=async(t,b)=>{try{await navigator.clipboard.writeText(t)}catch(e){const a=h('textarea',{value:t,style:'position:fixed;opacity:0'});$('#wiz').append(a);a.select();document.execCommand('copy');a.remove()}flash(b,'已复制 ✓')};
const save=(u,n)=>{const a=h('a',{href:u,download:n});a.click()},go=i=>{W.i=i;draw(true);if(steps()[i]==='动起来'&&!W.res)finish()};
let pick=null;const ask=k=>{pick=k;const f=$('#wfile');f.multiple=!k;f.click()};
const dz=(k,small)=>{const m=W.img[k],b=W.busy[k],e=h('button',{className:'dz'+(m&&m.url&&!b?' has':''),type:'button',on:{click:()=>ask(k),dragover:x=>{x.preventDefault();e.classList.add('over')},dragleave:()=>e.classList.remove('over')}});e.dataset.k=k;e.setAttribute('aria-label','放入'+k);
 if(b)e.append(h('div',{},h('b',{textContent:'正在检查…'}),small?'':'抠背景、对齐位置'));else if(m&&m.url)e.append(h('img',{src:m.url,alt:k}));else e.append(h('div',{},small?null:icon(UP),h('b',{textContent:small?k:'把图放到这里'}),small?'点一下选图':'点击选择、拖进来，或者直接粘贴'));if(small&&m&&m.url&&!b)e.append(h('em',{textContent:(m.ok?'✓ ':'! ')+k}));return e};
const cks=(k,named)=>{const m=W.img[k];if(!m||W.busy[k])return null;return h('ul',{className:'cks'},...m.ck.filter(x=>!named||!x.ok).map(x=>{const l=h('li',{className:x.ok?'':'bad'});const t=h('div',{},(named?k+'：':'')+x.t+' ');if(x.fix)t.append(h('button',{className:'lk',textContent:'复制给 AI 的修改要求',on:{click:e=>copy(x.fix,e.target)}}));l.append(t);return l}))};
const act=(n,t,p,...k)=>h('div',{className:'act'},h('b',{textContent:n}),h('h6',{textContent:t}),h('div',{},p&&h('p',{textContent:p}),...k)),open=()=>AIS[W.ai].url&&h('a',{className:'btn',href:AIS[W.ai].url,target:'_blank',rel:'noopener noreferrer',textContent:'打开'+W.ai+' ↗'});
const box=t=>h('div',{className:'pv'},h('textarea',{readOnly:true,value:t,'aria-label':'提示词'})),an=()=>/AI$/.test(W.ai)?'你的 AI':W.ai;
function first(b){b.append(h('h4',{textContent:'想做一个什么样的角色？'}),h('p',{textContent:'随便写几句就行，不写的地方由 AI 发挥。下一步会自动拼成提示词。'}));const F=[['name','名字','比如：雾野',''],['eyes','眼睛颜色','比如：琥珀色',''],['hair','发型和发色','比如：蓝灰色中长发，发尾外翘','w'],['acc','头饰','比如：小鹿角、星星发夹',''],['mood','气质','比如：安静，有点神秘',''],['cloth','衣服','比如：米白高领毛衣，深蓝短斗篷','w']];
 b.append(h('div',{className:'fd'},...F.map(([k,t,p,c])=>h('label',{className:c},t,h('input',{type:'text',value:W.d[k],placeholder:p,maxLength:k==='name'?8:80,on:{input:e=>{W.d[k]=e.target.value;warn()}}})))),h('div',{className:'row'},h('button',{className:'btn',textContent:'给我一个灵感',on:{click:()=>{const q=IDEAS[W.n++%IDEAS.length];['name','hair','eyes','acc','cloth','mood'].forEach((k,i)=>W.d[k]=q[i]);draw()}}})));
 const w=h('p',{className:'note',style:'margin-top:9px;color:#b8431a'}),warn=()=>w.textContent=/绿|薄荷|翡翠|青草|抹茶/.test(Object.values(W.d).join(''))?'提醒：绿色会被当成背景抠掉。换个颜色，或者让 AI 输出透明背景的 PNG。':'';warn();b.append(w);
 b.append(h('div',{className:'sec',textContent:'用哪个 AI 画图？'}),h('div',{className:'ais'},...Object.keys(AIS).map(k=>h('button',{className:W.ai===k?'on':'',on:{click:()=>{W.ai=k;draw()}}},h('b',{textContent:k}),h('span',{textContent:AIS[k].how})))));
 const ck=(t,v,f)=>h('label',{className:'ck'},h('input',{type:'checkbox',checked:v,on:{change:e=>{f(e.target.checked);draw()}}}),h('span',{textContent:t}));b.append(ck('我有角色设定图，发给 AI 时会一起附上',W.d.ref,v=>W.d.ref=v),ck('衣服直接用星黎现有的，少画一张图',W.keep,v=>W.keep=v))}
function single(b,k){const T={整图:['先画出完整的角色','这张定下长相。脸的位置要和模板一样，后面才能动起来。'],前发:['只留脸前面的头发','刘海、两侧的发束和头饰会单独晃动，所以要拆出来。'],后发:['只留脑后的头发','转头时会露出后面的头发，所以要让 AI 把被挡住的地方补画出来。'],身体:['只留身体和衣服','去掉头和头发，补好被挡住的领子和肩膀。']}[k],P=PROMPT[k](W.d),n=nameOf();b.append(h('h4',{textContent:T[0]}),h('p',{textContent:T[1]}));
 const im=h('img',{alt:k==='整图'?'模板图':'整图'}),src=k==='整图'?template().then(c=>url(c,'image/png')):url(W.raw.整图,'image/png');src.then(u=>im.src=u);const same=k!=='整图';
 const L=h('div',{},act('1',`把这张图发给${an()}`,same?'就是刚才生成的整图。还在同一个对话里的话，可以不用再发。':W.d.ref?'这是图1。再附上你的角色设定图，作为图2。':'这是对齐用的模板，AI 会照着它的位置画你的角色。',h('div',{className:'src'},im,h('button',{className:'btn',textContent:'下载图片',on:{click:async()=>save(await src,same?n+'_整图.png':'整图模板.png')}}))),
  act('2','复制这段话，一起发出去','能选图片比例的话，选 1:1。',box(P),h('div',{className:'row'},h('button',{className:'btn pri',textContent:'复制提示词',on:{click:e=>copy(P,e.target)}}),open())));
 const m=W.img[k];b.append(h('div',{className:'two'},L,h('div',{},act('3','把生成的图放回来',null),dz(k),cks(k),m&&!m.ok&&m.use&&!W.busy[k]?h('p',{className:'note',style:'margin-top:8px',textContent:'也可以先继续，做完看看效果再回来换这一张。'}):null)))}
function batch(b){const n=nameOf(),t=TELL(n,W.keep);b.append(h('h4',{textContent:`让 ${W.ai} 一次做完`}),h('p',{textContent:'它能自己读文件、连续出图。Codex 这类能处理文件又能画图的助手也可以这样用。'}));
 b.append(h('div',{className:'two'},h('div',{},act('1','下载素材包',`里面是模板图和写好的说明。${W.d.ref?'记得把你的角色设定图也一起发过去。':''}`,h('button',{className:'btn',textContent:'下载素材包',on:{click:async e=>{const o=e.target;o.disabled=true;save(URL.createObjectURL(await pack()),'character_pack.zip');o.disabled=false}}})),act('2','把素材包和这段话一起发过去',null,box(t),h('div',{className:'row'},h('button',{className:'btn pri',textContent:'复制这段话',on:{click:e=>copy(t,e.target)}}),open()))),
  h('div',{},act('3','把做好的图拖回来','可以一次全选，会按文件名自动放好。'),h('div',{className:'four',style:'grid-template-columns:1fr 1fr'},...need().map(k=>dz(k,true))),...need().map(k=>cks(k,true)),need().every(usable)?h('ul',{className:'cks'},h('li',{},h('div',{textContent:'图都到齐了，可以动起来了'}))):null)))}
async function pack(){const te=new TextEncoder,c=await template(),b=await new Promise(r=>c.toBlob(r,'image/png'));return XL.zip([['template.png',new Uint8Array(await b.arrayBuffer())],['guide.txt',te.encode('\ufeff'+doc({...W.d,name:nameOf()},W.keep))]])}
async function finish(){const me=W;W.res={t:'正在组装角色…'};draw();await sleep();try{const n=nameOf()+(W.made?' '+(W.made+1):''),s={};need().forEach(k=>{const c=blank();gx(c).drawImage(W.img[k].c,0,0);s[k]=c});const X=XL.ctx();await XL.applySets({[n]:s},X);W.made=(W.made||0)+1;W.res={t:'正在生成预览…',n};draw();const g=await XL.makeGif({m:'歪头',size:480,cut:'头像',bg:'透明',q:'清晰',text:''});W.res={n,url:URL.createObjectURL(g.blob),log:X.log}}catch(e){console.error(e);W.res={t:'组装失败：'+e.message}}if(W===me)draw()}
function last(b){const r=W.res||{},ok=!!r.url;b.append(h('h4',{textContent:ok?`${r.n} 动起来了！`:'马上就好'}),h('p',{textContent:ok?'表情、动作、存 GIF 都和星黎一样用。脸型、眼形和嘴用的是模板的，瞳色和肤色跟着你的图走。':'正在把四张图拆成会动的图层。'}));
 b.append(h('div',{className:'done'},h('div',{className:'big'},ok?h('img',{src:r.url,alt:r.n+' 的动图预览'}):h('span',{textContent:r.t||''})),h('div',{},h('button',{className:'btn pri',textContent:'去调表情，做表情包',disabled:!ok,on:{click:()=>$('#wiz').close()}}),h('button',{className:'btn',textContent:'保存成我的网页',disabled:!ok,on:{click:()=>XL.isave()}}),h('button',{className:'btn',textContent:'再做一个角色',disabled:!ok,on:{click:()=>{W=fresh();draw(true)}}}),h('p',{className:'note',textContent:'角色只存在当前页面里，刷新就没了。「保存成我的网页」会得到一个包含 TA 的网页文件，双击就能打开。'}),h('p',{className:'note',style:'margin-top:7px',textContent:'AI 画的角色发到平台时，请注明「AI 生成」。'}))))}
function draw(top){if(!$('#wiz').open)return;const S=steps(),i=W.i=clamp(W.i,0,S.length-1),b=$('#wb'),f=$('#wf'),y=b.scrollTop,all=AIS[W.ai].all;$('#wr ol').replaceChildren(...S.map((t,j)=>{const k=kOf(j),ok=j===0?i>0:k?!!usable(k):j===S.length-1?!!(W.res&&W.res.url):all&&need().every(usable);return h('li',{className:(j===i?'on ':'')+(ok?'ok':'')},h('button',{disabled:!can(j),on:{click:()=>go(j)}},h('b',{textContent:ok?'✓':j+1}),h('span',{textContent:t})))}));
 b.replaceChildren();const k=kOf(i);if(i===0)first(b);else if(i===S.length-1)last(b);else if(k)single(b,k);else batch(b);b.scrollTop=top?0:y;
 const busy=Object.values(W.busy).some(Boolean),nx=i<S.length-1;f.replaceChildren(h('span',{className:'sp',textContent:i===0?'图片只在你的浏览器里处理，不会上传到我们这里':nx?'':''}),i>0?h('button',{className:'btn',textContent:'上一步',on:{click:()=>go(i-1)}}):'',nx?h('button',{className:'btn pri',id:'wnext',textContent:i===S.length-2?'让 TA 动起来':'下一步',disabled:busy||!can(i+1),on:{click:()=>go(i+1)}}):'');f.hidden=!nx&&i===S.length-1&&!(W.res&&W.res.url)}
/* 收到文件：指定了格子就放格子，否则按文件名认，再不行就放当前这一步 */
const EN=[/[_\-. ](full|whole)\b/i,/[_\-. ](front|bangs)/i,/[_\-. ]back/i,/[_\-. ]body/i];function drop(fs,target){const el=target&&target.closest&&target.closest('.dz'),out=[];fs=fs.filter(f=>/^image\//.test(f.type)||/\.(png|jpe?g|webp)$/i.test(f.name));if(!fs.length)return;const slot=el?el.dataset.k:kOf(W.i);for(const f of fs){const q=f.name.normalize('NFC'),k=fs.length===1&&slot?slot:KS.find((n,i)=>q.includes(n)||EN[i].test(q));if(k)out.push([k,f])}
 if(!out.length){const free=need().filter(k=>!W.raw[k]);if(AIS[W.ai].all)fs.slice(0,free.length).forEach((f,i)=>out.push([free[i],f]))}if(out.length)return take(out)}
window.XWIZ={doc:()=>doc(),prompt:PROMPT,open(){$('#wiz').showModal();draw(true)},drop,pack,tell:()=>TELL(nameOf(),W.keep),get state(){return W},go,take,set(o){Object.assign(W,o);draw()},reg:{regFace,regLayer,process,read,same,debris},init(x){XL=x;N=x.N;W=fresh();
 $('#wfile').onchange=e=>{const f=[...e.target.files];e.target.value='';if(pick&&f.length===1)take([[pick,f[0]]]);else drop(f)};
 document.addEventListener('paste',e=>{if(!$('#wiz').open)return;const f=[...(e.clipboardData?e.clipboardData.files:[])];if(f.length){e.preventDefault();drop(f)}})}};
})();
