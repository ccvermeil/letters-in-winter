'use strict';
(() => {
const root=document.documentElement, canvas=document.querySelector('#particles');
const theme=document.querySelector('#theme'), menu=document.querySelector('#styles'), error=document.querySelector('#error');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tablet=matchMedia('(any-pointer:coarse) and (min-width:601px) and (min-height:601px)');
const pocket=matchMedia('(max-width:600px), (pointer:coarse) and (max-width:1023px) and (max-height:600px)');
const stageEl=document.getElementById('stage');
const preset=CONFIG.particlePresets[pocket.matches&&CONFIG.particleQuality==='high'?'medium':CONFIG.particleQuality] || CONFIG.particlePresets.medium;
const TAU=Math.PI*2, DEG=Math.PI/180, {sin,cos,sqrt,min,max,abs}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const smooth=x=>x*x*(3-2*x);
let seed=241225;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const floats=n=>new Float32Array(n);
const N=preset.count, D=preset.dust, F=preset.snow, total=N+D+F;
let dark=root.dataset.theme==='dark';
let W=1,H=1,dpr=1,radius=1,ox=0,oy=0,span=1;
let headerBox,themeBox,lowerEdge,controlTop,topEdge,sideInset,wideTop;
let fitted=1,viewX=0,viewY=0,viewZ=0;
let firScale=1,firMid=0,lastFirScale=1,lastFirMid=0;
let clock=0,frame=0,last=0,ok=false;

// 两个 64² 单通道精灵只烘焙一次。边界留空，线性过滤时不会串格。
function bakeAtlas(){
  const pixels=new Uint8Array(128*64);
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const x=abs(i-31.5)/31.5,y=abs(j-31.5)/31.5,r=x*x+y*y;
    const edge=clamp((1-r)*5,0,1);
    const core=.84*Math.exp(-4*r)+.16*Math.exp(-1.8*r);
    const beam=Math.exp(-min(x,y)*34)*(1-max(x,y))**1.6;
    pixels[j*128+i]=Math.round(255*core*edge);
    pixels[j*128+i+64]=Math.round(255*min(1,1.65*beam+.84*Math.exp(-52*r)+.18*Math.exp(-5*r))*edge);
  }
  return pixels;
}
const atlas=bakeAtlas();
const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
let buffer,kickBuffer,program,tex,uScale,uDpr,uClock;
const uniforms={},first=new Uint32Array(total),copies=new Uint8Array(total);
let vertexCount=0;
const capacity=N+F*70+D*2+Math.ceil(N*.08)+16+9800;
const staticData=floats(capacity*20),kicks=floats(capacity*2);
// 固定槽位：远景、星尘、主体，共用一组属性与一次 drawArrays。
function bakeVertices(){
  function write(i,kind,value,x=0,y=0){
    if(!copies[i])first[i]=vertexCount;
    copies[i]++;
    const j=vertexCount++*20;
    if(i<N){
      for(let h=0;h<3;h++)for(let c=0;c<4;c++)staticData[j+4*h+c]=ice[h][i*4+c];
      staticData[j+12]=offset[i]*2/cols-1;staticData[j+13]=strand[i];
      staticData[j+14]=bend[i];staticData[j+15]=braid[i];
    }else{
      const k=(i-N)*3;
      staticData[j]=seeds[k];staticData[j+1]=seeds[k+1];staticData[j+2]=seeds[k+2];
      staticData[j+4]=x;staticData[j+5]=y;
    }
    staticData[j+16]=phase[i];staticData[j+17]=size[i];staticData[j+18]=kind;staticData[j+19]=value;
  }
  for(let j=0;j<F;j++){
    const pts=small[j%3];
    for(let k=0;k<pts.length;k+=2)write(N+j,3,j%3,pts[k],pts[k+1]);
  }
  for(let j=0;j<D;j++){
    const i=N+F+j,gold=(j+.5)/D;
    if(gold<.108)write(i,5,gold);
    write(i,4,gold);
    if((size[i]>.89&&size[i]<=.96)||(gold<.108&&size[i]>.7))write(i,6,gold);
  }
  for(let i=0;i<N;i++){
    write(i,0,sheen[i]);
    if(i%15===0)write(i,1,sheen[i]);
    if(i%257===0)write(i,2,sheen[i]);
  }
}
// 树与原场景共用一批顶点。每一层有三圈交错的枝轮，主枝下垂，侧梢向外翘起。
// aFir.xyz 为落点，w 的整数部分标识针叶/灯珠/两种绕带/星芒，小数部分保留明暗或行程。
const firData=floats(capacity*4);
let holidayCount=0;
function bakeFir(){
  let state=251225;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const signed=()=>rand()*2-1;
  const levels=[
    // 枝底高、枝冠高、半径、主枝数、点数占比
    [-.84,-.34,.708,18,.296],[-.495,-.026,.59,16,.25],
    [-.175,.253,.468,14,.199],[.115,.503,.347,12,.153],[.365,.794,.222,10,.102]
  ];
  const tar=firData;
  let n=0;
  function needle(x,y,z,t){
    const j=4*n++;tar[j]=x;tar[j+1]=y;tar[j+2]=z;tar[j+3]=t
  }
  const trunk=Math.floor(vertexCount*.022);
  for(let i=0;i<trunk;i++){
    const h=rand(),a=TAU*rand(),r=(.026+.007*cos(a*9))*(1-h*.54);
    needle(r*cos(a),-.975+h*.22,r*sin(a),2+rand()*.98)
  }
  let share=0;
  levels.forEach(([base,top,radius,arms,quota],level)=>{
    share+=quota;
    const start=n,end=level===4?vertexCount:trunk+Math.round((vertexCount-trunk)*share);
    for(let row=0;row<3;row++){
      const count=arms-row*2;
      const cutoff=start+Math.round((end-start)*[.48,.80,1][row]);
      const before=n;
      for(let b=0;b<count;b++){
        const a=TAU*(b+.13*signed())/count+level*.61+row*2.4;
        const ca=cos(a),sa=sin(a),reach=radius*[1,.588,.31][row]*(.962+.068*signed());
        const rootY=top-(top-base)*[.28,.16,0][row];
        const tip=base+(top-base)*[.083,.37,.62][row]+signed()*.028;
        const curl=.049+rand()*.051;
        const to=before+Math.round((cutoff-before)*(b+1)/count);
        const joints=12-row*2;
        while(n<to){
          const mid=rand()<.25,twig=Math.floor(rand()*joints);
          const u=mid?rand():(twig+.44+.20*sin(7*twig+b*13+level))/joints;
          const l=mid?0:rand(),side=rand()<.5?1:-1;
          const spread=l*(1-u*.76)*(.97+.19*sin(twig*2.17+b));
          const fork=sin(9.7*twig+b*3.2+side*2.1);
          const r=reach*(u+.29*spread+.035*l*fork)+signed()*.006;
          const cross=reach*(side*spread*(.26+.055*fork)+.05*sin(u*3.14+b)*u)+signed()*.009;
          const y=rootY+(tip-rootY)*u-curl*sin(u*Math.PI)+spread*(.023+.051*sin(twig*2.3+side))+.029*l-.065*l*l*u+.036*u**7+.013*l*fork+signed()*.009;
          const snow=!mid&&l>.52&&u>.45&&fork>.06&&rand()<.54;
          const light=.075+.29*u+.26*l+.15*rand()+.17*(mid?1:0);
          needle(ca*r-sa*cross,y,sa*r+ca*cross,rand()<.019&&u>.39?1+rand()*.95:snow?.94+.05*rand():light)
        }
      }
    }
  });
  // 打散索引，避免雪晶按原来的六条主棱整块移动。
  for(let i=vertexCount-1;i>=0;i--){
    const j=Math.floor(rand()*(i+1));
    for(let k=0;k<4;k++){const value=tar[i*4+k];tar[i*4+k]=tar[j*4+k];tar[j*4+k]=value}
  }
  holidayCount=vertexCount;
  function extra(x,y,z,t,style){
    const j=holidayCount++;
    firData[j*4]=x;firData[j*4+1]=y;firData[j*4+2]=z;firData[j*4+3]=t;
    staticData[j*20+16]=rand()*TAU;staticData[j*20+17]=rand();
    staticData[j*20+18]=7;staticData[j*20+19]=style
  }
  // 两条同向螺旋，银丝与金带错开。按弧长近似采样，靠近树尖收细。
  for(let k=0;k<2;k++){
    // 外圈更长，分配更多采样。内芯连续，边缘随机铺开，避免整齐的点阵。
    const count=k?2240:2600;
    for(let i=0;i<count;i++){
      const t=(1-Math.sqrt(1-.985*i/(count-1)))/(1-Math.sqrt(.015));
      const a=TAU*(4.24*t+.018*sin(10*t))+.55+k*2.29;
      const r=.715-.619*t-.087*t**8;
      const y=-.857+1.657*t+.024*sin(2.*a+.7)*sin(t*Math.PI);
      extra(r*cos(a),y,r*sin(a),3+k+t*.999,1);
      if(!k){
        const f=rand()<.28?1:rand(),dr=f*.037*cos(a*.72)*(1-t*.7);
        const dy=f*.043*(.83+.55*sin(a*.72))*(1-t*.7);
        extra((r+dr)*cos(a),y+dy,(r+dr)*sin(a),3+t*.999,0)
      }
      if(i%7===0)extra(r*cos(a),y,r*sin(a),3+k+t*.999,2)
    }
  }
  // 枝梢挂饰，各层错开，保留树的负空间
  levels.forEach(([base,top,radius,arms],layer)=>{
    const count=arms-5;
    for(let j=0;j<count;j++){
      const a=TAU*(j+.18* signed())/count+layer*1.83;
      const r=radius*(.88+.065*signed()),y=base+.054+.032*signed();
      for(let k=0;k<5;k++)extra(r*cos(a),y,r*sin(a),(j%5===1?10:j%3===0?8:9)+(y+.98)/1.8,k)
    }
  });
  // 八个尖角由实心收束至细尖，始终正对镜头。
  for(let ray=0;ray<8;ray++){
    const a=ray*Math.PI/4,len=ray%2 ? .060 : ray%4 ? .087 : .113;
    for(let j=0;j<70;j++){
      const f=(j+.5)/70,r=len*f,w=(j%3?signed():j%2?1:-1)*.018*(1-f)**2;
      extra(r*cos(a)-w*sin(a),.872+r*sin(a)+w*cos(a),0,5+f*.99,0)
    }
  }
  for(let j=0;j<3;j++)extra(0,.872,0,6,j);
  // 结尾远景与树同一批绘制，不改原有三层粒子的落点。
  for(let i=0;i<224;i++)extra(rand(),rand(),rand(),7,i%9===0?1:0);
}

function setup(){
  if(!gl)throw Error('WebGL unavailable');
  program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  if(!vertexCount){bakeVertices();bakeFir()}
  gl.bufferData(gl.ARRAY_BUFFER,staticData.subarray(0,holidayCount*20),gl.STATIC_DRAW);
  for(const [j,name] of ['aA','aB','aC','aSilk','aInfo'].entries()){
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,4,gl.FLOAT,false,80,j*16);
  }
  const firBuffer=gl.createBuffer(),loc=gl.getAttribLocation(program,'aFir');
  gl.bindBuffer(gl.ARRAY_BUFFER,firBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,firData.subarray(0,holidayCount*4),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,16,0);
  kickBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,kickBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,kicks,gl.DYNAMIC_DRAW);
  const id=gl.getAttribLocation(program,'aKick');
  gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,2,gl.FLOAT,false,8,0);
  for(const key of ['Size','Night','Phase','Span','Scatter','PointScale','Ice','Ribbon','View','Rot','Safe','Fir','Turn','FirCenter','Noel','Mood','Music','Opening'])
    uniforms[key]=gl.getUniformLocation(program,'u'+key);
  uScale=gl.getUniformLocation(program,'uScale');uDpr=gl.getUniformLocation(program,'uDpr');uClock=gl.getUniformLocation(program,'uClock');
  tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.ALPHA,128,64,0,gl.ALPHA,gl.UNSIGNED_BYTE,atlas);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program,'uAtlas'),0);
  gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);
  lightMesh=null;
  ok=true;error.hidden=true;resize();syncTheme();
}
let cy=1,sy=0,cp=1,sp=0,silkWeight=0,pointScale=1;
function prepareScene(dt){
  const tilt=pitch+returnPitch*(1-smooth(progress));
  gridDirty=gridDirty||oldYaw!==yaw||oldPitch!==tilt||oldCam!==camera||oldTarget!==target||progress<1;
  cy=cos(yaw);sy=sin(yaw);cp=cos(tilt);sp=sin(tilt);
  silkWeight=weights[3]+weights[4]+weights[5]+weights[6];
  if(silkWeight){silkColumns();gridDirty=true}
  fitView(cy,sy,cp,sp,silkWeight,tilt);
  pointScale=clamp(fitted/275,.58,1.42)*sqrt(18000/(compactDraw?desired14():N));
  integrate(dt);
}
let amber14=.03,readingLight=0,breath=0,restUntil=0;
function paint(){
  if(meter14)frames14++;
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4f(uniforms.Mood,amber14,readingLight,breath,openingMs===CONFIG.openingMs?1:0);
  gl.uniform1f(uniforms.Opening,opening);gl.uniform1f(uClock,clock);gl.uniform1f(uniforms.Music,music.energy());
  gl.uniform1f(uniforms.Phase,phaseTime);gl.uniform1f(uniforms.Scatter,scatter);
  gl.uniform1f(uniforms.PointScale,pointScale);
  gl.uniform3f(uniforms.Ice,weights[0],weights[1],weights[2]);
  gl.uniform4f(uniforms.Ribbon,weights[3],weights[4],weights[5],weights[6]);
  gl.uniform4f(uniforms.View,viewX,viewY,fitted,viewZ);
  gl.uniform4f(uniforms.Rot,cy,sy,cp,sp);
  if(dirtyEnd>dirtyStart){
    gl.bufferSubData(gl.ARRAY_BUFFER,dirtyStart*4,kicks.subarray(dirtyStart,dirtyEnd));
    dirtyStart=kicks.length;dirtyEnd=0;
  }
  if(compactDraw){
    if(!lightMesh)lightMesh=thinScene();
    gl.drawElements(gl.POINTS,tree&&tree.ready?lightMesh.festive:lightMesh.normal,gl.UNSIGNED_SHORT,0);
  }else gl.drawArrays(gl.POINTS,0,tree&&tree.ready?holidayCount:vertexCount);
}
function syncTheme(){
  dark=root.dataset.theme==='dark';
  theme.setAttribute('aria-label',dark?'切换到浅色晨光':'切换到深色夜幕');
  if(ok){
    // 夜色使用 screen，画布与 CSS 底色也同步滤色。日间保留预乘透明。
    gl.uniform1f(uniforms.Night,dark?1:0);
    gl.blendFuncSeparate(gl.ONE,dark?gl.ONE_MINUS_SRC_COLOR:gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    request();
  }
}
new MutationObserver(syncTheme).observe(root,{attributes:true,attributeFilter:['data-theme']});


// 六重对称的晶体骨架。每条枝按截面分配冰蓝面心、暗边与正反两道白棱。
function crystal(type){
  const lines=[];let sum=0;
  function rod(x,y,b,c,w,z=0){
    const dx=b-x,dy=c-y,L=Math.hypot(dx,dy);
    sum+=L*(w+.010);
    lines.push({x,y,dx,dy,w,z,nx:dy/L,ny:-dx/L,end:sum});
  }
  function pair(x,y,b,c,w,z){rod(x,y,b,c,w,z);rod(-x,y,-b,c,w,z)}
  function ring(r,w,z){pair(0,r,.433013*r,.75*r,w,z)}
  function jewel(y,h,w,b,z=0){pair(0,y,w,y+h*.48,b,z);pair(w,y+h*.48,0,y+h,b,z)}
  ring(.112,.017,.024);ring(.155,.012,-.01);
  rod(0,.015,0,.27,.032);
  if(type===0){
    rod(0,.20,0,1,.036);
    pair(0,.27,.123,.431,.022);
    pair(0,.36,.113,.501,.013);
    pair(0,.453,.242,.686,.026);
    pair(.129,.577,.143,.70,.012);
    pair(.148,.596,.257,.607,.011);
    pair(0,.584,.197,.765,.019);
    pair(0,.71,.133,.837,.017);
    pair(0,.818,.066,.889,.011);
    jewel(.79,.209,.039,.01);
    pair(0,.20,.164,.284,.019,-.012);
    pair(.08,.241,.168,.216,.012);
    pair(.164,.284,.207,.36,.014);
    pair(.132,.229,.143,.154,.011);
  }else if(type===1){
    rod(0,.16,0,1,.021);
    ring(.232,.012,.025);
    for(let j=0;j<10;j++){
      const y=.245+j*.068,l=(1-y)*.32+.025;
      pair(0,y,l,y+l*.83,.016-j*.0008);
      if(j<6)pair(l*.60,y+l*.498,l*.71,y+l*.89,.009);
    }
    pair(0,.124,.265,.459,.013,-.035);
    for(let j=1;j<6;j++)pair(.055+j*.032,.096+j*.055,.062+j*.033,.19+j*.046,.009);
    pair(0,.63,.041,.922,.009);
  }else{
    rod(0,.12,0,1,.027);
    ring(.296,.019);ring(.348,.012);
    jewel(.196,.797,.172,.022,.004);
    jewel(.346,.507,.112,.014,.017);
    jewel(.415,.354,.066,.014,-.02);
    pair(0,.42,.278,.48,.025,-.025);
    pair(.278,.48,.163,.601,.018);
    pair(0,.21,.278,.48,.017);
    pair(.173,.596,.209,.727,.016);
    pair(.209,.727,.064,.866,.019);
    pair(0,.58,.172,.58,.012);
  }
  const out=floats(N*4);
  // 十二条主棱逐段等距采样，不受随机面粒子分布影响。
  const ridgeCount=Math.floor(N*.155/12),start=N-ridgeCount*12;
  const spine={x:0,y:.014,dx:0,dy:.981,nx:1,ny:0,z:0,w:[.036,.021,.027][type]};
  for(let i=0;i<N;i++){
    const sector=i%6, a=sector*TAU/6;
    const q=((Math.floor(i/6)+.5)*.61803398875%1)*sum;
    let k=0;while(k+1<lines.length&&lines[k].end<q)k++;
    const main=i>=start;
    const l=main?spine:lines[k];
    const t=main?(Math.floor((i-start)/12)+.5)/ridgeCount:
       1-(l.end-q)/(l.end-(k?lines[k-1].end:0));
    // 低差异截面采样。斜光下亮面和背光面沿棱线连续，不随机抽取深色点。
    const lane=(Math.floor(i/6)*.41421356237+.5)%1;
    let d=2*lane-1;
    const incidence=cos(a)*l.nx+sin(a)*l.ny;
    let tone=(d*incidence<0?.59:.30)+.086*(1-abs(d))+.038*cos(9*t+k);
    if(i<N*.235){d=(lane<.5?-1:1)*(.91+.09*abs(d));tone=.095+.065*t}
    if(i>=N*.695){d=0;tone=main?1:.92}
    const z=(1-abs(d))*(i%12<6?1:-1);
    const w=l.w*min(1,.22+t*11,.04+(1-t)*8);
    const x=l.x+t*l.dx+l.nx*w*d,y=l.y+t*l.dy+l.ny*w*d;
    out[i*4]=x*cos(a)+y*sin(a);out[i*4+1]=y*cos(a)-x*sin(a);
    // 两组交叉生长的晶枝。正面共享骨架，侧面由斜向枝构成另一个六芒轮廓。
    const layer=(i%12<6?1:-1),X=out[i*4],flank=sin(a);
    const trunk=flank*y, spur=cos(a)*x;
    let relief;
    if(type===0) relief=X+.10*spur+.014*sin(y*12)*flank; // 冰棱随主轴起伏
    if(type===1) relief=trunk*(.92+.08*y)+spur*.86+.10*x*flank; // 羽枝向上微卷
    if(type===2) relief=X+.13*abs(x)*flank; // 棱锥的两半切面
    out[i*4+2]=layer*CONFIG.depth[type]*relief+l.z+w*z*.68;
    out[i*4+3]=tone;
  }
  return out;
}
const ice=[crystal(0),crystal(1),crystal(2)];
// 每种绸带用中心线与可扭转的横截面描述。只在列上求三角函数，然后按丝线插值。
const cols=384, strips=floats((cols+1)*10), offset=floats(N), strand=floats(N), bend=floats(N);
const sheen=floats(N),braid=floats(N);
const phase=floats(total),size=floats(total),spring=floats(total),drag=floats(total);
for(let i=0;i<total;i++){
  phase[i]=rnd()*TAU;size[i]=rnd();spring[i]=36+rnd()*79;drag[i]=1.09*sqrt(spring[i]);
  if(i<N){
    // 分层随机采样。不同长度的细丝沿经向错开，边缘与亮丝加密。
    const u=((i*.75487766625+rnd()*.012)%1),lane=rnd();
    offset[i]=u*cols;
    const curl=sin(u*10.8)*.047;
    let q=2*rnd()-1;
    if(lane<.13)q=(rnd()<.5?-1:1)*(.95+.045*rnd());
    else if(lane<.30)q=(rnd()<.5?-.48:.38)+curl+(rnd()-.5)*.052;
    else q+=.065*sin(8*q+3*u)*(1-abs(q));
    strand[i]=q;braid[i]=rnd()<.5?-1:1;
    sheen[i]=lane<.30?.76+.24*rnd():.08*rnd();
    bend[i]=rnd()-.5;
  }
}
const weights=floats(7),from=floats(7);
weights[0]=1;
let target=0,progress=1,scatter=0,phaseTime=0,lastSnow=0,lastSilk=-1;
function choose(id){
  if(tree)return;
  if(id===target)return;
  from.set(weights);scatterStart=scatter;
  // 限位立即生效，超出的视觉倾角随变形平滑归零。
  const oldAngle=pitch+returnPitch*(1-smooth(progress));
  const bound=(id<3?CONFIG.pitchDegrees.snow:CONFIG.pitchDegrees.ribbon)*DEG;
  pitch=clamp(oldAngle,-bound,bound);returnPitch=oldAngle-pitch;
  target=id;progress=0;
  root.classList.toggle('silk',id>=3);
  if(id>=3)settling=null;
  settleArmed=id<3;
  if(id<3)lastSnow=id;else lastSilk=id-3;
  menu.childNodes.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===id)));
  request();
}
function morph(dt){
  if(progress===1)return;
  progress=reduced.matches?1:min(1,progress+dt*1000/CONFIG.morphMs);
  const f=smooth(progress);
  for(let j=0;j<7;j++)weights[j]=from[j]*(1-f)+(j===target?f:0);
  scatter=(1-f)*scatterStart+4*f*(1-f)*(target<3||from[0]+from[1]+from[2]>.01 ? 0.11:.012);
}
let scatterStart=0,returnPitch=0;
function silkColumns(){
  const t=phaseTime;
  const a=weights[3],b=weights[4],c=weights[5],d=weights[6];
  for(let k=0;k<=cols;k++){
    const u=k/cols*2-1, v=Math.PI*u, s=sin(v*1.24-t),h=cos(v*1.24-t);
    const wave=sin(2*v+t*.85),turn=cos(2*v+t*.85),fold=sin(1.56*v-t*.65);
    const r=(.6+.4*cos(v*.83))*(.32+.055*wave);
    const twist=v*1.3+t*.68, split=1.52*v-t;
    // 轻纱、双螺旋、回环、极光。切换时相位和每个粒子的经纬坐标保持不变。
    const j=k*10;
    strips[j]=span*(u*(a+b+d)+c*(u*.76+.24*sin(v*2.13+t*.53)));
    strips[j+1]=a*(s*.37+.075*wave)+b*.11*wave+c*.51*fold+d*(.31*wave+.21*s);
    strips[j+2]=a*.38*h+b*.26*turn+c*.73*cos(v*1.56-t*.65)+d*.28*s;
    strips[j+3]=r*(a*cos(twist)+b*.58*cos(v+t)+c*.70*turn+d*(1.14+.12*h));
    strips[j+4]=r*(a*sin(twist)+b*.61*sin(v+t)+c*.82*wave+d*.42*turn);
    strips[j+5]=b*.43*sin(split);
    strips[j+6]=b*.47*cos(split);
    strips[j+7]=r*(-.46*a*sin(twist)+.26*c*h+.44*d*wave);
    const waveLight=.5+.5*cos(v*2.25-t*2.15+.32*s);
    strips[j+8]=waveLight*waveLight*(.7+.3*cos(v*3.1-t*2.7));
    strips[j+9]=.18*b+.28*c+.21*d;
  }
}

