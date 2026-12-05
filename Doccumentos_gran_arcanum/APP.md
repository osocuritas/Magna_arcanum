
Vamos a construir una app de escritorio para windows. La app nos va a permitir construir cartas personalizadas de Daggerheart. Para hacerlo tenemos que jugar con archivos .svg que contienen los diferentes diseños que componen las cartas. Lo tenemos todo separado por capas y por grupos, de forma que si activamos o desactivamos unas u otras obtenemos el diseño de un tipo de carta u otro.

## Te hago una descripción de qué es cada cosa:
0 base: es el background e la carta, que es todo blanco, del tamaño de la carta (63 x 88 mm) y con los bordes redondeados. Esta capa no hay que modificar su tamaño.
0 borde: es el borde dorado de la carta. Esta es la capa más frontal de todas. Esta capa no hay que modificar su tamaño.
1 separador ancestry, 1 separador community, 1 separador domain y 1 separador class: son los separadores de mitad de la carta que separan la imagen (que se coloca arriba) del texto (que se coloca abajo).  Esta capa sí hay que colocarla en su posición, el ancho ya está bien hecho pero la posición de altura en el eje Y será variable dependiendo de la cantidad de texto que tenga la carta, dejando más o menos espacio para la imagen.
1 espacio domain_texto y 1 espacio class_texto: son los espacios que quedan exactamente dentro de los separadores que permiten escribir encima y que se vea. Solo se usan en cartas de dominio y de clase. Esta capa sí hay que colocarla en su posición, el ancho ya está bien hecho pero la posición de altura hay que usar la misma que se haya usado para el separador, ya que va justo encima.
2 bandera 1, 2 bandera 2 y 2 bandera 3: componen el diseño de una bandera, que se ve arriba a la izquierda, donde van logotipos de cada dominio (el que aplique a la carta). Se compone superponiendo las tres en el orden 1, 2, 3, siendo el 1 la capa más frontal y visible. Esta capa no hay que modificar su tamaño, ya se coloca en su lugar cuando se usa.
3 circulo coste: es un círculo que se coloca arriba a la derecha donde podremos rellenar el coste de estrés. Esta capa no hay que modificar su tamaño, ya se coloca en su lugar cuando se usa.
todas las que son "domain_XX": son los logos sueltos de cada domino, que irán sobre la bandera, lo más frontal del toda la composición de la bandera. Esta capa sí hay que colocarla en su posición, que es encima de la bandera, y con 1 o 2 logos posibles. Si es un solo logo, irá centrado en altura y ancho, si son dos logos habrá que colocar uno arriba y otro debajo (no me refiero a las capas, me refiero a el eje Y).
stress: el logotipo del rayo.
Imagen: este elemento no está predefinido, sino que el usuario lo elige para cada carta. Forma parte de la composición de la carta.


## Tipos de carta y qué elementos usa en orden:
Ancestro: 0 base, Imagen, 1 separador ancestry, 0 borde
Comunidad: 0 base, Imagen, 1 separador community, 0 borde
Dominio: 0 base, Imagen, 1 separador domain, 1 espacio domain_texto, 2 bandera 3, 2 bandera 2, 2 bandera 1, domain_XX, domain_YY, 3 circulo coste, 0 borde
Clase: 0 base, Imagen, 1 separador class, 1 espacio domain_texto, 2 bandera 3, 2 bandera 2, 2 bandera 1, domain_XX, domain_YY, 0 borde

## Identidad de dominio
Cada dominio tiene una identidad de color + logotipo. Esto significa que tenemos que tener un archivo .json identificando ambas cosas. Por un lado el color elegido y por otro el logo con su nombre de archivo para poder usarlo. La aplicación tendrá un apartado para crear identidades de dominio, en él elegiremos esas dos cosas en la interfaz y lo "guardaremos". A partir de ese momento, en la zona de creación de cartas usaremos directamente el dominio con su nombre y automáticamente se cambiarán en la carta los colores y logos apropiados. En la identidad de dominio debemos definir también si su logo va en blanco o en negro, lo elegirá el usuario y se guarda junto con el resto de su definición.

