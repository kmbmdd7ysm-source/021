import { build } from './model.js'
import * as T from '/vendor/three.js'
const $ = (s) => document.querySelector(s)
const ar = document.documentElement.lang === 'ar',
  t = (a, b) => (ar ? b : a)
const stage = $('canvas'),
  video = $('video'),
  ctx = stage.getContext('2d'),
  width = $('[name=width]'),
  cap = $('[name=cap]')
const live = $('[data-start]'),
  label = $('#cameraState')
let renderer,
  detector,
  stream,
  frame,
  latest,
  run = 0, last=0, smooth, lost=true
const snap=$('[data-snap]'), clear=$('[data-clear]'), shots=$('#shots')
const remove=(el)=>{URL.revokeObjectURL(el.src);el.remove()}
clear.onclick=()=>{latest=null;[...shots.children].forEach(remove);clear.hidden=true}
function status(text){ if(label.textContent!==text)label.textContent=text }
function reset(){
 smooth=undefined
 lost=snap.disabled=true
 if(!renderer||!video.videoWidth)return
 const w=video.videoWidth,h=video.videoHeight,ratio=Math.min(1,768/Math.max(w,h))
 stage.width=Math.round(w*ratio)
 stage.height=Math.round(h*ratio)
 camera.aspect=w/h
 camera.fov=2*Math.atan(stage.height/2000)*180/Math.PI
 camera.updateProjectionMatrix()
 renderer.setSize(stage.width,stage.height,false)
}
video.addEventListener('resize',reset)
addEventListener('orientationchange',reset)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(30,4/3,1,2500),
  hat = build(cap)
camera.position.z = 1000
const sun = new T.DirectionalLight(0xfff9f0, 2.2)
sun.position.set(-2, 5, 3)
scene.add(sun, new T.HemisphereLight(0xffffff, 0xb0a090, 1.8), hat)
function stop() {
  clear.onclick()
  status(t('Camera off. Start again when ready.','الكاميرا مسكّرة. شغّلها وقت ما تبي.'))
  ctx.clearRect(0,0,stage.width,stage.height)
  stream?.getTracks().forEach(track=>{track.onended=null;track.onmute=null})
  run++
  cancelAnimationFrame(frame)
  stream?.getTracks().forEach((track) => track.stop())
  stream=null
  video.srcObject = null
  detector?.close()
  detector = null
  renderer?.dispose()
  renderer = null
  stage.hidden = true
  $('.example').hidden = false
  $('#capture').hidden = true
  live.disabled = false
}
addEventListener('pagehide', stop)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
$('[data-stop]').onclick = stop
live.onclick = async () => {
  const ticket = ++run
  live.disabled = true
  label.textContent = t('Align your face in the center.', 'خلي وجهك في النص.')
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    })
    if (ticket !== run) {
      feed.getTracks().forEach((t) => t.stop())
      return
    }
    stream = feed
    for(const track of feed.getVideoTracks()){
      track.onended=track.onmute=()=>{if(ticket===run){stop();status(t('Camera access interrupted. Check permissions.','توقف التصوير. راجع صلاحيات الكاميرا.'))}}
    }
    video.srcObject = feed
    await video.play()
    const { FilesetResolver, FaceLandmarker } = await import('/vendor/vision.mjs')
    const model = await FaceLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks('/vendor'),
      { baseOptions: { modelAssetPath: '/vendor/face.task' }, runningMode: 'VIDEO', numFaces: 1 },
    )
    if (ticket !== run) {
      model.close()
      return
    }
    detector = model
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    reset()
    stage.hidden = false
    $('.example').hidden = true
    $('#capture').hidden = false
    const tick = () => {
      try {
        if(ticket!==run)return
        const now=performance.now()
        if(now-last<55||video.readyState<2){frame=requestAnimationFrame(tick);return}
        last=now
        const lm = detector.detectForVideo(video, now).faceLandmarks[0]
        const w=stage.width,h=stage.height
        ctx.drawImage(video,0,0,w,h)
        if (lm && lm[10].y>0.01 && lm[1].x>0.03 && lm[1].x<.97) {
          const r = lm[454],
            l = lm[234],
            d = Math.hypot((r.x-l.x)*w,(r.y-l.y)*h,(r.z-l.z)*w)
          const roll=-Math.atan2((r.y-l.y)*h,(r.x-l.x)*w)
          const lift=(+$('.stack [name=height]').value/100-0.045)*d
          const target=[((l.x+r.x)/2-.5)*w-lift*Math.sin(roll),(.5-lm[10].y)*h+lift*Math.cos(roll),d*.00545* +width.value,
            Math.min(.54,Math.max(-.35,.17+((lm[1].y-lm[168].y)*h/d-.28)*.9)),Math.atan2(r.z-l.z,r.x-l.x),roll]
          smooth=lost?target:target.map((x,i)=>x*.54+smooth[i]*.46)
          hat.position.set(smooth[0],smooth[1],0)
          hat.scale.setScalar(smooth[2])
          hat.rotation.set(smooth[3],smooth[4],smooth[5],'ZXY')
          lost=snap.disabled=false
          status(t('Tracking. Adjust for hair or glasses.','تم التتبّع. عدّل المسافة للشعر والنظارات.'))
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, 0, 0)
        }else{
          lost=snap.disabled=true
          status(t('Move into the light and center your face.','قرّب للإضاءة وخلي وجهك في النص.'))
        }
        frame = requestAnimationFrame(tick)
      } catch {
        stop()
      }
    }
    tick()
  } catch {
    if(ticket!==run)return
    stop()
    label.textContent = t(
      'Camera unavailable. Use the studio look below.',
      'الكاميرا مش متاحة. شوف الصورة التجريبية.',
    )
  }
}
$('[data-snap]').onclick = () => {
  if(lost||!stream)return
  const ticket=run
  stage.toBlob((blob) => {
    if(!blob||ticket!==run)return
    clear.hidden=false
    latest = new File([blob], '021-preview.png', { type: 'image/png' })
    const el = new Image()
    el.src = URL.createObjectURL(blob)
    el.alt = '021'
    $('#shots').append(el)
    if ($('#shots').children.length > 2) remove(shots.firstChild)
  })
}
$('[data-share]').onclick = async () => {
  if (!latest) return
  if (navigator.canShare?.({ files: [latest] })) {
    try {
      await navigator.share({ files: [latest] })
    } catch {
      return
    }
  } else {
    const a = document.createElement('a')
    a.download = latest.name
    a.href = URL.createObjectURL(latest)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}
