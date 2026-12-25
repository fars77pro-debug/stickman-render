import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { SALAS, Sala, V3, caida, clamp, enSala, hash, lienzo, mix, pop, sale, suave, ROT_SALA } from "./base";
import { Pose, Stickman, alPersonaje, cabezaDe, deRodillas, vivo } from "./personaje";
import { Avion, Cartel, Cubo, Flexo, Fregona, Jeringuilla, Patente, Peana } from "./objetos";
import { InfoSujeto, PlanoCualquiera, PlanoLibre, Sujetos, camaraPorPlanos } from "./camara";

/**
 * EL SHORT DE LA FREGONA · mundo, personajes y rodaje (v2).
 * Cada sala en coordenadas locales (se abre hacia +z, el suelo en y = 0). Todo depende solo de `t` (segundos de voz).
 * Cada sala tiene su `estado(t)` (dónde está cada personaje) y la cámara encuadra por NOMBRE con la lista PLANOS.
 */

/* ═════════════ texturas de suelo y pared ═════════════ */
let tex: ReturnType<typeof crearTex> | null = null;
const ruido = (c: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, claro = false) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = claro ? `rgba(255,255,255,${a * hash(i * 1.7)})` : `rgba(0,0,0,${a * hash(i * 1.7)})`;
    c.fillRect(hash(i * 3.3) * w, hash(i * 5.1) * h, 1 + hash(i) * 3, 1 + hash(i * 9.2) * 3);
  }
};
const crearTex = () => ({
  hormigon: lienzo(512, 512, (c) => {
    c.fillStyle = "#8e9091"; c.fillRect(0, 0, 512, 512);
    ruido(c, 512, 512, 9000, 0.18); ruido(c, 512, 512, 4000, 0.12, true);
    for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(40,40,40,${0.05 + 0.06 * hash(i)})`; c.beginPath(); c.ellipse(hash(i * 2) * 512, hash(i * 7) * 512, 30 + hash(i * 3) * 70, 20 + hash(i * 4) * 40, hash(i) * 3, 0, 7); c.fill(); }
    c.strokeStyle = "rgba(30,30,30,0.45)"; c.lineWidth = 3; c.strokeRect(0, 0, 512, 512);
  }, [6, 5]),
  baldosas: lienzo(256, 256, (c) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? "#2f3b3a" : "#ece4d2"; c.fillRect(x * 128, y * 128, 128, 128); }
    ruido(c, 256, 256, 1500, 0.08);
    c.strokeStyle = "rgba(60,50,40,0.5)"; c.lineWidth = 2; for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 256); c.moveTo(0, i * 128); c.lineTo(256, i * 128); c.stroke(); }
  }, [9, 7]),
  paredCocina: lienzo(512, 256, (c) => {
    c.fillStyle = "#efe3c4"; c.fillRect(0, 0, 512, 256);
    ruido(c, 512, 256, 2500, 0.05);
    c.fillStyle = "#cfe3d9"; c.fillRect(0, 165, 512, 91);
    c.strokeStyle = "#a9c2b6"; c.lineWidth = 2;
    for (let x = 0; x <= 512; x += 32) { c.beginPath(); c.moveTo(x, 165); c.lineTo(x, 256); c.stroke(); }
    for (let y = 165; y <= 256; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); }
    c.fillStyle = "#7da393"; c.fillRect(0, 160, 512, 7);
  }, [3, 1]),
  tablas: lienzo(512, 512, (c) => {
    for (let i = 0; i < 8; i++) { const l = 0.75 + hash(i * 2.2) * 0.25; c.fillStyle = `rgb(${Math.round(120 * l)},${Math.round(84 * l)},${Math.round(52 * l)})`; c.fillRect(0, i * 64, 512, 64); }
    for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(40,25,10,${0.15 * hash(i)})`; c.beginPath(); const y = hash(i * 3) * 512; c.moveTo(0, y); c.bezierCurveTo(170, y + 4, 340, y - 4, 512, y + 2); c.stroke(); }
    c.fillStyle = "rgba(20,12,6,0.7)"; for (let i = 0; i <= 8; i++) c.fillRect(0, i * 64 - 1, 512, 2);
  }, [4, 4]),
  ladrillo: lienzo(512, 256, (c) => {
    c.fillStyle = "#4b3a33"; c.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) {
      const l = 0.7 + hash(x * 13 + y * 7) * 0.35;
      c.fillStyle = `rgb(${Math.round(150 * l)},${Math.round(72 * l)},${Math.round(52 * l)})`;
      c.fillRect(x * 64 + (y % 2) * 32 + 3, y * 32 + 3, 58, 26);
    }
    ruido(c, 512, 256, 3000, 0.15);
  }, [3, 2]),
  baldosaHospital: lienzo(256, 256, (c) => {
    c.fillStyle = "#e4ebea"; c.fillRect(0, 0, 256, 256);
    ruido(c, 256, 256, 800, 0.04);
    c.strokeStyle = "#c9d3d2"; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 256); c.moveTo(0, i * 64); c.lineTo(256, i * 64); c.stroke(); }
  }, [6, 5]),
  asfalto: lienzo(512, 512, (c) => {
    c.fillStyle = "#3a3c40"; c.fillRect(0, 0, 512, 512);
    ruido(c, 512, 512, 12000, 0.25); ruido(c, 512, 512, 5000, 0.1, true);
  }, [4, 4]),
  cielo: lienzo(64, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#0b1030"); g.addColorStop(0.6, "#2a2752"); g.addColorStop(1, "#7a4a62");
    c.fillStyle = g; c.fillRect(0, 0, 64, 512);
  }),
});
const T = () => (tex ??= crearTex());


