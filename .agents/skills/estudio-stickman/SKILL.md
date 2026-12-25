---
name: estudio-stickman
description: Hace shorts verticales (1080x1920) de historias reales con un stickman de dibujo metido en un mundo 3D, con cámara que se coloca sola por planos, subtítulos, la voz del usuario y música y efectos propios (sin Content ID). Úsala cuando pidan un short de stickman, una historia animada, «hazme un short de esta historia», cambiar el personaje o arreglar un short que «atraviesa cosas» o tiene «planos malos».
---

# Estudio Stickman (v4)

Esta carpeta es un proyecto de Remotion + Three.js que ya funciona. El ejemplo es el short «La fregona» (`src/`). Para un short nuevo **se copia el ejemplo y se cambian las salas, los personajes y los planos**: nunca se empieza de cero.

## Las 3 normas que no se rompen
1. **Nunca escribas coordenadas de cámara.** La cámara se coloca sola: tú solo dices el PLANO (a quién se mira y cómo) en la lista `PLANOS` de `src/mundo.tsx`.
2. **Nada atraviesa nada y nada se quema.** Antes de renderizar, `npm run revisar` tiene que decir «✅ Todo bien». Si avisa de algo, se arregla y se vuelve a revisar. No se renderiza con avisos.
3. **Sonido sin Content ID y sin estridencias.** `npm run sonidos` deja la música (la hace el kit) y los efectos, que son grabaciones reales con licencia CC0 del banco `tools/banco` (ver `LICENCIAS.md`). No descargues canciones ni efectos de internet y no fabriques efectos con código: los sintetizados suenan estridentes.

## Los personajes son DIBUJOS (no los cambies a 3D)
La cabeza, la cara y la ropa de cada personaje están dibujadas a mano (`src/dibujoPersonaje.ts`) y se pegan en el mundo 3D como un recorte de cartulina que siempre mira a la cámara: contorno de tinta irregular, sombra pintada y cara con su gesto. Al girar, la cara se va hacia donde mira; de espaldas se ve la nuca. Por dentro llevan un cuerpo invisible que da la sombra y que usa el revisor.
- **No añadas esferas, cápsulas ni piezas 3D a un personaje** (ni gorros, ni pelo, ni gafas): todo eso se elige en su línea de `ASPECTO`.
- **No cambies `ADELANTE_ROPA` ni `ADELANTE_CABEZA`** en `src/personaje.tsx`: ordenan las capas (palos detrás, ropa encima, cabeza encima de todo).

## El look dibujado del mundo (viene puesto: no lo quites)
`src/dibujo.ts` hace que el 3D del mundo parezca dibujado a mano: pincelada en las superficies, línea de tinta fina alrededor de muebles y objetos (no tiembla), fondo desenfocado como en cine y color cálido con grano de papel. Funciona solo, sin tocar los objetos. Para que luzca:
- **Construye los objetos con piezas de verdad**, no con dibujos pegados: la línea de tinta sale donde cambia la forma (una caja encima de otra, una pata, un borde). Lo que está solo pintado en una textura no lleva línea.
- **Letras de los carteles grandes** (`tam` de 110 o más): la pincelada se come las letras pequeñas.
- Si hay que retocar el estilo, cambia solo los números de `ESTILO` en `src/dibujo.ts` (grosor de la línea, pincel, desenfoque, saturación). No quites `<Efectos />` ni sus pases, y no vuelvas a poner la oclusión ambiental (GTAO): mancha alrededor de los personajes.

## Reglas que hacen que el short retenga
1. **La primera frase** dice a alguien haciendo algo, en menos de 15 palabras. Máximo 3 cifras en todo el short. Giro al final y última frase que se pueda citar.
2. **Un plano por frase o por sustantivo.** Cuando la voz dice «palo», hay un plano detalle del palo (y el palo cae, brilla o lo señalan).
3. **Los carteles van dentro del mundo** (pintados en la pared, en una placa, en un calendario), nunca pegados encima.
4. **El último plano repite el primero** para que el short haga bucle.