// 屏幕空间链式网格。每个小雪晶是一个物理粒子，整组枝条随它一起运动。
const CELL=56,next=new Int32Array(total);
let heads=new Int32Array(1),nx=1,ny=1;
const px=floats(total),py=floats(total),dx=floats(total),dy=floats(total),vx=floats(total),vy=floats(total);
const activeIds=new Int32Array(total),awake=new Uint8Array(total);
let activeCount=0,dirtyStart=kicks.length,dirtyEnd=0,gridDirty=true;
function integrate(dt){
  for(let n=activeCount-1;n>=0;n--){
    const i=activeIds[n],k=spring[i],d=drag[i];
    vx[i]-=(k*dx[i]+d*vx[i])*dt;vy[i]-=(k*dy[i]+d*vy[i])*dt;
    dx[i]+=vx[i]*dt;dy[i]+=vy[i]*dt;
    if(abs(dx[i])+abs(dy[i])+abs(vx[i])+abs(vy[i])<.09){
      dx[i]=dy[i]=vx[i]=vy[i]=0;
      awake[i]=0;activeIds[n]=activeIds[--activeCount];
    }
    const a=first[i]*2,b=a+copies[i]*2;
    for(let j=a;j<b;j+=2){kicks[j]=dx[i];kicks[j+1]=dy[i]}
    dirtyStart=min(dirtyStart,a);dirtyEnd=max(dirtyEnd,b);
    if(i<N)gridDirty=true;
  }
}
// 主体与远景分开缓存，飘雪绝不触发雪晶重建。CPU 只在命中测试时重投影。
let skyHeads=new Int32Array(1),skyTime=-1;
function indexPoint(i,x,y,bins){
  x+=dx[i];y+=dy[i];px[i]=x;py[i]=y;
  if(x<0||y<0||x>=W||y>=H)return;
  const cell=(y/CELL|0)*nx+(x/CELL|0);
  next[i]=bins[cell];bins[cell]=i;
}
function ensureGrid(){
  if(gridDirty){heads.fill(-1);projectHits();gridDirty=false}
  if(skyTime===clock)return;
  skyHeads.fill(-1);skyTime=clock;
  for(let j=0;j<F+D;j++){
    const i=N+j,a=seeds[j*3],b=seeds[j*3+1],z=seeds[j*3+2],p=phase[i];
    const x=j<F?a*(W+50)-25+sin(p+clock*.34)*27:a*W+sin(p+clock*.16)*(9+z*21);
    const y=j<F?(b*(H+56)+clock*(9+z*19))%(H+56)-28:b*H+cos(p+clock*.21)*(13+z*17);
    indexPoint(i,x,y,skyHeads);
  }
}
function sweep(x0,y0,x1,y1){
  if(tree||!ok||reduced.matches)return;
  if(act===0)waterWord(x1,y1,x0,y0);
  ensureGrid();
  const ax=x1-x0,ay=y1-y0,L=ax*ax+ay*ay;
  if(L<.01)return;
  const r=clamp(radius*.255,39,84),speed=sqrt(L);
  const xMin=max(0,Math.floor((min(x0,x1)-r)/CELL)),xMax=min(nx-1,Math.floor((max(x0,x1)+r)/CELL));
  const yMin=max(0,Math.floor((min(y0,y1)-r)/CELL)),yMax=min(ny-1,Math.floor((max(y0,y1)+r)/CELL));
  for(let y=yMin;y<=yMax;y++)for(let x=xMin;x<=xMax;x++){
    for(let layer=0;layer<2;layer++)for(let i=(layer?skyHeads:heads)[y*nx+x];i!==-1;i=next[i]){
      const a=px[i]-x0,b=py[i]-y0,t=clamp((a*ax+b*ay)/L,0,1);
      const rx=a-ax*t,ry=b-ay*t,rr=rx*rx+ry*ry;
      if(rr>=r*r)continue;
      if(!awake[i]){awake[i]=1;activeIds[activeCount++]=i}
      const dist=sqrt(rr)+.2,falloff=1-dist/r;
      const strength=min(590,12*speed)*falloff*falloff*(.58+size[i])*(i>=N ? 0.58:1);
      vx[i]=clamp(vx[i]+strength*(rx/dist+ax/speed*.58),-870,870);
      vy[i]=clamp(vy[i]+strength*(ry/dist+ay/speed*.58),-870,870);
    }
  }
}