/** Caja maciza. Por defecto es un MUEBLE: el revisor avisa si alguien la atraviesa. `decor` = solo adorno. */
const Caja: React.FC<{ p: V3; s: V3; color: number | string; rough?: number; metal?: number; mat?: THREE.Material; rot?: number; nombre?: string; decor?: boolean }> = ({ p, s, color, rough = 0.7, metal = 0, mat, rot = 0, nombre = "mueble", decor = false }) => (
  <mesh position={p} rotation={[0, rot, 0]} castShadow receiveShadow material={mat} userData={decor ? undefined : { solido: nombre }}>
    <boxGeometry args={s} />
    {mat ? null : <meshStandardMaterial color={color} roughness={rough} metalness={metal} />}
  </mesh>
);
const Suelo: React.FC<{ ancho: number; fondo: number; z?: number; map: THREE.Texture; rough?: number; color?: number }> = ({ ancho, fondo, z = 0, map, rough = 0.8, color = 0xffffff }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]} receiveShadow>
    <planeGeometry args={[ancho, fondo]} />
    <meshStandardMaterial map={map} roughness={rough} color={color} />
  </mesh>
);
const Pared: React.FC<{ ancho: number; alto: number; z: number; map?: THREE.Texture; color?: number }> = ({ ancho, alto, z, map, color = 0xffffff }) => (
  <mesh position={[0, alto / 2, z]} receiveShadow userData={{ pared: true }}>
    <planeGeometry args={[ancho, alto]} />
    <meshStandardMaterial map={map} color={color} roughness={0.9} />
  </mesh>
);
const Lampara: React.FC<{ p: V3; color?: number; fuerza?: number; dist?: number }> = ({ p, color = 0xffe2b0, fuerza = 22, dist = 14 }) => (
  <group position={p}>
    <Palo2 a={[0, 0, 0]} b={[0, 3, 0]} />
    <mesh castShadow>
      <coneGeometry args={[0.45, 0.35, 24, 1, true]} />
      <meshStandardMaterial color={0x2d3338} side={THREE.DoubleSide} roughness={0.5} metalness={0.5} />
    </mesh>
    <mesh position={[0, -0.1, 0]}>
      <sphereGeometry args={[0.14, 16, 10]} />
      <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(2.5)} toneMapped={false} />
    </mesh>
    <pointLight color={color} intensity={fuerza} distance={dist} decay={1.6} position={[0, -0.4, 0]} />
  </group>
);
const Palo2: React.FC<{ a: V3; b: V3; r?: number }> = ({ a, b, r = 0.02 }) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  return (
    <mesh position={A.clone().add(B).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())} castShadow>
      <cylinderGeometry args={[r, r, d.length(), 8]} />
      <meshStandardMaterial color={0x2b2b2b} roughness={0.5} metalness={0.6} />
    </mesh>
  );
};
/** destellos que giran alrededor de un punto (algo «nace») */
const Destellos: React.FC<{ c: V3; t: number; a: number; dur?: number; radio?: number }> = ({ c, t, a, dur = 1.4, radio = 0.7 }) => {
  const u = (t - a) / dur;
  if (u < 0 || u > 1) return null;
  return (
    <group position={c}>
      {Array.from({ length: 16 }, (_, i) => {
        const ang = i * 2.4 + u * 3;
        const r = radio * (0.4 + 0.8 * sale(u, 0, 0.5)) * (0.7 + 0.4 * hash(i));
        const y = (hash(i * 3) - 0.3) * 1.4 + u * 0.8;
        const s = 0.045 * Math.sin(Math.PI * u) * (0.6 + hash(i * 5));
        return (
          <mesh key={i} position={[Math.cos(ang) * r, y, Math.sin(ang) * r]} rotation={[u * 6 + i, u * 4, 0]} scale={s}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={new THREE.Color(i % 3 ? 0xc6f94d : 0xffffff).multiplyScalar(2.5)} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};
const pulso = (t: number, a: number) => Math.sin(Math.PI * clamp((t - a) / 0.9));
/** de coordenadas del personaje a coordenadas de la sala */
const deActor = (pose: Pose, p: V3): V3 => {
  const v = new THREE.Vector3(...p).multiplyScalar(pose.escala ?? 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), pose.giro);
  return [v.x + pose.pos[0], v.y + pose.pos[1], v.z + pose.pos[2]];
};
const medio = (a: V3, b: V3, k = 0.5): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/* ═════════════ tiempos (de palabras.ts: cada cosa aparece cuando la voz la nombra) ═════════════ */
export const TT = {
  cocinaHook: 3.16,
  anos50: 4.8,
  nombre: 5.9,
  visita: 8.4,
  ve: 10.34,
  limpian: 12.56,
  palo: 14.74,
  tiras: 15.58,
  cubo: 16.44,
  escurrir: 17.34,
  espana: 18.68,
  trapo: 20.74,
  dias: 21.78,
  zaragoza: 23.46,
  trastear: 24.6,
  palo2: 25.88,
  tiras2: 26.6,
  cubo2: 27.58,
  y1956: 29.96,
  nace: 30.98,
  hoy: 32.6,
  giro: 34.4,
  mismo: 35.92,
  patento: 36.8,
  jeringuilla: 37.7,
  delHangar: 39.46,
  aTuCocina: 40.48,
  deTuCocina: 41.5,
  hospital: 42.46,
  FIN: 44.0,
};

/* ═════════════ HANGAR: el soldado friega de pie y el ingeniero lo mira ═════════════ */
const W_FREGAR = Math.PI * 2 * 0.75;
/** fregar de pie: pose + fregona, en coordenadas del personaje */
const fregar = (pos: V3, giro: number, t: number, fase = 0) => {
  const w = W_FREGAR * t + fase;
  const cab: V3 = [0.32 * Math.sin(w), 0, 0.9 + 0.08 * Math.cos(w * 2)];
  const man: V3 = [0.08 + 0.1 * Math.sin(w), 1.42, 0.42]; // la punta del palo, lejos de la barbilla
  const at = (k: number): V3 => medio(cab, man, k);
  const pose: Pose = {
    pos, giro: giro + 0.12 * Math.sin(w), inclina: 0.22, manoD: at(0.5), manoI: at(0.82),
    piernaI: { a: -0.08, k: 0.1 }, piernaD: { a: 0.18, k: 0.12 },
    cabeza: { cabeceo: 0.05, giro: 0.2 * Math.sin(w) }, cara: "concentrado",
  };
  return { pose, cab, man };
};
const SOLDADO_POS: V3 = [-0.7, 0, 1.0];
const SOLDADO_GIRO = 0.55;
const CUBO_H: V3 = [0.5, 0, 1.6];
const ING_H: V3 = [-2.45, 0, -1.2];
const ING_H_GIRO = 1.1;
const PLACA: V3 = [-1.75, 0, 0.35];
const BRILLO: V3 = [-0.3, 0.02, 1.95];

export const estadoHangar = (t: number) => {
  let s = fregar(SOLDADO_POS, SOLDADO_GIRO, t);
  let girarRodillos = 0;
  if (t > TT.cubo - 0.1) {
    // lleva la fregona al escurridor de rodillos y escurre
    const cuboC = alPersonaje({ pos: SOLDADO_POS, giro: SOLDADO_GIRO }, CUBO_H);
    const k = suave(t, TT.cubo - 0.1, TT.cubo + 0.6);
    const baja = suave(t, TT.escurrir - 0.1, TT.escurrir + 0.5);
    const cabB: V3 = [cuboC[0] - 0.05, 0.72 - 0.22 * baja, cuboC[2] - 0.02];
    const manB: V3 = [cuboC[0] + 0.5, 1.72 - 0.2 * baja, cuboC[2] - 0.2]; // el palo se inclina hacia un lado, nunca delante de la cara
    const cab = medio(s.cab, cabB, k);
    const man = medio(s.man, manB, k);
    const at = (q: number): V3 => medio(cab, man, q);
    s = { cab, man, pose: { ...s.pose, giro: mix(s.pose.giro, SOLDADO_GIRO + 0.1, k), inclina: mix(0.22, 0.3, k), manoD: at(0.55), manoI: at(0.85), cabeza: { cabeceo: 0.35, giro: 0 } } };
    girarRodillos = Math.max(0, t - TT.escurrir) * 7;
  }
  // el ingeniero, detrás, mira al soldado
  const sorpresa = t > TT.ve + 0.2 && t < TT.limpian - 0.1;
  const mira = t > TT.visita && t < TT.ve - 0.1; // mira arriba, al cartel de la base
  const apunta = t > TT.palo - 0.1 && t < TT.cubo + 1.2;
  let ing: Pose = {
    pos: ING_H, giro: ING_H_GIRO, cara: sorpresa ? "sorpresa" : "normal",
    cabeza: { giro: mira ? -0.5 : 0.1, cabeceo: mira ? -0.35 : sorpresa ? 0.1 : 0.05 },
    brazoI: sorpresa ? { a: 0.9, r: 0.5, c: 1.6 } : { a: 0.05, r: 0.12, c: 0.2 },
    brazoD: sorpresa ? { a: 0.9, r: 0.5, c: 1.6 } : { a: 0.05, r: 0.12, c: 0.2 },
    inclina: sorpresa ? -0.06 : 0.02,
  };
  if (apunta) {
    const objetivo: V3 = t < TT.tiras ? medio(deActor(s.pose, s.cab), deActor(s.pose, s.man), 0.6) : t < TT.cubo ? deActor(s.pose, s.cab) : [CUBO_H[0], 0.6, CUBO_H[2]];
    const loc = alPersonaje(ing, objetivo);
    const hombro = new THREE.Vector3(0.2, 1.4, 0);
    const d = new THREE.Vector3(...loc).sub(hombro).normalize().multiplyScalar(0.66).add(hombro);
    ing = { ...ing, manoD: [d.x, d.y, d.z] };
  }
  return { soldado: vivo(s.pose, t, 1), fregona: s, ingeniero: vivo(ing, t, 2), girarRodillos };
};

const Hangar: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const e = estadoHangar(t);
  const s = e.fregona;
  const brillo = suave(t, TT.cocinaHook - 0.2, TT.cocinaHook + 0.4) * (1 - suave(t, 6, 7));
  const fondo = (i: number, pos: V3, giro: number) => {
    const f = fregar(pos, giro, t, i * 1.9);
    return (
      <Stickman key={i} id={`soldado${i + 1}`} tipo="soldado" pose={vivo(f.pose, t, i + 5)}>
        <Fregona cabeza={f.cab} mango={f.man} t={t} meneo={1} />
      </Stickman>
    );
  };
  return (
    <group>
      <Suelo ancho={30} fondo={24} z={-2} map={tx.hormigon} rough={0.55} />
      {/* bóveda del hangar */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0]} receiveShadow>
        <cylinderGeometry args={[11, 11, 30, 64, 1, true, 1.39, Math.PI - 1.39]} />
        <meshStandardMaterial color={0x8f979e} metalness={0.55} roughness={0.45} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-12 + i * 3, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[10.85, 0.12, 6, 48, Math.PI - 1.39]} />
          <meshStandardMaterial color={0x4a5056} metalness={0.7} roughness={0.4} />
        </mesh>
      ))}
      <Pared ancho={30} alto={6.5} z={-8.9} color={0x5d7488} />
      <Cartel pos={[-0.5, 4.3, -8.85]} ancho={5.6} alto={2.4} lineas={["BASE AÉREA", "EE. UU."]} color="#f2c21b" fondo={null} tam={230} brillo={0.6 * Math.sin(Math.PI * clamp((t - TT.visita) / 1.6))} />
      <Lampara p={[-6, 8.2, -2]} />
      <Lampara p={[0, 8.6, 0]} />
      <Lampara p={[6, 8.2, -2]} />
      <Avion pos={[-1, 0, -6.6]} t={t} />
      {/* barriles y cajas para la escala */}
      {[[-9.5, -6], [-8.7, -6.4], [-9.2, -5.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.6, z]} castShadow receiveShadow userData={{ solido: "barril" }}>
          <cylinderGeometry args={[0.38, 0.38, 1.2, 24]} />
          <meshStandardMaterial color={i === 1 ? 0x2f5d8a : 0xa8352b} roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      <Caja p={[8.8, 0.6, -6]} s={[1.6, 1.2, 1.2]} color={0x7a6a48} nombre="caja" />
      <Caja p={[9.4, 1.6, -6.2]} s={[1.0, 0.8, 0.9]} color={0x6d5e40} rot={0.3} nombre="caja" />
      {/* soldados del fondo: limpian el hangar DE PIE (en profundidad, para que se vean en vertical) */}
      {fondo(0, [-4.2, 0, -2.6], 0.9)}
      {fondo(1, [2.4, 0, -3.3], -0.5)}
      {/* protagonistas */}
      <Stickman id="soldado" tipo="soldado" pose={e.soldado}>
        <Fregona cabeza={s.cab} mango={s.man} t={t} meneo={t < TT.cubo ? 1 : 0.2} brilloPalo={pulso(t, TT.palo)} brilloTiras={pulso(t, TT.tiras)} mojada={t > TT.escurrir} />
      </Stickman>
      <Cubo pos={CUBO_H} tipo="rodillos" giro={e.girarRodillos} rot={-0.4} />
      <Gotas t={t} a={TT.escurrir + 0.2} p={[CUBO_H[0], 0.62, CUBO_H[2]]} />
      {/* rastro mojado que brilla («y cambió tu cocina») */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BRILLO[0], 0.006, BRILLO[2]]} scale={[1 + brillo * 0.6, 1, 1]}>
        <circleGeometry args={[0.75, 40]} />
        <meshStandardMaterial color={0x7d8486} roughness={0.05} metalness={0.2} transparent opacity={0.55 * brillo} />
      </mesh>
      <Destellos c={[BRILLO[0], 0.2, BRILLO[2]]} t={t} a={TT.cocinaHook} dur={1.2} radio={0.6} />
      <Stickman id="ingeniero" tipo="ingeniero" pose={e.ingeniero} />
      {/* placa con el nombre (dentro del mundo, en un atril junto a él) */}
      {t > TT.anos50 - 0.1 && t < TT.visita + 0.2 ? (
        <group position={PLACA} rotation={[0, 0.75, 0]} scale={pop(t, TT.nombre - 0.25) * (1 - suave(t, TT.visita - 0.1, TT.visita + 0.2))}>
          <Palo2 a={[0, 0, 0]} b={[0, 1.3, 0]} r={0.03} />
          <Cartel pos={[0, 1.55, 0.04]} rot={[-0.15, 0, 0]} ancho={1.7} alto={0.66} lineas={["MANUEL JALÓN", "ingeniero aeronáutico"]} color="#f7f2e6" fondo="#1f2a33" borde="#c6f94d" tam={110} />
        </group>
      ) : null}
    </group>
  );
};

