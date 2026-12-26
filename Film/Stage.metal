#include <metal_stdlib>
using namespace metal;
struct Lens{float4 eye,contact,meta,reflection;};
constexpr sampler sm(coord::normalized,filter::linear,mip_filter::linear,address::clamp_to_edge);
kernel void compose(texture2d<float> bg [[texture(0)]],texture2d<float> hardware [[texture(1)]],texture2d<float> mask [[texture(2)]],texture2d<float> ui [[texture(3)]],texture2d<float,access::write> dst [[texture(4)]],texture2d<float> underlay [[texture(5)]],constant Lens& p [[buffer(0)]],uint2 k [[thread_position_in_grid]]){
 float2 uv=(float2(k)+.5)/p.eye.w;
 float2 pt=(uv-.5)*p.eye.z+p.eye.xy;
 float lod=max(0.,log2(p.eye.z*3./p.eye.w));
 float3 c=bg.sample(sm,uv,level(max(0.,log2(1920./p.eye.w)))).rgb;
 float2 frameUV=(pt+70.)/float2(542,1014);
 if(all(frameUV>=0.)&&all(frameUV<=1.)){
  float4 frame=hardware.sample(sm,frameUV,level(lod));
  c=frame.rgb+c*(1.-frame.a);
  float2 q=pt/float2(402,874);
  if(all(q>=0.)&&all(q<=1.)){
   float2 edge=min(pt,float2(402,874)-pt)*p.eye.w/p.eye.z;
   float coverage=mask.sample(sm,q,level(lod)).a*saturate(min(edge.x,edge.y)+.5);
   float3 pixel=ui.sample(sm,q,level(lod)).rgb;
   // Only lift the tapped row. Other labels keep their original subpixel positions.
   if(p.meta.z>0.){
    float2 offset=abs(pt-p.contact.xy);
    if(all(offset<p.contact.zw)){
     pixel=underlay.sample(sm,q,level(lod)).rgb;
    }
   }
   c=mix(c,pixel,coverage);
  }
 }
 dst.write(float4(c,1),k);
}
// Masked, translucent blue touch with a clear centre and a blurred rim.
kernel void finish(texture2d<float> base [[texture(0)]],texture2d<float> blur [[texture(1)]],texture2d<float,access::write> dst [[texture(2)]],constant Lens& p [[buffer(0)]],uint2 k [[thread_position_in_grid]]){
 float2 uv=(float2(k)+.5)/p.eye.w;
 float r=length(uv-p.contact.xy)*p.eye.w;
 float band=saturate(p.contact.z*p.eye.w-r+.5)-saturate(p.contact.w*p.eye.w-r+.5);
 float3 pixel=base.read(k).rgb;
 if(band>.0001){
   float3 glass=mix(blur.read(k).rgb,float3(.59,.757,1.),.56);
   pixel=mix(pixel,glass,band*p.meta.x*.91);
 }
 dst.write(float4(pixel,1),k);
}


