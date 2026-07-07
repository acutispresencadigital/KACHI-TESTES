/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';

export const ShaderBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl');
    if (!gl) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = Math.max(window.innerHeight, document.body.scrollHeight);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    window.addEventListener('resize', resize);
    resize();

    const vsSource = `
      attribute vec2 p;
      void main() {
        gl_Position = vec4(p, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision mediump float;
      uniform float t;
      uniform vec2 r;
      
      vec3 B = vec3(0.204, 0.514, 0.980);
      vec3 Y = vec3(1.0, 0.945, 0.349);
      vec3 D = vec3(0.027, 0.027, 0.059);

      float h(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
      }

      float n(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = h(i), b = h(i + vec2(1.0, 0.0)), c = h(i + vec2(0.0, 1.0)), d = h(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * n(p);
          p *= 2.1;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / r;
        float tm = t * 0.15;
        float n1 = fbm(vec2(uv.x * 2.2 + tm * 0.35, uv.y * 1.1 + tm * 0.18));
        float n2 = fbm(vec2(uv.x * 1.6 - tm * 0.28, uv.y * 1.8 + tm * 0.12 + 4.0));
        float a1 = smoothstep(0.25, 0.60, n1) * smoothstep(1.0, 0.15, uv.y + 0.1);
        float a2 = smoothstep(0.35, 0.65, n2) * smoothstep(0.85, 0.05, uv.y + 0.25) * 0.55;
        vec3 col = D;
        col += B * a1 * 0.45;
        col += mix(B, Y, 0.2) * a2 * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    const createShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };

    const program = gl.createProgram();
    if (!program) return;
    const vs = createShader(gl.VERTEX_SHADER, vsSource);
    const fs = createShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const pLocation = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(pLocation);
    gl.vertexAttribPointer(pLocation, 2, gl.FLOAT, false, 0, 0);

    const tLocation = gl.getUniformLocation(program, 't');
    const rLocation = gl.getUniformLocation(program, 'r');

    let t0 = Date.now();
    let frameId: number;

    const render = () => {
      const t = (Date.now() - t0) / 1000;
      gl.uniform1f(tLocation, t);
      gl.uniform2f(rLocation, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      frameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed top-0 left-0 w-full h-full pointer-events-none z-0"
      id="c"
    />
  );
};
