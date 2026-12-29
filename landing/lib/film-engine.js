import { SCENES, WORDS, FILM_LENGTH, sceneStart } from "./film-scenes"

// Draws the film of film-scenes.js on a canvas and keeps it in step with the scroll.
// Framework-free: film.js starts it after mounting and calls the returned function to stop it.

const CUT = 14 // scroll length of an invisible join
const ZOOM = 70 // scroll length of a flying cut
const MAX_DOWNLOADS = 8

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))

const VERTEX_SHADER = "attribute vec2 q;varying vec2 v;void main(){v=q*.5+.5;gl_Position=vec4(q,0.,1.);}"

// Flying cut based on "CrossZoom" by rectalogic, gl-transitions, MIT license (public/film/LICENSE-gl-transitions.txt)
const FRAGMENT_SHADER = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 res,at;uniform float p,t,za,zb,xa,xb,ka,kb,zoom,wa;
float rnd(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
float ns(vec2 c){vec2 i=floor(c),f=fract(c);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
vec2 fit(vec2 u,float z,float x,float k,vec2 c){u=(u-c)/z+c;float r=res.x/res.y;if(r<k){float w=r/k,l=clamp(x-w*.5,0.,1.-w);u.x=l+u.x*w;}else{float h=k/r;u.y=(1.-h)*.5+u.y*h;}return clamp(u,.001,.999);}
vec3 a(vec2 u){vec2 c=fit(u,za,xa,ka,at);vec3 r=texture2D(A,c).rgb;if(wa<.01)return r;float g=smoothstep(.0,.1,r.g-max(r.b,r.r*.86))*wa;vec2 o=vec2(ns(c*9.+vec2(t*.5,0.))-.5,ns(c*11.+vec2(9.,t*.42))-.5)+.45*vec2(sin(t*1.3+c.y*24.),0.);return texture2D(A,clamp(c+o*g*.0052,.001,.999)).rgb;}
vec3 b(vec2 u){return texture2D(B,fit(u,zb,xb,kb,vec2(.5))).rgb;}
void main(){vec3 c;if(p<=0.)c=a(v);else if(zoom<.5)c=mix(a(v),b(v),p);
else{float k=sin(p*3.14159)*.42,d=smoothstep(.36,.64,p),w=0.;vec2 q=mix(at,vec2(.5),p)-v;float j=rnd(v+fract(t));c=vec3(0.);for(int i=0;i<16;i++){float s=(float(i)+j)/16.,g=4.*(s-s*s)+.02;vec2 u=v+q*s*k;c+=(d<=0.?a(u):d>=1.?b(u):mix(a(u),b(u),d))*g;w+=g;}c/=w;}
c+=(rnd(v+fract(t*.7))-.5)*.018;gl_FragColor=vec4(c,1.);}`

const UNIFORMS = ["A", "B", "res", "at", "p", "t", "za", "zb", "xa", "xb", "ka", "kb", "zoom", "wa"]

function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" })
  if (!gl || gl.isContextLost()) return null

  const program = gl.createProgram()
  const shaders = [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]].map(([type, source]) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    return shader
  })
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Film shader failed:", gl.getProgramInfoLog(program))
    return null
  }
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, "q")
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]))
  gl.uniform1i(uniforms.A, 0)
  gl.uniform1i(uniforms.B, 1)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

  const textures = [0, 1].map((unit) => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return texture
  })

  const loaded = [null, null] // the picture or clip each texture holds
  const loadedTime = [null, null] // and, for a clip, the moment it shows
  const aspect = [16 / 9, 16 / 9]

  return {
    /** Puts a picture or the current frame of a clip in texture 0 or 1. */
    upload(unit, media) {
      const isVideo = Boolean(media.videoWidth)
      if (loaded[unit] === media && (!isVideo || loadedTime[unit] === media.currentTime)) return
      loaded[unit] = media
      loadedTime[unit] = isVideo ? media.currentTime : null
      aspect[unit] = (media.videoWidth || media.naturalWidth) / (media.videoHeight || media.naturalHeight)
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, media)
    },
    current: () => loaded[0],
    draw({ at, ...values }) {
      gl.uniform2f(uniforms.res, canvas.width, canvas.height)
      gl.uniform2fv(uniforms.at, at)
      gl.uniform1f(uniforms.ka, aspect[0])
      gl.uniform1f(uniforms.kb, aspect[1])
      for (const name in values) gl.uniform1f(uniforms[name], values[name])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    resize: () => gl.viewport(0, 0, canvas.width, canvas.height),
    destroy() {
      textures.forEach((texture) => gl.deleteTexture(texture))
      shaders.forEach((shader) => gl.deleteShader(shader))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}

/** Dust in the sunlight, or snow in the storm. */
function createAir(canvas, count) {
  const context = canvas.getContext("2d")
  const random = Math.random
  const bits = Array.from({ length: count }, () => ({
    x: random(), y: random(), z: 0.3 + random() * random() * 2.2, s: random() * 6.3, v: 0.5 + random(),
  }))

  return (time, kind, kick, density) => {
    const { width, height } = canvas
    const snow = kind === "snow"
    context.clearRect(0, 0, width, height)
    context.fillStyle = snow ? "#fff" : "#ffd98c"
    for (const bit of bits) {
      bit.y += (snow ? 0.0021 : -0.0002) * bit.v * bit.z + kick * bit.z
      bit.x += (snow ? -0.0016 : 0.0004) * bit.z + Math.sin(time * 0.7 + bit.s) * 0.0003
      if (bit.y > 1.05) bit.y = -0.05
      if (bit.y < -0.05) bit.y = 1.05
      if (bit.x < -0.05) bit.x = 1.05
      if (bit.x > 1.05) bit.x = -0.05
      context.globalAlpha = snow
        ? 0.7 / (0.6 + bit.z * 0.5)
        : (0.28 + 0.28 * Math.sin(time * 1.6 + bit.s)) / (0.7 + bit.z * 0.4)
      const radius = (snow ? 1.5 : 1) * bit.z * density
      context.beginPath()
      context.ellipse(bit.x * width, bit.y * height, radius, radius * (1 + Math.min(5, Math.abs(kick) * 400)), 0, 0, 6.3)
      context.fill()
    }
    context.globalAlpha = 1
  }
}

/** Downloads pictures a few at a time, in the order they were asked for. */
function createLoader() {
  const pictures = {}
  const queue = []
  let busy = 0
  let stopped = false

  const pump = () => {
    while (!stopped && busy < MAX_DOWNLOADS && queue.length) {
      const picture = queue.shift()
      const done = () => { busy--; pump() }
      busy++
      picture.image.onload = () => { picture.ok = true; done() }
      picture.image.onerror = done
      picture.image.src = picture.url
    }
  }

  return {
    want(url) {
      if (pictures[url]) return
      const image = new Image()
      image.decoding = "async"
      pictures[url] = { url, image, ok: false, decoded: false }
      queue.push(pictures[url])
    },
    pump,
    isIdle: () => queue.length === 0,
    ready: (url) => (pictures[url]?.ok ? pictures[url] : null),
    stop() { stopped = true; queue.length = 0 },
  }
}

export function startFilm({ section, stage, canvas, airCanvas, reel, texts }) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const isPhone = window.innerWidth / window.innerHeight < 0.8
  const frameFolder = isPhone ? "/phone" : "/film"
  const clipFolder = isPhone ? "/phone" : "/video"

  const scenes = SCENES.map((scene, index) => ({
    ...scene,
    start: sceneStart(index),
    frames: isPhone ? scene.np : scene.n,
  }))
  const cues = WORDS.map(([scene, progress, text]) => [scenes[scene].start + progress * scenes[scene].len, text])
  const steps = [...texts.children]

  const renderer = createRenderer(canvas)
  const drawAir = createAir(airCanvas, isPhone ? 40 : 80)
  const loader = createLoader()
  let isFlat = !renderer // no WebGL: show plain pictures instead
  let density = 1
  let position = 0
  let lastTime = 0
  let shownText = null
  let request = 0

  const goFlat = () => { isFlat = true; canvas.style.display = "none" }
  const frameUrl = (scene, index) => `${frameFolder}/${scene.seq}-${String(index + 1).padStart(2, "0")}.webp`
  const pictureUrl = (scene) => `/images/${scene.pic}.webp`

  // First and last frame, then coarse steps before fine ones, so a fast scroll always has something to show.
  const loadScene = (scene) => {
    if (!scene || scene.requested) return
    scene.requested = true
    if (scene.seq) {
      loader.want(frameUrl(scene, 0))
      loader.want(frameUrl(scene, scene.frames - 1))
      for (const step of [8, 4, 2, 1]) for (let i = 0; i < scene.frames; i += step) loader.want(frameUrl(scene, i))
    }
    if (scene.pic) loader.want(pictureUrl(scene))
    loader.pump()
  }

  const playClip = (scene, isOn) => {
    if (!scene.vid) return
    if (!scene.clip) {
      if (!isOn) return
      const clip = document.createElement("video")
      clip.muted = clip.playsInline = true
      clip.setAttribute("muted", "")
      clip.setAttribute("playsinline", "")
      clip.loop = !scene.once
      clip.preload = "auto"
      clip.src = `${clipFolder}/${scene.vid}.mp4`
      clip.playbackRate = clip.defaultPlaybackRate = 0.85
      reel.append(clip)
      scene.clip = clip
    }
    if (isOn && !still) {
      if (!scene.isOn && scene.once) scene.clip.currentTime = 0
      // Browsers may refuse, for example in Low Power Mode; the poster stays on screen then.
      if (!scene.clip.ended && scene.clip.paused) scene.clip.play().catch(() => {})
    } else if (!scene.clip.paused) {
      scene.clip.pause()
    }
    scene.isOn = isOn
  }

  const nearestFrame = (scene, index) => {
    for (let distance = 0; distance < scene.frames; distance++) {
      for (const i of [index - distance, index + distance]) {
        const picture = i >= 0 && i < scene.frames && loader.ready(frameUrl(scene, i))
        if (picture) return picture.image
      }
    }
    return null
  }

  /** What a scene shows at a point (0 to 1): one or two pictures, and how far to blend them. */
  const look = (scene, progress) => {
    if (scene.seq) {
      const exact = clamp((progress - scene.h0) / (1 - scene.h0 - scene.h1)) * (scene.frames - 1)
      const index = Math.floor(exact)
      for (let i = Math.max(0, index - 1); i < Math.min(scene.frames, index + 5); i++) {
        const picture = loader.ready(frameUrl(scene, i))
        if (picture && !picture.decoded) {
          picture.decoded = true
          picture.image.decode?.().catch(() => {})
        }
      }
      return [nearestFrame(scene, index), nearestFrame(scene, Math.min(scene.frames - 1, index + 1)), exact - index]
    }
    if (scene.clip?.readyState >= 2 && scene.clip.videoWidth) return [scene.clip]
    return [(scene.pic && loader.ready(pictureUrl(scene))?.image) || null]
  }

  const showText = (index) => {
    if (index === shownText) return
    shownText = index
    steps.forEach((step, i) => step.classList.toggle("on", i === index))
    if (index >= 0) {
      const side = steps[index].classList
      stage.style.setProperty("--dir", side.contains("r") ? "to left" : side.contains("c") ? "to top" : "to right")
    }
    stage.classList.toggle("fly", index < 0)
  }

  const resize = () => {
    const { width, height } = stage.getBoundingClientRect()
    if (!width) return
    density = Math.min(window.devicePixelRatio || 1, 1.6)
    canvas.width = airCanvas.width = Math.round(width * density)
    canvas.height = airCanvas.height = Math.round(height * density)
    renderer?.resize()
  }

  const tick = (now) => {
    request = requestAnimationFrame(tick)
    const time = now / 1000
    const box = section.getBoundingClientRect()
    const goal = clamp(-box.top / Math.max(1, box.height - window.innerHeight)) * FILM_LENGTH
    const previous = position
    position = still ? goal : position + (goal - position) * (1 - Math.exp(-Math.min(0.25, (now - lastTime) / 1000) * 8))
    lastTime = now
    if (Math.abs(goal - position) < 0.05) position = goal

    let current = scenes.length - 1
    while (current > 0 && scenes[current].start > position) current--

    const isPast = box.bottom < 0
    scenes.forEach((scene, i) => {
      const isNext = i === current + 1 && (!scene.once || position > scene.start - ZOOM)
      playClip(scene, !isPast && (i === current || isNext))
    })
    if (isPast) return

    loadScene(scenes[current])
    loadScene(scenes[current + 1])
    if (loader.isIdle()) loadScene(scenes[current + 2])

    let text = 0
    for (const [start, index] of cues) if (position >= start) text = index
    showText(text)

    const scene = scenes[current]
    const next = scenes[current + 1]
    const into = position - scene.start
    const progress = into / scene.len
    const isZoom = scene.out === "zoom"
    const joinLength = isZoom ? ZOOM : CUT
    const join = next ? clamp((into - scene.len + joinLength) / joinLength) : 0

    let [first, second, blend = 0] = look(scene, progress)
    first ||= renderer?.current()
    if (!first) return

    let zoomOut = 1
    let zoomIn = 1
    let isFlying = false
    const nextPicture = join > 0 ? look(next, 0)[0] : null
    if (nextPicture) {
      if (second && blend > 0.5) first = second
      second = nextPicture
      const eased = join * join * (3 - 2 * join)
      if (isZoom) {
        isFlying = true
        zoomOut = 1 + eased * eased * 1.5
        zoomIn = 1 + (1 - eased) * 0.3
      }
      blend = isZoom ? join : eased
    } else if (!second || second === first) {
      blend = 0
    } else {
      // Blend neighbouring frames only while the film moves; at rest one sharp frame looks better.
      const mix = clamp((blend - 0.3) / 0.4)
      const speed = clamp(Math.abs(position - previous) * 0.8)
      blend = mix * speed + (blend > 0.5 ? 1 : 0) * (1 - speed)
    }

    if (!isFlat) {
      try {
        renderer.upload(0, first)
        if (blend > 0) renderer.upload(1, second)
        const isMoving = Boolean(scene.vid || scene.seq)
        renderer.draw({
          at: scene.at || [0.5, 0.5],
          t: still ? 0 : time % 1000,
          p: blend,
          zoom: isFlying ? 1 : 0,
          za: 1.004 * zoomOut * (isMoving ? 1 : 1 + progress * 0.07),
          zb: 1.004 * zoomIn,
          xa: scene.x || 0.5,
          xb: (nextPicture ? next.x : scene.x) || 0.5,
          wa: isMoving || still ? 0 : clamp((scene.len - into - ZOOM) / 12),
        })
      } catch (error) {
        console.error("Film drawing failed:", error)
        goFlat()
      }
    }
    if (isFlat) {
      const picture = first.videoWidth ? scene.pic && pictureUrl(scene) : first.src
      const background = picture && `url("${picture}")`
      if (background && stage.style.backgroundImage !== background) stage.style.backgroundImage = background
    }
    if (!still) drawAir(time, scene.air, clamp((position - previous) * -0.0016, -0.02, 0.02), density)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  canvas.addEventListener("webglcontextlost", goFlat)
  resize()
  loadScene(scenes[0])
  request = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(request)
    observer.disconnect()
    canvas.removeEventListener("webglcontextlost", goFlat)
    loader.stop()
    scenes.forEach(({ clip }) => {
      if (!clip) return
      clip.pause()
      clip.removeAttribute("src")
      clip.load()
      clip.remove()
    })
    renderer?.destroy()
  }
}
