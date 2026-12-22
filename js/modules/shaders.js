const vs = `
  precision highp float;
  // 主体三组本地坐标与明暗值。远景复用这些属性存储种子和分枝坐标。
  attribute vec4 aA,aB,aC,aSilk,aInfo;
  attribute vec2 aKick;
  attribute vec4 aFir;
  uniform vec4 uFir;
  uniform vec4 uNoel;
  uniform bool uLateAct;
  uniform float uBlueAct;
  uniform vec4 uResonance;
  uniform vec4 uMood,uKeyLight;
  uniform vec3 uTurn;
  uniform vec2 uFirCenter;
  uniform vec2 uScale,uSize;
  uniform float uOpening,uMusic,uDpr,uClock,uNight,uPhase,uSpan,uScatter,uPointScale;
  uniform vec3 uIce;
  uniform vec4 uRibbon,uView,uRot,uSafe;
  varying lowp vec4 vColor;
  varying mediump float vCell;
  vec3 shade(float t){
    float f=clamp(t,0.,1.)*6.;
    vec3 a,b;
    if(uNight>.5){
      if(f<1.){a=vec3(32,102,165);b=vec3(35,138,206);}
      else if(f<2.){a=vec3(35,138,206);b=vec3(66,171,228);}
      else if(f<3.){a=vec3(66,171,228);b=vec3(116,206,249);}
      else if(f<4.){a=vec3(116,206,249);b=vec3(160,225,253);}
      else if(f<5.){a=vec3(160,225,253);b=vec3(205,242,255);}
      else{a=vec3(205,242,255);b=vec3(255);}
    }else{
      if(f<1.){a=vec3(11,50,90);b=vec3(13,71,120);}
      else if(f<2.){a=vec3(13,71,120);b=vec3(25,97,149);}
      else if(f<3.){a=vec3(25,97,149);b=vec3(50,142,193);}
      else if(f<4.){a=vec3(50,142,193);b=vec3(114,200,233);}
      else if(f<5.){a=vec3(114,200,233);b=vec3(180,230,250);}
      else{a=vec3(180,230,250);b=vec3(255);}
    }
    return mix(a,b,f-min(floor(f),5.));
  }
  void main(){
    float p=aInfo.x,s=aInfo.y,kind=aInfo.z;
    vec2 xy;
    vec3 color;
    float alpha,diam;
    bool dark=uNight>.5;
    if(kind>6.5||uFir.x>=1.){
      xy=vec2(0.);diam=1.;color=vec3(0.);alpha=0.;
    }else if(kind<2.5){
      if(kind==1.&&!dark){gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;vColor=vec4(0.);vCell=0.;return;}
      vec4 m=aA*uIce.x+aB*uIce.y+aC*uIce.z;
      float L=dot(uRibbon,vec4(1.)),pulse=0.;
      if(L>0.){
        float u=aSilk.x,q=aSilk.y,side=aSilk.w;
        float v=u*3.14159265,t=uPhase;
        float a=uRibbon.x,b=uRibbon.y,c=uRibbon.z,d=uRibbon.w;
        float w=sin(v*1.24-t),h=cos(v*1.24-t),wave=sin(2.*v+t*.85),turn=cos(2.*v+t*.85);
        float r=(.6+.4*cos(v*.83))*(.32+.055*wave),twist=v*1.3+t*.68,split=1.52*v-t;
        m.x+=uSpan*(u*(a+b+d)+c*(u*.76+.24*sin(v*2.13+t*.53)))
             +q*r*(-.46*a*sin(twist)+.26*c*h+.44*d*wave)+aSilk.z*.017*L;
        m.y+=a*(w*.37+.075*wave)+b*.11*wave+c*.51*sin(1.56*v-t*.65)+d*(.31*wave+.21*w)
             +q*r*(a*cos(twist)+b*.58*cos(v+t)+c*.70*turn+d*(1.14+.12*h))
             +side*b*.43*sin(split)+aSilk.z*.009*L;
        m.z+=a*.38*h+b*.26*turn+c*.73*cos(v*1.56-t*.65)+d*.28*w
             +q*r*(a*sin(twist)+b*.61*sin(v+t)+c*.82*wave+d*.42*turn)
             +side*b*.47*cos(split)+q*q*(.18*b+.28*c+.21*d);
        float l=.5+.5*cos(v*2.25-t*2.15+.32*w);
        pulse=l*l*(.7+.3*cos(v*3.1-t*2.7))*L;
        m.w+=L*(.18+.205*q+.13*s+aInfo.w*.49)+pulse*(.27+.12*q);
      }
      m.xyz+=uScatter*vec3(aSilk.z,s-.5,p-3.);
      float x=dot(m.xz,uRot.xy),z=m.z*uRot.x-m.x*uRot.y;
      float y=m.y*uRot.z-z*uRot.w,depth=z*uRot.z+m.y*uRot.w;
      float perspective=1./(1.-depth*uView.w);
      xy=uView.xy+vec2(x,-y)*uView.z*perspective;
      xy+=(xy-uView.xy)*(.007*uMood.z*sin(uClock*.79))+vec2(0.,3.*uMood.z*sin(uClock*.79));
      float lit=smoothstep(.86,.97,m.w);
      float normal=4.9+s*1.22+mix(1.12,.48,uNight)+.26*L+.45*pulse;
      diam=uPointScale*mix(normal,3.4+.28*s,lit)*sqrt(perspective);
      // 每个晶面在物体空间取邻近朝向，转动时高光沿棱线掠过。
      vec2 radial=m.xy*inversesqrt(max(.0001,dot(m.xy,m.xy)));
      vec3 facet=normalize(vec3(radial*.68,.78+m.z*.46));
      float side=facet.z*uRot.x-facet.x*uRot.y;
      vec3 norm=vec3(dot(facet.xz,uRot.xy),facet.y*uRot.z-side*uRot.w,side*uRot.z+facet.y*uRot.w);
      float light=abs(dot(norm,normalize(uKeyLight.xyz)));
      float sparkle=smoothstep(.88,.998,light)*(1.-L);
      color=shade(m.w+(1.-L)*(.055*(light-.55)+.12*sparkle));
      color=mix(color,vec3(232.,251.,255.),sparkle*(uLateAct?.16+.14*lit:.23+.19*lit));
      vec3 silkTint=vec3(195,228,255)*uRibbon.x+vec3(91,227,222)*uRibbon.y+vec3(255,195,114)*uRibbon.z+mix(vec3(133,217,255),vec3(255,202,142),smoothstep(-.3,.3,aSilk.y))*uRibbon.w;
      if(dark)color=mix(color,silkTint,.62*L)+vec3(39,16,0)*smoothstep(.035,.1,uMood.x)*smoothstep(.03,.65,x);
      else color=mix(color,silkTint*.66,L*.32);
      // 针尖与晶面使用不同色温，同一条棱上保持连续的反光。
      float rim=smoothstep(.59,.98,length(m.xy))*(1.-L);
      float caustic=1.-smoothstep(.0,.048,abs(light-.81-.07*sin(uClock*.54)));
      float ice=(1.-L)*smoothstep(.42,.91,m.w);
      // 窄亮棱和宽折射带走同一路径，错开色散边缘。
      float ray=x*.79-y*.47+depth*.29-uKeyLight.w;
      float sheen=ice*(1.-smoothstep(.012,.116,abs(ray)))*(.43+.57*light);
      float prism=ice*(1.-smoothstep(.0,.044,abs(ray+.072)));
      color+=ice*caustic*vec3(31.,26.,13.);
      color=mix(color,vec3(246.,253.,255.),sheen*(dark?.62:.36));
      color+=prism*mix(vec3(0.,11.,24.),vec3(32.,16.,0.),uBlueAct);
      diam*=1.+.16*sheen;
      color+=rim*(vec3(20.,7.,-8.)*max(0.,norm.x)+vec3(-10.,9.,24.)*max(0.,-norm.x));
      if(dark)color=mix(color,vec3(197,232,255),.14*ice*(1.-lit));
      diam*=1.+.08*sparkle+.015*sin(uClock*.76);
      if(uOpening<1.){
        float delay=mix(.12+.25*s,.53+.1*s,uMood.w)+.025*fract(p);
        float arrive=smoothstep(delay,delay+.34,uOpening);
        float a=p*5.+(1.-arrive)*.94;
        vec2 start=uView.xy+vec2(cos(a),sin(a))*uSize*(.12+.49*fract(p*11.));
        xy=mix(start,xy,arrive);
        diam*=.48+.52*arrive;
      }
      float face=mix(224.,170.,smoothstep(.16,.32,m.w));
      if(dark)alpha=.67*clamp((243.+8.*lit)*(1.-.30*L)+pulse*55.+depth*24.,40.,255.);
      else alpha=clamp(mix(face,186.+44.*smoothstep(.94,1.,m.w),lit)*(1.-.13*L)+depth*9.+pulse*32.,40.,255.);
      if(kind==0.)alpha*=1.+.09*ice*caustic+.18*sheen;
      if(kind==1.){diam*=uLateAct?5.1:3.7;color=mix(vec3(30,134,219),vec3(112,212,247),light);alpha=(uLateAct?10.:14.)+3.*sparkle;}
      if(kind==2.){
        float flare=.5+.5*sin(p+uClock*1.6);
        diam=-(8.+28.*flare)*uPointScale;color=vec3(255);alpha=(uLateAct?92.+flare*113.:114.+flare*135.)*mix(.72,1.,uNight);
      }
    }else{
      float z=aA.z,t=uClock,scale=clamp(min(uSize.x,uSize.y)/780.,.66,1.3);
      // 同一朵雪花的顶点共用深度，远、中、近约占 60%、30%、10%。
      bool farLayer=z<.6,nearLayer=z>=.9;
      float depth=farLayer?.48:(nearLayer?1.82:1.);
      if(kind==3.){
        float ang=p+t*(z-.5)*.77,R=(3.+8.*s*s)*scale*depth;
        xy=vec2(aA.x*(uSize.x+50.)-25.+sin(p+t*.34)*22.*depth,mod(aA.y*(uSize.y+56.)+t*(11.+z*6.)*depth,uSize.y+56.)-28.);
        xy+=R*mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*aB.xy;
        diam=nearLayer?10.+R*.31:1.+R*.21;
        color=dark?vec3(191,232,255):(aInfo.w<.5?vec3(36,88,123):vec3(255));
        alpha=(dark?57.:(aInfo.w<.5?86.:182.))*(farLayer?.48:(nearLayer?.128:1.));
      }else{
        xy=aA.xy*uSize+vec2(sin(p+t*.16)*(7.+z*14.)*depth,cos(p+t*.21)*(10.+z*12.)*depth);
        float warmMix=1.-smoothstep(uMood.x-.008,uMood.x+.008,aInfo.w);bool gold=warmMix>.5,big=nearLayer&&s<=.89;
        color=gold?(dark?vec3(255,206,132):vec3(213,138,41)):(dark?vec3(188,229,255):(s<.36?vec3(51,107,145):vec3(255)));
        float point=farLayer?1.45+s*1.6:3.1+s*3.1;
        if(s>.89&&s<=.96)point=-(7.+z*17.);
        diam=(gold?3.8+z*4.:(big?12.+s*21.:point))*scale;
        alpha=gold?(dark?222.:169.):(big?(dark?26.:52.):(dark?118.:185.)*(farLayer?.64:1.));
        if(big&&!gold){
          xy.y=mod(xy.y+t*(14.+12.*s)+34.,uSize.y+68.)-34.;
          if(z>.977 && kind==4.){
            xy.x+=sin(t*.32+p)*38.;
            diam*=1.52;
            alpha*=.64*smoothstep(.12,.32,abs(xy.x/uSize.x-.5));
          }
        }
        if(farLayer&&!gold)color=mix(color,vec3(122.,165.,194.),.27);
        if(nearLayer)alpha*=1.-.58*uMood.y;
        if(kind==5.){diam=(14.+z*12.)*scale;alpha=(dark?39.:58.)*warmMix;}
        if(kind==6.){diam=2.8;color=vec3(255,251,238);alpha=223.*max(step(.89,s),warmMix);}
      }
      // 把部分散星分布到照片与主体之间，保留正文的留白。
      if(!uLateAct && kind==4. && aInfo.w>.88 && s<.86){
        xy.x=.21*uSize.x+.16*xy.x;
        alpha*=.74;
      }
      if(uResonance.z>0.){
        vec2 delta=xy-uResonance.xy;
        float r=length(delta);
        float band=1.-smoothstep(0.,.13,abs(r/uResonance.z-1.));
        float light=band*uResonance.w;
        xy+=delta/max(1.,r)*light*8.;
        alpha*=1.+light;
      }
      float dist=min(uSafe.w-xy.y,min(max(xy.x-uSafe.x,xy.y-uSafe.y),max(uSafe.z-xy.x,xy.y-uSafe.y)));
      alpha*=.31+.69*smoothstep(0.,38.,dist);
    }
    if(uOpening<1.){
      if(kind<2.5)alpha*=smoothstep(.085+.40*uMood.w,.72+.15*uMood.w,uOpening);
      else alpha*=smoothstep(0.,.21,uOpening);
    }
    if(kind<2.5)alpha*=1.-.15*uMood.y;
    // 第二幕将暖色星尘和丝带渐变为冰蓝，保留亮度起伏和原有点数。
    float warmth=max(0.,color.r-color.b);
    color+=uBlueAct*warmth*vec3(-.8,.02,.88);
    xy+=aKick;
    if(uFir.x>=0.){
      float category=floor(aFir.w),f=fract(aFir.w);
      vec3 dest=aFir.xyz;
      float x=dot(dest.xz,uTurn.xy),z=dest.z*uTurn.x-dest.x*uTurn.y;
      float unit=uFir.w,scale=clamp(unit/278.,.61,1.65);
      vec2 goal=uFirCenter+unit*vec2(x,-dest.y+z*.064);
      float twinkle=.5+.5*sin(uClock*(1.5+s)+p*4.);
      if(category<3.){
        // 抵达时刻由目标高度决定。各层重叠少许，枝底先落定，枝尖最后合拢。
        float order=clamp((dest.y+.976)/1.78,0.,1.);
        float delay=.711*order+.043*fract(p*7.83);
        float land=smoothstep(delay,delay+.246,uFir.x);
        float drift=uNoel.x*(1.-land);
        xy+=unit*drift*vec2(.32*sin(p*17.+uClock*.67),.23*cos(p*9.+uClock*.58));
        color=mix(color,mix(vec3(147,223,255),vec3(255,192,91),step(.84,s)),drift);
        alpha*=1.-drift*.44;
        float arc=land*(1.-land);
        float orbit=p*5.+land*4.7+order*3.6;
        xy=mix(xy,goal,land)+unit*(drift*vec2(.18*sin(4.*uFir.x+p*6.),.17*cos(p*5.+3.*uFir.x))
           +arc*vec2(.91*sin(orbit),.24*cos(orbit)+.71));
        float front=smoothstep(-.48,.48,z);
        float gain=scale*uTurn.z;
        vec3 tint=mix(vec3(11,69,62),vec3(103,202,162),f*f);
        float size=gain*(2.5+s*2.67);
        float sweep=1.-smoothstep(.0,.15,abs(order-1.18+1.36*uNoel.z));
        float cozy=smoothstep(.56,.97,cos(23.*dest.y+x*15.+sin(z*14.)))*uNoel.y;
        tint=mix(tint,vec3(255,185,94),.46*cozy+.55*sweep);
        float opacity=(82.+f*158.)*(.36+.80*front);
        if(f>.62&&s>.82){tint=vec3(209,235,224);size*=1.16;opacity*=1.29;}
        if(category==0.&&f>.96){tint=vec3(223,248,255);size*=1.34;opacity*=1.12;}
        if(category==0.){
          float cap=smoothstep(.86,.965,f);
          float frost=cap*smoothstep(-.1,.62,z+.21*order);
          tint*=.94+.14*smoothstep(-.55,.5,-x+z*.32);
          float edge=smoothstep(.28,.68,length(dest.xz)+order*.55);
          tint=mix(tint,vec3(191.,226.,245.),cap*(.54+.42*front));
          opacity*=1.11+.19*edge+.22*cap;
          size*=1.08+.12*cap;
          float litTip=front*smoothstep(.48,.96,f);
          tint=mix(tint,vec3(255,221,156),.21*litTip);
          tint=mix(tint,vec3(216.,242.,255.),.52*frost);
          size*=.91+.32*sweep+.10*frost;
          opacity*=.65+.36*litTip+.57*sweep;
        }
        if(category==2.){tint=vec3(186,121,69);opacity=63.+43.*f;size=gain*3.6;}
        if(category==1.){
          tint=vec3(255,171.+53.*f,66.+71.*f);
          size=gain*(6.5+5.7*twinkle+2.4*uMusic);opacity=(150.+90.*twinkle)*(1.+.29*sweep);
          if(f>.89)size=-gain*(22.+15.*twinkle);
          float sparkAt=order*.48+.32*length(dest.xz)+.07*s;
          float candle=smoothstep(sparkAt,sparkAt+.15,uNoel.y);
          opacity*=.26+.74*candle;
          size*=(.55+.56*candle)*(1.+.42*sweep+.38*uNoel.w);
        }
        float change=smoothstep(0.,.86,land+drift*.38);
        color=mix(color,tint,change);
        diam=mix(abs(diam),abs(size),change)*(change<.42?sign(diam):sign(size));
        alpha=mix(alpha,opacity,change)*(1.-1.64*arc);
      }else if(category<5.){
        bool gold=category==3.;
        float lead=uFir.y-f;
        float show=smoothstep(0.,.016,lead);
        float front=smoothstep(-.18,.28,z/max(.095,length(dest.xz)));
        float glow=1.-smoothstep(0.,.034,abs(lead));
        float wave=.5+.5*cos(f*33.-uClock*1.82);
        float moving=smoothstep(.72,1.,cos(f*19.-uClock*1.61+category*2.3));
        glow=max(glow,moving*(.64+.24*uMusic));
        color=gold?vec3(255,174.,76.):vec3(114,208,255);
        if(aInfo.w==1.)color=gold?vec3(255,209,119):vec3(151,226,255);
        color=mix(color,vec3(255),glow*.49);
        diam=scale*(gold?3.8:3.15)*(1.-.45*f)*(1.+glow*.94)*(.9+.24*z);
        alpha=show*(.043+.957*front)*(120.+42.*wave+63.*glow)*(gold?.94:.81);
        if(aInfo.w<.5){diam*=1.62;alpha*=.44;}
        if(gold && aInfo.w==1.)color=mix(color,vec3(255,227,160),.45);
        if(aInfo.w>1.5){diam=scale*(19.+24.*glow);alpha*=.16;}
        if(aInfo.w==1.&&s>.945){diam=-scale*(8.+25.*glow);alpha*=.91;}
        xy=goal;
      }else if(category>=11.){
        // 雪面对低处的实体光源作压缩镜像，散射限制在寄语上方。
        bool band=category>=12.;
        float reveal=band?smoothstep(0.,.026,uFir.y-f):smoothstep(.05,.92,uNoel.y);
        float warm=(aInfo.w==1.||aInfo.w==3.)?1.:0.;
        float veil=smoothstep(-.23,.44,z)*(1.-smoothstep(-.75,-.22,dest.y));
        float spread=.012+.032*s;
        xy=uFirCenter+unit*vec2(x*.99+spread*(s-.5),.932+.083*(.95+dest.y)+.017*sin(p)+.014*z);
        color=mix(vec3(147.,211.,248.),vec3(255.,192.,108.),warm);
        diam=scale*(5.+12.*s);
        alpha=reveal*veil*(band?34.:51.)*(.69+.31*twinkle);
      }else if(category>=8.){
        // 同一落点的柔光、玻璃球和反光随树同步转动
        float face=smoothstep(-.05,.12,z);
        float igniteAt=.49*f+.36*length(dest.xz)+.08*f;
        float lit=smoothstep(igniteAt,igniteAt+.18,uNoel.y);
        float bulb=scale*(.93-.28*f);
        bool ruby=category==8.;
        xy=goal;
        bool pearl=category==9.&&f>.4&&fract(dest.y*123.71)>.48;
        color=ruby?vec3(226,26,48):(pearl?vec3(172,206,222):vec3(255,177,60));
        diam=bulb*(ruby?23.:20.);
        alpha=lit*face*252.;
        if(category==10.){color=vec3(159,223,255);diam=-bulb*25.;alpha*=.63;}
        if(aInfo.w==0.){diam*=2.9;alpha*=(ruby?.12:.19)+.09*twinkle;}
        if(aInfo.w==2.){xy-=vec2(1.8,2.4)*bulb;diam=bulb*(pearl?8.:5.);color=pearl?vec3(225,247,255):vec3(255,246,189);alpha*=ruby?.55:(pearl?.66:1.);}
        if(aInfo.w==3.){xy.y-=bulb*5.;diam=bulb*5.;color=vec3(255,186,88);}
        if(aInfo.w==4.){diam=-bulb*29.;alpha*=smoothstep(.65,1.,twinkle)*(ruby?.31:.73);color=vec3(255,220,149);}
      }else if(category>=7.){
        float warm=step(.5,aInfo.w);
        xy=dest.xy*uSize;
        xy.x+=sin(.24*uClock+p)*18.;
        xy.y=mod(xy.y+uClock*(5.+7.*s),uSize.y);
        color=mix(vec3(188,226,255),vec3(255,198,111),warm);
        vec2 rel=(xy-uFirCenter)/unit;
        float spill=(1.-smoothstep(.32,1.13,length(rel-vec2(0.,.46))))*uNoel.y;
        color=mix(color,vec3(255,218,153),spill*.88);
        diam=scale*(2.4+s*4.6+warm*6.);
        alpha=smoothstep(.08,.95,uFir.z)*(.46+.54*twinkle)*(146.+warm*70.);
      }else{
        xy=uFirCenter+unit*vec2(dest.x,-dest.y);
        float shine=uFir.z,flash=smoothstep(.08,.58,shine)*(1.-smoothstep(.60,1.,shine));
        vec2 spoke=xy-uFirCenter+vec2(0.,unit*.872);
        float ignite=smoothstep(.0,.83,shine);
        xy+=spoke*(.15*flash+.12*uNoel.w-(1.-ignite));
        if(category<5.5&&s<.22){
          xy+=unit*(1.-ignite)*.26*vec2(cos(p*3.),sin(p*3.));
          shine=max(shine,.55*smoothstep(0.,.45,uFir.z));
        }
        color=mix(vec3(255,184,77),vec3(255,248,208),1.-f);
        float cut=step(0.,sin(p*8.+f*6.));
        color=mix(color,vec3(255.,251.,225.),cut*.48);
        diam=scale*(4.45-2.95*f);
        alpha=(shine+.48*flash)*(222.-65.*f);
        if(category>5.5){
          diam=scale*(aInfo.w==0.?147.:aInfo.w==1.?60.:-93.)*(1.+.64*flash+.034*sin(uClock*2.));
          color=vec3(255,186,73);alpha=(shine+.72*flash+.45*uNoel.w)*(aInfo.w==0.?48.:aInfo.w==1.?99.:225.);
        }
      }
    }
    gl_Position=vec4(xy*uScale+vec2(-1.,1.),0.,1.);
    gl_PointSize=max(1.,abs(diam)*uDpr);
    vCell=step(diam,0.)*.5;
    float opacity=alpha/255.*(.83+.17*sin(uClock*(1.1+fract(p))+p));
    opacity=min(1.,opacity*(1.+uMusic*(uFir.x>=0.?.17:.055)));
    vColor=vec4(color/255.*opacity,opacity);
  }`;
const fs = `
  precision mediump float;
  varying lowp vec4 vColor;
  varying mediump float vCell;
  uniform sampler2D uAtlas;
  void main(){
    gl_FragColor=vColor*texture2D(uAtlas,vec2(vCell+.5*gl_PointCoord.x,gl_PointCoord.y)).a;
  }`;

export { vs, fs };