## Pasos (en este orden)
1. **Comprobar que funciona:** `npm install` y luego `npm run comprobar` (no debe dar errores en `src/`).
2. **Voz:** el usuario pone su voz en `public/stickman/voz.wav` (por ejemplo, la de Google AI Studio, «Generate speech»).
3. **Tiempos de cada palabra:** transcribe la voz con Whisper (si no está instalado: `npx @remotion/install-whisper-cpp`) y escribe `src/palabras.ts` con `[palabra, inicio, fin]` en segundos. De aquí salen los subtítulos y los tiempos de todo.
4. **Tiempos clave:** en `src/mundo.tsx`, `TT` tiene un tiempo por cada sustantivo importante (sale de `palabras.ts`). `TT.FIN` = duración de la voz + 0,7 s.
5. **Salas:** una sala por lugar de la historia (`SALAS` en `src/base.ts`, separadas 30 unidades). Cada sala tiene:
   - una función `estadoX(t)` que devuelve dónde está cada personaje y cada objeto en el segundo `t` (copia `estadoHangar` o `estadoTaller`);
   - un componente que pinta suelo, paredes, muebles y llama a `estadoX(t)`;
   - sus sujetos en `sujetos(sala, id, t)`: cada personaje con `actor(pose)` y cada objeto con `cosa(posición, tamaño_en_metros, giro)`.
   Los muebles se hacen con `<Caja nombre="mesa" …/>` (así el revisor sabe que no se pueden atravesar) y las paredes con `<Pared …/>`.
   **Luces:** la sala ya viene iluminada. Si un objeto da luz (una lámpara, una pantalla, algo que brilla), su `pointLight` va con `intensity` de 2 como mucho y a más de 0,5 m de lo que ilumina, y los materiales que brillan con `emissiveIntensity` de 0,6 como mucho. Una luz fuerte pegada a algo blanco (un papel, una pared) quema la imagen: sale blanca y no se ve lo que cuenta la voz.
6. **Personajes:** `<Stickman id="ingeniero" tipo="ingeniero" pose={vivo(pose, t)}>`. El `tipo` es uno de la tabla `ASPECTO` de `src/personaje.tsx` (soldado, ingeniero, mujer, vdlt, maestra, alumno, artesano o uno nuevo: mira «Personaje propio»). `vivo()` le da respiración y parpadeo. Las manos van a un punto con `manoD`/`manoI`: si se apoyan en una mesa, el punto va ENCIMA del tablero (altura del tablero + 0,06). Movimientos listos: `andar(fase)` y `deRodillas()`. **Lo que toca, a su alcance:** el brazo mide 0,68 m desde el hombro. De rodillas fregando o frotando, el objeto va justo delante de las rodillas (a unos 0,25 m) y el personaje inclinado (`inclina` entre 0,5 y 0,7); las dos manos, encima del objeto. Caras: `normal`, `sorpresa`, `guino`, `parpadeo`, `concentrado`, `feliz`.
7. **Planos:** la lista `PLANOS`, uno por frase o sustantivo, con el segundo en que empieza:
   ```ts
   { t: 4.7, sala: "hangar", sujeto: "ingeniero", tipo: "primer", angulo: "dcha", mov: "acercar" },
   { t: 5.85, sala: "hangar", sujeto: "placa", tipo: "detalle", angulo: "dcha", mov: "rodearIzq" },
   ```
   - `tipo`: `general` (la sala entera) · `entero` (el personaje de pies a cabeza) · `medio` (de cintura para arriba) · `primer` (la cara) · `detalle` (un objeto) · `dron` (desde muy arriba).
   - `angulo` (desde dónde se mira, respecto a hacia dónde mira el sujeto): `frente` · `izq` · `dcha` · `perfilIzq` · `perfilDcha` · `espalda`.
   - `altura`: `normal` · `bajo` (desde abajo, da importancia) · `alto` (desde arriba).
   - `mov`: `acercar` · `alejar` · `rodearIzq` · `rodearDcha` · `subir` · `bajar` · `quieto`.
   - `entrada`: dentro de la misma sala la cámara se desliza; entre salas hace un barrido rápido. `corte` para cortar en seco (por ejemplo, cuando el agua tapa la pantalla).
   La cara siempre queda en el tercio de arriba, lejos de los subtítulos.