/** gotas que caen del escurridor */
const Gotas: React.FC<{ t: number; a: number; p: V3; n?: number }> = ({ t, a, p, n = 10 }) => {
  if (t < a || t > a + 1.6) return null;
  return (
    <group position={p}>
      {Array.from({ length: n }, (_, i) => {
        const t0 = a + hash(i) * 0.9;
        const u = t - t0;
        if (u < 0) return null;
        const y = -4.9 * u * u;
        if (y < -0.3) return null;
        return (
          <mesh key={i} position={[(hash(i * 3) - 0.5) * 0.35, y, (hash(i * 7) - 0.5) * 0.12]} scale={[1, 1.6, 1]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshPhysicalMaterial color={0x9fd4ec} roughness={0.02} transmission={0.6} thickness={0.05} />
          </mesh>
        );
      })}
    </group>
  );
};

/* ═════════════ COCINA de los cincuenta: de rodillas, con un trapo ═════════════ */
const MUJER_POS: V3 = [-0.4, 0, 0.0];
const MUJER_GIRO = 0.7;
export const estadoCocina = (t: number) => {
  const w = Math.PI * 2 * 0.9 * t;
  const trapo: V3 = [0.12 + 0.17 * Math.cos(w), 0.025, 0.66 + 0.1 * Math.sin(w)];
  const suspiro = t > TT.dias && t < TT.dias + 1.0;
  const mujer: Pose = {
    pos: MUJER_POS, giro: MUJER_GIRO, ...deRodillas(), inclina: 0.95,
    manoD: [trapo[0] + 0.02, trapo[1] + 0.04, trapo[2]], manoI: [-0.25, 0.05, 0.5],
    cabeza: { cabeceo: -0.55, giro: suspiro ? 0.3 : 0, ladeo: suspiro ? 0.15 : 0 }, cara: suspiro ? "parpadeo" : "concentrado",
  };
  return { mujer: vivo(mujer, t, 3), trapo, w };
};
const CALENDARIO: V3 = [-2.0, 2.45, -5.44];
const Cocina: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const { mujer, trapo, w } = estadoCocina(t);
  // hojas del calendario que salen volando («todos los días»)
  const hojas = Array.from({ length: 6 }, (_, i) => ({ i, u: t - (TT.dias + 0.05 + i * 0.17), dia: 12 + i }));
  const diaVisible = 12 + hojas.filter((h) => h.u > 0).length;
  return (
    <group>
      <Suelo ancho={16} fondo={12} z={-1} map={tx.baldosas} rough={0.35} />
      <Pared ancho={16} alto={5} z={-5.5} map={tx.paredCocina} />
      {/* ventana con luz de mañana */}
      <group position={[2.8, 2.5, -5.45]}>
        <mesh>
          <planeGeometry args={[1.8, 1.6]} />
          <meshBasicMaterial color={new THREE.Color(0xfff4dc).multiplyScalar(1.6)} toneMapped={false} />
        </mesh>
        {[[0, 0, 1.9, 0.08], [0, 0, 0.08, 1.7], [0, 0.82, 1.95, 0.1], [0, -0.82, 1.95, 0.1], [-0.92, 0, 0.1, 1.75], [0.92, 0, 0.1, 1.75]].map(([x, y, a, b], i) => (
          <mesh key={i} position={[x, y, 0.03]}>
            <boxGeometry args={[a, b, 0.06]} />
            <meshStandardMaterial color={0xf3efe6} roughness={0.6} />
          </mesh>
        ))}
      </group>
      <pointLight position={[2.8, 2.4, -3.5]} color={0xffe7c2} intensity={10} distance={9} decay={1.6} />
      {/* alacena y fregadero */}
      <Caja p={[-4.6, 1.05, -4.9]} s={[2.2, 2.1, 1.0]} color={0x9cc7b4} rough={0.55} nombre="alacena" />
      <Caja p={[-4.6, 1.05, -4.39]} s={[0.04, 1.9, 0.02]} color={0x6e9584} decor />
      <Caja p={[0.4, 0.45, -5.0]} s={[2.4, 0.9, 0.9]} color={0xf1ede4} rough={0.4} nombre="fregadero" />
      <Caja p={[0.4, 0.93, -5.0]} s={[2.5, 0.06, 1.0]} color={0xd8d2c4} rough={0.3} nombre="encimera" />
      <Palo2 a={[0.4, 0.95, -5.3]} b={[0.4, 1.35, -5.3]} r={0.025} />
      <Palo2 a={[0.4, 1.35, -5.3]} b={[0.4, 1.32, -5.0]} r={0.025} />
      {/* calendario de pared */}
      <group position={CALENDARIO}>
        <Cartel pos={[0, 0, 0]} ancho={1.0} alto={1.25} lineas={[`${diaVisible}`]} color="#2a2a2a" fondo="#f8f3e7" tam={260} />
        <Cartel pos={[0, 0.48, 0.005]} ancho={1.0} alto={0.3} lineas={["ESPAÑA · AÑOS 50"]} color="#fff6e6" fondo="#b3372c" tam={70} />
        {hojas.map((h) =>
          h.u > 0 && h.u < 1.2 ? (
            <group key={h.i} position={[h.u * 0.6 * (h.i % 2 ? 1 : -1), -2.2 * h.u * h.u + 0.4 * h.u, 0.05 + h.u * 0.9]} rotation={[h.u * 2.2, h.u * 1.5 * (h.i % 2 ? 1 : -1), h.u]}>
              <Cartel pos={[0, -0.12, 0]} ancho={1.0} alto={0.95} lineas={[`${h.dia}`]} color="#2a2a2a" fondo="#f8f3e7" tam={260} />
            </group>
          ) : null,
        )}
      </group>
      <Lampara p={[0, 4.4, -1]} fuerza={6} dist={8} />
      {/* la mujer friega de rodillas, con un trapo */}
      <Stickman id="mujer" tipo="mujer" pose={mujer}>
        <mesh position={trapo} rotation={[0, w * 0.2, 0]} castShadow>
          <boxGeometry args={[0.3, 0.025, 0.22]} />
          <meshStandardMaterial color={0xd9cfb6} roughness={0.95} />
        </mesh>
      </Stickman>
      <Cubo pos={[1.3, 0, 0.55]} tipo="simple" escala={0.9} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.005, 0.5]}>
        <circleGeometry args={[0.55, 32]} />
        <meshStandardMaterial color={0x8a8678} roughness={0.05} transparent opacity={0.35} />
      </mesh>
    </group>
  );
};

