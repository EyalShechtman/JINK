import * as T from 'three'

// A five-tap full-screen pass per viewport. No depth prepass or mip pyramid.
export function effects(){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniforms={source:{value:target.texture},pixel:{value:new T.Vector2()},gain:{value:new T.Vector3()}}
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D source;
      uniform vec2 pixel;
      uniform vec3 gain;
      void main(){
        vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
        vec3 color=texture2D(source,v).rgb;
        vec3 around=.25*(texture2D(source,v+x).rgb+texture2D(source,v-x).rgb+
          texture2D(source,v+y).rgb+texture2D(source,v-y).rgb);
        float edge=smoothstep(.07,.42,length(color-around));
        color+=max(around-.66,vec3(0.))*gain.x;
        color*=1.-edge*gain.y;
        color*=1.-gain.z*smoothstep(.15,.72,length(v-.5));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material),rect=new T.Vector4()
  return {set(bloom:number,outline:number,vignette:number){uniforms.gain.value.set(bloom,outline,vignette)},
    draw(gl:T.WebGLRenderer,scene:T.Scene,view:T.Camera){
      gl.getViewport(rect)
      target.setSize(rect.z,rect.w)
      uniforms.pixel.value.set(2/rect.z,2/rect.w)
      gl.setRenderTarget(target)
      gl.render(scene,view)
      gl.setRenderTarget(null)
      gl.render(quad,camera)
    },
    dispose(){target.dispose();quad.geometry.dispose();material.dispose()}}
}