const seeds=floats((F+D)*3);
for(let i=0;i<seeds.length;i++)seeds[i]=rnd();
function miniCrystal(type){
  const pts=[];
  for(let j=0;j<6;j++){
    const a=j*TAU/6,s=sin(a),c=cos(a);
    const dot=(x,y)=>pts.push(x*c+y*s,y*c-x*s);
    for(let h=1;h<=5;h++)dot(0,h*.2);
    if(type!==2)for(const sign of [-1,1]){
      dot(.145*sign,.67);dot(.27*sign,.79);
      if(type===1)dot(.144*sign,.391);
    }
    if(type===2){dot(.17,.302);dot(.24,.42)}
  }
  return pts;
}
const small=[miniCrystal(0),miniCrystal(1),miniCrystal(2)];
const pendingRot={yaw:0,pitch:0},velocity={yaw:0,pitch:0};
let yaw=0,pitch=0,glide=10,camera=5.5,cameraGoal=5.5;
const pointers=new Map();
let dragActive=false,rotTime=0;
let settling=null,settleArmed=false;
function settleCrystal(dt){
  if(pointers.size||target>=3||reduced.matches){settling=null;return}
  if(!settling&&settleArmed&&glide>=CONFIG.glideSeconds&&abs(pendingRot.yaw)<.0001){
    settleArmed=false;
    const front=Math.round(yaw/Math.PI)*Math.PI,delta=yaw-front;
    if(abs(delta)>CONFIG.settle.threshold*DEG){
      settling={start:yaw,end:front+Math.sign(delta)*CONFIG.settle.destination*DEG,t:0};
    }
    return;
  }
  if(!settling)return;
  const r=settling;
  r.t=min(1,r.t+dt/CONFIG.settle.seconds);
  yaw=r.start+(r.end-r.start)*smooth(r.t);
  if(r.t===1)settling=null;
}
function rotation(dt){
  const follow=1-Math.exp(-23*dt),limit=(target<3?CONFIG.pitchDegrees.snow:CONFIG.pitchDegrees.ribbon)*DEG;
  yaw+=pendingRot.yaw*follow;pitch+=pendingRot.pitch*follow;
  pendingRot.yaw*=1-follow;pendingRot.pitch*=1-follow;
  if(!pointers.size&&glide<CONFIG.glideSeconds){
    // 跨过阻尼分界时分别积分，避免低帧率缩短滑行距离。
    const f=CONFIG.damping,end=min(glide+dt,CONFIG.glideSeconds);
    const t1=max(0,min(end,f.split)-glide),t2=end-glide-t1;
    const a=Math.exp(-f.first*t1),b=Math.exp(-f.last*t2);
    const travel=(1-a)/f.first+a*(1-b)/f.last;
    yaw+=velocity.yaw*travel;pitch+=velocity.pitch*travel;
    velocity.yaw*=a*b;velocity.pitch*=a*b;glide=end;
  }
  if(!pointers.size&&glide>=CONFIG.glideSeconds){
    velocity.yaw=velocity.pitch=0;
    if(!tree)settleCrystal(dt);
  }
  if(abs(pitch)>limit){
    pitch=clamp(pitch,-limit,limit);pendingRot.pitch=velocity.pitch=0;
  }
  camera+=(cameraGoal-camera)*(1-Math.exp(-10*dt));
}
// 用晶枝的局部包围盒取外包络，静止时复用。丝带按当前相位采样横截面，
// 分别计入两股的位移与弯折项，避免把整条曲线当固定长方形。
function envelope(points){
  const boxes=new Map();
  for(let i=0;i<points.length;i+=4){
    const x=points[i],y=points[i+1],z=points[i+2];
    const key=Math.floor(x*8)+32*Math.floor(y*8)+1024*Math.floor(z*8);
    let a=boxes.get(key);
    if(!a){a=[x,x,y,y,z,z];boxes.set(key,a)}
    a[0]=min(a[0],x);a[1]=max(a[1],x);a[2]=min(a[2],y);a[3]=max(a[3],y);
    a[4]=min(a[4],z);a[5]=max(a[5],z);
  }
  const out=[];
  for(const a of boxes.values())out.push((a[0]+a[1])/2,(a[2]+a[3])/2,(a[4]+a[5])/2,
      (a[1]-a[0])/2,(a[3]-a[2])/2,(a[5]-a[4])/2);
  return new Float32Array(out);
}
const hull=ice.map(envelope);
let oldYaw=NaN,oldPitch=NaN,oldTarget=-1,oldCam=-1;
let left,right,low,high,near;
function box(x,y,z,rx,ry,rz,cy,sy,cp,sp){
  const X=x*cy+z*sy,Z=z*cy-x*sy,Y=y*cp-Z*sp;
  const ex=abs(cy)*rx+abs(sy)*rz,ez=abs(cy)*rz+abs(sy)*rx,ey=abs(cp)*ry+abs(sp)*ez;
  left=min(left,X-ex);right=max(right,X+ex);low=min(low,Y-ey);high=max(high,Y+ey);
  near=max(near,abs(Z*cp+y*sp)+abs(cp)*ez+abs(sp)*ry);
}
function fitView(cy,sy,cp,sp,ribbon,tilt){
  if(!ribbon&&progress===1&&oldTarget===target&&oldYaw===yaw&&oldPitch===tilt&&oldCam===camera)return;
  oldTarget=progress===1?target:-1;oldYaw=yaw;oldPitch=tilt;oldCam=camera;
  let L=0,R=0,B=0,T=0,Z=0;
  for(let j=0;j<4;j++){
    const w=j===3?ribbon:weights[j];if(w<=1e-7)continue;
    left=low=1e4;right=high=-1e4;near=0;
    if(j<3){
      const a=hull[j];
      for(let k=0;k<a.length;k+=6)box(a[k],a[k+1],a[k+2],a[k+3],a[k+4],a[k+5],cy,sy,cp,sp);
    }else{
      for(let k=0;k<=cols*10;k+=30){
        for(let sign=-1;sign<=1;sign+=2){
          const q=sign*1.02;
          box(strips[k]+q*strips[k+7],strips[k+1]+q*strips[k+3],
            strips[k+2]+q*strips[k+4]+.52*strips[k+9],
            .015*w,abs(strips[k+5])+.01*w,abs(strips[k+6])+.52*strips[k+9],cy,sy,cp,sp);
        }
      }
    }
    const m=j===3?1:w;
    L+=left*m;R+=right*m;B+=low*m;T+=high*m;Z+=near*m;
  }
  // 透视分母的最小值和变形散射余量。无论过渡被打断多少次都保留整幅轮廓。
  const pad=3.5*scatter+.012*ribbon,midX=(L+R)*.5,midY=(T+B)*.5;
  const lens=.024+.032*ribbon,ratio=lens*(Z+pad);
  const halfX=((R-L)*.5+pad+abs(midX)*ratio)/(1-ratio);
  const halfY=((T-B)*.5+pad+abs(midY)*ratio)/(1-ratio);
  // 当侧转或变形令外轮廓横向侵入标题区时，用宽幅安全区。
  const fullTop=topEdge+(wideTop-topEdge)*ribbon;
  const clearance=min(W*.5-headerBox.right,themeBox.left-W*.5)-12;
  const reach=min(W*.5-sideInset,halfX*(lowerEdge-fullTop)/(2*halfY));
  const top=fullTop+max(0,wideTop-fullTop)*smooth(clamp((reach-clearance+30)/30,0,1));
  const safeH=lowerEdge-top,safeW=W-2*sideInset;
  const available=min(safeW/(2*max(.01,halfX)),safeH/(2*max(.01,halfY)));
  const cfg=CONFIG.framing;
  // 相机控制可用包围盒的覆盖率。近侧始终取安全值，避免因缓动滞后裁边。
  const full=min(available,1.56*radius);
  const portraitFill=tablet.matches&&H>W?CONFIG.tablet.portraitFill:cfg.normal;
  const base=min(full*min(cfg.close,portraitFill),radius*(1+.10*ribbon));
  const t=(5.5/camera-1);
  fitted=t>0?base+(full*cfg.close-base)*t/.32:base*(1+t);
  fitted=min(full,fitted);viewZ=lens;
  viewX=W*.5-midX*fitted;viewY=(top+lowerEdge)*.5+midY*fitted;
  ox=viewX;oy=viewY;
}
function projectHits(){
  const w0=weights[0],w1=weights[1],w2=weights[2],ribbon=silkWeight;
  const A=ice[0],B=ice[1],C=ice[2];
  for(let i=0;i<N;i++){
    const n=i*4,s=size[i],p=phase[i];
    let x=A[n]*w0+B[n]*w1+C[n]*w2;
    let y=A[n+1]*w0+B[n+1]*w1+C[n+1]*w2;
    let z=A[n+2]*w0+B[n+2]*w1+C[n+2]*w2;
    if(ribbon){
      const col=offset[i]|0,k=col*10,f=offset[i]-col;
      const q=strand[i],side=braid[i],interp=(1-f);
      x+=strips[k]*interp+strips[k+10]*f+q*(strips[k+7]*interp+strips[k+17]*f)+bend[i]*.017*ribbon;
      y+=(strips[k+1]+q*strips[k+3]+side*strips[k+5])*interp+
         (strips[k+11]+q*strips[k+13]+side*strips[k+15])*f+bend[i]*.009*ribbon;
      z+=(strips[k+2]+q*strips[k+4]+side*strips[k+6])*interp+
         (strips[k+12]+q*strips[k+14]+side*strips[k+16])*f+q*q*strips[k+9];
    }
    if(scatter>0){x+=scatter*bend[i];y+=scatter*(s-.5);z+=scatter*(p-3)}
    const X=x*cy+z*sy,Z=z*cy-x*sy,Y=y*cp-Z*sp,depth=Z*cp+y*sp;
    const perspective=1/(1-depth*viewZ),factor=fitted*perspective;
    indexPoint(i,viewX+X*factor,viewY-Y*factor,heads);
  }
}
// 调整绘制倍率和粒子索引，保留原有坐标、网格与构图。
let airMode=false,lightMesh=null,airDpr=0;
function resetBudget(){average=16.67;slowFor=fastFor=0;cooldown=1}
let qualityStep=0,average=16.67,slowFor=0,fastFor=0,cooldown=1;
const ratios=[1,.85,.70,.60];
let compactDraw=false;
function resolution(){
  compactDraw=desired14()<N;
  if(lightMesh&&lightMesh.count!==desired14()){gl.deleteBuffer(lightMesh.handle);lightMesh=null}
  const profile=tablet.matches?CONFIG.tablet:pocket.matches?CONFIG.mobile:null;
  const cap=min(airMode?airDpr:Infinity,profile?profile.maxDpr:Infinity,devicePixelRatio||1,preset.pixelRatio,sqrt((profile?.pixelBudget||4300000)/(W*H)));
  dpr=airMode?cap:profile?min(cap,profile.ratios[qualityStep]):min(cap,max(CONFIG.adaptive.floor,cap*ratios[qualityStep]));
  const w=max(1,Math.round(W*dpr)),h=max(1,Math.round(H*dpr));
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  if(ok){gl.viewport(0,0,w,h);gl.uniform1f(uDpr,dpr)}
}
function adapt(dt){
  const c=CONFIG.adaptive;
  if(!c.enabled||reduced.matches||document.hidden)return;
  if(cooldown>0){cooldown-=dt;return}
  average+=(min(dt*1000,80)-average)*(1-Math.exp(-dt*3));
  slowFor=average>c.slowMs?slowFor+dt:0;
  fastFor=average<c.fastMs?fastFor+dt:0;
  if(airMode){
    // 手势独立预算，2 秒降一档，6 秒才回升。保持普通模式原有的自适应档位。
    const g=CONFIG.gestures,delta=slowFor>=c.downSec?-1:fastFor>=c.upSec?1:0;
    if(delta){
      const value=clamp(Math.round((airDpr+delta*.05)*100)/100,g.minDpr,g.dpr);
      if(value!==airDpr){airDpr=value;resetBudget();cooldown=c.cooldown;resolution()}
    }
    return
  }
  let step=qualityStep;
  if(slowFor>=c.downSec)step=min(step+1,ratios.length-1);
  if(fastFor>=c.upSec)step=max(step-1,0);
  if(step!==qualityStep){
    qualityStep=step;slowFor=fastFor=0;average=16.67;cooldown=c.cooldown;resolution();
  }
}
// 仅布局变化时读取当前幕的可见装饰，旋转时沿用同一组安全边界。
const scenery=[
 '.winter .print,.winter .flower,.winter .glowPrint,.winter .upright,.winter .chapter',
 '.poem,.album',
 '.gallery,.inlet,.glacier .chapter',
 '.cinema'
].map(selector=>Array.from(document.querySelectorAll(selector)));
const photoHit=document.getElementById('turnPrint'),ground=document.getElementById('snowGround');
const dedication=document.querySelector('#dedication'), resumeShow=document.querySelector('#continueShow');
function resize(){
  W=max(1,canvas.clientWidth);H=max(1,canvas.clientHeight);
  resolution();
  const headerBoxEl=document.querySelector('header');
  headerBox=headerBoxEl.getBoundingClientRect();
  if(tablet.matches){
    stageEl.style.setProperty('--tabletShelf',Math.ceil(headerBox.bottom+clamp(H*.026,18,40))+'px');
    if(act===1)pair.style.bottom=(H-document.querySelector('.controls').getBoundingClientRect().top+18)+'px'
  }else if(pocket.matches){
    stageEl.style.setProperty('--headerClear',Math.ceil(headerBox.bottom+clamp(H*.024,13,27))+'px');
    if(act===1){
      const row=document.querySelector('.pair'),panel=document.querySelector('.controls');
      row.style.bottom=(H-panel.getBoundingClientRect().top+(W>H?5:10))+'px'
    }
  }else if(pair.style.bottom)pair.style.removeProperty('bottom');
  photoHit.hidden=act!==0;
  if(!photoHit.hidden){
    const clip=document.querySelector('.clipping'),pic=clip.querySelector('.print'),r=clip.getBoundingClientRect();
    Object.assign(photoHit.style,{left:r.left+'px',top:r.top+'px',width:pic.offsetWidth+'px',height:pic.offsetHeight+'px'})
  }
  const hit=document.getElementById('vinyl');
  hit.hidden=act!==1;
  if(!hit.hidden){
    const r=document.querySelector('.album').getBoundingClientRect();
    Object.assign(hit.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.width+'px'})
  }
  themeBox=document.querySelector('.tools').getBoundingClientRect();
  const controls=document.querySelector('.controls').getBoundingClientRect();
  const caption=document.querySelector('footer').getBoundingClientRect();
  const signature=document.querySelector('.mark').getBoundingClientRect();
  const gap=max(13,min(W,H)*CONFIG.framing.gap);
  sideInset=gap;controlTop=controls.height?controls.top:H-gap;
  lowerEdge=min(controlTop,caption.height?caption.top:H,signature.height?signature.top:H)-12;
  wideTop=max(headerBox.bottom,themeBox.bottom)+12;
  const clearance=min(W/2-headerBox.right,themeBox.left-W/2)-14;
  // 标题位于左上角。宽屏中央竖向通道不必损失标题的整行高度。
  topEdge=clearance>min(W*.44,(lowerEdge-gap)*.5) ? max(gap,H-lowerEdge) : wideTop;
  if(lowerEdge-wideTop<96)wideTop=topEdge=max(10,lowerEdge-96);
  const stacked=W/H<=1.2;
  const gutter=clamp(W*.014,9,26);
  if(act===1){
    // 包含伪元素外扩的 6px、主棱光晕和两颗心。
    lowerEdge=min(lowerEdge,connect.getBoundingClientRect().top-(tablet.matches?11:pocket.matches?9:6)-10,pair.getBoundingClientRect().top-5)
  }
  for(const el of scenery[act]){
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height)continue;
    if(stacked)wideTop=topEdge=max(wideTop,r.bottom+gutter);
    else{
      const edge=r.left+r.width*.5<W*.5?r.right:W-r.left;
      sideInset=max(sideInset,edge+gutter)
    }
  }
  if(stacked)topEdge=wideTop=max(wideTop,headerBox.bottom+9);
  if(pocket.matches&&stacked)stageEl.style.setProperty('--artEnd',topEdge+'px');
  const firTop=stacked?wideTop:max(25,H*.056);
  const firBottom=controlTop-max(28,dedication.offsetHeight+max(9,H*.013))-6;
  firMid=(firTop+firBottom)/2;

  firScale=max(24,min((firBottom-firTop)*.49,stacked?W*.59:min(W*.292,(W*.5-sideInset)*1.16)));
  const lastTop=stacked?max(headerBox.bottom,themeBox.bottom)+max(16,H*.04):firTop;
  lastFirScale=stacked?max(firScale,min(W*.60,(firBottom-lastTop)*.48)):firScale;
  lastFirMid=stacked?(lastTop+firBottom)*.5:firMid;
  stageEl.style.setProperty("--peak13",(firMid-firScale*.872)+"px");
  ground.style.width=lastFirScale*1.58+'px';ground.style.height=lastFirScale*.16+'px';
  ground.style.top=(lastFirMid+lastFirScale*.952)+'px';
  dedication.style.top=(lastFirMid+lastFirScale+max(6,H*.011))+'px';
  radius=max(26,min(W*.43,(lowerEdge-topEdge)*.48));
  span=clamp(W*.455/radius,1.03,3.8);
  gridDirty=true;skyTime=-1;oldTarget=-1;ox=W*.5;oy=(topEdge+lowerEdge)*.5;
  if(root.classList.contains('staticSnow')){
    const size=stacked?radius:min(radius,max(26,W/2-sideInset));
    stillSnow.style.top=oy+'px';
    stillSnow.style.width=size*1.88+'px';
  }
  nx=Math.ceil(W/CELL);ny=Math.ceil(H/CELL);heads=new Int32Array(nx*ny);skyHeads=new Int32Array(nx*ny);
  if(ok){
    gl.uniform2f(uniforms.Size,W,H);gl.uniform1f(uniforms.Span,span);
    gl.uniform4f(uniforms.Safe,headerBox.right,headerBox.bottom,themeBox.left,lowerEdge);
    gl.uniform2f(uScale,2/W,-2/H);request();
  }
}
function request(){
  if(ok&&!frame&&!document.hidden)frame=requestAnimationFrame(tick);
}
function tick(now){
  frame=0;
  const elapsed=last?clamp((now-last)*.001,.001,.25):1/60;last=now;
  const dt=min(.05,elapsed);
  letterPace+=((egg==='letter'?.16:1)-letterPace)*(1-Math.exp(-dt*3));
  if(!reduced.matches){clock+=elapsed*letterPace;if(!tree)phaseTime+=elapsed*.69*letterPace}
  const blend=reduced.matches?1:1-Math.exp(-elapsed*3.1);
  amber14+=(CONFIG.amber14[act]-amber14)*blend;
  readingLight+=((act===2?1:0)-readingLight)*blend;
  breath+=((!tree&&!egg&&!reduced.matches&&!pointers.size&&glide>=CONFIG.glideSeconds&&now>restUntil?1:0)-breath)*blend;
  adapt(elapsed);treeFrame(now);
  if(!tree){
    rotation(elapsed);morph(elapsed);prepareScene(dt)
  }else if(tree.ready){
    rotation(elapsed);pitch=0
  }else integrate(dt);
  paint();
  if(!reduced.matches||(!tree&&(progress<1||activeCount||abs(cameraGoal-camera)>.001))||
     abs(pendingRot.yaw)+abs(pendingRot.pitch)>.0001)request();
}

