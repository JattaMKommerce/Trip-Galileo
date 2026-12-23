import { useEffect, useRef } from 'react'

/*
  A globe made of pure math:
  - Points: Fibonacci lattice on a unit sphere (golden angle θ = π(3 − √5)).
  - Rotation: yaw (Y axis) swings as a damped pendulum + user drag inertia; pitch (X axis) tilts to the tropics.
  - Projection: weak perspective  s = d / (d − z).
  - Flight arcs: spherical linear interpolation (slerp) between lat/lon vectors,
    lifted by h·sin(πt) so each route rises off the surface like a real flight.
*/

const rad = (d) => (d * Math.PI) / 180
const toVec = (lat, lon) => {
  const p = rad(lat)
  const l = rad(lon)
  return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)]
}

const HUB = { name: 'Bangalore', lat: 12.97, lon: 77.59 }
const CITIES = [
  { name: 'Srinagar', lat: 34.08, lon: 74.8 },
  { name: 'Dubai', lat: 25.2, lon: 55.27 },
  { name: 'Paris', lat: 48.86, lon: 2.35 },
  { name: 'Istanbul', lat: 41.0, lon: 28.97 },
  { name: 'Tbilisi', lat: 41.72, lon: 44.79 },
  { name: 'Bali', lat: -8.34, lon: 115.09 },
  { name: 'Hanoi', lat: 21.03, lon: 105.85 },
  { name: 'Bangkok', lat: 13.75, lon: 100.5 },
  { name: 'Kuala Lumpur', lat: 3.14, lon: 101.69 },
  { name: 'Colombo', lat: 6.93, lon: 79.86 },
  { name: 'Thimphu', lat: 27.47, lon: 89.64 },
]

function slerp(a, b, t) {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  const om = Math.acos(dot)
  if (om < 1e-6) return a
  const s = Math.sin(om)
  const k1 = Math.sin((1 - t) * om) / s
  const k2 = Math.sin(t * om) / s
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]
}

