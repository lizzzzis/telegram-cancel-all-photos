#import <MetalPerformanceShaders/MetalPerformanceShaders.h>
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <AVFoundation/AVFoundation.h>
#import <ImageIO/ImageIO.h>
#import <CoreVideo/CoreVideo.h>
#import <simd/simd.h>
#include <vector>
#include <map>
#include <string>
#include <cmath>
#include <algorithm>
#include <cstdio>
using std::string;
using std::vector;

// Offline composition of the iOS interface with the Chat Restore day or night stage.
// Frame numbers are always measured at 60 fps. No wall-clock animation.
using F=simd_float4;
int W=1920;
CGColorSpaceRef space;
id<MTLDevice> gpu;
id<MTLCommandQueue> queue;
id<MTLComputePipelineState>compose,finish,spotlight;
id<MTLTexture>paper,frame,mask,ui,base,blur,output,underlay,action;
NSString *frames;
int lastFrame=-1;
constexpr int timeline[]={
#include "Frames.h"
};
struct Hit {float when,x,y,scale,lead,release,hold,dx,dy;};
constexpr Hit taps[]={
#include "Contacts.h"
};
static_assert(std::size(timeline)==900);
struct Lens {F eye,contact,meta,reflection;};
float sat(float v){return std::clamp(v,0.f,1.f);}
float mix(float a,float b,float f){return a+(b-a)*f;}
float ease(float f){f=sat(f);return f*f*(3-2*f);}
float soft(float f){f=sat(f);return f*f*f*(10+f*(-15+6*f));}
float sm(float t,float a,float b){return ease((t-a)/(b-a));}
float ramp(float t,float a,float b){return soft((t-a)/(b-a));}
// Reference timing in 60 fps frames relative to the instant of compression.
// Radii in interface points. The hollow centre always shows the original pixels.
struct RingFrame{float at,outer,inner,opacity;};
static constexpr RingFrame flow[]={
 {-34,29.3,17.4,0},{-31,29.7,17.6,.24},{-26,30.7,18.3,.66},
 {-24,34.4,20.0,.84},{-23,40.0,23.3,.93},{-22,45.3,26.0,1},
 {-20,48.5,27.0,1},{-16,50.7,28.6,1},{-13,51.1,28.9,1},
 {-9,50.7,28.6,1},{-6,49.0,27.6,1},{-4,46.6,26.0,1},
 {-3,44.4,24.5,1},{-2,41.4,22.7,1},{-1,37.5,20.7,1},
 {0,35.6,19.5,1},{1,35.9,22.0,1},{2,36.8,25.9,1},
 {4,40.0,33.1,.98},{6,45.4,41.5,.95},{8,49.8,47.9,.87},
 {10,53.0,52.1,.72},{12,55.8,55.25,.47},{16,59,58.8,0}
};
RingFrame ringPose(float frame){
 size_t i=1;
 while(i+1<std::size(flow)&&frame>flow[i].at)++i;
 auto l=flow[i-1],r=flow[i];
 const float w=sat((frame-l.at)/(r.at-l.at));
 return {frame,mix(l.outer,r.outer,w),mix(l.inner,r.inner,w),mix(l.opacity,r.opacity,w)};
}

Lens lensAt(float f) {
 // Hold the lower screen, ease back as the gallery grows, then restore
 // the original composition for the two cancellations and the seamless cut.
 const float wide=ramp(f,146,205)-ramp(f,315,420);
 const float album=ramp(f,315,420)-ramp(f,453,541);
 const float size=667+wide*336+album*57;
 const float y=606-169*wide-22*album;
 Lens lens={F{201,y,size,float(W)},F{},F{},F{}};
 for(auto h:taps){
  float age=f-h.when;
  if(age< -h.lead||age>=h.hold+h.release)continue;
  const float drag=h.hold>0?ramp(age,0,h.hold):0;
  auto key=ringPose(age<0?age*34/h.lead:age<h.hold?0:(age-h.hold)*16/h.release);
  float x=h.x+h.dx*drag;
  float yy=h.y+h.dy*drag;
  float k=h.scale;
  if(h.hold>0&&age>0&&age<h.hold)k*=1-.045*sin(3.14159265*drag);
  lens.contact=F{.5f+(x-201)/size,.5f+(yy-y)/size,key.outer*k/size,key.inner*k/size};
  lens.meta=F{key.opacity,7.6f*k/size,0,0};
  break;
 }
 return lens;
}
NSURL *url(NSString *s){return [NSURL fileURLWithPath:s];}
void must(bool ok, NSString* error){if(!ok){NSLog(@"ERROR %@",error);exit(2);}}