// 鼠标和触屏共用指针状态机。拖动、双指与点按互斥。
let hover=null,pinch=0,pinchCamera=0,timer=0,tap=null;
function resetTap(){clearTimeout(timer);timer=0;tap=null}
function onTap(x,y,now){
  if(tree)return;
  if(tap&&now-tap.time<CONFIG.tapMs&&Math.hypot(tap.x-x,tap.y-y)<36){
    resetTap();choose(3+(lastSilk+1)%4);return;
  }
  resetTap();tap={x,y,time:now};
  const center=Math.hypot(x-ox,y-oy)<max(pocket.matches?48:42,fitted*.34);
  timer=setTimeout(()=>{
    if(center)choose(target<3?(lastSnow+1)%3:lastSnow);
    resetTap();
  },CONFIG.tapMs);
}
function distance(){
  const [a,b]=pointers.values();
  return max(6,Math.hypot(a.x-b.x,a.y-b.y));
}
function zoom(value){
  if(tree)return;
  const f=CONFIG.framing;
  cameraGoal=clamp(value,5.5/1.32,5.5*f.normal/f.minimum);request();
}
function stopRotation(){
  settling=null;settleArmed=false;
  velocity.yaw=velocity.pitch=pendingRot.yaw=pendingRot.pitch=0;
  glide=CONFIG.glideSeconds;
}
canvas.addEventListener('pointerdown',e=>{
  if(tree&&(!tree.ready||pointers.size))return;
  if(e.button!==0||pointers.size>=2)return;
  // 第二次按下先暂停判决，保留时间和坐标给真正的双击。
  if(tap){clearTimeout(timer);timer=0}
  canvas.setPointerCapture(e.pointerId);
  const x=e.clientX,y=e.clientY;
  pointers.set(e.pointerId,{x,y,x0:x,y0:y,start:e.timeStamp,canTap:true,threshold:e.pointerType==='touch'?CONFIG.mobile.dragPx:CONFIG.dragPx});
  hover=null;dragActive=false;stopRotation();rotTime=e.timeStamp;
  if(pointers.size===2){
    resetTap();for(const p of pointers.values())p.canTap=false;
    pinch=distance();pinchCamera=cameraGoal;
  }
});
canvas.addEventListener('pointermove',e=>{
  const x=e.clientX,y=e.clientY,p=pointers.get(e.pointerId);
  if(!p){
    if(!pointers.size&&e.pointerType!=='touch'){
      if(hover)sweep(hover.x,hover.y,x,y);
      hover={x,y};
    }
    return;
  }
  const ax=x-p.x,ay=y-p.y;p.x=x;p.y=y;
  if(pointers.size===2){zoom(pinchCamera*pinch/distance());return}
  if((p.canTap||p.rebase)&&Math.hypot(x-p.x0,y-p.y0)<p.threshold)return;
  p.rebase=false;
  if(!dragActive)resetTap();
  p.canTap=false;dragActive=true;
  if(e.pointerType==='touch'&&act===0&&!tree&&!reduced.matches)waterWord(x,y,x-ax,y-ay,true);
  const gain=1.21/max(radius,160),a=ax*gain,b=tree?0:ay*gain;
  pendingRot.yaw+=a;pendingRot.pitch+=b;
  const dt=clamp((e.timeStamp-rotTime)/1000,.004,.06),mix=1-Math.exp(-dt*21);
  velocity.yaw+=(clamp(a/dt,-4,4)-velocity.yaw)*mix;
  velocity.pitch+=(clamp(b/dt,-3,3)-velocity.pitch)*mix;
  rotTime=e.timeStamp;request();
});
function release(e){
  const p=pointers.get(e.pointerId);if(!p)return;
  pointers.delete(e.pointerId);
  if(pointers.size){
    const rest=pointers.values().next().value;
    rest.x0=rest.x;rest.y0=rest.y;rest.canTap=false;rest.rebase=true;
    pinch=0;rotTime=e.timeStamp;dragActive=false;resetTap();return
  }
  if(e.type!=='pointerup'){stopRotation();resetTap();return}
  if(!dragActive&&p.canTap&&e.timeStamp-p.start<540&&Math.hypot(e.clientX-p.x0,e.clientY-p.y0)<p.threshold)
    onTap(e.clientX,e.clientY,e.timeStamp);
  else resetTap();
  if(dragActive&&!reduced.matches){
    const damping=Math.exp(-max(0,e.timeStamp-rotTime-32)/70);
    velocity.yaw*=damping;velocity.pitch*=damping;glide=0;settleArmed=true;
  }
  dragActive=false;request();
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
canvas.addEventListener('pointerleave',()=>hover=null);
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
  zoom(cameraGoal*Math.exp(clamp(delta*(e.ctrlKey ? 0.009:.00115),-.38,.38)));
},{passive:false});