/* ═════════════ TALLER de Zaragoza, de noche: monta la fregona ═════════════ */
const BANCO = 0.97; // alto del tablero
const BANCO_Z = 0.05; // centro del banco (fondo 1,0: de −0,45 a 0,55)
const ING_TALLER: V3 = [0.3, 0, -0.8]; // DETRÁS del banco, sin tocarlo (el cuerpo mide 0,16 de radio)
const PEANA_T: V3 = [0.3, 0, 1.45];
const CARTEL_1956: V3 = [0.3, 3.0, -2.9];
export const estadoTaller = (t: number) => {
  const hPalo = caida(t - TT.palo2, 2.6);
  const hTiras = caida(t - TT.tiras2, 2.2, 22, 0.25, 1);
  const uMonta = suave(t, 28.9, 29.6);
  const uNace = suave(t, TT.nace - 0.2, TT.nace + 0.7);
  const cabBanco: V3 = [1.0, BANCO + 0.03, BANCO_Z];
  const manBanco: V3 = [-0.45, BANCO + 0.03, BANCO_Z];
  const topePeana = 0.95;
  const ang = (t - TT.nace) * 2.2;
  const cabPeana: V3 = [PEANA_T[0], topePeana + 0.02, PEANA_T[2]];
  const manPeana: V3 = [PEANA_T[0] + 0.13 * Math.cos(ang), topePeana + 1.45, PEANA_T[2] + 0.13 * Math.sin(ang)];
  // vuela de frente hacia la cámara (por delante del banco), nunca hacia el ingeniero
  const vuelo = Math.sin(Math.PI * uNace) * 0.7;
  const cab: V3 = [mix(cabBanco[0], cabPeana[0], uNace), mix(cabBanco[1], cabPeana[1], uNace) + vuelo, mix(cabBanco[2], cabPeana[2], uNace)];
  const man: V3 = [mix(manBanco[0], manPeana[0], uNace), mix(manBanco[1], manPeana[1], uNace) + vuelo, mix(manBanco[2], manPeana[2], uNace)];
  const monton: V3 = [1.35, BANCO + hTiras, 0.35];
  const tirasCab = medio(monton, cabBanco, uMonta);
  const tirasMan: V3 = medio([monton[0], monton[1] + 1, monton[2]], manBanco, uMonta);
  const xCubo = mix(4.2, 2.1, sale(t, TT.cubo2 - 0.05, TT.cubo2 + 0.6));
  // el ingeniero trabaja con las manos ENCIMA del tablero (nunca dentro)
  const feliz = t > TT.nace;
  const trabaja = t < TT.y1956 - 0.1;
  const sobre = (x: number, z: number): V3 => alPersonaje({ pos: ING_TALLER, giro: 0 }, [x, BANCO + 0.06, z]);
  const w = t * 7;
  let manoD: V3 | null = null, manoI: V3 | null = null;
  if (trabaja && t > TT.zaragoza + 1.0) {
    const objetivo = t > 28.7 ? cabBanco[0] - 0.2 : t > TT.tiras2 ? 0.85 : 0.3;
    manoD = sobre(objetivo + 0.08 * Math.sin(w), -0.3 + 0.05 * Math.cos(w));
    manoI = sobre(objetivo - 0.45 + 0.06 * Math.cos(w * 0.8), -0.32);
  }
  const ing: Pose = {
    pos: ING_TALLER, giro: 0, inclina: trabaja ? 0.14 : 0,
    cara: feliz ? "feliz" : t > TT.palo2 && t < TT.y1956 ? "concentrado" : "normal",
    cabeza: { cabeceo: trabaja ? 0.3 : feliz ? -0.1 : -0.25, giro: t > TT.cubo2 && t < 28.6 ? 0.5 : 0 },
    manoD, manoI,
    brazoI: feliz ? { a: 2.7, r: 0.35, c: 0.3 } : { a: 0.1, r: 0.15, c: 0.2 },
    brazoD: feliz ? { a: 2.7, r: 0.35, c: 0.3 } : { a: 0.1, r: 0.15, c: 0.2 },
  };
  return { ing: vivo(ing, t, 4), hPalo, hTiras, uMonta, uNace, cabBanco, manBanco, cab, man, tirasCab, tirasMan, xCubo, topePeana };
};
const Taller: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const e = estadoTaller(t);
  const flexo = t > TT.zaragoza + 0.25 ? 1 : 0;
  const peana = sale(t, TT.nace - 0.45, TT.nace + 0.15);
  const tc = t - TT.y1956;
  let yCartel = 8, rCartel = 0;
  if (tc > 0) {
    if (tc < 0.3) yCartel = 7.2 - 4.2 * (tc / 0.3) ** 2;
    else {
      const u = tc - 0.3;
      yCartel = CARTEL_1956[1] - 0.35 * Math.exp(-5 * u) * Math.sin(16 * u);
      rCartel = 0.1 * Math.exp(-2.5 * u) * Math.sin(7 * u);
    }
  }
  return (
    <group>
      <Suelo ancho={14} fondo={10} z={-0.5} map={tx.tablas} rough={0.7} />
      <Pared ancho={14} alto={6} z={-3.5} map={tx.ladrillo} />
      {/* ventana de noche con luna */}
      <group position={[3.4, 2.7, -3.45]}>
        <mesh>
          <planeGeometry args={[1.6, 1.4]} />
          <meshBasicMaterial color={0x1a2650} />
        </mesh>
        <mesh position={[0.35, 0.3, 0.01]}>
          <circleGeometry args={[0.16, 24]} />
          <meshBasicMaterial color={new THREE.Color(0xf3f0dc).multiplyScalar(1.8)} toneMapped={false} />
        </mesh>
        <Caja p={[0, 0, 0.03]} s={[1.7, 0.07, 0.05]} color={0x2a1c12} decor />
        <Caja p={[0, 0, 0.03]} s={[0.07, 1.5, 0.05]} color={0x2a1c12} decor />
      </group>
      <Cartel pos={[-3.3, 2.6, -3.44]} ancho={2.2} alto={0.8} lineas={["ZARAGOZA"]} color="#f5e9cf" fondo="#8a2b22" borde="#f5e9cf" tam={150} brillo={0.4 * Math.sin(Math.PI * clamp((t - TT.zaragoza) / 1.4))} />
      {/* banco de trabajo con faldón delante: las piernas del ingeniero quedan DETRÁS, tapadas */}
      <Caja p={[0.3, BANCO - 0.04, BANCO_Z]} s={[3.0, 0.08, 1.0]} color={0x9a6b3f} rough={0.65} nombre="banco" />
      <Caja p={[0.3, (BANCO - 0.08) / 2 + 0.04, BANCO_Z + 0.47]} s={[2.9, BANCO - 0.16, 0.05]} color={0x7d5533} rough={0.7} nombre="banco" />
      {[-0.75, 0.3, 1.35].map((x, i) => (
        <Caja key={i} p={[x, 0.62, BANCO_Z + 0.5]} s={[0.7, 0.24, 0.02]} color={0x6a4629} decor />
      ))}
      {[[-1.1, -0.35], [1.7, -0.35]].map(([x, z], i) => (
        <Caja key={i} p={[x, (BANCO - 0.08) / 2, z]} s={[0.09, BANCO - 0.08, 0.09]} color={0x6e4a2c} nombre="banco" />
      ))}
      <Flexo pos={[-0.9, BANCO, -0.2]} encendido={flexo} />
      <pointLight position={[0.3, 2.3, 1.2]} color={0xffb877} intensity={5 * flexo} distance={6} decay={1.6} />
      {/* panel de herramientas */}
      <Caja p={[0.3, 2.3, -3.42]} s={[2.4, 1.2, 0.04]} color={0x6e5233} nombre="panel" />
      {[[-0.5, 0.1], [0.3, -0.1], [1.0, 0.15]].map(([x, y], i) => (
        <Caja key={i} p={[0.3 + x, 2.3 + y, -3.37]} s={[0.08, 0.7 - i * 0.12, 0.04]} color={0x3a3a3a} rough={0.4} metal={0.6} decor />
      ))}
      {/* el cartel que cae: 1956 */}
      {tc > 0 ? (
        <group position={[CARTEL_1956[0], yCartel, CARTEL_1956[2]]} rotation={[0, 0, rCartel]}>
          <Cartel pos={[0, 0, 0]} ancho={2.3} alto={1.05} lineas={["1956"]} color="#fbe9c4" fondo="#6e4524" borde="#e9c37c" tam={320} brillo={0.3} />
          <Palo2 a={[-0.8, 0.5, 0]} b={[-0.8, 5, 0]} r={0.015} />
          <Palo2 a={[0.8, 0.5, 0]} b={[0.8, 5, 0]} r={0.015} />
        </group>
      ) : null}
      {/* piezas, cada una cuando la voz la nombra */}
      {t > TT.palo2 && e.uMonta < 1 ? (
        <group position={[0, e.hPalo, 0]}>
          <Fregona cabeza={e.cabBanco} mango={e.manBanco} tiras={0} brilloPalo={pulso(t, TT.palo2)} />
        </group>
      ) : null}
      {t > TT.tiras2 && e.uMonta < 1 ? <Fregona cabeza={e.tirasCab} mango={e.tirasMan} palo={0} suelo={BANCO} brilloTiras={pulso(t, TT.tiras2)} /> : null}
      {e.uMonta >= 1 ? <Fregona cabeza={e.cab} mango={e.man} suelo={e.uNace > 0.95 ? e.topePeana : e.uNace < 0.05 ? BANCO : -1} t={t} meneo={e.uNace > 0 && e.uNace < 1 ? 1 : 0} /> : null}
      {t > TT.cubo2 - 0.05 ? <Cubo pos={[e.xCubo, 0, 0.95]} tipo="escurridor" rot={-(e.xCubo - 2.1) * 1.2} /> : null}
      <Peana pos={PEANA_T} sube={peana} />
      <Destellos c={[PEANA_T[0], 1.6, PEANA_T[2]]} t={t} a={TT.nace} dur={1.5} radio={0.8} />
      <Stickman id="ingeniero" tipo="ingeniero" pose={e.ing} />
    </group>
  );
};

