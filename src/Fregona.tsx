import React from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ARCHIVO_BLACK, loadVdltFonts } from "./fonts/vdlt";
import { FPS, H, W, clamp, contactos, hash, suave } from "./base";
import { Entorno, Mundo, TT, camara } from "./mundo";
import { Revisor } from "./revisor";
import { crearDibujo } from "./dibujo";
import { PALABRAS } from "./palabras";

/**
 * Short de ejemplo del YT 36: «La fregona» (44 s, 1080x1920).
 * Render: npx remotion render src/stickman/index.ts Fregona out/stickman/fregona.mp4 --public-dir=public_stickman --gl=angle
 */
export const DUR = Math.round(TT.FIN * FPS);
const LIMA = "#C6F94D";

const CamRig: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = ({ pos, look, fov }) => {
  const { camera } = useThree();
  const pc = camera as THREE.PerspectiveCamera;
  pc.fov = fov;
  pc.near = pos.y > 25 ? 2 : 0.25;
  pc.far = pos.y > 25 ? 700 : 120;
  pc.position.copy(pos);
  pc.lookAt(look);
  pc.updateProjectionMatrix();
  return null;
};

export const Efectos: React.FC<{ t: number; mira: THREE.Vector3 }> = ({ t, mira }) => {
  const { gl, scene, camera, size } = useThree();
  const { composer, dibujo } = React.useMemo(() => {
    const target = new THREE.WebGLRenderTarget(size.width, size.height, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    // (sin oclusión ambiental: los personajes son dibujos planos y les haría manchas alrededor)
    // look dibujado (dibujo.ts): trazo de tinta, fondo desenfocado y color de cuento
    const d = crearDibujo(gl, scene, camera, size.width, size.height);
    c.addPass(d.pintura);
    c.addPass(d.trazo);
    c.addPass(d.foco);
    c.addPass(new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.22, 0.35, 1.25));
    c.addPass(new OutputPass());
    c.addPass(d.color);
    c.setSize(size.width, size.height);
    return { composer: c, dibujo: d };
  }, [gl, scene, camera, size.width, size.height]);
  useFrame(() => {
    dibujo.antes(t, camera.position.distanceTo(mira));
    composer.render();
  }, 1);
  return null;
};

const Escena: React.FC<{ t: number; revisar: boolean; subtitulos: boolean }> = ({ t, revisar, subtitulos }) => {
  const { pos, look, fov, plano, llegando, foco } = camara(t);
  const sujeto = "libre" in plano ? undefined : plano.sujeto;
  return (
    <>
      <Entorno />
      <CamRig pos={pos} look={look} fov={fov} />
      <Mundo t={t} pos={pos} look={look} />
      {/* al revisar también se pintan los efectos: así el revisor ve la imagen de verdad (luces que queman, brillos) */}
      <Efectos t={t} mira={foco?.p ?? look} />
      {revisar ? <Revisor t={t} sujeto={sujeto} tipo={"libre" in plano ? "mapa" : plano.tipo} subtitulos={subtitulos} llegando={llegando} foco={foco} efectos /> : null}
    </>
  );
};