const labels=['雪晶 · 星枝','雪晶 · 松羽','雪晶 · 菱镜','丝带 · 轻纱','丝带 · 双螺旋','丝带 · 回环','丝带 · 极光'];
const shapes=[
  'M15 15V2m-4 4 4 4 4-4m-7 7 3 2 3-2',
  'M15 15V1m-3 3 3 3 3-3m-8 3 5 5 5-5M11 13l4 2 4-2',
  'M15 15 11 9 15 2 19 9Z M15 15V8',
  'M2 17Q8 4 15 14T28 11M2 20Q8 9 15 18T28 15',
  'M2 15Q8 2 15 15T28 15M2 15Q8 28 15 15T28 15',
  'M2 19C11 20 22 4 16 5S5 28 15 24L28 14',
  'M2 19Q5 9 9 14T16 14 23 12 28 8M2 23Q5 13 9 18T16 18 23 16 28 12'
];
labels.forEach((label,i)=>{
  const b=document.createElement('button');
  b.title=label;b.type='button';b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(!i));
  let paths='';
  for(let j=0;j<(i<3?6:1);j++)paths+='<path transform="rotate('+j*60+' 15 15)" d="'+shapes[i]+'"/>';
  b.innerHTML='<svg viewBox="0 0 30 30" aria-hidden="true">'+paths+'</svg>';
  b.onclick=()=>{resetTap();choose(i)};menu.append(b);
});
const stillSnow=document.querySelector('#stillSnow');
function staticMode(active){
  root.classList.toggle('staticSnow',active);
  stillSnow.hidden=!active;
  if(active){
    if(airMode)endAir();
    if(tree)exitEgg();
    lightTree.disabled=true;
    lightTree.removeAttribute('title');
  }else lightTree.title='轻点，让雪长成一棵树';
  resize()
}
function boot(){
  try{setup();staticMode(false);resumeTree()}catch(err){
    ok=false;console.warn('静态雪晶',err);staticMode(true);
  }
}
function pause(){
  freezeTree();
  cancelAnimationFrame(frame);last=frame=0;slowFor=fastFor=0;average=16.67;cooldown=1;
  resetTap();pointers.clear();hover=null;stopRotation();
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();ok=false;pause();staticMode(true);
});
canvas.addEventListener('webglcontextrestored',boot);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{resumeTree();request()}});
const help=document.querySelector('#help'),instructions=document.querySelector('#instructions');
function showHelp(open){
  if(tree||egg==='letter')return;
  resetTap();
  document.querySelector('#guide').classList.add('seen');
  root.classList.toggle('guiding',open);
  instructions.hidden=!open;
  help.setAttribute('aria-expanded',String(open));
  const label=open?'收起提示':'操作提示';
  help.title=label;help.setAttribute('aria-label',label);
  help.querySelector('span').textContent=label;
  resize();
}
help.onclick=()=>showHelp(instructions.hidden);
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(e.key==='Escape'&&!instructions.hidden)showHelp(false);
  if(e.key==='?')showHelp(instructions.hidden);
});
// 地址栏伸缩或横竖屏切换时，以实际画布尺寸更新安全区。
let resizeToken=0;
function updateLayout(){
  if(resizeToken)return;
  resizeToken=requestAnimationFrame(()=>{
    resizeToken=0;
    if((W>H)!==(canvas.clientWidth>canvas.clientHeight)){resetGesture();pinch=0}
    resize();measurePoem()
  })
}
window.addEventListener('resize',updateLayout);
tablet.addEventListener('change',updateLayout);
window.visualViewport?.addEventListener('resize',updateLayout);
if(typeof ResizeObserver!=='undefined'){
  new ResizeObserver(()=>{if(W!==canvas.clientWidth||H!==canvas.clientHeight)updateLayout()}).observe(stageEl)
}
window.addEventListener('keydown',e=>{
  if(e.code==='KeyD'&&e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat){
    root.classList.toggle('preview');resize();
  }
});
window.addEventListener('load',()=>document.fonts.ready.then(resize));
reduced.addEventListener('change',()=>{stopRotation();request()});
// 供后续幕次调用。亦可直接设置 <html data-theme="dark">。
window.winterEngine={
  setTheme(value){root.dataset.theme=value==='dark'?'dark':'light'},
  setShape(id){if(Number.isInteger(id)&&id>=0&&id<7){resetTap();choose(id)}}
};
// 以本地绘制的虚构冬季海图作纹理，file:// 下也不依赖跨域图片。
function chartArt(){
  const sheet=document.createElement('canvas'),mapRatio=pocket.matches?.75:1;
  sheet.width=1800*mapRatio;sheet.height=640*mapRatio;
  const g=sheet.getContext('2d',{willReadFrequently:true});
  g.scale(mapRatio,mapRatio);
  let n=2436;
  const random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  function line(points){
    g.beginPath();points.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.stroke()
  }
  g.strokeStyle='#456e92a1';g.lineWidth=.95;
  for(let i=0;i<17;i++){
    const x=i*116;
    g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(900+(x-900)*.94,300,900+(x-900)*1.14,640);g.stroke()
  }
  for(let j=0;j<7;j++){
    const y=j*105;
    g.beginPath();g.moveTo(0,y+60);g.quadraticCurveTo(900,y-70,1800,y+60);g.stroke()
  }
  function island(cx,cy,a,b,tilt){
    g.save();g.translate(cx,cy);g.rotate(tilt);const poly=[];
    const f=random()*6;
    for(let j=0;j<320;j++){
      const t=j*TAU/320,r=1+.19*cos(3*t+f)+.108*sin(t*7)+.071*cos(17*t+f)+.04*sin(38*t)+.026*cos(94*t)+random()*.043;
      poly.push([a*cos(t)*r,b*sin(t)*r])
    }
    for(let j=0;j<5;j++){
      const s=[1.08,1.04,1,.94,.89][j];g.save();g.scale(s,s);
      g.strokeStyle=j===2?'#194977cb':'#365f875a';g.lineWidth=j===2?1.65:.82;
      line(poly);
      if(j===2){g.fillStyle='#f4f7eba8';g.fill();g.clip();
        g.strokeStyle='#4b789042';for(let k=-a-b;k<a+b;k+=5)line([[k,b*1.6],[k+b,-b*1.6]])}
      g.restore()
    }
    g.restore()
  }
  [[156,146,280,176,.48],[355,544,271,115,-.63],[569,298,132,53,-.84],[697,92,93,60,.1],[1162,36,162,126,-.32],[1288,539,138,58,-.42],[1510,602,188,62,-.7],[1786,52,288,206,-.46],[1672,284,119,43,-.65],[50,535,65,97,.48]].forEach(a=>island(...a));
  for(let j=0;j<23;j++)island(485+random()*160,280+random()*160,3+random()*13,3+random()*8,random()*4);
  g.strokeStyle='#194a78c9';g.lineWidth=1.6;g.setLineDash([8,7]);
  g.beginPath();g.moveTo(75,372);g.bezierCurveTo(366,126,461,489,768,357);g.bezierCurveTo(978,260,1240,74,1320,363);g.stroke();g.setLineDash([]);
  g.fillStyle='#184976';g.font='italic 23px Georgia';g.textAlign='center';
  for(const [x,y,label] of [[142,297,'Borealis'],[568,433,'Winter Sound'],[1218,474,'Isle of Snow'],[1550,254,'Cape Noël']]){
    g.fillText(label,x,y);g.beginPath();g.arc(x,y+15,3,0,TAU);g.fill()
  }
  g.save();g.translate(1290,244);
  for(const r of [55,60,71]){
    g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()
  }
  for(let i=0;i<32;i++){
    g.rotate(TAU/32);
    line([[0,59],[0,68]]);
    if(i%4===0){
      const length=i%8===4?86:46;
      line([[-7,0],[0,-length],[7,0]]);
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-length);g.lineTo(7,0);g.fill()
    }
  }
  g.fillText('N',0,-94);g.restore();
  g.save();
  g.strokeStyle='#25548579';g.lineWidth=.8;g.setLineDash([2,6]);
  for(let x=58;x<1800;x+=116){line([[x,24],[x,620]])}
  for(let y=53;y<640;y+=105){line([[0,y],[1800,y]])}
  g.font='15px Georgia';g.fillStyle='#1c4978bd';g.textAlign='left';
  for(const [x,y,n] of [[258,221,'NORTH HARBOUR'],[1520,395,'Lac des Étoiles'],[391,475,'Frost Passage'],[1115,155,'Port Hiver']]){
    g.fillText(n,x,y);g.beginPath();g.arc(x-10,y-5,4,0,TAU);g.stroke()
  }
  g.lineWidth=1.4;g.setLineDash([14,5,2,5]);g.beginPath();g.moveTo(246,216);g.bezierCurveTo(302,410,330,455,381,470);g.bezierCurveTo(775,540,1130,560,1510,390);g.stroke();
  g.restore();return sheet;
}
function makeTide(){
  const surface=document.querySelector('#tide'),sheet=chartArt();
  const ctx=surface.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
  function still(){surface.replaceWith(sheet);sheet.id='tide';return {draw(){},drop(){}}}
  if(!ctx)return still();
  // 独立低分辨率的折射层，至多四个同时扩散的水波，仅 A 幕更新。
  let shader,aspect,rings,invalid=true;
  const drops=floats(12),waves=floats(12);let at=0,born=0,lastPaint=-1000;
  for(let k=2;k<12;k+=3)drops[k]=-10;
  function init(){
    shader=ctx.createProgram();
    for(const [kind,code] of [[ctx.VERTEX_SHADER,`attribute vec2 p;varying mediump vec2 uv;
      void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}`],
      [ctx.FRAGMENT_SHADER,`precision mediump float;varying vec2 uv;
      uniform sampler2D sheet;uniform vec3 ring[4];uniform float ar;
      void main(){
        vec2 v=uv;float glint=0.;
        for(int i=0;i<4;i++){
          float age=ring[i].z;
          vec2 q=(uv-ring[i].xy)*vec2(ar,1.);float d=length(q);
          float k=(d-age*.127)*39.;
          float wave=sin(k*2.6)*max(0.,1.-abs(k)*.26)*(1.-smoothstep(0.,2.65,age));
          wave*=1.-smoothstep(.03,.37,d);v+=wave*.016*q/(d+.004)/vec2(ar,1.);glint+=wave*.17;
        }
         v.x=(v.x-.5)*clamp(ar/2.42,.46,1.)+.5;
        vec4 c=texture2D(sheet,clamp(v,0.,1.));float a=c.a*.65;
        gl_FragColor=vec4(c.rgb*a+vec3(max(0.,glint)),a+abs(glint));
      }`]]){
      const sh=ctx.createShader(kind);ctx.shaderSource(sh,code);ctx.compileShader(sh);
      if(!ctx.getShaderParameter(sh,ctx.COMPILE_STATUS))throw Error(ctx.getShaderInfoLog(sh));
      ctx.attachShader(shader,sh);ctx.deleteShader(sh)
    }
    ctx.linkProgram(shader);if(!ctx.getProgramParameter(shader,ctx.LINK_STATUS))throw Error(ctx.getProgramInfoLog(shader));
    ctx.useProgram(shader);
    const pos=ctx.getAttribLocation(shader,'p');
    ctx.bindBuffer(ctx.ARRAY_BUFFER,ctx.createBuffer());ctx.bufferData(ctx.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),ctx.STATIC_DRAW);
    ctx.enableVertexAttribArray(pos);ctx.vertexAttribPointer(pos,2,ctx.FLOAT,false,0,0);
    ctx.bindTexture(ctx.TEXTURE_2D,ctx.createTexture());
    ctx.texImage2D(ctx.TEXTURE_2D,0,ctx.RGBA,ctx.RGBA,ctx.UNSIGNED_BYTE,sheet);
    ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_MIN_FILTER,ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_WRAP_S,ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_WRAP_T,ctx.CLAMP_TO_EDGE);
    rings=ctx.getUniformLocation(shader,'ring[0]');aspect=ctx.getUniformLocation(shader,'ar');invalid=true
  }
  try{init()}catch(e){console.warn(e);return still()}
  surface.addEventListener('webglcontextlost',e=>e.preventDefault());
  surface.addEventListener('webglcontextrestored',init);
  window.addEventListener('resize',()=>invalid=true);
  function drop(x,y,now){
    if(reduced.matches)return;
    drops[at]=x;drops[at+1]=y;drops[at+2]=now*.001;at=(at+3)%12;
  }
  function draw(now){
    if(ctx.isContextLost()||(!invalid&&(reduced.matches||now-lastPaint<50)))return;
    if(invalid){
      surface.width=min(920,W);surface.height=min(380,Math.round(H*(W/H<=.8 ? .57:.62)));
      ctx.viewport(0,0,surface.width,surface.height);ctx.uniform1f(aspect,W/(H*(W/H<=.8 ? .57:.62)));invalid=false
    }
    if(now-born>880){drop(.06+Math.random()*.88,.23+Math.random()*.54,now);born=now}
    for(let j=2;j<12;j+=3)if(drops[j]<now*.001-4)drops[j]=now*.001-4;
    waves.set(drops);for(let j=2;j<12;j+=3)waves[j]=now*.001-drops[j];
    ctx.uniform3fv(rings,waves);
    ctx.drawArrays(ctx.TRIANGLES,0,3);lastPaint=now
  }
  return {draw,drop};
}