/* ═════════════ CALLE: millones de casas ═════════════ */
const EDIFICIOS = [
  { x: -5.0, alto: 10.5, color: 0xc9a66b },
  { x: 0, alto: 11.5, color: 0xb8664a },
  { x: 5.0, alto: 9.5, color: 0xe1d3b3 },
];
const VENTANA_HEROE: V3 = [0, 4.2, -1.45];
const Calle: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const apaga = (x: number, y: number) => (t > TT.giro ? suave(t, TT.giro + 0.1 + (x + 7) * 0.05 + y * 0.03, TT.giro + 0.35 + (x + 7) * 0.05 + y * 0.03) : 0);
  return (
    <group>
      <mesh position={[0, 7, -14]}>
        <planeGeometry args={[60, 30]} />
        <meshBasicMaterial map={tx.cielo} />
      </mesh>
      <Suelo ancho={30} fondo={20} z={4} map={tx.asfalto} rough={0.75} />
      <Caja p={[0, 0.08, 0.2]} s={[16, 0.16, 3.2]} color={0x9a948a} rough={0.8} decor />
      {EDIFICIOS.map((e, b) => (
        <group key={b} position={[e.x, 0, -3]}>
          <Caja p={[0, e.alto / 2, 0]} s={[4.8, e.alto, 3]} color={e.color} rough={0.85} nombre="edificio" />
          {Array.from({ length: 4 }, (_, fila) =>
            Array.from({ length: 3 }, (_, col) => {
              const x = (col - 1) * 1.45;
              const y = 1.6 + fila * 2.6;
              if (y > e.alto - 1) return null;
              const heroe = b === 1 && col === 1 && fila === 1;
              const luz = heroe ? 1 : 1 - apaga(e.x + x, fila);
              const parpadeo = 0.85 + 0.15 * Math.sin(t * 3 + b * 7 + col * 3 + fila);
              return (
                <group key={`${fila}-${col}`} position={[x, y, 1.52]}>
                  <mesh position={[0, 0, 0.004]}>
                    <planeGeometry args={[0.95, 1.25]} />
                    <meshBasicMaterial color={new THREE.Color(0xffc57a).multiplyScalar(0.15 + 1.7 * luz * parpadeo)} toneMapped={false} />
                  </mesh>
                  <Caja p={[0, 0.64, 0.03]} s={[1.1, 0.07, 0.06]} color={0xf1ebdf} decor />
                  <Caja p={[0, -0.63, 0.04]} s={[1.15, 0.08, 0.16]} color={0xf1ebdf} decor />
                  {heroe ? (
                    <Fregona cabeza={[0.18, -0.6, 0.02]} mango={[-0.12, 0.55, -0.05]} />
                  ) : (
                    <group position={[0.2, -0.35, 0.0]} rotation={[0, 0, 0.25]}>
                      <mesh position={[0, 0.35, 0]}>
                        <cylinderGeometry args={[0.018, 0.018, 0.8, 6]} />
                        <meshBasicMaterial color={0x3a2a1c} />
                      </mesh>
                      <mesh position={[0, -0.12, 0]}>
                        <coneGeometry args={[0.13, 0.22, 10]} />
                        <meshBasicMaterial color={0x5a4c3c} />
                      </mesh>
                    </group>
                  )}
                </group>
              );
            }),
          )}
        </group>
      ))}
      {[-7.6, 7.6].map((x, i) => (
        <group key={i} position={[x, 0, 1.4]}>
          <Palo2 a={[0, 0, 0]} b={[0, 4.2, 0]} r={0.06} />
          <mesh position={[0, 4.25, 0]}>
            <sphereGeometry args={[0.22, 16, 10]} />
            <meshBasicMaterial color={new THREE.Color(0xffe0a0).multiplyScalar(2.4)} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 4.0, 0.3]} color={0xffd08a} intensity={14} distance={10} decay={1.5} />
        </group>
      ))}
    </group>
  );
};