export default function MathGlobe() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // Fibonacci sphere
    const N = 1100
    const golden = Math.PI * (3 - Math.sqrt(5))
    const pts = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N
      const r = Math.sqrt(1 - y * y)
      const th = golden * i
      pts[i * 3] = Math.cos(th) * r
      pts[i * 3 + 1] = y
      pts[i * 3 + 2] = Math.sin(th) * r
    }

    // routes: precompute 64 samples per arc
    const hub = toVec(HUB.lat, HUB.lon)
    const SAMPLES = 64
    const routes = CITIES.map((c, i) => {
      const b = toVec(c.lat, c.lon)
      const om = Math.acos(hub[0] * b[0] + hub[1] * b[1] + hub[2] * b[2])
      const h = 0.06 + 0.22 * (om / Math.PI)
      const path = []
      for (let k = 0; k <= SAMPLES; k++) {
        const t = k / SAMPLES
        const v = slerp(hub, b, t)
        const lift = 1 + h * Math.sin(Math.PI * t)
        path.push([v[0] * lift, v[1] * lift, v[2] * lift])
      }
      return { ...c, v: b, path, phase: (i * 0.618) % 1 }
    })

    let W = 0
    let H = 0
    let R = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      W = r.width
      H = r.height
      R = Math.min(W, H) * 0.4
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // rotation state
    const baseYaw = -rad(62)
    const pitch = rad(18)
    let dragYaw = 0
    let vel = 0
    let dragging = false
    let lastX = 0

    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    const D = 3.2
    const project = (x, y, z, cy, sy) => {
      const x1 = x * cy + z * sy
      const z1 = -x * sy + z * cy
      const y2 = y * cp - z1 * sp
      const z2 = y * sp + z1 * cp
      const s = D / (D - z2)
      return [W / 2 + x1 * R * s, H / 2 - y2 * R * s, z2, s]
    }

    const draw = (time) => {
      const t = time / 1000
      if (!dragging) {
        dragYaw += vel
        vel *= 0.94
      }
      const yaw = baseYaw + 0.55 * Math.sin(t * 0.18) + dragYaw
      const cy = Math.cos(yaw)
      const sy = Math.sin(yaw)

      ctx.clearRect(0, 0, W, H)

      // atmosphere halo
      const g = ctx.createRadialGradient(W / 2, H / 2, R * 0.85, W / 2, H / 2, R * 1.35)
      g.addColorStop(0, 'rgba(233,184,114,0.10)')
      g.addColorStop(1, 'rgba(233,184,114,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(W / 2, H / 2, R * 1.35, 0, Math.PI * 2)
      ctx.fill()

      // disc
      ctx.fillStyle = 'rgba(17,26,51,0.55)'
      ctx.beginPath()
      ctx.arc(W / 2, H / 2, (R * D) / Math.sqrt(D * D - 1), 0, Math.PI * 2)
      ctx.fill()

      // lattice dots, shaded by depth and a moving terminator (sun direction rotates)
      const sunX = Math.cos(t * 0.25)
      const sunZ = Math.sin(t * 0.25)
      for (let i = 0; i < N; i++) {
        const x = pts[i * 3]
        const y = pts[i * 3 + 1]
        const z = pts[i * 3 + 2]
        const [px, py, pz, s] = project(x, y, z, cy, sy)
        if (pz < -0.15) continue
        const light = 0.55 + 0.45 * Math.max(0, x * sunX + z * sunZ)
        const a = (0.12 + 0.6 * ((pz + 0.15) / 1.15)) * light
        ctx.fillStyle = `rgba(247,241,230,${a.toFixed(3)})`
        const size = 1.05 * s
        ctx.fillRect(px - size / 2, py - size / 2, size, size)
      }

      // routes: a comet head travels along each arc, trailing a fading tail
      const speed = 0.16
      routes.forEach((r) => {
        const p = (t * speed + r.phase) % 1.35
        const head = Math.min(p, 1)
        const tail = Math.max(0, p - 0.45)
        if (head <= tail) return
        const i0 = Math.floor(tail * SAMPLES)
        const i1 = Math.ceil(head * SAMPLES)
        let prev = null
        for (let k = i0; k <= i1; k++) {
          const q = r.path[k]
          const pr = project(q[0], q[1], q[2], cy, sy)
          if (prev && pr[2] > -0.05 && prev[2] > -0.05) {
            const u = (k / SAMPLES - tail) / (head - tail || 1)
            ctx.strokeStyle = `rgba(233,184,114,${(0.15 + 0.85 * u).toFixed(3)})`
            ctx.lineWidth = 0.6 + 1.4 * u
            ctx.beginPath()
            ctx.moveTo(prev[0], prev[1])
            ctx.lineTo(pr[0], pr[1])
            ctx.stroke()
          }
          prev = pr
        }
        // head glow
        if (p < 1) {
          const q = r.path[Math.round(head * SAMPLES)]
          const pr = project(q[0], q[1], q[2], cy, sy)
          if (pr[2] > -0.05) {
            ctx.fillStyle = '#FFE1B0'
            ctx.beginPath()
            ctx.arc(pr[0], pr[1], 2.2, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      })

      // city markers with sine pulse
      ctx.font = '500 10px "DM Mono", monospace'
      ctx.textBaseline = 'middle'
      const drawCity = (v, name, isHub) => {
        const [px, py, pz] = project(v[0], v[1], v[2], cy, sy)
        if (pz < 0.05) return
        const pulse = (Math.sin(t * 2.4 + v[0] * 9) + 1) / 2
        ctx.strokeStyle = isHub ? `rgba(255,122,89,${0.6 - pulse * 0.5})` : `rgba(233,184,114,${0.5 - pulse * 0.4})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(px, py, (isHub ? 5 : 3) + pulse * (isHub ? 9 : 5), 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = isHub ? '#FF7A59' : '#E9B872'
        ctx.beginPath()
        ctx.arc(px, py, isHub ? 3.2 : 2, 0, Math.PI * 2)
        ctx.fill()
        if (W > 260 && (isHub || pz > 0.6)) {
          ctx.fillStyle = `rgba(247,241,230,${isHub ? 0.95 : Math.min(0.75, (pz - 0.6) * 3)})`
          ctx.fillText(name.toUpperCase(), px + 8, py)
        }
      }
      routes.forEach((r) => drawCity(r.v, r.name, false))
      drawCity(hub, HUB.name, true)
    }

    let raf = 0
    let visible = true
    const loop = (time) => {
      draw(time)
      if (visible && !reduce) raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) raf = requestAnimationFrame(loop)
    })
    io.observe(canvas)
    if (reduce) draw(0)

    // drag to spin, with inertia
    const down = (e) => {
      dragging = true
      lastX = e.clientX
      vel = 0
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      lastX = e.clientX
      const d = (dx / Math.max(R, 1)) * 0.9
      dragYaw += d
      vel = d
      if (reduce) draw(performance.now())
    }
    const up = () => {
      dragging = false
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [])

  return <canvas ref={canvasRef} className="globe-canvas" aria-label="Animated globe with flight routes from Bangalore to TripGalileo destinations" role="img" />
}