// 只有背景在轮播，粒子自身的相位、视角、缩放和晶型独立保留。
// 共用一个彩蛋状态。退出或切幕时恢复背景计时，避免留下隐藏的点击区域。
const overlays=[null,...document.querySelectorAll('.overlay')];
const connect=document.querySelector('#connect'),gallery=document.querySelector('.gallery');
const letter=document.querySelector('#letter'),paper=document.querySelector('#paper');
const lightTree=document.querySelector('#lightTree'),treeGuide=document.querySelector('#treeGuide');
for(const note of document.querySelectorAll('.album b')){
  const tune=()=>{
    note.style.setProperty('--drift',(Math.random()-.48)*83+'px');
    note.style.setProperty('--rise',-(9+Math.random()*7)+'vh');
    note.style.setProperty('--turn',(Math.random()-.5)*80+'deg');
    note.style.fontSize=(13+Math.random()*11)+'px'
  };
  tune();note.addEventListener('animationiteration',tune)
}
const snowLabel=canvas.getAttribute('aria-label');
const cue=lightTree.title;
document.querySelector('#dear').textContent=CONFIG.recipient==='你'?'你好':'亲爱的 '+CONFIG.recipient;
const signatureName=document.querySelector('#signed');
signatureName.textContent=CONFIG.sender;
signatureName.classList.toggle('longName',CONFIG.sender.length>9||/[^a-zA-Z .'-]/.test(CONFIG.sender));
let letterPace=1;
function enterEgg(kind){
  resetTap();egg=kind;lastStory=performance.now();
  root.dataset.egg=kind;
  if(!reduced.matches&&kind!=='tree')bells.texture(kind);
}
function winterEgg(){
  if(act!==0)return;
  if(egg){exitEgg();return}
  photoHit.setAttribute('aria-pressed','true');enterEgg('frost');resumeShow.hidden=false;
  lastWord=storyTime-2100;waterWord(ox,oy,ox-12,oy,true);
  tide.drop(.5,.5,storyTime);idle=storyTime-CONFIG.frostIdleMs-1000;
  resize()
}
photoHit.onclick=winterEgg;
resumeShow.onclick=exitEgg;dedication.onclick=exitEgg;
let egg='',tree=null,flip=null,coverFlip=null,verseTime=0;
const cover=document.querySelector('#cover');
for(const path of connect.querySelectorAll('path')){
  const spark=path.cloneNode(false);
  spark.classList.add('spark');path.parentNode.append(spark);
  const trace=path.cloneNode(false);trace.classList.add('trace');
  path.parentNode.append(trace)
}
function resetGesture(){
  resetTap();stopRotation();pointers.clear();hover=null;dragActive=false;
}
function exitEgg(){
  if(!egg)return;
  delete root.dataset.egg;
  if(egg==='frost'){photoHit.setAttribute('aria-pressed','false');resumeShow.hidden=true;idle=storyTime;resetFrost();resize()}
  if(egg==='letter'){
    if(flip)flip.cancel();
    if(coverFlip)coverFlip.cancel();
    flip=coverFlip=null;letter.classList.remove('closing');letter.close();
    gallery.style.visibility='';gallery.setAttribute('aria-expanded','false')
  }
  if(tree){
    resetGesture();yaw=tree.yaw;pitch=tree.pitch;tree=null;
    bells.stop();wishStar.hidden=true;clearWish();ground.style.opacity='0';root.classList.remove('fir','finale','noelGlow');dedication.disabled=true;lightTree.disabled=false;root.dataset.theme=nightChoice;
    canvas.setAttribute('aria-label',snowLabel);
    lightTree.title=cue;lightTree.setAttribute('aria-pressed','false');
    resize()
  }
  root.classList.remove('joined');connect.setAttribute('aria-pressed','false');
  connect.title='接通心跳';connect.setAttribute('aria-label',connect.title);
  lastStory=performance.now();elapsedAct=0;egg='';
}
connect.onclick=()=>{
  if(act!==1)return;
  if(egg){exitEgg();return}
  enterEgg('pulse');root.classList.add('joined');
  connect.setAttribute('aria-pressed','true');
  connect.title='断开心跳';connect.setAttribute('aria-label',connect.title)
};
// 记录展板和居中纸张的真实矩形。正反两程复用同一变换，收回时重新测量屏幕。
function flyPaper(back){
  const start=gallery.getBoundingClientRect();
  const current=paper.getBoundingClientRect();
  const coverOpacity=parseFloat(getComputedStyle(cover).opacity);
  if(coverFlip)coverFlip.cancel();
  const duration=reduced.matches?1:back?520:760;
  coverFlip=cover.animate(back?
    [{opacity:coverOpacity},{opacity:coverOpacity,offset:.45},{opacity:1}]:
    [{opacity:1},{opacity:1,offset:.12},{opacity:0,offset:.58},{opacity:0}],
    {duration,fill:'both'});
  if(flip)flip.cancel();
  const end=paper.getBoundingClientRect();
  const inverse=r=>'translate('+(r.left+r.width/2-end.left-end.width/2)+'px,'+
    (r.top+r.height/2-end.top-end.height/2)+'px) scale('+r.width/end.width+','+r.height/end.height+')';
  const small={transform:inverse(start)},large={transform:back?inverse(current):'none'};
  flip=paper.animate(back?[large,small]:[small,large],{
    duration,easing:'cubic-bezier(.22,.78,.2,1)',fill:'both'
  });
  flip.onfinish=()=>{if(back)exitEgg();else{flip.cancel();coverFlip.cancel();coverFlip=flip=null}}
}
gallery.onclick=()=>{
  if(act!==2||egg)return;
  resetGesture();enterEgg('letter');letter.showModal();letter.scrollTop=0;gallery.style.visibility='hidden';
  gallery.setAttribute('aria-expanded','true');flyPaper(false)
};
function fold(){
  if(letter.classList.contains('closing'))return;
  letter.classList.add('closing');flyPaper(true)
}
let scrollOrigin=null,scrolled=false;
letter.addEventListener('pointerdown',e=>{scrollOrigin=e.clientY;scrolled=false});
letter.addEventListener('pointermove',e=>{if(scrollOrigin!=null&&abs(e.clientY-scrollOrigin)>8)scrolled=true});
letter.addEventListener('pointercancel',()=>{scrolled=true;scrollOrigin=null});
letter.addEventListener('click',e=>{if(!scrolled||!e.detail)fold();scrollOrigin=null});
letter.addEventListener('cancel',e=>{e.preventDefault();fold()});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&egg){
    e.preventDefault();e.stopImmediatePropagation();
    if(egg==='letter')fold();else exitEgg()
  }
},true);
lightTree.onclick=()=>{
  if(act!==3||!ok)return;
  if(tree){exitEgg();return}
  if(!instructions.hidden)showHelp(false);
  resetGesture();enterEgg('tree');
  tree={yaw,pitch,start:performance.now(),hold:0,ready:false,last:0,idle:0,cue:0};
  if(!reduced.matches)bells.prepare();
  root.classList.add('fir');root.dataset.theme='dark';
  treeGuide.textContent='雪正落在枝头';lightTree.title='再点一次，回到雪夜。';
  lightTree.setAttribute('aria-pressed','true');
  canvas.setAttribute('aria-label','圣诞树，左右拖动旋转');
  resize();request()
};
function freezeTree(){
  bells.stop();
  if(tree&&!tree.hold)tree.hold=performance.now()
}
function resumeTree(){
  if(tree&&tree.hold&&ok&&!document.hidden){tree.start+=performance.now()-tree.hold;tree.hold=0}
}
function treeFrame(now){
  if(!tree){gl.uniform4f(uniforms.Fir,-1,0,0,0);return}
  const c=CONFIG.tree;
  const grown=c.introMs+c.gatherMs, wrap=grown+c.lightsMs, flare=wrap+c.spiralMs,end=flare+c.starMs+c.dedicationMs;
  const t=reduced.matches?end+4000:max(0,now-tree.start);
  const step=(at,duration)=>clamp((t-at)/duration,0,1);
  const gather=step(c.introMs,c.gatherMs),lamps=step(grown,c.lightsMs),spiral=step(wrap,c.spiralMs),star=step(flare,c.starMs);
  const dt=clamp(t-tree.last,0,100);tree.last=t;
  if(!reduced.matches){
    if(pointers.size)tree.idle=t+6000;
    if(tree.ready&&!pointers.size&&t>=tree.idle){
      yaw+=dt*(t<end?.000041:TAU/(1000*c.turnSeconds))*smooth(clamp((t-tree.idle)/1100,0,1));
    }
    const cues=[0,c.introMs,grown,grown+720,grown+1490,wrap,flare+480];
    while(tree.cue<cues.length&&t>=cues[tree.cue]){
      const j=tree.cue++;
      if(t-cues[j]<400)bells.note(j)
    }
  }
  const response=tree.wish==null?0:1-clamp((t-tree.wish)/1700,0,1);
  gl.uniform4f(uniforms.Noel,smooth(step(1500,2000)),lamps,smooth(step(flare+520,1650)),response);
  if(star>.32&&!tree.lit){tree.lit=true;root.classList.add('noelGlow')}
  if(gather===1&&!tree.ready){
    tree.ready=true;yaw=pitch=0;stopRotation();
    treeGuide.textContent='左右拖动旋转　·　再点字幕返回'
  }
  if(!tree.final&&(reduced.matches||t>=end)){
    tree.final=true;root.classList.add('finale');dedication.disabled=false;lightTree.disabled=true;
    treeGuide.textContent='轻点顶星许愿　·　左右旋转　·　点寄语返回'
  }
  const lift=reduced.matches?1:smooth(clamp((t-end)/1760,0,1));
  if(W/H>1.2||lift>=1)ground.style.opacity=String(smooth(star));
  else ground.style.opacity=String(lift);
  const zoom=1-.036*Math.sin(Math.PI*gather)+.024*Math.sin(Math.PI*star);
  const unit=(firScale+(lastFirScale-firScale)*lift)*zoom;
  if(tree.final&&lift>=1){
    wishStar.hidden=false;
    const pos=(lastFirMid-.872*unit)+'px';
    if(wishStar.style.top!==pos)wishStar.style.top=pos;
  }
  gl.uniform4f(uniforms.Fir,gather,spiral*1.026,smooth(star),unit);
  gl.uniform3f(uniforms.Turn,tree.ready?cos(yaw):1,tree.ready?sin(yaw):0,sqrt(22600/(compactDraw&&lightMesh?lightMesh.normal:vertexCount)));
  gl.uniform2f(uniforms.FirCenter,W*.5,firMid+(lastFirMid-firMid)*lift)
}

const pages=[...document.querySelectorAll('#pages .page')],dots=document.querySelector('#dots');
const lines=document.querySelector('#lines'),pair=document.querySelector('.pair'),words=document.querySelector('#words');
for(const button of pair.querySelectorAll('.heartTap')){
  button.onclick=()=>{
    if(act!==1||egg)return;
    pair.dataset.side=button.dataset.heart;
    const heart=button.dataset.heart==='left'?pair.firstElementChild:pair.lastElementChild;
    if(!reduced.matches)heart.animate([{transform:'scale(.96)'},{transform:'scale(1.19)'},{transform:'scale(1.05)'}],{duration:420,easing:'ease-out'})
  }
}
let act=0,elapsedAct=0,epoch=performance.now(),lastStory=epoch,storyTime=0,idle=0,lastWord=-4000,lastDrop=-350;
const tide=makeTide(),defaultLight=CONFIG.theme==='dark'?'dark':'light';
let dayChoice=defaultLight,nightChoice='dark';
root.style.setProperty('--fade',CONFIG.dissolveMs+'ms');
const captions=CONFIG.poem.map(str=>{
  const el=document.createElement('p');
  // 按逗号分行，末尾标点留在原句中。
  for(const part of str.match(/[^，]+，?/g)||[str]){
    const phrase=document.createElement('span');phrase.className='phrase';phrase.textContent=part;el.append(phrase)
  }
  lines.append(el);return el
});
const switches=pages.map((page,i)=>{
  (i===3?overlays[3]:page).querySelector('h2').textContent=CONFIG.chapters[i];
  const button=document.createElement('button');
  button.type='button';button.title=String.fromCharCode(65+i)+' · '+CONFIG.chapters[i];
  button.setAttribute('aria-label',button.title);button.setAttribute('aria-current',String(i===0));
  button.innerHTML='<svg class="arc" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>';
  button.onclick=()=>go(i);dots.append(button);return button;
});
const post=setupLetter({
  root,dedication,signatureName,paper,
  onClose(){lastStory=performance.now();showHelp(false)}
});
const arcs=switches.map(b=>b.querySelector('circle'));
let lastArc=-1,lastAct=-1;
function arcTick(){
 if(reduced.matches)return;
 const amount=Math.floor(180*clamp(elapsedAct/CONFIG.actDurations[act],0,1));
 if(lastArc===amount&&lastAct===act)return;
 lastArc=amount;lastAct=act;
 arcs[act].style.strokeDashoffset=1-amount/180
}

