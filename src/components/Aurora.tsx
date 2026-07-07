import { useEffect, useRef } from 'react';

export function Aurora({ opacity = 0.4 }: { opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const gl = cv.getContext('webgl');
    if (!gl) return;

    const resize = () => {
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
      gl.viewport(0, 0, cv.width, cv.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const vs = `attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
    const fs = `precision mediump float;
uniform float t;uniform vec2 r;
vec3 B=vec3(0.204,0.514,0.980);
vec3 Y=vec3(1.0,0.945,0.349);
vec3 D=vec3(0.031,0.031,0.047);
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);
}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.1;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;
  float iy=1.0-uv.y;
  float tm=t*.13;
  float n1=fbm(vec2(uv.x*2.2+tm*.35,iy*1.1+tm*.18));
  float n2=fbm(vec2(uv.x*1.6-tm*.28,iy*1.8+tm*.12+4.));
  float n3=fbm(vec2(uv.x*2.8+tm*.2+6.,iy*.6-tm*.15));
  float fade=smoothstep(1.,.0,iy*1.4);
  float a1=smoothstep(.30,.68,n1)*(1.-fade);
  float a2=smoothstep(.38,.72,n2)*(1.-fade)*.6;
  float a3=smoothstep(.35,.62,n3)*(1.-fade)*.35;
  vec3 col=D;
  col+=B*a1*.32;
  col+=mix(B,Y,.28)*a2*.18;
  col+=Y*a3*.09;
  gl_FragColor=vec4(col,1.0);
}`;

    function mk(type: number, src: string) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src); gl!.compileShader(s); return s;
    }
    const pr = gl.createProgram()!;
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const al = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(al);
    gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
    const ut = gl.getUniformLocation(pr, 't');
    const ur = gl.getUniformLocation(pr, 'r');
    const t0 = Date.now();
    let raf: number;
    const draw = () => {
      resize();
      gl!.uniform1f(ut, (Date.now() - t0) / 1000);
      gl!.uniform2f(ur, cv!.width, cv!.height);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { window.removeEventListener('resize', resize); cancelAnimationFrame(raf); };
  }, []);

  return (
    <canvas
      ref={ref}
      className="fixed top-0 left-0 w-full h-full pointer-events-none"
      style={{ zIndex: 0, opacity }}
      aria-hidden="true"
    />
  );
}
