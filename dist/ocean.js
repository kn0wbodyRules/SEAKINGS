// Wave numbers are in radians per metre. Deep water dispersion: omega² = gk.
function startOcean(hero) {
  const canvas = hero.querySelector("canvas");
  const dawn = hero.querySelector(".dawn"),
    morning = hero.querySelector(".morning");
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  let stopped = false,
    request,
    visible = true,
    light = 0;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  let paint;
  function schedule() {
    if (!stopped && visible && paint && !request)
      request = requestAnimationFrame((t) => {
        request = 0;
        if (!visible || stopped) return;
        paint(t / 1000, light);
        if (!reduced.matches) schedule();
      });
  }
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function renderer() {
    const program = gl.createProgram();
    gl.attachShader(
      program,
      compile(
        gl.VERTEX_SHADER,
        `
  attribute vec2 pos;
  varying vec2 uv;
  void main(){uv=vec2(pos.x,-pos.y)*.5+.5;gl_Position=vec4(pos,0.,1.);}`,
      ),
    );
    gl.attachShader(
      program,
      compile(
        gl.FRAGMENT_SHADER,
        `
  precision highp float;
  varying vec2 uv;
  uniform float time,day;
  uniform sampler2D dawn,morning;
  uniform vec4 crop;
  // Vertical displacement, orbital displacement and local slope.
  vec3 wave(vec2 p,vec2 dir,float k,float amplitude){
   float phase=k*dot(p,dir)-sqrt(9.81*k)*time;
   return amplitude*vec3(sin(phase),dir.x*cos(phase),k*dir.x*cos(phase));
  }
  vec3 sea(vec2 p){
   return wave(p,vec2(.76,.65),1.24,.048)+wave(p,vec2(-.53,.848),2.03,.023)
        +wave(p,vec2(.21,.978),3.1,.011)+wave(p,vec2(-.91,.415),5.8,.004);
  }
  void main(){
   vec2 p=uv*crop.xy+crop.zw;
   float depth=max(0.,p.y-.574);
   float distanceToCamera=1./(.075+depth);
   vec2 world=vec2((p.x-.764)*distanceToCamera*6.,-distanceToCamera);
   vec3 waves=sea(world);
   vec3 floatWave=sea(vec2(0.,-5.15));
   vec2 local=p-vec2(.764,.686);
   float hull=(1.-smoothstep(.096,.136,abs(local.x)))*smoothstep(.26,.304,p.y)*(1.-smoothstep(.695,.74,p.y));
   vec2 drift=vec2(-floatWave.y*.078,floatWave.x*.068)+floatWave.z*.13*vec2(-local.y,local.x);
   vec2 displacement=vec2(waves.y*.12,waves.x*.13)*smoothstep(0.,.12,depth)*(.65+depth*2.);
   float clouds=(1.-smoothstep(.475,.574,p.y))*(1.-smoothstep(.58,.66,p.x)*smoothstep(.22,.30,p.y));
   displacement.x+=clouds*(.044*sin(time*.105+p.y*1.5)+.012*sin(time*.185+p.y*3.))*smoothstep(0.,.08,min(p.x,1.-p.x));
   displacement.y+=.002*clouds*sin(time*.29+p.x*5.);
   vec2 sampleAt=p+mix(displacement,drift,hull);
   vec3 early=texture2D(dawn,sampleAt).rgb;
   vec3 late=texture2D(morning,sampleAt).rgb;
   vec3 color=mix(early*.89,late,day+.38*(1.-day)*(1.-smoothstep(.21,.48,p.y)));
   float shimmer=smoothstep(.002,.09,depth)*(1.-hull)*waves.z;
   color+=shimmer*(color*.68+vec3(.05,.09,.095));
   gl_FragColor=vec4(color,1.);
  }`,
      ),
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "pos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name) => gl.getUniformLocation(program, name);
    [dawn, morning].forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const parameter of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, parameter, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(uniform(i ? "morning" : "dawn"), i);
    });
    const crop = uniform("crop"),
      time = uniform("time"),
      day = uniform("day");
    return (seconds, light) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio, 1.5, 1550 / w);
      if (
        canvas.width !== Math.round(w * scale) ||
        canvas.height !== Math.round(h * scale)
      ) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      const fit = heroFit(hero);
      gl.uniform4f(
        crop,
        w / fit.width,
        h / fit.height,
        -fit.left / fit.width,
        (hero.clientHeight - h - fit.top) / fit.height,
      );
      gl.uniform1f(time, seconds);
      gl.uniform1f(day, light);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.style.opacity = 1;
    };
  }
  function fallback() {
    const surface = document.createElement("canvas");
    canvas.replaceWith(surface);
    const ctx = surface.getContext("2d");
    return (t, day) => {
      const f = heroFit(hero),
        h = surface.clientHeight,
        w = surface.clientWidth;
      if (surface.width !== w || surface.height !== h) {
        surface.width = w;
        surface.height = h;
      }
      const y = f.top - hero.clientHeight + h;
      const water = y + 0.574 * f.height;
      const bob = 3 * Math.sin(t * 2.1),
        sway = 4 * Math.cos(t * 1.7);
      for (const [image, opacity] of [
        [dawn, 1],
        [morning, day],
      ]) {
        ctx.globalAlpha = opacity;
        for (let row = 0; row < h; row += 2) {
          const depth = (row - water) / h;
          const move =
            depth < 0
              ? Math.sin(t * 0.18 + row / h) * 8
              : Math.sin(depth * 65 - t * 3) * 5;
          const lift =
            depth < 0
              ? 0
              : Math.sin(depth * 87 - t * 2.5) * Math.min(depth * 14, 3);
          const sy = ((row - y + lift) * image.height) / f.height;
          ctx.drawImage(
            image,
            0,
            sy,
            image.width,
            (2.1 * image.height) / f.height,
            f.left + move,
            row,
            f.width,
            2.1,
          );
        }
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(
          f.left + f.width * 0.764,
          y + f.height * 0.5,
          f.width * 0.106,
          f.height * 0.21,
          0,
          0,
          Math.PI * 2,
        );
        ctx.clip();
        ctx.drawImage(image, f.left + sway, y + bob, f.width, f.height);
        ctx.restore();
      }
      surface.style.opacity = 1;
    };
  }
  if (!reduced.matches)
    Promise.all([dawn.decode(), morning.decode()])
      .then(() => {
        if (stopped) return;
        try {
          paint = gl ? renderer() : fallback();
        } catch {
          paint = fallback();
        }
        observer.observe(hero);
        schedule();
      })
      .catch(() => {
        canvas.style.opacity = 0;
      });
  return {
    update(value) {
      light = value;
      schedule();
    },
    stop() {
      stopped = true;
      observer.disconnect();
      cancelAnimationFrame(request);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
function heroFit(hero) {
  const w = hero.clientWidth,
    h = hero.clientHeight,
    phone = w < 760;
  const height = Math.max(phone ? h * 0.62 : h, (w * 941) / 1672),
    width = (height * 1672) / 941;
  return {
    width,
    height,
    left: (w - width) * (phone ? 0.76 : w <= 1000 && w <= h ? 0.7 : 0.64),
    top: phone ? h - height : (h - height) / 2,
  };
}