## Identidad de clase
Cada clase tiene una identidad siempre igual, compuesta por dos identidades de dominio, pero siempre en el mismo orden. El usuario decide cuál es la identidad que va primero y cual la que va segundo. En función de eso, el color primario será uno y el secundario otro. La aplicación tendrá un apartado para crear identidades de clase, en él elegiremos ese orden y lo "guardaremos". A partir de ese momento, en la zona de creación de cartas usaremos directamente la clase con su nombre y automáticamente se cambiarán en la carta los colores y logos apropiados con el orden apropiado. El color de los dos logos, en este caso, será el color (blanco o negro) elegido para el primario.

## Composición de la bandera
Bandera en cartas de clase: la bandera cambia de color en función de la clase que se aplique. El borde siempre queda en el mismo color que ya tiene la plantilla (dorado), pero el relleno cambia. "2 bandera 1" y "2 bandera 2" llevan el relleno del mismo color que será el primario y "2 bandera 3" del segundo color, que será el secundario.

Bandera en cartas de dominio: la bandera cambia de color en función del dominio que se aplique. El borde siempre queda en el mismo color que ya tiene la plantilla (dorado), pero el relleno cambia. En este caso, "2 bandera 1", "2 bandera 2" y "2 bandera 3" llevan el mismo color pero la "2 bandera 3" será simplemente el mismo color pero ligeramente más oscuro.

Logos de las banderas: Para cartas de clase usaremos 2 logos, uno encima de otro, con el orden indicado en su primario-secundario y el color del logo primario para ambos logos. Quedando así:
Logo 1
Logo 2
Sin embargo, para las cartas de dominio, solo tendremos un logo y usaremos su color. La posición de este logo será la misma que el del Logo 2 de las otras cartas, dejando arriba (en la posición Logo 1) el espacio para un número en el mismo color que el logo (blanco o negro). Quedando así:
Número
Logo

## Composición del separador

En un apartado de la app, podremos configurar los separadores. Asignando un separador a un tipo de carta y eligiendo en el separador la línea de recorte de imagen. Esta línea es una línea imaginaria, en el eje horizontal, que delimita el borde inferior de la imagen... desde qué altura del separador, la imagen que habrá de fondo, se recorta. Esto se hace para que la imagen no sobresalga y asome por debajo del separador, metiéndose en el espacio del texto sin querer. La elección de la altura (respecto del separador) del corte la selecciona el usuario con un controlador de barrita desde este menú.

El separador se compone de 3 cosas: 1 separador XX (que siempre es del mismo color que la plantilla), 1 espacio XX_texto (que combina los colores primario y secundario de la clase o dominio, degradado de izquierda a derecha) y un texto del color de los logos (el usuario elije, al configurar el separador, si para ese separador el texto debe ser fijo o debe ser una entrada para el usuario).

Al crear una carta, el separador se coloca a priori en mitad de la carta, dejando el espacio para la imagen arriba y para el texto con el background abajo (hablando en el eje Y). Si el texto de la carta es muy largo, el usuario puede subir el separador para ganar espacio. Ojo, el separador debe recortar la imagen de la carta desde su centro (en eje Y), ya que si no asomaría por abajo al subir el separador.

## Composición del círculo coste

El círculo coste no necesita un apartado en la app para configurarse, siempre es igual. Borde exterior del .svg dorado (el color de la plantilla). Borde interior color secundario, relleno color primario. El texto que será numérico y seguido el logo del rallo (stress.svg), usando el color que le toque para el logo.

## Composición de cartas

En un apartado de la app tendremos la opción de configurar tipos de carta. Crearemos los tipos agregando o no los siguientes elementos.

Elegir un separador de entre los guardados (y creados por el usuario previamente).
Mostrar o no la bandera (control de check).
Mostrar o no el coste (el círculo coste).
Definiendo el texto como fijo o como entrada, dependiendo de que algún elemento de su composición tenga algún texto. Digamos que hereda ese texto en su misma configuración pero puede re-definir si es fijo o es una entrada del usuario.

## Creador de cartas

La pantalla de creación de cartas es el apartado donde el usuario crea por fin sus cartas. Selecciona un tipo de carta y rellena los textos, selecciona dominio, clase (si los hay), selecciona costes (si los hay) y carga la imagen desde su ordenador. También sitúa el separador hacia arriba o hacia abajo según el texto de la carta que escriba.

## Biblioteca
La aplicación tiene un apartado de biblioteca donde se guardan las cartas creadas por el usuario.


## Apartado de Configuración de la app
En el apartado de Configuración de la app incluiremos la opción de definir cuántos píxeles le damos a los bordes de los SVG que usen los bordes. Lo iniciamos en 3 px.
