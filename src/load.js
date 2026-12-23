/* 加载进度：图片数据切成很多小段，每收到一段就调用一次 XP，所以这里显示的是真实进度 */
(function(){
'use strict';
const box=document.getElementById('load'),bar=box.querySelector('i'),num=box.querySelector('span'),tip=box.querySelector('p'),btn=box.querySelector('button'),t0=Date.now();let over=false,last=t0,pct=0;
const show=p=>{pct=p;bar.style.width=p+'%';num.textContent=p+'%'},say=(t,b)=>{tip.textContent=t;btn.hidden=!b},end=()=>{over=true;clearInterval(timer)},ttl=box.querySelector('b'),fail=t=>{if(over)return;end();box.className='bad';ttl.textContent='没能打开';say(t,true)};
box.className='';ttl.textContent='星黎正在赶来';btn.onclick=()=>location.reload();show(0);say('第一次打开要下载约 5 MB');
/* 每秒看一次：断了就说断了；12 秒没有新数据就给重新加载的按钮，数据恢复后按钮会收起来 */
const timer=setInterval(()=>{const n=Date.now();if(document.readyState!=='loading'&&!window.XUI)return fail('下载中断了，重新加载一次就好');if(pct===100)return;if(n-last>12000)say('好像卡住了，可以重新加载试试',true);else if(n-t0>8000)say('网络有点慢，还在下载，先别关页面')},1000);
window.XIMG={};
window.XP=(o,p)=>{Object.assign(window.XIMG,o);last=Date.now();show(p);if(p===100)say('马上就好')};
window.XFAIL=m=>fail((m?m+'，':'')+'换个浏览器，或者重新加载试试');
window.XOK=()=>{end();box.className='gone';setTimeout(()=>box.remove(),/[#&]rec\b/.test(location.hash)?0:400)};
addEventListener('error',e=>{if(e.error)window.XFAIL()});
})();
