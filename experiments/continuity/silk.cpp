// CPU orthographic study renderer. Unit-scale camera, positive z toward viewer.
// Colours are deliberately mixed in display space. This is a print/film look,
// not a physically calibrated radiance or optics simulation.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace {
using std::max;
using std::min;
struct V {
    float x,y,z;
    V operator*(float b) const {return {x*b,y*b,z*b};}
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V unit(V a){return a*(1.f/std::sqrt(dot(a,a)+1e-15f));}
float sat(float t){return min(1.f,max(0.f,t));}
float ease(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
V mix(V a,V b,float t){return a+(b-a)*sat(t);}
struct Node { V p,n; float u,v,t,occlusion,fade; };
struct Tri {int a,b,c;};
static_assert(sizeof(Node)==11*sizeof(float) && sizeof(Tri)==3*sizeof(int32_t));
struct Palette {V ink,deep,cool,dew,pear,lit;};
const Palette inks[]={
    {{.018,.088,.144},{.025,.247,.392},{.045,.594,.707},{.32,.862,.749},{.85,.962,.82},{1,.988,.944}},
    {{.032,.051,.158},{.094,.196,.477},{.19,.473,.923},{.48,.796,.935},{.862,.974,.94},{1,.99,.958}},
    {{.054,.076,.118},{.123,.255,.296},{.245,.534,.5},{.557,.77,.638},{.966,.862,.635},{1,.98,.892}},
    {{.047,.058,.152},{.127,.211,.464},{.256,.412,.696},{.528,.733,.89},{.956,.717,.553},{1,.953,.832}},
    {{.028,.065,.115},{.025,.235,.298},{.018,.549,.533},{.316,.774,.695},{.784,.918,.753},{1,.986,.872}},
    {{.018,.067,.131},{.031,.194,.37},{.079,.514,.656},{.396,.826,.771},{.895,.958,.829},{1,.988,.931}},
    {{.035,.057,.129},{.106,.19,.375},{.207,.45,.662},{.445,.773,.822},{.96,.902,.751},{1,.978,.871}},
    {{.015,.058,.105},{.026,.178,.227},{.033,.395,.415},{.289,.69,.667},{.83,.953,.81},{.99,.928,.766}}
};
V ramp(Palette p,float s){
    if(s<.2f) return mix(p.ink,p.deep,s*5);
    if(s<.49f) return mix(p.deep,p.cool,(s-.2f)/.29f);
    if(s<.72f) return mix(p.cool,p.dew,(s-.49f)/.23f);
    if(s<.90f) return mix(p.dew,p.pear,(s-.72f)/.18f);
    return mix(p.pear,p.lit,(s-.9f)*10);
}
struct P {
    V p; float u,v; V col; float alpha,edge,fade;
};
struct Layer {float z,alpha; V c;};
struct Pixel {
    // Store nearest surfaces per sample. Back faces matter on translucent folds.
    static const int cap=7;
    Layer list[cap];
    int count;
    void add(float z,float a,V c){
        if(a<.001f) return;
        int k=0;
        while(k<count && list[k].z>z) k++;
        if(k==cap) return;
        count=min(cap,count+1);
        for(int j=count-1;j>k;j--) list[j]=list[j-1];
        list[k]={z,a,c};
    }
};
float line(float x,float dx,float radius){
    const float d=std::abs(x-std::round(x));
    const float k=max(.0001f,dx);
    float v=sat((radius-d)/k+.5f)-sat((-radius-d)/k+.5f);
    return v+(2*radius-v)*ease(.45f,1.05f,k);
}
float gauss(float x){return std::exp(-x*x);}
float shine(V n,V h,float power){return std::pow(max(.0f,dot(n,h)),power);}
uint8_t out(float a){return uint8_t(sat(a)*255+.5f);}
}

extern "C" void draw(int W,int H,int size,const Node* input,int nt,const Tri* triangles,
    const int* flags,const float* dials,int palette,int dark,int illumination,float opacity, float phase,
    float grain,unsigned char* pixels) {
    Palette pal=inks[palette];
    const V white={1,1,1};
    V light=unit(illumination==1?V{.94f,.1f,.27f}:illumination==2?V{-.28f,.89f,-.25f}:V{-.68f,.77f,.84f});
    V half=unit(light+V{0,0,1}), rim=unit(V{.94f,.29f,.4f});
    std::vector<P> proj(size);
    for(int i=0;i<size;i++){
        const Node& x=input[i];
        V n=x.n*(x.n.z<0?-1.f:1.f);
        float edge=sat(1-n.z);
        float gl=shine(n,half,19)*.29f+shine(n,half,145)*.60f+
                 shine(n,rim,42)*.32f;
        float level=.445f+.222f*dot(light,n)+.237f*(x.t-.45f)
                  +.076f*x.p.z+.071f*(.5f-x.p.y)-.205f*x.occlusion;
        level+=.088f*n.y-.123f*edge;
        if(illumination==2) level+=.17f*edge;
        V col=ramp(pal,level);
        // Long strip reflections and a narrow grazing highlight.
        float glint=.67f*gauss((n.x+.47f*n.y+.11f)/.083f)*(.45f+.55f*n.y)
                   +.48f*gauss((n.y-.39f*n.x+.60f)/.049f);
        float sheen=gl+glint+.11f*n.z*n.z+.62f*ease(.84f,1,edge);
        if(dark) sheen+=.14f*edge;
        col=mix(col,pal.lit,sheen*(1-.57f*x.occlusion));
        if(palette>=5){
            // Diffuse pearly face, broad strip-light along the fold.
            V pearl=mix({.62f,.79f,.99f},{1.f,.91f,.67f},.5f+.5f*n.x);
            float lobe=gauss((n.x+.38f*n.y+.34f)/.245f);
            col=mix(col,pearl,lobe*.39f*(1-.38f*x.occlusion));
            col=mix(col,pal.lit,(.31f+.16f*dark)*gauss((n.y-.51f*n.x-.36f)/.15f));
            col=mix(col,pal.ink,.25f*ease(.32f,.87f,edge)*(1-.52f*dark));
            col=mix(col,pal.dew,.24f*dark);
        }
        col=mix(col,white,.045f*(1-x.occlusion));
        col=mix(col,pal.ink,.24f*x.occlusion);
        proj[i]={{x.p.x*W,x.p.y*H,x.p.z},x.u,x.v,col,opacity,edge,x.fade};
    }
    // Disjoint horizontal strips bound memory, also for 4K output.
    const int step=max(8,260000/W);
    std::vector<Pixel> band(W*step);
    std::vector<std::vector<int>> groups((H+step-1)/step);
    for(int k=0;k<nt;k++){
        const auto &t=triangles[k];
        float u=proj[t.a].p.y,v=proj[t.b].p.y,w=proj[t.c].p.y;
        int first=max(0,int(min(u,min(v,w)))/step);
        int last=min(int(groups.size())-1,int(max(u,max(v,w)))/step);
        for(int r=first;r<=last;r++)groups[r].push_back(k);
    }
    for(int by=0;by<H;by+=step){
        const int end=min(by+step,H);
        for(auto &px:band) px.count=0;
        for(int k:groups[by/step]){
            const auto &t=triangles[k];
            const P &a=proj[t.a], &b=proj[t.b], &c=proj[t.c];
            V e=b.p-a.p,g=c.p-a.p;
            float det=e.x*g.y-e.y*g.x;
            if(std::abs(det)<1e-8f)continue;
            int x0=max(0,int(min(a.p.x,min(b.p.x,c.p.x))));
            int x1=min(W-1,int(max(a.p.x,max(b.p.x,c.p.x))));
            int y0=max(by,int(min(a.p.y,min(b.p.y,c.p.y))));
            int y1=min(end-1,int(max(a.p.y,max(b.p.y,c.p.y))));
            if(x0>x1 || y0>y1) continue;
            float qx=g.y/det,qy=-g.x/det,rx=-e.y/det,ry=e.x/det;
            float uv=b.v-a.v,vv=c.v-a.v,uu=b.u-a.u,vu=c.u-a.u;
            float dv=std::hypot(qx*uv+rx*vv,qy*uv+ry*vv);
            float du=std::hypot(qx*uu+rx*vu,qy*uu+ry*vu);
            const int m=flags[k];
            const float freq=dials[k];
            for(int iy=y0;iy<=y1;iy++) for(int ix=x0;ix<=x1;ix++){
                float x=ix+.5f-a.p.x,y=iy+.5f-a.p.y;
                float q=x*qx+y*qy,r=x*rx+y*ry,p=1-q-r;
                if(p<0||q<0||r<0)continue;
                float z=a.p.z+q*e.z+r*g.z;
                float u=a.u+q*uu+r*vu, v=a.v+q*uv+r*vv;
                float edge=p*a.edge+q*b.edge+r*c.edge;
                V col=a.col*p+b.col*q+c.col*r;
                float alpha=.83f+.165f*edge;
                float lip=ease(.009f+dv,0,min(v,1-v));
                float f=freq*v;
                if(m==1){ // filament
                    float h=line(f,dv*freq,.114f), s=line(f-.175f,dv*freq,.085f);
                    alpha=.09f+.84f*h+.49f*s+.45f*ease(.35f,.95f,edge);
                    col=mix(col,pal.ink,.51f*h);
                    col=mix(col,pal.lit,.76f*s);
                }else if(m==2){ // membrane
                    alpha=.28f+.49f*edge+.15f*lip;
                    col=mix(col,pal.ink,.13f*edge);
                    col=mix(col,pal.lit,.18f*line(f,dv*freq,.065f));
                }else if(m==3){ // wire
                    float h=max(line(v*freq,dv*freq,.041f),line(2*u*freq,du*2*freq,.042f));
                    col=mix(col,pal.ink,dark?.01f:.44f);
                    alpha=.04f+.955f*h;
                }else if(m==4){ // uninterrupted ceramic
                    alpha=1; lip=0;
                }else if(m==5){ // openwork
                    float h=line(f,dv*freq,.184f);
                    alpha=.02f+.97f*h;
                    col=mix(col,pal.lit,.64f*line(f-.108f,dv*freq,.072f));
                    col=mix(col,pal.ink,.49f*line(f+.121f,dv*freq,.065f));
                }else if(m==6){ // separate dots along the same parametric surface
                    float phase=ease(.39f,.86f,v);
                    float h=line(f,dv*freq,.126f),s=line(u*freq*2,du*freq*2,.126f);
                    alpha=phase*.82f;
                    alpha+=h*(.98f*s+.75f*ease(.27f,.59f,v));
                    col=mix(col,pal.ink,h*.57f);
                }else if(m==8 || m==9 || m==10){
                    const float k=dv*freq;
                    float thread=line(f,k,.055f);
                    float glint=line(f-.16f,k,.075f);
                    float edgeDist=min(v,1-v);
                    float stripe=gauss((edgeDist-.024f)/.009f);
                    float lock=line(f*.1666667f,k/6,.02f);
                    float bright=glint*.4f+.52f*stripe;
                    float tint=thread*.33f+.21f*lock;
                    alpha=.71f+.18f*edge+.15f*stripe+.09f*thread;
                    if(m==9){
                        float g=ease(.14f,.97f,v);
                        alpha=.87f+.06f*edge-.64f*g+thread*.24f;
                        bright+=.2f*g;
                        tint+=.14f*g;
                    }
                    if(m==10){
                        // Local motif: continuous film -> strand -> point.
                        float beads=2*freq*u;
                        float b=2*freq*du;
                        float latitude=v+.133f*std::sin(6.2831853f*u-phase);
                        float onset=ease(.14f,.55f,latitude);
                        float body=ease(.42f,.8f,latitude);
                        float dy=(f-std::round(f))/.214f;
                        float dx=(beads-std::round(beads))/.214f;
                        float aa=max(.001f,(b+k)*2.35f);
                        float dots=ease(1+aa,max(0.f,1-aa),std::sqrt(dx*dx+dy*dy));
                        dots=dots+(.144f-dots)*ease(.55f,1.28f,b+k);
                        float warp=line(f,k,.18f);
                        float fibre=dots*(1-onset)+warp*onset;
                        alpha=.95f*fibre+.84f*body;
                        tint=.5f*fibre*(1-body)+.36f*thread;
                        bright=.42f*glint*onset+.22f*body;
                        lip*=body;
                    }
                    col=mix(col,pal.ink,tint*(dark?.64f:1.f));
                    col=mix(col,pal.lit,bright);
                    col=mix(col,pal.ink,.36f*gauss((edgeDist-.009f)/.005f));
                }else if(m==7){ // cast, no boundary in mesh UV
                    alpha=.91f;lip=0;
                }else{
                    // Fine etched lamellae and a single edge seam.
                    float h=line(f,dv*freq,.068f),s=line(f-.17f,dv*freq,.093f);
                    float seam=line(f*.1666667f,dv*freq/6,.019f);
                    alpha=.67f+.275f*edge+.10f*h;
                    col=mix(col,pal.ink,.26f*h+.17f*seam);
                    col=mix(col,pal.lit,.37f*s);
                }
                col=mix(col,dark?pal.dew:pal.deep,.66f*lip);
                col=mix(col,pal.lit,.64f*ease(.0026f+dv,0,min(v,1-v))*(m!=4 && m!=7 && m!=10));
                alpha=sat(max(alpha,.88f*lip)*a.alpha*(a.fade*p+b.fade*q+c.fade*r));
                band[(iy-by)*W+ix].add(z,alpha,col);
            }
        }
        for(int y=by;y<end;y++)for(int x=0;x<W;x++){
            Pixel &px=band[(y-by)*W+x];
            float fx=float(x)/W-.48f,fy=float(y)/H-.47f;
            float glow=std::exp(-6*(fx*fx+fy*fy));
            V bg=dark ? mix({.011,.04,.069},{.046,.136,.168},glow)
                      : mix({.986,.984,.969},{.901,.957,.949},glow*.7f);
            V col=bg;
            for(int i=px.count-1;i>=0;i--){
                auto &s=px.list[i];
                col=mix(col,s.c,s.alpha);
            }
            uint32_t h=uint32_t(y)*0xabcdef01u+uint32_t(x)*0x937eb763u;
            h=(h^(h>>16))*0x45d9f3b;h^=h>>16;
            float value=((h&65535)/65535.f-.5f)*grain;
            auto *p=pixels+(y*W+x)*3;
            p[0]=out(col.x+value); p[1]=out(col.y+value); p[2]=out(col.z+value);
        }
    }
}
