'use strict';
// Cristales 的离线响度包络。按播放时间取样，不创建跨域媒体节点。
function setupMusic({root,canvas,clamp,max,smooth,reduced,scene,stopBells}){
 const cfg=CONFIG.music,player=document.getElementById('score'),button=document.getElementById('music'),vinyl=document.getElementById('vinyl');
 const mobileAudio=matchMedia('(pointer:coarse), (max-width:760px)').matches;
 let mobileTrack=mobileAudio&&cfg.src==='./assets/Cristales.mp3'&&!!cfg.mobileSrc;
 const album=document.querySelector('.album'),disc=album.querySelector('.disc'),track=album.querySelector('.track');
 const groove=album.querySelector('.grooves circle');let grooveStep=-1;
 const bars=button.querySelectorAll('i'),hint=document.getElementById('listenHint');
 const envelope=Uint8Array.from(atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEFAoLBwYEBQYKEBMXHB8gIiUmJic5OS5JU1pYVllUUlNRTk5LR0REQD4+ODItLTEqJyMfGhgaHB8hJCgpLC8yMzU1ODg4Ozs6PDs6Ozs5OTg2NTUzMC4sKyclIyogHhgTDg8NCQoIBAUHBgYHCAw+VT5eZm5ubW9qamtqaWdhYWBeXFtXUk9MRUE8OjAqJiUjIygsMDY5PEFCREdJSU1OTU5QT1BQUE9OTk1NTUtLTkxKSklDQz8+OTYzLysnJCA8OzM9ODlARE1UWF1gZGZpa25vcXNzdnZ1d3h3eHh2dnh3dnVzcnFxb21raWVjYl9bWFVPS0VANTAoKhoeHSQqLzc6PkJGRkpLTE1RUFBRUVFSUlJPT0tJSkZDQ0A+OTg1MS0rKSMhIBsYIh0fGh8nHyEiKygsKTI0MTEzMzYzNDIzODM1MzIvPzIxKykoIyUkIycoJyouLi4vLC4qKSgoIysfIyouM0lCS1BXRkhFNTQyIhs0PEhYWVtla25xa2NbW1pdW19cXFpZVVNRT0tIQT03MigeFQoEAAcOGR0lKjE0ODw9QEJFRkdIR0lJSUpKSEpIRkdHREZDPz88OTU1MS0sKCgnGyEkIyQaGRsbFxoYGx8eHR4eIiUmJyYlJCsnKCkmJycmMSknKSMmJSQpJiQlJBoXHh4YHyIVFBYVFRggWUFYYWprampqaGdmY2FeXFtZVlRRTUpEQj47NTEvLU5CQ05VWFtfYWJnaWpqbW1vcXFwcnJxcHFycHFxb25vbGxsaGlnY2JiXlpaU1RNTkZJP0U3PzM1MzYzNzc3PjtCP0ZCSENLRU5JTkpPRk5MTUpMSktKS0RFREZIREJBQFFQTEtHRUhHSEdCQDk3Njc0NjQtMzM5OTUtMy4xLVhCTlZhZGZna2lucHB4enp8e31+fYB+f35/fYB9eX55cnBra2dpZWlmaWlxcHFxcXJ0cnR1dXZ1dXl0cnV1dXh5eXl7enl5d3p5d3d1dHNwb29tbm1ra2yJhZKVmZiVl5WVkpKSj46Mh4eHg4GBe3h3cW9vbnFzeH+ChoaFh4WFhYSEgoKDgoGAf35+fX16enh4eHd2dXNwbWxoaWdkYmNdXVtXWVZYYl1eYF9eX15eXmFjYGRkaGVjXmNiXWFlX1tcV1hWVVVTUlBSSkhHVFJKVFdYQUdEQklJQkVEQUZHSUZKUlVdYmZ2c252fHp6enl2d3d0c3FvbmtvbGtsaGlpamVpZ2dqbWxubnBucnFxc3BxcXRubm91dXZ3d3d7e3t6enl6dnV1cnFvbmtramdlYWBfW15aW1xcW1dZV1VTU09LT0xIQURDPkA9NiAmMjMpJCkxODIuMykuLy8rLisrLy82PTZBND02PTgwLiw4OzcpMS0tLTkzKi4vMy8wMDI4LC0vKi8qMjEtKTIwNTo5LS8yLScrMicpIioqLCkjIyYnKSsmKiwqISYkLyElUGx4jp+ru8XMys3L09XZ29vQ1dvY4NnW19nV38vQtrazsK2zoKfOwr7Nzq7c3KXSy6vDysnL1dTU0trZ0c3jsb3Ox5uz0MCWxM6iosGvqrCVgZqNd4SLgX2Ff4aPjI+RlJOXlZqYmpqam5uYnJuZm5mXl5aUlJGPjou80rqgvKm4pbTIybrb5dbM2dDe7dza1MDU6+LIvcGzydrQ0svRxsLFsMTGxezW3NnT4eDe3ODn7erj4t/G0eDR2d7Vzr6/xMC/z7SOk4yLhoiEhISAa2lbZmVzZV5kcnp6eXFnampjVFFocXp6f4CBfn9/fnx6d3p8eZuptrjEyM/Hr8DI09LKvcq6yNLRz8O3y8S9tq2zrrjHxMPBt7O/x7O1q6ynnqKgoKe2n7SnrKOMoqeIfoSChX2Af3x3bGRhXVdkbXZ+foeAhXyAdHJdVVpcaGFuaHBrYmVaX09OTFBje4uksrjAwsfS3Nraz8/W1dnl8+fe6Pj/5+rq5uHb3Nvi3uDk49vKyr+yvr28uMLGydTa4ePj5OPh39vYz8i8rJFwhaCzu8jQ2N3j5+nr7u/w8PDu7ezr6uno5urp5uPk4+bj4ejh4ujS3/T15ejn0dLM0dbj6OXv0s/Ly8XJxsDBusfW19PWz9HQv8rNvLfBwa+3vrSysq+ppqKinJyTjYyIfXtua2lhb211d36AioeOj5OTmJeZmJmar7S0pqG4rby/pKOgr7munqWbqKu+zMjDzrKrub7W5dzIxL23rbm/y8G+vLWqo5yWmJ6Ki5m3qJ6unpSQg46BfnR6b3FydGpzcGpoY2ZnZV1oZmRaY19bWFxfY2JdWmZsbGdnZ2lmWGNcX2VpZGhmZmFkvLrAv7Css7S+ysrK4ODi3868vMTQy8a/w7S5xM3OtKzEu6vDzrzE3dWz0Mfb4OLk4szBvL3Kw8u8u7G7p6GFgoN8dXdldXN+cGtnb25sZ2RocHNnZmhvaWtvbW1kbGhxa2lWY25rYVptaWtdcWZsY2qtzcK/3N3M1Nvn6eHbz97Y1eXy4OXY2NbZwtn43+XW0tjRw8nd5NTZ09HQ0dDV2Ny0pqe9v77P0tHNys/O0MOUi52ur8TGxa22krGRmaaTg3uNj46PlpyhpqKlpKKalYqEempga3F8g4OEioqLkY6PlJCSlJGUlJOUlJKTkpe9uLfIx8PAyNrr6Ovx6+nI5eX4+///6sTSxcnLwb7Eub2/vrC4uc3EzL69wsW3pKuwpZCoqYugnYiBqpiQnpmHgnFtXGNrZ2RkX2VnYVhRXmJcU1pZWFrY9v//5uDb0+rc2/D38sfk2tvs+P324eXj7e3x7P///e7e2tzLzcfBw8fJxbrKuczHvcjHyL/PyK7Bur/BrqShn5+JlY52dmxralVgX1pRVlpXUlFLTk9NRkBJVFZOVlNPSkhKSllOR1Cuy8zZ9v7////2///5+P/q/+/z9PH/6Nvd6O3p0cjNzdTX197e1NnV07rEybq8t7C2uLGmk5+mmYV8fXJ0cV9XYGZtYGpkYl1dXVxUXFJXU11aX1lWWlVdXV1ZTlSHm7zNzdzh4Nvx7v70+O/YyfT+4uDCw9Xt4dPLydPJztLTzbOzucrSztnP09rM0snQ1dDV4Lm6wcW7spKNi4SMe3B+b2doZ15YaV5ra3Vye3lydG1paWRoa29td3NzeHWFur3Fy8XFsdzk5OLV5fnpz8bY2NLOx7nAzLvBuby7wbnPvqHKxqqspKOGkpmAcYhxbWJucG1udYmOnayxsqyiknx/gIWNlp2ip6qvsbO2urm7vby+vr/AwMC/wL/Avr+8yc3GwMHU3djX3dXRz93u2NrZzNDgzuXt1cnUxdnSy8DLza+yxM7M2tXLxcOypau4qMymqqmcj6Cnp6aPhoiJe4VxdHB2ZmpqcGdpZ2xyb2JkcHVwbWhycnh0d3J6eHx5f3eAdoWAhXiDfICEur7Fy8fGr97l5eLV5fnpz8XY2NLPx7nBzLvCuby7w7rPvp/KxaiqpaOJjpuAdYdyZ2NtamJfZGJgW2BcYWJoXlhWXWJsa2pnaGxrWFeP2dG4va3HzNTc4tvl9u7/////////+vz49drd7ebm9P//9/rm+NvIw8PCwMXIvr3BwrK/tqKeqJWWqKuljXtwaGdqdWlpcX2Ei4KHf4J8fWZiXVhjaXd0gIGHjJCRlJaTlo+mraOKipCWlp+Oq8C9qKCtqLC0wru6vbi8trKlmqWThrujxLW+tbu7laq3kaWll5eUjqSfpra1sLq6uru9urSwpJF+bnB+kpumrLO5wMPHy87Pz9DQy9LXycnMztbY5PHo/v/8/////vPx4ur////////99v/53+Pl09/jyMbW07S40MuxusS8m8Svk4qZi3yFhHV1cVtiYlRVUktVYmRsdXd6gIF+gZqzs66psLzMrLvCtrHHvqqpyMW7vsvX39rLoqi1tLG4yM3PuLnAwbqurrysmqipgIqQfHp8Wlppal9nZWJYZ2FhaWNoYGRdY4eTlJKesLu7mqaHnIRvn7K8wczFsqasvsG9wNPBzM7N0dbLyMLAs7CwsqujnZSKhXZzZ21aVlJaWFpNUkyPvMzAtKmvsqWhn5uQjKifpqannKWgmpWnsbqqoqCas7Smi5WdlJSViHN1XVljWGZpa211dnh3d3ZybmhfUUUvPEtcZ2x0eH19gJy/ycfdzODt7OPa3Mvd2crCy8zB6uXl7tnX1t/c39LL1NHJ3eTW1NnZ4+7lz72vubSxqaetpa22ubuzpZaQgWlkY3CMhI6VkI2JhoKAfndybGplZl9cVVJNTEVDQjsuSFBbbHiDio6Ump6pq7Cwp6y4uLy4vLm8zsrA08POy8LSqsbFqryut7u4u7y2vbnAysLIyb/SxL/Oy8G9ucGwta2qr6iqn4qGh5CDfnx0dm97d210aWFfVlZMSUI3MzowNzcpKTM2JxgkJCQnICMgIiErKSYvHyAtKzAoNDYtJzUvLSspKCkoISItKCQqLiMVDxoeIh4ZFB8cIRYbISUmJCEiIRAPGxwOERUXEw4VFxUUHA4bHA8WGRYRBwYADgkCBAwJDAwDDRQXDAUMEQwNEw4aDBgRCwkJDA8PAwsABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='),s=>s.charCodeAt(0)),key='winter.musicMuted';
 let muted=false,wanted=false,playing=false,attempt=0,automatic=cfg.firstInteraction,failed=false,hidden=false;
 let angle=0,speed=0,gain=0,from=0,to=0,ramp=0,begin=0,lastSample=-100,lastTime=0,level=0;
 try{muted=localStorage.getItem(key)==='1'}catch{}
 if(params.get('music')==='off')muted=true;
 function render(){
   const title=failed?'音乐不可用，点击重试':(wanted?'暂停':'播放')+' · Cristales';
   for(const b of [button,vinyl]){
     b.title=title+(b===button?' · 长按调音量':'');b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(wanted))
   }
   root.classList.toggle('playing',playing);
   track.textContent=playing?'Now playing · Cristales':'Side A・Warm Lights';
   if(playing||muted||!automatic)hint.hidden=true;
   if(failed){hint.textContent='音乐暂不可用';hint.hidden=false}
 }
 function fade(value,ms){
   from=gain;to=clamp(value,0,1);ramp=ms;begin=performance.now()
 }
 function setVolume(v){if(gain===v&&player.volume===v)return;gain=v;player.volume=v}
 function halt(){
   attempt++;playing=false;fade(0,0);setVolume(0);player.pause();level=0;render()
 }
 function unavailable(id){
   if(id!==attempt)return;
   if(mobileTrack&&player.error&&wanted){mobileTrack=false;start();return}
   failed=true;wanted=false;automatic=false;halt()
 }
 function start(){
   if(hidden||document.hidden)return;
   wanted=true;automatic=false;failed=false;
   const id=++attempt;
   if(!player.getAttribute('src')||player.error)player.src=mobileTrack?cfg.mobileSrc:cfg.src;
   if(player.paused)setVolume(.01);
   render();
   player.play().then(()=>{
     if(id!==attempt||!wanted)return;
     playing=true;fade(volumeGoal(),cfg.fadeIn);render()
   }).catch(err=>{
     if(id!==attempt)return;
     if(err.name!=='NotAllowedError')return unavailable(id);
     playing=wanted=failed=false;automatic=cfg.firstInteraction;
     hint.hidden=!automatic;render()
   })
 }
 function toggle(){
   muted=wanted;automatic=false;if(muted)stopBells();
   try{localStorage.setItem(key,muted?'1':'0')}catch{}
   if(muted){
     wanted=false;attempt++;render();
     if(playing)fade(0,cfg.fadeOut);else halt()
   }else start()
 }
  const volumePanel=document.querySelector('#level14'),slider=volumePanel.querySelector('input'),readout=volumePanel.querySelector('output');
 const nominal=mobileAudio?cfg.mobileVolume:cfg.volume;
 let held=false,longPress=0,autoHide=0;
 slider.value=Math.round(100*nominal);
 try{const saved=localStorage.getItem('winter.volume14');if(saved!==null)slider.value=saved}catch{}
 function showVolume(){
   clearTimeout(autoHide);volumePanel.hidden=false;held=true;
   autoHide=setTimeout(()=>{if(!volumePanel.contains(document.activeElement))volumePanel.hidden=true},5000)
 }
 function resetPress(){clearTimeout(longPress)}
 button.addEventListener('pointerdown',e=>{
   resetPress();held=false;
   if(e.button===0)longPress=setTimeout(showVolume,500)
 });
 for(const type of ['pointerup','pointercancel','pointerleave'])button.addEventListener(type,resetPress);
 button.addEventListener('contextmenu',e=>e.preventDefault());
 button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();showVolume();slider.focus()}});
 button.onclick=e=>{if(held&&e.detail){held=false;return}volumePanel.hidden=true;toggle()};
 vinyl.onclick=toggle;
 document.addEventListener('pointerdown',e=>{if(!volumePanel.contains(e.target)&&!button.contains(e.target))volumePanel.hidden=true},true);
 volumePanel.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){volumePanel.hidden=true;button.focus()}};
 volumePanel.onfocusout=()=>volumePanel.hidden=true;
 readout.textContent=slider.value+'%';
 slider.oninput=()=>{
   readout.textContent=slider.value+'%';
   try{localStorage.setItem('winter.volume14',slider.value)}catch{}
   if(playing&&wanted)fade(volumeGoal(),120);if(!Number(slider.value))stopBells();
 };

 player.addEventListener('error',()=>{if(wanted)unavailable(attempt)});
 player.addEventListener('pause',()=>{
   if(playing&&!document.hidden&&!hidden&&player.paused){playing=wanted=false;level=0;render()}
 });
 function first(e){
   if(!automatic||muted||!e.isTrusted)return;
   if(e.type==='click'&&e.target.closest('#music,#vinyl,#air,#airBox,dialog,input'))return;
   start()
 }
 document.addEventListener('click',first,true);
 canvas.addEventListener('pointerup',first);
 document.addEventListener('keydown',e=>{
   if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,dialog,button,[contenteditable]'))return;
   if(e.key.length===1||['Enter','ArrowLeft','ArrowRight'].includes(e.key))first(e)
 },true);
 function suspend(){hidden=true;halt()}
 function resume(){if(!hidden||document.hidden)return;hidden=false;if(wanted)start()}
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);
 function volumeGoal(){return clamp(sceneVolume()*Number(slider.value)/(100*max(.001,nominal)),0,1)}
 function sceneVolume(){
   const {egg,tree}=scene();
   if(mobileAudio)return egg==='letter'?cfg.mobileReading:tree&&!tree.ready?cfg.mobileGather:cfg.mobileVolume;
   if(egg==='letter')return cfg.reading;
   if(tree&&!tree.ready)return cfg.gather;
   return cfg.volume
 }
 function tick(t){
   const {act}=scene();
   const dt=clamp(t-lastTime,0,100);lastTime=t;
   if(playing){
     if(wanted&&to!==volumeGoal())fade(volumeGoal(),1250);
     const f=clamp((t-begin)/max(1,ramp),0,1);
     setVolume(from+(to-from)*smooth(f));
     if(!wanted&&f===1)halt()
   }
   if(act===1&&player.duration>0){
     const part=Math.floor(600*player.currentTime/player.duration);
     if(part!==grooveStep){
       grooveStep=part;groove.style.strokeDashoffset=1-part/600;
       album.style.setProperty('--groove',part/600*15+'deg')
     }
   }
   if(reduced.matches)return;
   if(playing&&t-lastSample>=82){
     lastSample=t;
     const i=Math.floor(player.currentTime*12);
     const power=cfg.src==='./assets/Cristales.mp3'?(envelope[i]||0)/255:.35;
     level+=(power*gain/max(.01,mobileAudio?cfg.mobileVolume:cfg.volume)-level)*.32;
     for(let j=0;j<5;j++)bars[j].style.transform='scaleY('+(.19+(.3+level*.62)*(.5+.5*Math.sin(i*.57+j*2.38)))+')';
     if(act===1)album.style.setProperty('--sound',level.toFixed(2))
   }
   if(act===1&&(playing||speed>.001)){
     speed+=((playing?1:0)-speed)*(1-Math.exp(-dt/480));
     angle=(angle+dt*speed*360/29000)%360;disc.style.transform='rotate('+angle+'deg)'
   }else if(act!==1)speed=0
 }
 render();
 if(cfg.autoplay&&!muted){
   if(document.hidden){hidden=true;wanted=true}
   else start()
 }
 return {tick,first,audible:()=>playing&&wanted&&!muted&&slider.value>0,level:()=>slider.value/100,energy:()=>reduced.matches?0:level}
}