// Separate focal plane for the existing Cancel All row. Coordinates are in
// logical screen points, independent of the export resolution and camera.
float capsuleSDF(float2 v,float2 h,float rad){
 float2 d=abs(v)-h+rad;
 return length(max(d,0.0))+min(max(d.x,d.y),0.0)-rad;
}
kernel void spotlight(texture2d<float> scene [[texture(0)]],
 texture2d<float> blurred [[texture(1)]],texture2d<float> label [[texture(2)]],
 texture2d<float,access::write> dst [[texture(3)]],texture2d<float> original [[texture(4)]],constant Lens& p [[buffer(0)]],
 uint2 k [[thread_position_in_grid]]){
 float2 uv=(float2(k)+.5)/p.eye.w;
 float2 pt=(uv-.5)*p.eye.z+p.eye.xy;
 float px=p.eye.z/p.eye.w;
 const float t=p.meta.z;
 const bool light=p.meta.w>.5;
 float3 defocus=blurred.read(k).rgb;
 float3 bg=mix(scene.read(k).rgb,defocus,smoothstep(0.,.26,t));
 bg=mix(bg,float3(.016,.023,.052),t*(light?.18:.21));
 float2 origin=p.contact.xy;
 float2 center=mix(origin,float2(201.,609.),t);
 float scale=1.+1.11*t+p.meta.x;
 center.y-=44.*p.meta.x;
 // A shallow change of angle through the move, level at both endpoints.
 float arc=sin(t*M_PI_F);
 center+=float2(11.,-8.)*arc;
 float2 delta=pt-center;
 // Slight bank on the curved path. Keep the text level during the hold.
 float angle=.035*arc;
 delta=float2(cos(angle)*delta.x-sin(angle)*delta.y,sin(angle)*delta.x+cos(angle)*delta.y);
 float2 local=delta / (scale + arc*dot(delta,float2(.00035,.00016)));
 float2 wh=float2(label.get_width(),label.get_height())/8.;
 float2 halfExtent=wh*.5+float2(0.,3.2*t);
 float radius=halfExtent.y;
 float d=capsuleSDF(local,halfExtent,radius)*scale;
 float area=1.-smoothstep(-.64*px,.64*px,d);
 float fall=3.+18.*t;
 float sd=capsuleSDF(local-float2(0.,(1.5+13.*t)/scale),halfExtent,radius)*scale;
 float shade=.29*exp(-max(0.,sd)*max(0.,sd)/(2.*fall*fall));
 float ambient=.13*exp(-max(0.,d)*max(0.,d)/((3.+6.*t)*(3.+6.*t)));
 bg*=1.-(shade+ambient)*smoothstep(0.,.68,t)*(light?.76:1.);
 if(area>.0){
  float y=saturate(local.y/(2.*halfExtent.y)+.5);
  float3 material=light?mix(float3(1.,1.,1.),float3(.965,.965,.98),y)
                       :mix(float3(.215,.225,.264),float3(.139,.15,.18),y);
  float3 glass=mix(material,defocus,light?.055:.085);
  float gloss=(1.-smoothstep(.0,.84*scale,-d))*(light?.67:.30)*(1.-.72*y);
  glass=mix(glass,float3(1.),gloss);
  float3 surface=mix(bg,glass,smoothstep(0.,.20,t));
  float2 q=local/wh+.5;
  float miplevel=max(0.,log2(px*8./scale));
  float4 ink=label.sample(sm,q,level(miplevel));
  float3 fg=surface*(1.-ink.a)+ink.rgb;
  // A narrow light source reflected by the glass. The wider lobe gives it
  // a soft edge and the rim catches more light than the flat centre.
  if(p.reflection.y>0.){
   float ray=local.x+.49*local.y+2.6*(2.*y-1.)*(2.*y-1.)-p.reflection.x;
   float halo=exp(-ray*ray/(2.*24.*24.));
   float spec=exp(-ray*ray/(2.*8.6*8.6));
   float edge=1.-smoothstep(0.,2.15*scale,-d);
   float intensity=p.reflection.y;
   float3 reflected=fg;
   if(light){
    // Leave room for a white reflection even on a near-white day button.
    reflected=mix(fg,float3(.67,.79,.96),.33*halo*(1.-ink.a));
    reflected=mix(reflected,float3(1.),spec*(.99-.71*ink.a));
   }else{
    float power=(.12*halo+.24*spec)*(.89+.11*(1.-y));
    reflected=mix(fg,float3(.935,.969,1.),power*(1.-.47*ink.a));
   }
   reflected=mix(reflected,float3(1.),edge*(.5*spec+.15*halo));
   fg=mix(fg,reflected,intensity);
  }
  bg=mix(bg,fg,area);
 }
 // Crossfade the first fraction of a point between the two render scales.
 if(t<.009 && all(abs(pt-origin)<p.contact.zw)){
  float3 still=original.sample(sm,pt/float2(402.,874.),level(max(0.,log2(px*3.)))).rgb;
  bg=mix(still,bg,smoothstep(0.,.009,t));
 }
 dst.write(float4(bg,1.),k);
}

