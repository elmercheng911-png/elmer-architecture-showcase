// Only the optional final scanout uses WebGPU. Scene, TAA and film are WebGL2.
// The WebGL backbuffer carries headroom with a power transfer at 3.5x white.
export async function makePresenter(source,out){
 if(!matchMedia('(dynamic-range: high)').matches||!navigator.gpu)return null;
 try{
  const adapter=await navigator.gpu.requestAdapter();
  const device=await adapter.requestDevice();
  const ctx=out.getContext('webgpu'),format='rgba16float';
  ctx.configure({device,format,toneMapping:{mode:'extended'},alphaMode:'opaque'});
  if(ctx.getConfiguration?.()?.toneMapping?.mode!=='extended')return null;
  const code=`
   @group(0) @binding(0) var hdr:texture_2d<f32>;
   @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
    var p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
    return vec4f(p[i],0,1);
   }
   @fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f{
    return vec4f(pow(textureLoad(hdr,vec2i(p.xy),0).rgb,vec3f(2.2))*3.5,1.);
   }`;
  const module=device.createShaderModule({code});
  const pipe=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format}]}});
  let copy,group;
  return ()=>{
   if(!copy||source.width!==out.width||source.height!==out.height){
    copy?.destroy();out.width=source.width;out.height=source.height;
    copy=device.createTexture({size:[out.width,out.height],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    group=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:copy.createView()}]});
   }
   device.queue.copyExternalImageToTexture({source},{texture:copy},[out.width,out.height]);
   const cmd=device.createCommandEncoder(),p=cmd.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]});
   p.setPipeline(pipe);p.setBindGroup(0,group);p.draw(3);p.end();device.queue.submit([cmd.finish()]);
  }
 }catch(e){console.warn('Extended display unavailable',e);return null}
}