let opening=openingMs>0?0:1;
function skipOpening(){
 if(opening===1)return;
 opening=1;root.classList.remove('opening');request()
}
for(const kind of ['pointerdown','keydown','wheel'])window.addEventListener(kind,skipOpening,{once:true,capture:true,passive:true});
// 切幕手势只绑定圆点栏，旋转区与双指缩放完全独立。
let railTouch=null,skipClick=0;
dots.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  skipClick=0;
  railTouch=e.isPrimary&&!pointers.size?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  if(railTouch)e.target.setPointerCapture(e.pointerId)
});
dots.addEventListener('pointercancel',()=>railTouch=null);
dots.addEventListener('pointerup',e=>{
  const p=railTouch;railTouch=null;
  if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(Math.hypot(dx,dy)<CONFIG.mobile.dragPx)return;
  skipClick=performance.now()+420;
  if(abs(dx)>=CONFIG.mobile.swipePx&&abs(dx)>1.6*abs(dy)){
    music.first(e);go(act+(dx<0?1:-1))
  }
});
dots.addEventListener('click',e=>{
  if(e.detail&&performance.now()<skipClick){e.preventDefault();e.stopImmediatePropagation()}
},true);
function go(i){
  if(!instructions.hidden||post.open)return;
  if(egg)exitEgg();
  const nextAct=(i+pages.length)%pages.length;
  elapsedAct=0;lastStory=performance.now();idle=storyTime;
  if(nextAct===act&&root.dataset.act)return;
  resetTap();act=nextAct;
  root.dataset.act=String.fromCharCode(65+act);
  document.querySelector('#cue14').textContent=['轻触照片，翻到背面','轻点菱形，接通心跳','轻触照片，展开来信','轻触星芒，点亮圣诞树'][act];
  pages.forEach((p,j)=>{p.classList.toggle('on',j===act);p.setAttribute('aria-hidden',String(j!==act));switches[j].setAttribute('aria-current',String(act===j))});
  overlays.forEach((el,j)=>{if(el){el.inert=j!==act;el.classList.toggle('on',j===act)}});
  lightTree.disabled=!ok||act!==3||!reduced.matches;
  root.dataset.theme=act===3?nightChoice:dayChoice;
  if(act===0)resetFrost();
  if(act===1){pair.dataset.side='';verseTime=0;verses(0)}
  resize();
}
theme.onclick=()=>{
  const value=dark?'light':'dark';
  if(act===3)nightChoice=value;else dayChoice=value;
  root.dataset.theme=value
};
window.addEventListener('keydown',e=>{
  if(!instructions.hidden||post.open||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();music.first(e);go(act+(e.key==='ArrowRight'?1:-1));
  if(dots.contains(document.activeElement))switches[act].focus({preventScroll:true})
});
let travel=0;
function measurePoem(){
  travel=max(0,lines.offsetHeight-lines.parentElement.clientHeight+8);
}
function verses(ms){
  const t=ms/CONFIG.actDurations[1];
  const pos=clamp((t-.31)/.57,0,1);
  lines.style.transform='translateY('+(-travel*smooth(pos))+'px)';
  captions.forEach((p,i)=>{
    const f=reduced.matches?1:smooth(clamp((t-i*.68/max(1,captions.length-1)-.018)/.11,0,1));
    p.style.opacity=f;p.style.transform='translateY('+(1-f)*7+'px)';
  })
}

window.addEventListener('load',()=>document.fonts.ready.then(measurePoem));
function waterWord(x,y,x0,y0,force=false){
  const top=W/H<=.8 ? .26:.20, band=W/H<=.8 ? .57:.62;
  if(y>H*top&&y<H*(top+band)&&storyTime-lastDrop>265){
    tide.drop(x/W,(y/H-top)/band,storyTime);lastDrop=storyTime;
  }
  if(storyTime-lastWord<1900||Math.hypot(x-x0,y-y0)<2||(!force&&Math.random()>.11))return;
  if(Math.hypot(x-ox,y-oy)>fitted*1.12)return;
  const text=['初雪','远方','微澜','回音','霜花','想念'];
  const a=document.createElement('span');a.textContent=text[Math.floor(Math.random()*text.length)];
  a.style.left=clamp(x+9,12,W-88)+'px';a.style.top=clamp(y,100,H-95)+'px';
  words.append(a);lastWord=storyTime;
  a.addEventListener('animationend',()=>a.remove(),{once:true})
}
// 四角以分段笔触生长。已完成的笔触不再重绘，指针热区仅擦去附近的细枝。
const corners=[...document.querySelectorAll('#rime canvas')].map((el,i)=>{
  el.width=520;el.height=345;const c=el.getContext('2d');
  const twigs=[];
  function feather(x,y,angle,len,width,start,level){
    const n=level===0?34:level===1?13:4;
    for(let j=0;j<n;j++){
      const f=j/n;
      angle+=(Math.random()-.5)*(level?.16:.08);
      const X=x+cos(angle)*len/n,Y=y+sin(angle)*len/n,t=start+f*len*14;
      twigs.push([x,y,X,Y,width*(1-.65*f),t]);
      if(level===2&&j===2&&len>4&&Math.random()<.48){
        const b=angle+(Math.random()<.5?-1:1)*(.35+Math.random()*.75),r=len*.44;
        twigs.push([X,Y,X+r*cos(b),Y+r*sin(b),.42,t+120])
      }
      if(level<2&&j>0&&j<n-1){
        const side=j%2?1:-1,l=len*(.09+Math.random()*.17)*(1-f*.67);
        feather(X,Y,angle+side*(.54+Math.random()*.4),l,width*.56,t,level+1)
      }
      x=X;y=Y
    }
  }
  for(const a of [.026,.115,.24,.44,.77,1.16,1.42,1.55]){
    const len=(a<.2?464:a>1?295:165)*(.7+Math.random()*.29);
    feather(-3,-1,a+(Math.random()-.5)*.07,len,2.3,Math.random()*1000,0)
  }
  twigs.sort((a,b)=>a[5]-b[5]);
  c.lineCap='round';c.strokeStyle='rgba(251,255,255,.82)';
  return {el,c,twigs,count:0,index:i,holes:[]}
});
let grown=0,frostTime=0;
function resetFrost(){
  grown=0;
  for(const f of corners){f.count=f.restoreAt=f.regrow=0;f.holes.length=0;f.c.clearRect(0,0,520,345)}
}
function frost(now){
  if(reduced.matches||now-idle<CONFIG.frostIdleMs||now-frostTime<60)return;
  grown+=min(90,now-frostTime);frostTime=now;
  for(const f of corners){
    const {c,twigs}=f;
    while(f.count<twigs.length&&twigs[f.count][5]<grown){
      const [x,y,X,Y,w]=twigs[f.count++];c.lineWidth=w;
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
    }
    if(f.holes.length){
      // 擦除处从早先的笔触重新生长。
      if(!f.regrow)f.regrow=now;
      const limit=min(f.count,Math.floor((now-f.regrow)*f.count/4200));
      c.save();c.beginPath();
      for(const [x,y] of f.holes){c.moveTo(x+69,y);c.arc(x,y,69,0,TAU)}
      c.clip();
      for(let j=f.restoreAt||0;j<limit;j++){
        const [x,y,X,Y,w]=twigs[j];c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
      }
      c.restore();f.restoreAt=limit;
      if(limit>=f.count){f.holes.length=0;f.regrow=f.restoreAt=0}
    }
  }
}
function warm(x,y){
  if(!grown)return;
  const scale=520/min(W*.32,H*.45);
  for(const f of corners){
    const k=W/H<=.8?520/(W*.40):scale;
    const X=(f.index%2?W-x:x)*k,Y=(f.index>=2?H-y:y)*k;
    if(X>590||Y>415)continue;
    const c=f.c;c.save();c.globalCompositeOperation='destination-out';
    const grad=c.createRadialGradient(X,Y,15,X,Y,68);grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');
    c.fillStyle=grad;c.fillRect(X-68,Y-68,136,136);c.restore();
    const prev=f.holes[f.holes.length-1];
    if(!prev||Math.hypot(prev[0]-X,prev[1]-Y)>20){
      if(f.holes.length>100)f.holes.shift();f.holes.push([X,Y])
    }
    f.regrow=f.restoreAt=0;
  }
}
// 最多复用 10 个局部径向光斑。融霜仍直接擦除原始霜枝。
const warmth=[],rimeEl=document.getElementById('rime');
let heatIndex=0,lastHeat=-100;
function thaw(x,y){
  if(storyTime-lastHeat<48)return;
  lastHeat=storyTime;
  const i=heatIndex++%10;
  let dot=warmth[i];
  if(!dot){dot=warmth[i]=document.createElement('i');dot.className='thaw';rimeEl.append(dot)}
  const pos='translate('+(x-38)+'px,'+(y-38)+'px) ';
  dot.animate([{transform:pos+'scale(.58)',opacity:.86},{transform:pos+'scale(1.2)',opacity:0}],{duration:465,easing:'ease-out'})
}
function movement(e){
  idle=storyTime;
  if(act===0){
    warm(e.clientX,e.clientY);
    if(e.pointerType==='touch'&&e.target===canvas&&pointers.size===1&&!reduced.matches)thaw(e.clientX,e.clientY)
  }
  if(act===1&&!egg&&e.pointerType!=='touch')pair.dataset.side=e.clientX<W/2?'left':'right';
}
window.addEventListener('pointermove',movement,{passive:true});
window.addEventListener('pointerdown',movement,{passive:true});
window.addEventListener('wheel',()=>idle=storyTime,{passive:true});
let storyFrame=0;
const meter14=params.get('debug')==='1'?document.querySelector('#meter14'):null;
if(meter14)meter14.hidden=false;
let frames14=0,at14=performance.now(),nextMeter=at14+800;
const volumeBox=document.querySelector('#level14'),volumePanelClosed=()=>volumeBox.hidden;
for(const type of ['wheel','pointerup'])canvas.addEventListener(type,()=>{restUntil=performance.now()+CONFIG.interactionRestMs},{passive:true});
function story(now){
  storyFrame=0;
  if(document.hidden)return;
  const dt=max(0,now-lastStory);lastStory=now;storyTime+=dt;
  music.tick(now);
  if(opening<1){
    if(reduced.matches||storyTime>=openingMs)skipOpening();
    else opening=storyTime/openingMs
  }
  if(pointers.size)restUntil=now+CONFIG.interactionRestMs;
  if(!egg&&!post.open&&instructions.hidden&&volumePanelClosed()&&opening===1&&now>restUntil&&!railTouch)elapsedAct+=dt;
  if(meter14&&now>=nextMeter){
    meter14.textContent='FPS '+Math.round(frames14*1000/max(1,now-at14))+' · '+root.dataset.act+' · DPR '+dpr.toFixed(2)+' · '+(compactDraw?desired14():N)+' · '+(music.audible()?'♫':'—')+' · WebGL '+(ok?'1 draw':'off');
    at14=now;nextMeter=now+800;frames14=0
  }
  arcTick();
  if(ok&&!tree&&act===3&&lightTree.disabled&&(reduced.matches||elapsedAct>=5850))lightTree.disabled=false;
  if(!egg&&!post.open&&elapsedAct>=CONFIG.actDurations[act])go(act+1);
  if(act===0){if(egg==='frost')idle=storyTime-CONFIG.frostIdleMs-1;tide.draw(storyTime);frost(storyTime)}
  if(act===1&&!post.open&&verseTime<CONFIG.actDurations[1]){verseTime+=dt;verses(verseTime)}
  storyFrame=requestAnimationFrame(story)
}
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(storyFrame);storyFrame=0;lastStory=performance.now();
  if(!document.hidden)storyFrame=requestAnimationFrame(story)
});
const music=setupMusic({root,canvas,clamp,max,smooth,reduced,scene:()=>({act,egg,tree}),stopBells:()=>bells.stop()});
const bells=(()=>{
 let ac;const active=new Set();
 function stop(){for(const o of active)try{o.stop()}catch{} active.clear()}
 function prepare(){if(!music.audible())return;try{ac??=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
 function note(j){
   if(!music.audible()||ac?.state!=='running'||document.hidden)return;
   const at=ac.currentTime,base=[1318.51,523.25,659.26,783.99,987.77,1174.66,1046.5,1567.98][j];
   [1,2.003,3.012].forEach((k,i)=>{
     const o=ac.createOscillator(),g=ac.createGain(),tail=(j===6?3.6:1.65)/(1+i*.55);
     o.frequency.value=base*k;g.gain.setValueAtTime(0,at);
     g.gain.linearRampToValueAtTime((j===6?.035:.015)*music.level()/(1+3*i),at+.018);
     g.gain.exponentialRampToValueAtTime(.00001,at+tail);
     o.connect(g).connect(ac.destination);active.add(o);
     o.onended=()=>{active.delete(o);g.disconnect();o.disconnect()};
     o.start(at);o.stop(at+tail)
   })
 }
 function texture(kind){
   prepare();if(!music.audible()||!ac)return;
   const pulse=kind==='pulse',duration=pulse?.68:kind==='letter'?.54:.36;
   const buf=ac.createBuffer(1,Math.ceil(ac.sampleRate*duration),ac.sampleRate),arr=buf.getChannelData(0);
   let last=0;
   for(let i=0;i<arr.length;i++){
     const t=i/ac.sampleRate,f=t/duration;
     const noise=Math.random()-.5;
     const beat=t<.28?t:t-.28;
     arr[i]=music.level()*(pulse?.09*Math.sin(2*Math.PI*beat*(95-40*beat))*Math.exp(-beat*17)*Math.min(1,beat*100):.019*(noise-last*.78)*Math.sin(f*Math.PI)**2*(.72+.28*Math.sin(t*87)));
     last=noise
   }
   const node=ac.createBufferSource();node.buffer=buf;node.connect(ac.destination);active.add(node);
   node.onended=()=>{active.delete(node);node.disconnect()};node.start()
 }
 return {prepare,note,stop,texture}
})();
const wishStar=document.querySelector('#wishStar'),answerStar=document.querySelector('#answerStar');
let answerTimer;
function clearWish(){
 clearTimeout(answerTimer);answerStar.textContent='';root.classList.remove('wishing')
}
wishStar.onclick=()=>{
 if(!tree?.final||answerStar.textContent)return;
 answerStar.style.setProperty("--replyTop",dedication.querySelector("em").getBoundingClientRect().top+"px");tree.wish=tree.last;root.classList.add('wishing');
 if(!reduced.matches){bells.prepare();bells.note(7)}
 answerStar.textContent='你的愿望，冬天已经收到了。';
 answerTimer=setTimeout(clearWish,3600)
};


measurePoem();go(0);storyFrame=requestAnimationFrame(story);

// 低档索引只在开启时创建，保留原顶点、弹簧与形态进度。
function desired14(){
  if(airMode)return min(N,CONFIG.particlePresets.low.count);
  const profile=tablet.matches?CONFIG.tablet:pocket.matches?CONFIG.mobile:null;
  if(profile)return min(N,profile.counts[qualityStep]);
  return Math.round(N*CONFIG.adaptive.desktopCounts[qualityStep])
}
function thinScene(){
  const low=CONFIG.particlePresets.low,ids=new Uint16Array(holidayCount);
  let n=0,seed=2512;
  function take(start,length,count){
    count=min(length,count);
    for(let k=0;k<count;k++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const i=start+Math.floor((k+seed/4294967296)*length/count);
      for(let j=0;j<copies[i];j++)ids[n++]=first[i]+j
    }
  }
  take(N,F,low.snow);take(N+F,D,low.dust);take(0,N,desired14());
  const normal=n;
  for(let i=vertexCount;i<holidayCount;i++)ids[n++]=i;
  const handle=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,handle);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids.subarray(0,n),gl.STATIC_DRAW);
  return {handle,normal,festive:n,count:desired14()}
}
const airButton=document.querySelector('#air');
airButton.onclick=()=>{
  if(airMode){endAir();return}
  if(airButton.offsetWidth)startAir()
};
let endAir=()=>{};
// 预览使用独立的小画布。原 video 始终直接供手势模型读取。