/* ═════════════ HOSPITAL: el giro ═════════════ */
const ING_HOSP: V3 = [-0.9, 0, 0.5];
const PEANA_H: V3 = [0.7, 0, 1.0];
const PATENTE_LOCAL: V3 = [-0.3, 1.25, 0.42];
export const estadoHospital = (t: number) => {
  const guino = t > 39.0 && t < 39.6;
  const mira = suave(t, 38.7, 39.1);
  const papel = pop(t, TT.patento - 0.3, 0.4);
  const ing: Pose = {
    pos: ING_HOSP, giro: mix(0.9, 0.55, mira), cara: guino ? "guino" : t > TT.jeringuilla ? "feliz" : "normal",
    cabeza: { giro: mix(0.35, 0.05, mira), cabeceo: 0.04 },
    manoI: papel > 0.01 ? [-0.32, 1.15, 0.38] : null,
    brazoI: { a: 0.05, r: 0.12, c: 0.2 },
    brazoD: t > TT.jeringuilla ? { a: 1.2, r: 0.55, c: 0.6 } : { a: 0.05, r: 0.12, c: 0.2 },
  };
  return { ing: vivo(ing, t, 6), papel };
};
const Hospital: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const { ing, papel } = estadoHospital(t);
  const morf = suave(t, TT.jeringuilla - 0.15, TT.jeringuilla + 0.35);
  const ang = t * 1.6;
  const tope = 0.95;
  return (
    <group>
      <Suelo ancho={16} fondo={12} z={-1} map={tx.baldosaHospital} rough={0.25} />
      <Pared ancho={16} alto={5} z={-4.2} color={0xdfe9e8} />
      <Caja p={[0, 0.55, -4.18]} s={[16, 1.1, 0.04]} color={0x8fd0c8} rough={0.4} decor />
      <Cartel pos={[1.0, 3.5, -4.15]} ancho={3.6} alto={0.9} lineas={["+ HOSPITAL"]} color="#18a594" fondo="#ffffff" tam={170} luz brillo={0.2} />
      <group position={[-4.2, 0, -2.3]}>
        <Caja p={[0, 0.55, 0]} s={[2.1, 0.22, 1.0]} color={0xffffff} rough={0.6} nombre="cama" />
        <Caja p={[0.75, 0.72, 0]} s={[0.45, 0.14, 0.8]} color={0xeef3f6} rough={0.7} nombre="cama" />
        {[[-1, -0.45], [-1, 0.45], [1, -0.45], [1, 0.45]].map(([x, z], i) => (
          <Palo2 key={i} a={[x, 0, z]} b={[x, 0.85, z]} r={0.03} />
        ))}
      </group>
      <group position={[-2.6, 0, -2.9]}>
        <Palo2 a={[0, 0, 0]} b={[0, 2.1, 0]} r={0.02} />
        <mesh position={[0, 1.8, 0.05]}>
          <capsuleGeometry args={[0.12, 0.2, 6, 12]} />
          <meshPhysicalMaterial color={0xeaf6ff} transmission={0.7} roughness={0.1} thickness={0.1} />
        </mesh>
      </group>
      <Caja p={[4.4, 1.0, -3.6]} s={[1.6, 2.0, 0.8]} color={0xf6f8f8} rough={0.35} nombre="armario" />
      {[[-3, 0], [0.5, 0.5], [4, -0.5]].map(([x, z], i) => (
        <group key={i} position={[x, 4.6, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.8, 0.5]} />
            <meshBasicMaterial color={new THREE.Color(0xf2fbff).multiplyScalar(2)} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, -0.3, 0]} color={0xeef8ff} intensity={5} distance={9} decay={1.5} />
        </group>
      ))}
      <Peana pos={PEANA_H} />
      {morf < 1 ? (
        <group position={[PEANA_H[0], tope, PEANA_H[2]]} scale={1 - morf}>
          <Fregona cabeza={[0, 0.02, 0]} mango={[0.12 * Math.cos(ang), 1.45, 0.12 * Math.sin(ang)]} suelo={0} />
        </group>
      ) : null}
      {morf > 0 ? <Jeringuilla pos={[PEANA_H[0], tope + 0.98 * morf + 0.1 * Math.sin(t * 2), PEANA_H[2]]} escala={morf} rot={[0, ang * 0.6, 0.12]} /> : null}
      <Destellos c={[PEANA_H[0], 1.7, PEANA_H[2]]} t={t} a={TT.jeringuilla - 0.1} dur={1.6} radio={0.75} />
      <Stickman id="ingeniero" tipo="ingeniero" pose={ing}>
        {papel > 0.01 ? <Patente pos={PATENTE_LOCAL} rot={[-0.2, 0.3, 0]} escala={papel} sello={suave(t, TT.patento + 0.3, TT.patento + 0.6)} /> : null}
      </Stickman>
    </group>
  );
};

/* ═════════════ TU COCINA (la de hoy): el personaje de Vive de lo Tuyo friega y guiña ═════════════ */
const RAUL_POS: V3 = [0, 0, 0.4];
export const estadoTuCocina = (t: number) => {
  const f = fregar(RAUL_POS, 0.35, t, 0.7);
  const guino = t > 40.95 && t < 41.45;
  const pose: Pose = { ...f.pose, cara: guino ? "guino" : "feliz", inclina: 0.16, cabeza: { cabeceo: -0.05, giro: -0.25 + 0.1 * Math.sin(t * 3) } };
  return { raul: vivo(pose, t, 7), cab: f.cab, man: f.man };
};
const TuCocina: React.FC<{ t: number }> = ({ t }) => {
  const tx = T();
  const e = estadoTuCocina(t);
  return (
    <group>
      <Suelo ancho={14} fondo={10} z={-0.5} map={tx.tablas} rough={0.35} color={0xffe9cf} />
      <Pared ancho={14} alto={5} z={-3.2} color={0xf2ede4} />
      {/* muebles de cocina de ahora, blancos con encimera de madera */}
      <Caja p={[-0.6, 0.45, -2.85]} s={[4.2, 0.9, 0.65]} color={0xfafafa} rough={0.35} nombre="muebles" />
      <Caja p={[-0.6, 0.93, -2.82]} s={[4.3, 0.06, 0.72]} color={0xc8a27a} rough={0.45} nombre="encimera" />
      <Caja p={[-0.6, 2.35, -3.0]} s={[4.2, 0.8, 0.35]} color={0xfafafa} rough={0.35} nombre="altillos" />
      <Caja p={[2.45, 1.0, -2.8]} s={[0.9, 2.0, 0.7]} color={0xdfe3e6} rough={0.25} metal={0.4} nombre="nevera" />
      {[-2.0, -0.6, 0.8].map((x, i) => (
        <Caja key={i} p={[x, 0.62, -2.52]} s={[0.4, 0.025, 0.02]} color={0x2b2b2b} metal={0.6} decor />
      ))}
      {/* planta y ventana con sol */}
      <group position={[-3.6, 2.2, -3.15]}>
        <mesh>
          <planeGeometry args={[1.5, 1.4]} />
          <meshBasicMaterial color={new THREE.Color(0xfff2d6).multiplyScalar(1.7)} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[-1.9, 1.08, -2.8]} castShadow>
        <cylinderGeometry args={[0.12, 0.1, 0.22, 20]} />
        <meshStandardMaterial color={0xc6f94d} roughness={0.5} />
      </mesh>
      <mesh position={[-1.9, 1.35, -2.8]} castShadow>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshStandardMaterial color={0x3f8a3a} roughness={0.8} />
      </mesh>
      <pointLight position={[-2.5, 2.4, -1.5]} color={0xfff0d8} intensity={9} distance={9} decay={1.6} />
      <Lampara p={[0.4, 4.2, -0.6]} fuerza={5} dist={8} />
      <Stickman id="raul" tipo="vdlt" pose={e.raul}>
        <Fregona cabeza={e.cab} mango={e.man} t={t} meneo={1} />
      </Stickman>
      <Cubo pos={[1.35, 0, 0.9]} tipo="escurridor" rot={-0.5} />
    </group>
  );
};

/* ═════════════ A QUIÉN MIRA LA CÁMARA: sujetos de cada sala ═════════════ */
const actor = (pose: Pose): InfoSujeto => ({ p: cabezaDe(pose), mira: pose.giro + (pose.cabeza?.giro ?? 0) * 0.6, actor: true });
const cosa = (p: V3, tam: number, mira = 0): InfoSujeto => ({ p, tam, mira });
export const sujetos: Sujetos = (sala, id, t) => {
  if (sala === "hangar") {
    const e = estadoHangar(t);
    const soldado = e.soldado;
    if (id === "soldado") return actor(soldado);
    if (id === "ingeniero") return actor(e.ingeniero);
    if (id === "fregona") return cosa(medio(deActor(soldado, e.fregona.cab), deActor(soldado, e.fregona.man), 0.3), 1.0, SOLDADO_GIRO);
    if (id === "palo") return cosa(medio(deActor(soldado, e.fregona.cab), deActor(soldado, e.fregona.man), 0.5), 0.95, SOLDADO_GIRO);
    if (id === "tiras") return cosa(deActor(soldado, [e.fregona.cab[0], 0.12, e.fregona.cab[2]]), 0.38, SOLDADO_GIRO + 0.6);
    if (id === "cubo") return cosa([CUBO_H[0], 0.5, CUBO_H[2]], 0.85, 0.2);
    if (id === "agua") return cosa([CUBO_H[0], 0.4, CUBO_H[2]], 0.22, 0.2);
    if (id === "brillo") return cosa(BRILLO, 0.7, 0.3);
    if (id === "placa") return cosa([PLACA[0], 1.5, PLACA[2]], 1.0, 0.75);
    if (id === "cartel") return cosa([-0.5, 4.0, -8.85], 5.4, 0);
    if (id === "hangar") return cosa([-0.6, 1.3, -1.3], 4.2, 0.25);
  }
  if (sala === "cocina") {
    const e = estadoCocina(t);
    if (id === "mujer") return actor(e.mujer);
    if (id === "trapo") return cosa(deActor(e.mujer, e.trapo), 0.42, MUJER_GIRO);
    if (id === "calendario") return cosa(CALENDARIO, 0.85, 0);
  }
  if (sala === "taller") {
    const e = estadoTaller(t);
    if (id === "ingeniero") return actor(e.ing);
    if (id === "taller") return cosa([0.0, 1.5, -1.0], 2.4, 0.2);
    if (id === "palo") { const m = medio(e.cabBanco, e.manBanco); return cosa([m[0], m[1] + Math.min(e.hPalo, 1.2), m[2]], 0.75, 0); }
    if (id === "tiras") return cosa([1.3, BANCO + 0.1, 0.3], 0.4, 0.3);
    if (id === "cubo") return cosa([2.1, 0.5, 0.95], 0.85, 0.3);
    if (id === "cartel") return cosa(CARTEL_1956, 1.6, 0);
    if (id === "peana") return cosa([PEANA_T[0], 1.55, PEANA_T[2]], 1.05, 0);
  }
  if (sala === "calle") {
    if (id === "ventana") return cosa(VENTANA_HEROE, 1.7, 0);
    if (id === "calle") return cosa([0, 5.2, -1.5], 6.2, 0);
  }
  if (sala === "hospital") {
    const e = estadoHospital(t);
    if (id === "ingeniero") return actor(e.ing);
    if (id === "patente") return cosa(deActor(e.ing, PATENTE_LOCAL), 0.42, e.ing.giro);
    if (id === "jeringuilla") return cosa([PEANA_H[0], 1.75, PEANA_H[2]], 0.75, 0);
    if (id === "hospital") return cosa([medio(e.ing.pos, PEANA_H, 0.5)[0], 1.5, medio(e.ing.pos, PEANA_H, 0.5)[2]], 3.0, 0);
  }
  if (sala === "tuCocina") {
    const e = estadoTuCocina(t);
    if (id === "raul") return actor(e.raul);
  }
  throw new Error(`No conozco el sujeto «${id}» en la sala «${sala}»`);
};

