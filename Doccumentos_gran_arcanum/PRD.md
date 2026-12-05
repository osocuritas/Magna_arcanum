# PRD maestro — Gran Arcanum

Eres el ingeniero que implementa esta app. Este documento cierra las decisiones de producto. No las reabras. Si una medida de un SVG no coincide con el PNG incrustado, manda el `viewBox` del SVG y la posición de su `<image>`.

Implementa la app descrita aquí. Las piezas SVG ya están en el repositorio y no se redibujan.

## Producto

App de escritorio para Windows. Sirve para diseñar cartas de Daggerheart de 63 × 88 mm, guardarlas en una biblioteca portable y exportarlas a PNG y a PDF de impresión. La usan varias personas en varios PC: cada uno instala la app y abre la misma carpeta de biblioteca (copia, USB o carpeta sincronizada). No hay cuentas, servidor ni edición simultánea. Si dos PC guardan el mismo archivo, gana el último guardado.

Interfaz en español. Nombres de código, carpetas y claves JSON en inglés. Nombre de la ventana: Gran Arcanum.

## Stack

- Tauri 2 + React + TypeScript + Vite, en `app/` dentro del repo.
- Los SVG de [svg cartas](../svg%20cartas) se empaquetan como recursos. No se redibujan ni se modifican los originales.
- La biblioteca es una carpeta de archivos JSON e imágenes. Sin SQLite.
- PDF con `pdf-lib`. PNG rasterizando el mismo nodo visual de la carta, a 742 × 1039 px.
- Instalador Windows (NSIS o MSI) y `tauri dev` para desarrollar.

La configuración de la máquina (último path de biblioteca, tamaño de ventana) vive en los datos de la app. Todo lo creativo vive en la carpeta de biblioteca.

## Lienzo y piezas

Lienzo de carta: **742 × 1039 px**, equivalentes a **63 × 88 mm** (unos 300 ppp). Esquinas de la base: `rx = 40`. Oro de plantilla: **`#fdec8d`**, leído de [svg cartas/0 borde.svg](../svg%20cartas/0%20borde.svg).

Todas las capas se recortan al rectángulo redondeado de la base. El borde dorado se dibuja el último y se mete media anchura de trazo hacia dentro, para que sus 5 px de trazo queden enteros dentro del lienzo (en el SVG el trazo está centrado en el borde y el viewBox se come la mitad).

Piezas vectoriales:

- [svg cartas/0 base.svg](../svg%20cartas/0%20base.svg): rectángulo blanco 742 × 1039, `rx = 40`. Siempre presente. No se redimensiona.
- [svg cartas/0 borde.svg](../svg%20cartas/0%20borde.svg): trazo oro, sin relleno. Siempre el último. No se redimensiona ni se recolorea. El ajuste de píxeles de borde no lo afecta.
- [svg cartas/3 circulo coste.svg](../svg%20cartas/3%20circulo%20coste.svg): disco en `cx = 665.5`, `cy = 75.5`, `r = 39.5`. Se redibuja con esa geometría.
- Logos `domain_*.svg` (250 × 250, trazados con `currentColor`): arcana, blade, bone, codex, dread, grace, midnight, sage, splendor, valor. El `fill-white` / `fill-black` del archivo solo sugiere la tinta inicial al elegir el logo.

Piezas que son silueta de un solo color con transparencia (PNG dentro del SVG). Se recolorean conservando el alfa. No son ilustraciones sombreadas.

- Banderas, ya colocadas en el lienzo completo. No se mueven ni se escalan. Bandera 1: `x = 63`, `y = 0`, 96 × 221. Bandera 2: `x = 38`, `y = 0`, 145 × 169. Bandera 3: `x = 50`, `y = 0`, 121 × 241.188.
- Separadores, recortados al ancho de la carta y colocados en Y: ancestro viewBox 744 × 133 (se estira en ancho a 742 y la altura escala en proporción), comunidad 742 × 171, dominio 742 × 57, clase 742 × 56.
- Placas de texto, el mismo alto que su separador y la misma Y: dominio, imagen en `x = 240`, `y = 10`, 273 × 38. Clase, imagen en `x = 235`, `y = 9`, 263 × 37.
- [svg cartas/stress.svg](../svg%20cartas/stress.svg): silueta negra 454 × 612 con mucho padding transparente. Se usa la caja del alfa, no el viewBox entero.

La carta de clase usa el separador de clase y [svg cartas/1 espacio class_texto.svg](../svg%20cartas/1%20espacio%20class_texto.svg). El encargo original citaba la placa de dominio; la altura de 56 px coincide con la placa de clase.