id<MTLTexture> texture(int w,int h,MTLPixelFormat fmt,MTLTextureUsage usage,bool mip=false,bool shared=false){
 auto desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:w height:h mipmapped:mip];
 desc.storageMode=shared?MTLStorageModeShared:MTLStorageModePrivate;desc.usage=usage;
 auto im=[gpu newTextureWithDescriptor:desc];must(im!=nil,@"Texture allocation");return im;
}
void loadImage(NSString *file,id<MTLTexture> __strong &dest,id<MTLCommandBuffer> cb){
 CGImageSourceRef src=CGImageSourceCreateWithURL((__bridge CFURLRef)url(file),nullptr);
 must(src!=nil,file);
 CGImageRef img=CGImageSourceCreateImageAtIndex(src,0,nullptr);
 must(img!=nil,file);
 int w=(int)CGImageGetWidth(img),h=(int)CGImageGetHeight(img);
 if(dest==nil)dest=texture(w,h,MTLPixelFormatRGBA8Unorm,MTLTextureUsageShaderRead,true,true);
 must(w==dest.width&&h==dest.height,file);
 static vector<unsigned char> data;data.resize(w*h*4);
 auto ctx=CGBitmapContextCreate(data.data(),w,h,8,w*4,space,(unsigned)kCGImageAlphaPremultipliedLast|(unsigned)kCGBitmapByteOrder32Big);
 CGContextSetBlendMode(ctx,kCGBlendModeCopy);
 CGContextDrawImage(ctx,CGRectMake(0,0,w,h),img);
 [dest replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:data.data() bytesPerRow:w*4];
 CGImageRelease(img);CFRelease(src);CGContextRelease(ctx);
 auto blit=[cb blitCommandEncoder];[blit generateMipmapsForTexture:dest];[blit endEncoding];
}
bool lightMode=false;
void setup(){
 NSString *theme=NSProcessInfo.processInfo.environment[@"CANCEL_THEME"] ?: @"dark";
 lightMode=[theme isEqualToString:@"light"];
 must(lightMode || [theme isEqualToString:@"dark"],@"Expected dark or light");
 gpu=MTLCreateSystemDefaultDevice();must(gpu!=nil,@"Metal");
 queue=[gpu newCommandQueue];space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 NSError *err=nil;NSString *src=[NSString stringWithContentsOfFile:@"Stage.metal" encoding:NSUTF8StringEncoding error:&err];must(src!=nil,err.localizedDescription);
 id<MTLLibrary> lib=[gpu newLibraryWithSource:src options:nil error:&err];must(lib!=nil,err.localizedDescription);
 compose=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"compose"] error:&err];must(compose!=nil,err.localizedDescription);
 finish=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"finish"] error:&err];must(finish!=nil,err.localizedDescription);
 spotlight=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"spotlight"] error:&err];must(spotlight!=nil,err.localizedDescription);
 base=texture(W,W,MTLPixelFormatBGRA8Unorm,MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite,false,true);
 blur=texture(W,W,MTLPixelFormatBGRA8Unorm,MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite);
 output=texture(W,W,MTLPixelFormatBGRA8Unorm,MTLTextureUsageShaderWrite,false,true);
 auto cb=[queue commandBuffer];
 loadImage(lightMode ? @"Plates/Day.png" : @"Plates/Night.png",paper,cb);loadImage(lightMode ? @"Plates/Silver.png" : @"Plates/Graphite.png",frame,cb);loadImage(@"Plates/Mask.png",mask,cb);
 loadImage([frames stringByAppendingPathComponent:@"Underlay.png"],underlay,cb);
 loadImage([frames stringByAppendingPathComponent:@"Action.png"],action,cb);
 [cb commit];[cb waitUntilCompleted];
}
void render(double tm,void* dest,size_t pitch){
 const int f=std::clamp(int(round(tm*60)),0,int(std::size(timeline))-1);
 auto cb=[queue commandBuffer];const int n=timeline[f];
 if(n!=lastFrame){loadImage([frames stringByAppendingPathComponent:[NSString stringWithFormat:@"%d.png",n]],ui,cb);lastFrame=n;}
 auto lens=lensAt(f);
 // The menu is at rest by 639. Use a fast take-off with a longer
 // deceleration, then seat the row 11 frames before contact starts.
 const float u=sat((f-652)/20.f);
 const float takeOff=u*u*(6.f+u*(-8.f+3.f*u));
 const float seat=sm(f,703,721);
 const float lift=takeOff*(1.f-seat);
 const bool lifted=lift>.00001f;
 if(lifted){
  auto hit=taps[std::size(taps)-1];
  lens.contact=F{hit.x,hit.y,action.width/16.f-5.f,action.height/16.f-3.f};
  // Delay the background slightly so the row leads the camera.
  // A single sweep in row coordinates. No second highlight on the way back.
  const float sweep=sat((f-657.f)/19.f);
  lens.reflection=F{mix(-158.f,158.f,sweep),sm(f,657,660)*(1-sm(f,673,676)),0.f,0.f};
  const float retreat=ramp(f,652,678)*(1.f-seat);
  lens.eye.z+=38.f*retreat;
  lens.eye.y-=7.f*retreat;
  const float spring=sm(f,659,670)-sm(f,670,683);
  const float drift=sm(f,681,704)*(1.f-seat);
  lens.meta=F{.118f*spring+.054f*drift,6.6f*lift/lens.eye.z,lift,lightMode?1.f:0.f};
 }

 auto a=[cb computeCommandEncoder];[a setComputePipelineState:compose];
 [a setTexture:paper atIndex:0];[a setTexture:frame atIndex:1];[a setTexture:mask atIndex:2];[a setTexture:ui atIndex:3];[a setTexture:base atIndex:4];[a setTexture:underlay atIndex:5];
 [a setBytes:&lens length:sizeof(lens) atIndex:0];
 [a dispatchThreads:MTLSizeMake(W,W,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];[a endEncoding];
 id<MTLTexture> ready=base;
 if(lifted||lens.meta.x>.0001){
  auto g=[[MPSImageGaussianBlur alloc] initWithDevice:gpu sigma:std::max(.2f,W*lens.meta.y)];g.edgeMode=MPSImageEdgeModeClamp;
  [g encodeToCommandBuffer:cb sourceTexture:base destinationTexture:blur];
  auto b=[cb computeCommandEncoder];[b setComputePipelineState:(lifted?spotlight:finish)];[b setTexture:base atIndex:0];[b setTexture:blur atIndex:1];if(lifted){[b setTexture:action atIndex:2];[b setTexture:ui atIndex:4];}[b setTexture:output atIndex:(lifted?3:2)];
  [b setBytes:&lens length:sizeof(lens) atIndex:0];
  [b dispatchThreads:MTLSizeMake(W,W,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];[b endEncoding];ready=output;
 }
 [cb commit];[cb waitUntilCompleted];must(cb.status==MTLCommandBufferStatusCompleted,cb.error.localizedDescription);
 [ready getBytes:dest bytesPerRow:pitch fromRegion:MTLRegionMake2D(0,0,W,W) mipmapLevel:0];
}
void still(NSString* path,double sec){
 size_t row=W*4;vector<unsigned char> data(row*W);
 render(sec,data.data(),row);
 auto ctx=CGBitmapContextCreate(data.data(),W,W,8,row,space,(unsigned)kCGBitmapByteOrder32Little|(unsigned)kCGImageAlphaPremultipliedFirst);
 auto img=CGBitmapContextCreateImage(ctx);
 auto dst=CGImageDestinationCreateWithURL((__bridge CFURLRef)url(path),CFSTR("public.png"),1,nullptr);
 CGImageDestinationAddImage(dst,img,nullptr);must(CGImageDestinationFinalize(dst),@"writing proof");
 CFRelease(dst);CGImageRelease(img);CGContextRelease(ctx);
}

int main(int argc,char **argv){@autoreleasepool{
 must(argc>=5,@"Stage FRAMES SIZE check seconds... or Stage FRAMES SIZE OUTPUT FPS");
 frames=[NSString stringWithUTF8String:argv[1]];W=atoi(argv[2]);setup();
 if(string(argv[3])=="check"){
   for(int i=4;i<argc;i++){@autoreleasepool{still([NSString stringWithFormat:@"check/%@shot%s.png",lightMode?@"light-":@"",argv[i]],atof(argv[i]));}}
   return 0;
 }
 int fps=atoi(argv[4]),count=int(std::size(timeline))*fps/60;
 NSURL *path=url([NSString stringWithUTF8String:argv[3]]);
 must(![NSFileManager.defaultManager fileExistsAtPath:path.path],@"Output already exists");
 NSError *err=nil;auto writer=[[AVAssetWriter alloc]initWithURL:path fileType:AVFileTypeMPEG4 error:&err];must(writer!=nil,err.localizedDescription);
 auto settings=@{AVVideoCodecKey:AVVideoCodecTypeH264,AVVideoWidthKey:@(W),AVVideoHeightKey:@(W),
 AVVideoColorPropertiesKey:@{AVVideoColorPrimariesKey:AVVideoColorPrimaries_ITU_R_709_2,AVVideoTransferFunctionKey:AVVideoTransferFunction_ITU_R_709_2,AVVideoYCbCrMatrixKey:AVVideoYCbCrMatrix_ITU_R_709_2},
 AVVideoCompressionPropertiesKey:@{AVVideoQualityKey:@(.83),AVVideoProfileLevelKey:AVVideoProfileLevelH264HighAutoLevel,AVVideoMaxKeyFrameIntervalKey:@(fps),AVVideoExpectedSourceFrameRateKey:@(fps),AVVideoAllowFrameReorderingKey:@NO}};
 AVAssetWriterInput *track=[AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:settings];
 track.expectsMediaDataInRealTime=NO;
 auto ad=[AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:track sourcePixelBufferAttributes:@{(id)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32BGRA),(id)kCVPixelBufferWidthKey:@(W),(id)kCVPixelBufferHeightKey:@(W),(id)kCVPixelBufferIOSurfacePropertiesKey:@{}}];
 writer.shouldOptimizeForNetworkUse=YES;[writer addInput:track];must([writer startWriting],writer.error.localizedDescription);[writer startSessionAtSourceTime:kCMTimeZero];
 double start=CFAbsoluteTimeGetCurrent();
 for(int i=0;i<count;i++){@autoreleasepool{
   while(!track.readyForMoreMediaData){must(writer.status!=AVAssetWriterStatusFailed,writer.error.localizedDescription);[NSThread sleepForTimeInterval:.003];}
   CVPixelBufferRef pix;must(CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault,ad.pixelBufferPool,&pix)==0,@"CVPixelBuffer");
   CVPixelBufferLockBaseAddress(pix,0);
   render(i/double(fps),CVPixelBufferGetBaseAddress(pix),CVPixelBufferGetBytesPerRow(pix));CVPixelBufferUnlockBaseAddress(pix,0);
   must([ad appendPixelBuffer:pix withPresentationTime:CMTimeMake(i,fps)],writer.error.localizedDescription);CVPixelBufferRelease(pix);
   if(i%fps==0){printf("sec %d/%d · %.1fs\n",i/fps,count/fps,CFAbsoluteTimeGetCurrent()-start);fflush(stdout);}
 }}
 [writer endSessionAtSourceTime:CMTimeMake(count,fps)];[track markAsFinished];
 dispatch_semaphore_t sem=dispatch_semaphore_create(0);
 [writer finishWritingWithCompletionHandler:^{dispatch_semaphore_signal(sem);}];dispatch_semaphore_wait(sem,DISPATCH_TIME_FOREVER);
 must(writer.status==AVAssetWriterStatusCompleted,writer.error.localizedDescription);
 NSLog(@"wrote %@, %.2fs",path,CFAbsoluteTimeGetCurrent()-start);
}return 0;}