/* ═════════════ EL RODAJE: un plano por frase (sale de palabras.ts) ═════════════ */
export const PLANOS: PlanoCualquiera[] = [
  // «Un ingeniero de aviones miró a un soldado fregar y cambió tu cocina.»
  { t: 0, sala: "hangar", sujeto: "soldado", tipo: "entero", angulo: "izq", mov: "acercar" },
  { t: 2.15, sala: "hangar", sujeto: "fregona", tipo: "detalle", angulo: "frente", mov: "rodearDcha" },
  { t: 3.05, sala: "hangar", sujeto: "brillo", tipo: "detalle", altura: "alto", mov: "acercar" },
  // «Años cincuenta, Manuel Jalón, ingeniero aeronáutico español,»
  { t: 4.7, sala: "hangar", sujeto: "ingeniero", tipo: "primer", angulo: "dcha", mov: "acercar" },
  { t: 5.85, sala: "hangar", sujeto: "placa", tipo: "detalle", angulo: "dcha", mov: "rodearIzq" },
  { t: 6.6, sala: "hangar", sujeto: "ingeniero", tipo: "medio", angulo: "izq", mov: "rodearDcha" },
  // «visita bases aéreas de Estados Unidos y ve algo que no ha visto nunca.»
  { t: 8.3, sala: "hangar", sujeto: "cartel", tipo: "general", mov: "subir", llegada: 0.7 },
  { t: 10.15, sala: "hangar", sujeto: "ingeniero", tipo: "primer", angulo: "dcha", mov: "acercar" },
  // «Limpian hangares enormes de pie, con un palo, unas tiras y un cubo con rodillos para escurrir.»
  { t: 12.4, sala: "hangar", sujeto: "hangar", tipo: "general", altura: "alto", mov: "rodearDcha", llegada: 0.7 },
  { t: 14.6, sala: "hangar", sujeto: "palo", tipo: "detalle", angulo: "frente", mov: "subir" },
  { t: 15.45, sala: "hangar", sujeto: "tiras", tipo: "detalle", angulo: "dcha", mov: "acercar" },
  { t: 16.3, sala: "hangar", sujeto: "cubo", tipo: "detalle", angulo: "dcha", mov: "acercar" },
  { t: 17.25, sala: "hangar", sujeto: "agua", tipo: "detalle", altura: "alto", mov: "acercar", llegada: 0.6 },
  // «En España el suelo se friega de rodillas, con un trapo, todos los días.» (el agua tapa el corte)
  { t: 18.6, sala: "cocina", sujeto: "mujer", tipo: "medio", angulo: "izq", mov: "acercar", entrada: "corte" },
  { t: 20.6, sala: "cocina", sujeto: "trapo", tipo: "detalle", altura: "alto", mov: "rodearDcha" },
  { t: 21.6, sala: "cocina", sujeto: "calendario", tipo: "detalle", mov: "alejar" },
  // «Vuelve a Zaragoza y se pone a trastear.»
  { t: 23.2, sala: "taller", sujeto: "taller", tipo: "general", mov: "acercar", llegada: 0.6 },
  { t: 24.45, sala: "taller", sujeto: "ingeniero", tipo: "medio", angulo: "izq", mov: "acercar" },
  // «Un palo, tiras de algodón, un cubo con escurridor.»
  { t: 25.75, sala: "taller", sujeto: "palo", tipo: "detalle", angulo: "dcha", mov: "rodearDcha" },
  { t: 26.5, sala: "taller", sujeto: "tiras", tipo: "detalle", angulo: "dcha", mov: "acercar" },
  { t: 27.45, sala: "taller", sujeto: "cubo", tipo: "detalle", angulo: "dcha", mov: "rodearIzq" },
  { t: 28.6, sala: "taller", sujeto: "ingeniero", tipo: "medio", angulo: "dcha", mov: "acercar" },
  // «1956, nace la fregona.»
  { t: 29.85, sala: "taller", sujeto: "cartel", tipo: "detalle", mov: "acercar", llegada: 0.35 },
  { t: 30.8, sala: "taller", sujeto: "peana", tipo: "detalle", angulo: "izq", mov: "rodearDcha" },
  // «Hoy está en millones de casas, pero el giro llega después.»
  { t: 32.45, sala: "calle", sujeto: "ventana", tipo: "detalle", mov: "alejar" },
  { t: 33.6, sala: "calle", sujeto: "calle", tipo: "general", mov: "alejar", llegada: 0.9 },
  // «Ese mismo ingeniero patentó también una jeringuilla desechable.»
  { t: 35.75, sala: "hospital", sujeto: "ingeniero", tipo: "medio", angulo: "izq", mov: "acercar" },
  { t: 36.65, sala: "hospital", sujeto: "patente", tipo: "detalle", mov: "acercar" },
  { t: 37.5, sala: "hospital", sujeto: "jeringuilla", tipo: "detalle", altura: "bajo", mov: "subir" },
  { t: 38.75, sala: "hospital", sujeto: "ingeniero", tipo: "primer", angulo: "dcha", mov: "acercar" },
  // «Del hangar a tu cocina y de tu cocina al hospital.»
  { t: 39.45, sala: "hangar", sujeto: "hangar", tipo: "general", altura: "alto", mov: "rodearDcha", llegada: 0.5 },
  { t: 40.3, sala: "tuCocina", sujeto: "raul", tipo: "medio", angulo: "dcha", mov: "acercar", llegada: 0.55 },
  { t: 41.45, sala: "hospital", sujeto: "hospital", tipo: "general", mov: "acercar", llegada: 0.5 },
  // vuelta al principio: el short hace bucle
  { t: 42.95, sala: "hangar", sujeto: "soldado", tipo: "entero", angulo: "izq", mov: "quieto", llegada: 0.85 },
];
export const camara = (t: number) => camaraPorPlanos(PLANOS, t, sujetos);