/* ───────────── subtítulos: grupos cortos, la palabra que suena en lima ───────────── */
type Grupo = { palabras: [string, number, number][]; a: number; b: number };
const GRUPOS: Grupo[] = (() => {
  const out: Grupo[] = [];
  let cur: [string, number, number][] = [];
  PALABRAS.forEach((w, i) => {
    cur.push(w);
    const corta = /[.,:…]$/.test(w[0]) || cur.length >= 3;
    const siguiente = PALABRAS[i + 1];
    if (corta || !siguiente) {
      out.push({ palabras: cur, a: cur[0][1], b: siguiente ? siguiente[1] : cur[cur.length - 1][2] + 0.5 });
      cur = [];
    }
  });
  return out;
})();
const Subtitulos: React.FC<{ t: number }> = ({ t }) => {
  const g = GRUPOS.find((x) => t >= x.a - 0.05 && t < x.b);
  if (!g) return null;
  const k = clamp((t - g.a + 0.05) / 0.12);
  return (
    <div style={{ position: "absolute", top: 1190, left: 70, width: W - 140, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "0 22px", transform: `scale(${0.9 + 0.1 * k})`, opacity: k }}>
      {g.palabras.map(([p, a], i) => {
        const activa = t >= a - 0.03;
        return (
          <span key={i} style={{
            fontFamily: ARCHIVO_BLACK, fontSize: 84, lineHeight: 1.08, textTransform: "uppercase", color: activa ? (i === g.palabras.findIndex((w) => t >= w[1] - 0.03 && (g.palabras[g.palabras.indexOf(w) + 1]?.[1] ?? 99) > t) ? LIMA : "#ffffff") : "rgba(255,255,255,0.55)",
            textShadow: "0 0 3px #000, 0 5px 0 #111, 4px 4px 0 #111, -4px 4px 0 #111, 4px -3px 0 #111, -4px -3px 0 #111, 0 10px 24px rgba(0,0,0,0.55)",
          }}>
            {p.replace(/[.,]$/, "")}
          </span>
        );
      })}
    </div>
  );
};

/* ───────────── capas 2D: agua, destello, viñeta y grano ───────────── */
const Agua: React.FC<{ t: number }> = ({ t }) => {
  const a = 18.22, b = 18.95;
  if (t < a || t > b) return null;
  const u = (t - a) / (b - a);
  const o = Math.min(1, Math.sin(Math.PI * u) * 1.8);
  return (
    <AbsoluteFill style={{ opacity: o, background: "radial-gradient(ellipse at 50% 40%, #6fc3e0 0%, #1f6f97 55%, #0b2f4a 100%)" }}>
      {Array.from({ length: 34 }, (_, i) => {
        const x = hash(i) * W;
        const y = H * (1.1 - ((u * (1.2 + hash(i * 2)) + hash(i * 3)) % 1.3));
        const r = 8 + hash(i * 5) * 34;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: r, height: r, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.12)" }} />;
      })}
    </AbsoluteFill>
  );
};
const Destello: React.FC<{ t: number }> = ({ t }) => {
  const f = (a: number, fuerza: number, d = 0.5) => (t > a && t < a + d ? fuerza * (1 - (t - a) / d) : 0);
  const o = f(TT.nace, 0.35) + f(TT.jeringuilla - 0.05, 0.6) + f(TT.y1956 + 0.3, 0.15, 0.25);
  if (o <= 0) return null;
  return <AbsoluteFill style={{ background: "#fffbe8", opacity: o, mixBlendMode: "screen" }} />;
};

