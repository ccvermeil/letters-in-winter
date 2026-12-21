export const portraitVertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(.5)+xy*vec2(.5,-.5);gl_Position=vec4(xy,0.,1.);}';
export const portraitFragment = `precision highp float;
varying vec2 uv;
uniform sampler2D videoTex,hairTex;
uniform vec2 p[15],px;
uniform float v[16],mode,found,seg,amount;
float lum(vec3 a){return dot(a,vec3(.299,.587,.114));}
float oval(vec2 q,vec2 r){return 1.-smoothstep(.57,1.,length(q/r));}
vec3 frame(vec2 q){return texture2D(videoTex,q).rgb;}
float hair(vec2 q){return texture2D(hairTex,q).r*seg;}
vec3 sum;float weight;
void tap(vec2 q,vec3 c){
 vec3 a=frame(q);float w=1.-smoothstep(.03,.16,length(a-c));sum+=w*a;weight+=w;
}
void main(){
 vec2 mid=(p[2]+p[3])*.5, span=max(vec2(.035),vec2(distance(p[0],p[1]),distance(p[2],p[3]))*.5);
 vec2 axis=(p[1]-p[0])/span.x*.5;
 mat2 rot=mat2(axis,vec2(-axis.y,axis.x));
 vec2 pos=((uv-mid)*rot)/span;
 vec2 l=(p[4]+p[5])*.5,r=(p[6]+p[7])*.5;
 vec2 a=((uv-l)*rot)/span,b=((uv-r)*rot)/span;
 float eyes=max(oval(a,vec2(.37,.22)),oval(b,vec2(.37,.22)));
 vec2 mouth=((uv-(p[8]+p[9])*.5)*rot)/span;
 float lips=oval(mouth,vec2(.44,.22));
 float cheek=oval(vec2(abs(pos.x)-.76,pos.y-.31),vec2(.39,.63));
 float h=hair(uv);
 vec2 q=uv+found*(rot*(span*vec2(pos.x*cheek*v[6]*.23,h*v[14]*.37*smoothstep(.77,1.36,-pos.y))));
 q-=found*v[7]*.52*((uv-l)*oval(a,vec2(.35,.24))+(uv-r)*oval(b,vec2(.35,.24)));
 vec3 c=frame(q);float y=lum(c);
 vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
 sum=c;weight=1.;
 tap(q-dx,c);tap(q+dx,c);tap(q-dy,c);tap(q+dy,c);
 tap(q+dx+dy,c);tap(q-dx-dy,c);tap(q+dx-dy,c);tap(q-dx+dy,c);
 vec3 mean=sum/weight;
 float edge=1.-smoothstep(.034,.165,length(frame(q+dx)-frame(q-dx))+length(frame(q+dy)-frame(q-dy)));
 float face=oval(pos,vec2(1.02,1.06))*found*(1.-h);
 float detail=max(eyes,lips);
 float skin=face*(1.-detail)*edge*smoothstep(.07,.28,y)*(1.-smoothstep(.84,1.,y));
 float under=max(oval(a-vec2(0.,.19),vec2(.32,.14)),oval(b-vec2(0.,.19),vec2(.32,.14)));
 vec3 col=mix(c,mean,v[0]*skin);
 vec3 wide=(frame(q+dx*3.)+frame(q-dx*3.)+frame(q+dy*3.)+frame(q-dy*3.))*.25;
 col+=clamp(wide-c,-.09,.09)*skin*v[2];
 col+=skin*(1.-y)*(.39*v[1]+under*.58*v[3]+oval(pos+vec2(.18,.21),vec2(1.,1.1))*.40*v[8]);
 col+=face*(v[4]*eyes*.32*y+v[5]*(c-wide)*(detail+.2));
 float H=hair(q);
 float rim=clamp(3.*H-hair(q-dy*2.)-hair(q-dx*2.)-hair(q+dx*2.),0.,1.);
 float border=4.*H*(1.-H)*seg;
 vec3 mane=mix(c,mean,v[9]*edge);
 mane+=(c-vec3(y))*v[10]+(y-.42)*v[10]*.29;
 mane+=vec3(v[12]*.28*(1.-smoothstep(.03,.41,y))+v[11]*.31*smoothstep(.12,.6,y)*(1.-y));
 col=mix(col,mane,H);
 col+=border*v[13]*(mean-c);
 col+=vec3(.52,.79,1.)*v[15]*rim*.72;
 vec3 tone=mode<1.5?vec3(.024,.032,.048):mode<2.5?vec3(.09,.038,-.025):vec3(-.03,.018,.083);
 vec3 tint=mode<1.5?vec3(-.022,-.016,-.009):mode<2.5?vec3(.075,.028,.005):vec3(.019,.054,.112);
 col+=amount*(face*tone*(1.-y)+H*tint*(.24+y)+vec3(.24,.39,.56)*rim*step(2.5,mode));
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}
`;