/* ═════════════ vista de maqueta (el cierre) e hilo de luz ═════════════ */
const RUTA = new THREE.CatmullRomCurve3([
  enSala("hangar", [-0.3, 0.4, 1.9]),
  enSala("hangar", [3, 6, 3]),
  enSala("tuCocina", [3, 7, 2]),
  enSala("tuCocina", [0, 5.5, 2.5]),
  enSala("tuCocina", [-3, 7, 2]),
  enSala("taller", [0, 16, 3]),
  enSala("calle", [0, 16, 3]),
  enSala("hospital", [-3, 7, 2]),
  enSala("hospital", [0.7, 1.2, 1.0]),
]);
const TUBO = new THREE.TubeGeometry(RUTA, 500, 0.32, 10, false);
const MAT_HILO = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc6f94d).multiplyScalar(2.6), toneMapped: false });
const Hilo: React.FC<{ t: number }> = ({ t }) => {
  // hasta tu cocina con «a tu cocina»; hasta el hospital con «al hospital»
  const p = 0.3 * suave(t, TT.delHangar + 0.2, TT.aTuCocina) + 0.7 * suave(t, TT.deTuCocina, TT.hospital + 0.3);
  if (p <= 0.001) return null;
  TUBO.setDrawRange(0, Math.floor(p * 500) * 10 * 6);
  return <mesh geometry={TUBO} material={MAT_HILO} />;
};
const Etiqueta: React.FC<{ sala: Sala; texto: string; t: number; a: number; cam: THREE.Camera }> = ({ sala, texto, t, a, cam }) => {
  const k = pop(t, a, 0.4) * (1 - suave(t, 42.95, 43.2));
  if (k <= 0) return null;
  const p = enSala(sala, [0, 10, 2]);
  return (
    <group position={p} quaternion={cam.quaternion} scale={k * 15}>
      <Cartel pos={[0, 0, 0]} ancho={3.2} alto={0.8} lineas={[texto]} color="#0f1208" fondo="#c6f94d" tam={150} luz />
    </group>
  );
};

/* ═════════════ luz y entorno ═════════════ */
type Ambiente = { fondo: number; sol: number; solColor: number; hemi: number; niebla: [number, number] };
const AMB: Record<Sala, Ambiente> = {
  tuCocina: { fondo: 0x3c3a36, sol: 2.4, solColor: 0xfff1de, hemi: 0.6, niebla: [18, 45] },
  hangar: { fondo: 0x2e3338, sol: 2.3, solColor: 0xf1f3ff, hemi: 0.55, niebla: [26, 60] },
  cocina: { fondo: 0x3b2f25, sol: 2.6, solColor: 0xffe2b8, hemi: 0.5, niebla: [18, 45] },
  taller: { fondo: 0x0b0f1a, sol: 0.35, solColor: 0xb4c2ff, hemi: 0.2, niebla: [16, 40] },
  calle: { fondo: 0x0b1330, sol: 0.55, solColor: 0x9aaaff, hemi: 0.22, niebla: [26, 60] },
  hospital: { fondo: 0x8ea3a6, sol: 1.4, solColor: 0xf6fbff, hemi: 0.4, niebla: [20, 50] },
};
/** mezcla del ambiente según dónde mira la cámara (las salas van en fila a lo largo de −z) */
const ambiente = (z: number, alto: boolean) => {
  const orden = (Object.keys(SALAS) as Sala[]);
  let i = 0;
  while (i < orden.length - 1 && z < SALAS[orden[i + 1]]) i++;
  const a = orden[i], b = orden[Math.min(orden.length - 1, i + 1)];
  const k = a === b ? 0 : clamp((SALAS[a] - z) / (SALAS[a] - SALAS[b]));
  const kk = clamp((k - 0.3) / 0.4);
  const A = AMB[a], B = AMB[b];
  const col = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), kk);
  const r = { fondo: col(A.fondo, B.fondo), sol: mix(A.sol, B.sol, kk), solColor: col(A.solColor, B.solColor), hemi: mix(A.hemi, B.hemi, kk), niebla: [mix(A.niebla[0], B.niebla[0], kk), mix(A.niebla[1], B.niebla[1], kk)] as [number, number] };
  if (alto) { r.fondo = new THREE.Color(0x15120f); r.sol = 2.2; r.solColor = new THREE.Color(0xfff0dc); r.hemi = 0.6; r.niebla = [400, 900]; }
  return r;
};

export const Entorno: React.FC = () => {
  const { gl, scene } = useThree();
  React.useMemo(() => {
    const estudio = new THREE.Scene();
    estudio.add(new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x4a4540, side: THREE.BackSide })));
    const ventana = (w: number, h: number, p: [number, number, number], f: number, color: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(f), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(0, 0, 0); estudio.add(m);
    };
    ventana(9, 6, [-11, 3, 6], 6, 0xfff1dc);
    ventana(14, 3, [0, 6.8, 0], 1.6, 0xf4f8ff);
    ventana(6, 2, [0, -6.5, 8], 0.5, 0xd9b48a);
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(estudio, 0.02).texture;
    scene.environmentIntensity = 0.5;
    scene.fog = new THREE.Fog(0x000000, 20, 50);
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.toneMapping = THREE.AgXToneMapping;
    gl.toneMappingExposure = 1.2;
  }, [gl, scene]);
  return null;
};

const Luces: React.FC<{ look: THREE.Vector3; amb: ReturnType<typeof ambiente>; alto: boolean }> = ({ look, amb, alto }) => {
  const { scene } = useThree();
  const sol = React.useMemo(() => {
    const l = new THREE.DirectionalLight(0xffffff, 2);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.02;
    l.shadow.radius = 4;
    return l;
  }, []);
  const hemi = React.useMemo(() => new THREE.HemisphereLight(0xfff1dc, 0x3a2c22, 0.5), []);
  const c = sol.shadow.camera as THREE.OrthographicCamera;
  const ext = alto ? 95 : 9;
  if (c.right !== ext) { c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 0.5; c.far = alto ? 400 : 45; c.updateProjectionMatrix(); }
  sol.position.set(look.x + (alto ? 60 : 7), look.y + (alto ? 120 : 10), look.z + (alto ? 40 : 4));
  sol.target.position.copy(look);
  sol.target.updateMatrixWorld();
  sol.intensity = amb.sol;
  sol.color.copy(amb.solColor);
  hemi.intensity = amb.hemi;
  scene.background = amb.fondo;
  if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(amb.fondo); scene.fog.near = amb.niebla[0]; scene.fog.far = amb.niebla[1]; }
  return (
    <>
      <primitive object={sol} />
      <primitive object={sol.target} />
      <primitive object={hemi} />
    </>
  );
};

/* focos de las peanas: siempre existen (si cambia el número de luces, three recompila y el render va a tirones) */
const Foco: React.FC<{ sala: Sala; p: V3; on: number; color?: number }> = ({ sala, p, on, color = 0xfff4e0 }) => {
  const f = React.useMemo(() => new THREE.SpotLight(color, 0, 9, 0.38, 0.6, 1.2), [color]);
  f.position.copy(enSala(sala, [p[0] + 0.4, 4.6, p[2] + 0.8]));
  f.target.position.copy(enSala(sala, [p[0], 1, p[2]]));
  f.target.updateMatrixWorld();
  f.intensity = 60 * on;
  return (
    <>
      <primitive object={f} />
      <primitive object={f.target} />
    </>
  );
};

/* ═════════════ escena completa ═════════════ */
export const Mundo: React.FC<{ t: number; pos: THREE.Vector3; look: THREE.Vector3 }> = ({ t, pos, look }) => {
  const { camera } = useThree();
  const alto = pos.y > 25;
  const amb = ambiente(look.z, alto);
  const cerca = (s: Sala) => alto || Math.abs(SALAS[s] - look.z) < 24 || Math.abs(SALAS[s] - pos.z) < 18;
  const sala = (s: Sala, el: React.ReactNode) => (
    <group key={s} position={[0, 0, SALAS[s]]} rotation={[0, ROT_SALA, 0]} visible={cerca(s)}>
      {el}
    </group>
  );
  return (
    <>
      <Luces look={look} amb={amb} alto={alto} />
      <Foco sala="taller" p={PEANA_T} on={suave(t, TT.nace - 0.1, TT.nace + 0.3) * (1 - suave(t, 32.3, 32.6))} />
      <Foco sala="hospital" p={PEANA_H} on={0.5 * suave(t, 36.0, 36.6)} color={0xf2fbff} />
      {/* mesa enorme bajo las maquetas */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, -45]} receiveShadow>
        <planeGeometry args={[700, 700]} />
        <meshStandardMaterial color={0x221d19} roughness={0.92} />
      </mesh>
      {sala("tuCocina", <TuCocina t={t} />)}
      {sala("hangar", <Hangar t={t} />)}
      {sala("cocina", <Cocina t={t} />)}
      {sala("taller", <Taller t={t} />)}
      {sala("calle", <Calle t={t} />)}
      {sala("hospital", <Hospital t={t} />)}
      {alto || t > TT.delHangar ? (
        <>
          <Etiqueta sala="hangar" texto="HANGAR" t={t} a={39.72} cam={camera} />
          <Etiqueta sala="tuCocina" texto="TU COCINA" t={t} a={TT.aTuCocina + 0.12} cam={camera} />
          <Etiqueta sala="hospital" texto="HOSPITAL" t={t} a={TT.hospital} cam={camera} />
        </>
      ) : null}
    </>
  );
};