/* ───────────── sonido: uno por movimiento (banco nivelado del YT 27) ───────────── */
type Ev = [number, string, number];
const SONIDOS: Ev[] = (() => {
  const e: Ev[] = [
    [0.0, "whoosh2", 0.35], [2.0, "sub", 0.25], [TT.cocinaHook, "cristal", 0.3],
    [TT.nombre - 0.1, "pop", 0.3], [TT.visita, "campana", 0.18], [TT.ve + 0.25, "bleep", 0.25],
    [13.0, "whoosh", 0.3], [TT.palo, "pop", 0.3], [TT.tiras, "pop2", 0.3], [TT.cubo, "click", 0.35],
    [TT.escurrir, "reloj", 0.3], [TT.escurrir + 0.3, "burbuja", 0.3],
    [18.2, "burbuja", 0.45], [18.3, "whoosh2", 0.3], [18.85, "burbuja", 0.3],
    [TT.trapo, "papel", 0.35], [TT.dias + 0.05, "pagina", 0.3], [TT.dias + 0.4, "pagina", 0.25], [TT.dias + 0.75, "pagina", 0.25],
    [22.65, "whoosh2", 0.35], [TT.zaragoza + 0.25, "click", 0.4],
    [TT.tiras2 + 0.05, "papel", 0.35], [TT.cubo2, "entra", 0.35], [29.0, "enchufe", 0.35],
    [TT.y1956 + 0.28, "golpe", 0.4], [TT.y1956 + 0.3, "sub", 0.3], [TT.nace, "logro", 0.35], [TT.nace + 0.05, "campana", 0.2],
    [31.95, "whoosh2", 0.35], [TT.hoy + 0.1, "mini", 0.25], [TT.giro + 0.1, "sub", 0.35], [TT.giro + 0.15, "sale", 0.25],
    [35.5, "whoosh2", 0.35], [TT.patento - 0.3, "papel", 0.3], [TT.patento + 0.3, "obturador", 0.3],
    [TT.jeringuilla - 0.1, "cristal", 0.35], [TT.jeringuilla, "logro", 0.3], [39.05, "tick", 0.35],
    [39.4, "whoosh2", 0.35], [TT.aTuCocina + 0.12, "pop", 0.3], [41.4, "whoosh2", 0.3], [TT.hospital, "ok", 0.35],
    [42.95, "whoosh2", 0.35],
  ];
  // golpes del palo al caer en el banco (con sus rebotes)
  contactos(2.6).forEach((c) => e.push([TT.palo2 + c.t, "golpe", 0.32 * c.fuerza + 0.05]));
  return e;
})();

export const Fregona: React.FC<{ limpio?: boolean; revisar?: boolean }> = ({ limpio = false, revisar = false }) => {
  const [handle] = React.useState(() => delayRender("fuentes VDLT + mundo stickman"));
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    loadVdltFonts().then(() => document.fonts.ready).then(() => setOk(true)).catch(() => setOk(true));
  }, []);
  React.useEffect(() => { if (ok) continueRender(handle); }, [ok, handle]);
  const f = useCurrentFrame();
  const t = f / FPS;
  // barrido: desenfoque según la velocidad de la cámara
  const v = camara(t).pos.distanceTo(camara(t - 1 / FPS).pos) * FPS;
  const blur = v > 60 ? 0 : clamp((v - 9) * 0.22, 0, 7);
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      <AbsoluteFill style={{ filter: `contrast(1.06) saturate(1.1)${blur > 0.2 ? ` blur(${blur.toFixed(1)}px)` : ""}` }}>
        <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }} camera={{ fov: 40, near: 0.25, far: 120, position: [0, 5, 10] }}>
          {ok ? <Escena t={t} revisar={revisar} subtitulos={!limpio} /> : null}
        </ThreeCanvas>
      </AbsoluteFill>
      <Agua t={t} />
      <Destello t={t} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(10,6,2,0.55) 100%)" }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile("grano.png")})`, backgroundSize: "256px 256px", backgroundPosition: `${Math.floor(hash(f) * 256)}px ${Math.floor(hash(f + 7) * 256)}px`, mixBlendMode: "soft-light", opacity: 0.07 }} />
      {limpio ? null : <Subtitulos t={t} />}
      <Audio src={staticFile("stickman/voz.wav")} />
      {/* música propia y efectos reales CC0 (tools/sonidos.py): sin reclamaciones de Content ID */}
      <Audio src={staticFile("stickman/sonidos/musica.wav")} volume={0.16} />
      {SONIDOS.map(([a, tipo, vol], i) => (
        <Sequence key={i} from={Math.max(0, Math.round(a * FPS))} durationInFrames={60} layout="none">
          <Audio src={staticFile(`stickman/sonidos/${variante(tipo, i)}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
void suave;

/** los whoosh se turnan entre cuatro grabaciones: nunca suena el mismo en cada cambio de plano */
const WHOOSH = ["whoosh", "whoosh2", "whoosh3", "whoosh4"];
const variante = (tipo: string, i: number) =>
  tipo.startsWith("whoosh") ? WHOOSH[SONIDOS.slice(0, i).filter(([, t]) => t.startsWith("whoosh")).length % WHOOSH.length] : tipo;