## Motor de color

`borderPx` (entero, por defecto 3, rango 0–12) es el grosor del borde generado. `darken` (por defecto 0.20, rango 0–0.50) mezcla el color hacia negro.

- Separador: se pinta el PNG oro tal cual. Sin borde generado y sin cambio de color.
- Placa: degradado horizontal de primario (izquierda) a secundario (derecha), enmascarado con el alfa. Sin borde oro.
- Bandera: el relleno sustituye el oro y un anillo interior de `borderPx` queda en oro. La silueta exterior no crece. Con `borderPx = 0` no hay anillo.
- Círculo, de fuera adentro, sin pasar de `r = 39.5`: anillo oro de `borderPx`, anillo secundario de `borderPx`, relleno primario. Encima, el número y el rayo en la tinta, en ese orden, centrados en vertical dentro del disco útil.
- Logos: `fill` uniforme de la tinta (`#ffffff` o `#111111`). Se encajan por su bounding box en la ranura, escala uniforme, centrados.
- Rayo: mismo procedimiento de silueta, color de tinta, altura de la cifra del coste.

Reglas de primario, secundario y tinta:

- Identidad de dominio: primario = color del dominio. Secundario = ese color oscurecido con `darken`. Tinta = la del dominio. Relleno de banderas 1 y 2 = primario. Relleno de bandera 3 = secundario. Un solo logo, en la ranura inferior. El número de bandera ocupa la ranura superior, en la misma tinta. La frase antigua de “un logo centrado” no se aplica.
- Identidad de clase: primario y secundario son los colores de los dos dominios, en el orden guardado. Tinta de los dos logos = tinta del dominio primario. Bandera 1 y 2 = primario. Bandera 3 = secundario. Logo primario arriba, secundario abajo. No hay número de bandera.
- Sin identidad: no hay bandera ni círculo. El texto del separador usa el color guardado en el separador (por defecto `#1a1a1a`).

Cambiar un dominio (color, logo o tinta) redibuja al momento todas las cartas que lo usan, también las que llegan a él a través de una clase. Igual con clases, separadores, tipos, fuente, `borderPx`, `darken` y coordenadas. La carta guarda ids, no una copia del color.

## Orden de capas

De atrás hacia adelante:

```mermaid
flowchart TD
  base[Base blanca] --> image[Imagen recortada]
  image --> sep[Separador oro]
  sep --> plate[Placa en degradado]
  plate --> title[Texto del separador]
  title --> flag3[Bandera 3]
  flag3 --> flag2[Bandera 2]
  flag2 --> flag1[Bandera 1]
  flag1 --> marks[Numero y logos]
  marks --> cost[Circulo de coste]
  cost --> border[Borde dorado]
```

Bandera, logos, número y círculo solo entran si el tipo de carta los tiene activos.

## Imagen y separador

La foto se copia dentro de la carta (PNG, JPG o WebP). Zoom y arrastre en coordenadas de la carta. Zoom 1 con desplazamiento 0 cubre el lienzo entero y queda centrada (`scale` de 0.25 a 8). Mover el separador no cambia el encuadre.

Línea de recorte, en px de carta: `separatorTop + clip * altoDibujado`. `clip` es una fracción de la altura del separador, 0 arriba y 1 abajo, por defecto 0.5 (el centro del separador). Por encima de esa línea se ve la foto. Por debajo se ve la base blanca, también a través de las zonas transparentes del separador. La foto, además, respeta las esquinas redondeadas.

Al crear la carta, la línea de recorte nace en la mitad del lienzo: `separatorTop = 1039 * 0.5 - clip * alto`. El usuario la sube o la baja. Límites: la línea no pasa de 80 px desde arriba ni el separador deja menos de 80 px de texto abajo.

El texto del cuerpo empieza debajo del separador completo (`separatorTop + alto + padding`), no en la línea de recorte, para no meterse bajo el adorno.

## Texto

Una sola familia tipográfica para todas las cartas de la biblioteca. Cambiarla las redibuja todas. La cromática de la interfaz no usa esa fuente.

Familias incluidas, con licencia libre y cobertura latina: Source Sans 3 (la inicial), Literata, Alegreya y Cinzel. Cada una con regular, negrita, cursiva y negrita cursiva cuando existan. Si falta un estilo, se sintetiza y se avisa. El usuario puede importar TTF u OTF y asignar los cuatro estilos; esos archivos se copian a `Biblioteca/fonts` para que viajen con la carpeta. Si otra máquina no encuentra la fuente, usa Source Sans 3 y muestra un aviso.

