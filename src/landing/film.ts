// Full-screen photo film: one shader that cuts between two stills with a
// displaced wipe, a slow push, dust and grain.
const VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}";
const FS = `precision highp float;varying vec2 v;
uniform sampler2D a,b;uniform float mixv,za,zb,time,alarm,fa,fb;uniform vec2 res,mouse;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec2 cover(vec2 uv,float z,float fx){float r=(res.x/res.y)/(1344./768.);uv-=.5;uv*=r>1.?vec2(1.,1./r):vec2(r,1.);float view=r>1.?1.:r;uv/=z;uv+=mouse*.012;uv+=.5;uv.x+=(fx-.5)*(1.-view);return uv;}
void main(){
 vec2 uv=v;uv.y=1.-uv.y;
 float d=n(uv*vec2(5.,9.)+time*.15);
 float wipe=smoothstep(mixv*1.5-.5,mixv*1.5,uv.y*.55+d*.45);
 vec2 push=vec2((d-.5)*.12,0.)*mixv*(1.-mixv)*4.;
 vec3 c=mix(texture2D(b,cover(uv-push,zb,fb)).rgb,texture2D(a,cover(uv+push,za,fa)).rgb,wipe);
 c+=vec3(1.,.25,.15)*wipe*(1.-wipe)*1.4;
 c=mix(c,c*vec3(1.5,.55,.5),alarm*(.5+.5*sin(time*5.)));
 for(int i=0;i<3;i++){float s=40.+float(i)*35.;vec2 q=uv*vec2(res.x/res.y,1.)*s+vec2(time*(.3+float(i)*.2),-time*(.5+float(i)*.3));
  c+=smoothstep(.09,0.,length(fract(q)-.5))*step(.965,h(floor(q)))*.22;}
 c+=(h(uv*res+fract(time))-.5)*.045;
 c*=1.-.72*pow(length(v-.5),2.);
 gl_FragColor=vec4(c,1.);}`;

const NAMES = ["bedroom", "desk", "dawn"];
const FOCUS = [0.7, 0.42, 0.3]; // what must stay in frame on tall screens

export async function createFilm(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl");
  if (!gl) throw new Error("no webgl");
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("shader failed");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { a: at("a"), b: at("b"), mixv: at("mixv"), za: at("za"), zb: at("zb"), time: at("time"), alarm: at("alarm"), fa: at("fa"), fb: at("fb"), res: at("res"), mouse: at("mouse") };

  const textures = await Promise.all(NAMES.map(async (name) => {
    const image = new Image();
    image.src = `/media/${name}.jpg`;
    await image.decode();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return texture;
  }));

  /** progress runs 0 to 1 across the three scenes. */
  return (progress: number, time: number, mouseX: number, mouseY: number) => {
    const x = progress * 2, i = Math.min(1, Math.floor(x)), f = x - i;
    const mix = Math.min(1, Math.max(0, (f - 0.6) / 0.4));
    const ratio = Math.min(devicePixelRatio, 1.5);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]!);
    gl.uniform1i(u.a, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[i + 1]!);
    gl.uniform1i(u.b, 1);
    gl.uniform1f(u.mixv, mix);
    gl.uniform1f(u.za, 1.04 + f * 0.16);
    gl.uniform1f(u.zb, 1.2 - mix * 0.16);
    gl.uniform1f(u.fa, FOCUS[i]!);
    gl.uniform1f(u.fb, FOCUS[i + 1]!);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.alarm, 0);
    gl.uniform2f(u.res, w, h);
    gl.uniform2f(u.mouse, mouseX, mouseY);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