8. **Sonidos:** `npm run sonidos` (cambia el 44 del `package.json` por la duración del short). En `src/Fregona.tsx`, la lista `SONIDOS` dice qué efecto suena en qué segundo: `whoosh` en los barridos (el kit turna cuatro grabaciones distintas para que nunca suene el mismo seguido; pon como mucho uno cada 3 segundos), `pop` cuando aparece un objeto, `golpe` cuando cae algo, `logro` en el momento clave, `sub` en el giro. Los efectos van a mitad de volumen que la voz (0,3 aprox.) y la música muy baja (0,16).
9. **Revisión automática:** `npm run revisar`. Tarda unos minutos y escribe `revision/informe.txt` (qué falla y en qué segundo) y `revision/hoja.html` (un fotograma de cada plano). Arregla cada aviso:
   - «X se mete en «mueble»»: separa al personaje del mueble (su `pos`) o sube su mano para que quede encima.
   - «la cámara está dentro de…» o «detrás de una pared»: cambia el `angulo` del plano.
   - «a X le tapa la cara…» o «a «objeto» lo tapa…»: cambia el `angulo` (prueba `izq` ↔ `dcha`) o mueve lo que estorba.
   - «se sale del cuadro» o «demasiado pequeño»: cambia el `tipo` (más abierto o más cerrado).
   - «la imagen se quema»: baja la `intensity` de la luz que se enciende en ese segundo (2 como mucho) y aléjala; si es un material que brilla, baja su `emissiveIntensity`.
   - «la imagen sale casi negra»: falta luz en esa sala o la cámara mira a una pared oscura.
   - «la mano de X no llega a donde la mandas»: lo que toca está demasiado lejos. Acerca el objeto al personaje (o el personaje al objeto) o inclínalo más. Si friega, frota, escribe o coge algo, la mano tiene que tocarlo.
   Después **abre `revision/hoja.html` y míralo foto a foto**: el revisor no ve si un plano es feo o aburrido. Que en cada plano se vea lo que dice la voz. Di en tu respuesta qué has mirado y qué has cambiado.
10. **Render:** solo con «✅ Todo bien»: `npm run render` → `out/fregona.mp4` (cambia el nombre en el `package.json` si quieres). Al final deja el sonido a -16 LUFS él solo; no hay que tocar nada.

## Si algo falla
- Pantalla negra o error de WebGL al renderizar: añade `--gl=angle` (ya está en `npm run render`).
- «No conozco el sujeto «X» en la sala «Y»»: falta ese `id` en `sujetos()`.
- Un objeto que cae o se mueve no sale en su plano detalle: su sujeto tiene que seguir la misma posición que se pinta (usa la misma cuenta que en `estadoX(t)`).
- La imagen sale blanca o «quemada» en un trozo: es una luz demasiado fuerte o demasiado cerca (mira «Luces» en el paso 5).
- Las letras de un cartel se ven borrosas o «pintadas»: sube su `tam` o baja `pincel` en `ESTILO` (de 4 a 3).
- La línea de tinta es demasiado gorda o fina: cambia `grosor` en `ESTILO` (6 por defecto).
- La cámara da un bandazo: dos planos muy juntos en tiempo y en salas distintas. Deja al menos 0,8 s entre planos.
- Un brazo parece atravesar el cuerpo: el kit ya dibuja por delante de la ropa los brazos que van hacia delante. Si aun así se ve raro, la mano no llega a su sitio (mira el aviso «la mano no llega») o va a un punto metido dentro del cuerpo: no toques las piezas del personaje, cambia `manoD`/`manoI`.
- Un personaje sale raro de espaldas o de perfil: `npm run ficha` y mira las 5 fotos de `out/ficha/`.

## Personaje propio
Se hace con **una línea** en la tabla `ASPECTO` de `src/personaje.tsx` (copia una y cámbiala). Lo que se puede elegir:
- `ropa`: el color de la prenda (`"#rrggbb"`) y `prenda`: `camisa` · `bata` · `vestido` · `jersey` · `chaqueta`.
- `pelo`: `{ color, forma }` con forma `corto` · `mono` (moño) · `melena` · `flequillo`.
- `gorro`: `{ color, forma }` con forma `gorra` · `militar` · `boina`.
- `gafas`, `barba`, `corbata`, `cuello` (cuello redondo de otro color) y `delantal`: su color.
- `piel`: el color de la cabeza (por defecto, blanco roto).
Ejemplo: `abuela: { ropa: "#6a8f5a", prenda: "jersey", pelo: { color: "#b8b4ae", forma: "mono" }, gafas: "#151515" },`
Después **`npm run ficha`** y abre las 5 fotos de `out/ficha/` (de frente, tres cuartos, perfil, espaldas y gestos): di en tu respuesta qué has mirado. Cada personaje sale con su propia forma de cabeza y su cara (salen de su nombre). Ponlo en una sala propia (como `tuCocina` del ejemplo). Nunca copies el personaje de otro canal.