El cuerpo es una lista ordenada de bloques, los que el usuario quiera, con subir, bajar y borrar:

- Característica: nombre en negrita y descripción. Dentro de la descripción, negrita y cursiva.
- Lista de viñetas: cada ítem admite negrita y cursiva.

Se guarda como fragmentos `{ text, bold, italic }`, no como HTML. Al pegar, solo entra texto plano. Un control de la carta fija el tamaño del cuerpo en px de lienzo (inicial 26). El nombre de la característica usa el mismo tamaño, en negrita. Si el texto no cabe en la caja, se recorta y el editor avisa. El usuario baja el tamaño o sube el separador. No hay autoajuste del cuerpo.

Caja de texto, en `layout.json`: padding izquierdo y derecho 40, superior 16, inferior 40. Interlineado 1.25. Hueco entre bloques 10 px. Viñeta con sangría.

El texto del separador es una sola línea, centrada en `textBox`, autoajustada hasta caber. Tamaño máximo inicial 28 px.

- Modo `input`: esa línea es el nombre de la carta (el mismo de la biblioteca).
- Modo `fixed`: la placa muestra el texto fijo del tipo o, si el tipo hereda, el del separador. El nombre de biblioteca es otro campo obligatorio.

## Datos de la biblioteca

Path por defecto: `Documentos/Gran Arcanum`. Desde Configuración se abre o se crea otra carpeta.

```
Biblioteca/
  settings.json
  layout.json
  folders.json
  domains/{id}.json
  classes/{id}.json
  separators/{id}.json
  card-types/{id}.json
  cards/{id}/card.json
  cards/{id}/image.*
  fonts/
  logos/
```

Ids: UUID. Logos de más se copian a `logos/`. Los diez logos de serie vienen del programa.

`settings.json`: `borderPx`, `darken`, `gold` (`#fdec8d`), `fontFamilyId`, `bodyDefaultPx`.

`layout.json`, editable con números y una vista previa, no a mano:

- `logo1`: `{ x: 75, y: 30, w: 72, h: 72 }` — número en cartas de dominio, logo primario en cartas de clase.
- `logo2`: `{ x: 75, y: 118, w: 72, h: 72 }` — logo de dominio, o logo secundario de clase.
- `textPadding`, `titleMaxPx` 28, `bodyDefaultPx` 26, `costNumberPx` 32.

Esas ranuras salen de la columna de la bandera 1 (x 63, ancho 96, alto 221), partidas en dos cuadrados. El círculo no se mueve: su centro sale del SVG.

`folders.json`: un nivel. `{ id, name }`. Una carta tiene `folderId` o null.

Dominio: `{ id, name, color, logoFile, ink: "white" | "black" }`. Nombre único. Al elegir logo, la tinta se preselecciona con el `fill-*` del archivo y el usuario puede cambiarla. Borrar un dominio usado deja las cartas con el id roto y un aviso visible; no se borra la carta.

Clase: `{ id, name, primaryDomainId, secondaryDomainId }`. Los dos dominios son distintos. El orden es el primario y el secundario.

Separador: `{ id, name, shapeFile, plateFile | null, clip, textMode: "fixed" | "input", fixedText, textColor, textBox: { x, y, w, h } }`. `textBox` es relativo a la esquina superior izquierda del separador. Con placa, el valor inicial es el rectángulo de esa imagen. Sin placa (ancestro y comunidad), el inicial es una caja centrada: `x = 171`, `y = alto/2 - 22`, `w = 400`, `h = 44`, para afinarla en pantalla.

Tipo de carta: `{ id, name, separatorId, identity: "none" | "domain" | "class", showFlag, showCost, textMode: "inherit" | "fixed" | "input", fixedText }`.

- `showFlag` y `showCost` solo pueden activarse con identidad de dominio o de clase. Con `none`, el renderer los apaga.
- El número de bandera se pide solo si la identidad es de dominio y la bandera está visible.
- El selector de dominio o de clase sigue a `identity`.
- El coste se pide solo si `showCost` está activo.
- `textMode: inherit` usa el modo y el texto fijo del separador. Si el tipo fija el modo, gana el tipo.

Carta: `{ id, name, folderId, typeId, domainId, classId, bannerNumber, stressCost, separatorTop, bodyFontSize, image: { file, scale, offsetX, offsetY }, blocks, updatedAt }`.

- `bannerNumber`: entero opcional 0–99. Vacío deja la ranura en blanco.
- `stressCost`: entero opcional 0–99. Vacío dibuja el círculo sin cifra ni rayo.
- `blocks`: `{ type: "feature", title, body: runs[] }` o `{ type: "bullets", items: runs[][] }`.