function startAir(){
 const config=CONFIG.gestures, $=s=>document.getElementById(s);
 const video=$('airVideo'),view=$('airView'),box=$('airBox'),status=$('airStatus'),star=$('starlight');
 const ctx=$('bones').getContext('2d'),life=new AbortController(),options={signal:life.signal};
 const portrait=createPortrait(video,view,box,options,clamp,()=>act);
 const desktop=matchMedia('(min-width:1024px) and (pointer:fine) and (hover:hover)');
 let live=true,stream,raf,host,model,busy=false,loading=false,source=0,lastSend=-Infinity,lastFrame=0;
 const bar=$('airBar'),foldView=$('foldView');
 let collapsed=false;
 function preview(folded){
   if(folded)portrait.hide();collapsed=folded;box.classList.toggle('folded',folded);
   foldView.setAttribute('aria-expanded',String(!folded));
   foldView.title=folded?'展开预览':'收起预览';foldView.setAttribute('aria-label',foldView.title);
 }
 foldView.addEventListener('click',()=>preview(!collapsed),options);
 $('stopView').addEventListener('click',()=>stop(),options);
 // 仅开启后创建特效池，停摄时一并释放。星尘和反馈只动画透明度与位置。
 const make=(cls,tag='span',parent=star)=>{
   const el=document.createElement(tag);el.className=cls;parent.append(el);return el
 };
 const effects=Array.from({length:3},()=>{const e=make('echoFx');make('','i',e);make('','i',e);return e});
 let fxIndex=0;
 function play(el,frames,duration,delay=0){
   el.motion?.cancel();el.motion=el.animate(frames,{duration,delay,easing:'ease-out'})
 }
 function pulse(kind,X,Y){
   if(reduced.matches)return;
   star.hidden=false;
   const e=effects[fxIndex++%effects.length];e.className='echoFx '+kind;
   e.style.transform='translate3d('+X+'px,'+Y+'px,0)';
   for(let j=0;j<2;j++){
     const el=e.children[j],sign=j?1:-1;
     el.motion?.cancel();
     if(kind==='cross'){
       const turn='rotate('+(sign*33)+'deg) ';
       play(el,[{transform:turn+'translateX(-48px) scaleX(.1)',opacity:0},{opacity:1,offset:.38},{transform:turn+'translateX(46px) scaleX(.5)',opacity:0}],520,j*65)
     }else if(kind==='flash'||kind==='amber'){
       if(j&&kind==='flash')continue;
       const a=j?45:0;
       play(el,[{transform:'rotate('+(a-18)+'deg) scale(.14)',opacity:0},{transform:'rotate('+a+'deg) scale('+(j?.82:1.3)+')',opacity:1,offset:.34},{transform:'rotate('+(a+8)+'deg) scale(.5)',opacity:0}],kind==='amber'?730:430,j*65)
     }
   }
 }
 function cleanupFx(){
   preview(false);bar.hidden=true;
   for(const el of effects){
     for(const a of el.getAnimations({subtree:true}))a.cancel();
     el.remove()
   }
   if(star.parentNode!==box.parentNode)box.after(star)
 }

 const roots=[new URL(config.local,document.baseURI).href,...config.mirrors];
 const say=t=>{if(live&&status.textContent!==t)status.textContent=t};
 const stopTracks=s=>s?.getTracks().forEach(t=>t.stop());
 function dispose(){
   const old=model;model=null;
   if(old)try{Promise.resolve(old.close()).catch(()=>{})}catch{}
   host?.remove();host=null
 }
 function stop(message){
   if(!live)return;
   if(egg==='frost')exitEgg();
   live=airMode=false;life.abort();cancelAnimationFrame(raf);stopTracks(stream);
   portrait.stop();cleanupFx();resetBudget();
   video.srcObject=null;dispose();endAir=()=>{};
   if(lightMesh){gl.deleteBuffer(lightMesh.handle);lightMesh=null}
   root.classList.remove('tracking');airButton.setAttribute('aria-pressed','false');
   ctx.clearRect(0,0,320,240);star.hidden=view.hidden=true;box.hidden=!message;
   if(message){
     status.textContent=message;
     setTimeout(()=>{if(!airMode&&status.textContent===message)box.hidden=true},4800)
   }
   if(ok)resize()
 }
 endAir=()=>stop();
 airMode=true;airDpr=config.dpr;resetBudget();root.classList.add('tracking');airButton.setAttribute('aria-pressed','true');
 box.hidden=false;say('请允许使用摄像头');resize();
 desktop.addEventListener('change',()=>{if(!desktop.matches)stop()},options);
 window.addEventListener('pagehide',endAir,options);
 $('airOff').addEventListener('click',e=>{e.stopPropagation();stop()},options);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},options);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!egg&&instructions.hidden)stop()},options);
 function timed(p,ms){
   let timer;
   return Promise.race([p,new Promise((_,fail)=>timer=setTimeout(()=>fail(Error('timeout')),ms))]).finally(()=>clearTimeout(timer))
 }
 // 隔离每次运行时实例，失败后销毁其全局 WASM 状态。二进制通过本地脚本解包，兼容 file://。
 async function init(frame,base,local){
   const w=frame.contentWindow,doc=w.document,urls=Object.create(null);
   w.HTMLVideoElement=HTMLVideoElement;
   const script=name=>new Promise((resolve,reject)=>{
     const el=doc.createElement('script');el.onload=resolve;el.onerror=reject;
     el.src=base+name;doc.head.append(el)
   });
   await script('hands.js');
   if(!live||frame!==host||!w.Hands)throw Error('hands');
   if(local){
     const simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11]));
     const bin='hands_solution_'+(simd?'simd_':'')+'wasm_bin';
     w.unpack=(name,data)=>{
       if(frame!==host)return;
       const str=atob(data),bytes=new Uint8Array(str.length);
       for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
       const type=name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream';
       urls[name]=w.URL.createObjectURL(new w.Blob([bytes],{type}))
     };
     await Promise.all([bin+'.js',bin+'.wasm','hands_solution_packed_assets_loader.js','hands_solution_packed_assets.data','hands.binarypb','hand_landmark_lite.tflite'].map(name=>script(name+'.js')))
   }
   if(!live||frame!==host)throw Error('cancel');
   const hands=new w.Hands({locateFile:name=>urls[name]||base+name});
   hands.setOptions({maxNumHands:1,modelComplexity:0,selfieMode:false,minDetectionConfidence:.65,minTrackingConfidence:.55});
   hands.onResults(r=>{if(live&&host===frame)receive(r.multiHandLandmarks?.[0],performance.now())});
   await hands.initialize();return hands
 }
 async function load(){
   if(!live||loading)return;
   loading=true;dispose();lose();
   while(live&&source<roots.length){
     const i=source++;
     say(i?'正在尝试镜像 '+i:'正在载入本地手势');
     const f=host=document.createElement('iframe');f.hidden=true;f.title='手势识别';document.body.append(f);
     try{
       const instance=await timed(init(f,roots[i],i===0),i?7000:12000);
       if(!live||host!==f)return;
       model=instance;loading=false;say('请比出一、二或三指');return
     }catch{dispose()}
   }
   if(live)say('手势不可用 · 仅预览')
   loading=false
 }
 let cadence=config.interval,slow=0,fast=0;
 async function infer(){
   busy=true;const start=performance.now();
   try{await timed(model.send({image:video}),4500)}
   catch{if(live)load()}
   finally{
     const cost=performance.now()-start;
     slow=cost>cadence*.84?slow+1:0;fast=cost<cadence*.45?fast+1:0;
     if(slow>=3||fast>=18){
       cadence=clamp(cadence+(slow>=3?20:-20),config.interval,config.maxInterval);
       slow=fast=0
     }
     busy=false
   }
 }
 async function open(){
   if(!navigator.mediaDevices?.getUserMedia)return stop('请用 HTTPS 或本地浏览器打开');
   try{
     const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:480},height:{ideal:360},frameRate:{ideal:24,max:30}},audio:false});
     if(!live){stopTracks(s);return}
     stream=s;s.getVideoTracks()[0].addEventListener('ended',()=>stop('摄像头已断开'),options);
     video.srcObject=s;await timed(video.play(),6000);
     if(!live)return;
     bar.hidden=view.hidden=false;load();raf=requestAnimationFrame(loop)
   }catch(e){stop(e.name==='NotAllowedError'?'摄像头未获授权':'摄像头不可用，请检查设备')}
 }
 const edges=[0,1,1,2,2,3,3,4,0,5,5,6,6,7,7,8,5,9,9,10,10,11,11,12,9,13,13,14,14,15,15,16,13,17,17,18,18,19,19,20,17,0];
 const raw=floats(42),pts=floats(42);
 let latched="",relaxed=0,samples=0,stableU=0,stableV=0,seen=0,pose='',since=0,blocked=0,triggered=false;
 let heldX=0,heldY=0;
 const sx=u=>clamp((u-.12)/.76,0,.9999)*W,sy=v=>clamp((v-.10)/.76,0,.9999)*H;
 function lose(){
   seen=samples=0;pose='';triggered=false;ctx.clearRect(0,0,320,240)
 }
 function receive(hand,t){
   portrait.occlude(hand);
   if(post.open||!instructions.hidden||!hand||hand.length!==21){if(++relaxed>=3)latched='';lose();say('请比出一、二或三指');return}
   if(t-seen>400){if((seen&&t-seen>1050)||(!seen&&t>blocked+200))latched='';lose()}
   for(let i=0;i<21;i++){raw[2*i]=1-hand[i].x;raw[2*i+1]=hand[i].y}
   if(!seen){pts.set(raw)}
   seen=t;
   const next=classifyHand(raw);
   if(next===null){lose();say('请稍靠近镜头');return}
   const u=(raw[0]+raw[10]+raw[18]+raw[34])*.25,v=(raw[1]+raw[11]+raw[19]+raw[35])*.25;
   if(next===latched)relaxed=0;
   else if(++relaxed>=3)latched='';
   if(next!==pose){
     pose=next;since=t;samples=0;stableU=u;stableV=v;triggered=false;
     if(next==='one')say('食指 · 稳住换款');
     if(next==='two')say('稳住切换雪晶与丝带');
     if(next==='egg')say('稳住开启或收起彩蛋');
     if(!next)say('请比出一、二或三指')
   }
   if((pose==='two'||pose==='egg')&&Math.hypot(u-stableU,v-stableV)>.058){
     stableU=u;stableV=v;since=t;samples=0
   }
   samples++;
   const tipX=sx(raw[16]),tipY=sy(raw[17]);
   if(pointers.size){lose();return}
   if(pose==='one'&&(since===t||Math.hypot(tipX-heldX,tipY-heldY)>max(30,W*.04))){
     since=t;heldX=tipX;heldY=tipY
   }
   if(t<blocked||triggered||pose===latched||samples<config.poseSamples||t-since<config.pose||pose==='')return;
   if(pose==='egg'){
     if(letter.open)fold();
     else if(act===0)winterEgg();
     else if(act===3){if(tree)exitEgg();else lightTree.onclick()}
     else (act===1?connect:gallery).click()
   }else if(!tree&&!letter.open&&pose==='one')choose(target<3?(target+1)%3:3+(target-2)%4);
   else if(!tree&&!letter.open&&pose==='two')choose(target<3?3+max(0,lastSilk):lastSnow);
   else return;
   pulse(pose==='egg'?'amber':pose==='two'?'cross':'flash',tipX,tipY);
   triggered=true;latched=pose;relaxed=0;blocked=t+config.cooldown;say(pose==='egg'?'冬日彩蛋':labels[target])
 }
 function showHand(now,dt){
   const f=1-Math.exp(-dt/49);
   for(let i=0;i<42;i++)pts[i]+=(raw[i]-pts[i])*f;
   if(!collapsed){
   ctx.clearRect(0,0,320,240);ctx.strokeStyle='#fff9e9f5';ctx.lineWidth=1.35;ctx.beginPath();
   for(let i=0;i<edges.length;i+=2){
     const a=edges[i]*2,b=edges[i+1]*2;
     ctx.moveTo(320*pts[a],240*pts[a+1]);ctx.lineTo(320*pts[b],240*pts[b+1])
   }
   ctx.stroke();
   }
 }
 function loop(t){
   if(!live)return;
   raf=requestAnimationFrame(loop);
   const dt=min(70,t-lastFrame);lastFrame=t;
   if(seen&&t-seen>410)lose();
   if(seen)showHand(t,dt);
   portrait.tick(t);
   if(!live||busy||video.readyState<2||t-lastSend<cadence)return;
   lastSend=t;
   if(model)infer();
 }
 open()
}

boot();
})();