Resolución de una carta:

- Texto de placa: si el modo efectivo es `input`, el nombre de la carta. Si es `fixed`, el `fixedText` del tipo, o el del separador cuando el tipo hereda.
- Dominio: colores, tinta, logo inferior y número superior, como en el motor de color.
- Clase: los dos dominios en orden, tinta del primario.
- Sin identidad: texto del separador con `textColor`.

Si falta el tipo, el dominio, la clase o el separador, la carta abre igual y muestra qué referencia está rota.

Biblioteca vacía, primera vez: se crean cuatro separadores (ancestro y comunidad sin placa; dominio y clase con su placa; `clip = 0.5`; texto en modo `input`) y cuatro tipos:

- Ancestro: sin identidad, sin bandera, sin coste.
- Comunidad: igual, con su separador.
- Dominio: identidad de dominio, bandera y coste activos.
- Clase: identidad de clase, bandera activa, coste apagado.

No se inventan colores de dominio ni clases. El usuario los crea. El orden de trabajo que muestra la interfaz vacía es: dominios, clases, luego cartas. Ancestro y comunidad se pueden hacer sin eso.

## Pantallas

Barra lateral: Biblioteca, Dominios, Clases, Separadores, Tipos de carta, Configuración.

**Dominios, clases, separadores y tipos.** Listado, crear, editar, borrar. El separador enseña su silueta, la línea de recorte con un deslizador y la caja de texto. El tipo elige separador, identidad, bandera, coste y si el texto se hereda, es fijo o es el nombre de la carta.

**Creador.** Elige tipo y, según el tipo, dominio o clase, número de bandera y coste. Nombre siempre. Imagen con soltar archivo, zoom, arrastre y botón de reinicio. Deslizador del separador sobre la vista previa. Bloques del cuerpo y tamaño de letra. La vista previa es el lienzo real escalado con CSS para caber en el panel. Guardar escribe `card.json` y la copia de la imagen.

**Biblioteca.** Carpetas a un nivel, carta suelta si no tiene carpeta. Cuadrícula con la carta en vivo, a escala. Buscador por nombre. Filtros que se suman: carpeta, tipo, dominio, clase. El filtro de dominio incluye las cartas de clase cuyo primario o secundario es ese dominio. Acciones: nueva, duplicar (nuevo id y copia de la imagen), borrar, mover de carpeta, exportar PNG, exportar PDF. La selección manda en la exportación; sin selección, se exporta lo que el filtro deja a la vista, en el orden de la cuadrícula.

**Configuración.** Píxeles de borde (inicial 3), oscurecido, fuente (lista incluida e importar), números de `layout.json` con vista previa, abrir o crear biblioteca.

## Exportación

PNG: un archivo por carta, 742 × 1039, opaco, fondo blanco. Nombre saneado para Windows. Si choca, se añade el principio del id. Es el mismo nodo de la vista previa, sin el escalado de pantalla.

PDF:

- A4 vertical, 210 × 297 mm.
- Cada carta a 63 × 88 mm exactos, sin sangrado y sin reverso.
- 3 × 3, cartas pegadas. Margen horizontal 10.5 mm. Margen vertical 16.5 mm.
- Marcas de corte negras, solo en el margen de la página, en cada línea de la rejilla. Longitud 4 mm, separadas 1.5 mm de la rejilla, grosor 0.2 mm. No pisan la carta.
- Varias páginas si hace falta. El orden es el de la exportación de la biblioteca.
- Cada carta va incrustada como el PNG de 300 ppp.

## Fuera de esta versión

Reversos, sangrado, rotación de la foto, carpetas anidadas, varias fuentes a la vez, cuentas, colaboración en vivo, deshacer histórico, autoajuste del cuerpo, edición vectorial de las piezas, instalador para otros sistemas.

## Criterios de aceptación

- Una carta de cada tipo sembrado se ve en el orden de capas de este documento.
- Al cambiar el color de un dominio, cambian la bandera, la placa, los logos y el círculo de las cartas de ese dominio y de las clases que lo usan, sin volver a guardar cada carta.
- Subir el separador recorta la foto por la línea configurada y no mueve el encuadre.
- El cuerpo admite características y viñetas, negrita y cursiva, y el aviso aparece cuando no cabe.
- El PNG mide 742 × 1039 y coincide con la vista previa.
- El PDF trae 9 cartas de 63 × 88 mm en A4, con marcas solo en el margen.
- Copiar la carpeta de biblioteca a otro PC y abrirla allí muestra las mismas cartas, fuentes importadas y logos importados.
