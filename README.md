# StreamFlix

**Versión 1.0.0** · Catálogo de demostración adaptable a móvil, tablet y escritorio.

El frontend de Next.js usa `fetch()` para consultar la API de Node.js y Express.
PostgreSQL guarda el catálogo, las cuentas, las sesiones, las listas, las compras
y las membresías. La instantánea inicial reúne 130 títulos, incluidos 30
seleccionados para el perfil Kids.

![Representación visual de StreamFlix en escritorio, tablet y móvil](public/streamflix.png)

*Ilustración representativa del proyecto.*

## Funcionalidades

- Bienvenida con tres tráilers de fondo, controles de audio y reproducción, y formularios de registro e inicio de sesión en la misma pantalla.
- Vista previa del Top 10 de Películas y Series, Series para disfrutar, Top 10 de anime y Solo en cine. El catálogo completo se abre al iniciar sesión.
- Portadas destacadas y carruseles con navegación táctil, teclado y flechas.
- Menú adaptable a móvil y tablet, búsqueda por icono y acceso a la cuenta.
- Búsqueda por título, descripción y género, con selector de género combinable con el texto.
- Fichas con sinopsis, reparto y vista previa del tráiler.
- Episodios agrupados por temporada, con sinopsis y miniaturas cuando están disponibles.
- Reproductor con volumen, progreso y pantalla completa.
- Cuentas con registro, inicio y cierre de sesión. Mi Lista se guarda por cuenta y perfil.
- PIN parental para volver al perfil Adulto. Express aplica las restricciones de la sesión Kids.
- 15 películas y 15 series para Kids con clasificación mexicana AA o A. La selección se guarda en [`db/kids-catalog.json`](db/kids-catalog.json) y se importa con `npm run db:seed`.
- Inicio de Kids con **Para descubrir** dedicado a *El viaje de Chihiro* y *Nuestro planeta*, seguido de cuatro filas de películas y series por temática.
- Kids incluye avances en la ficha y en el reproductor. Las fichas muestran clasificación, sinopsis y reparto, y las series con ficha local pueden consultar los episodios de sus temporadas registradas.
- Compra simulada individual para películas de Solo en cine. Los planes mensual y anual son opcionales al registrarse y también están disponibles dentro del catálogo.
- Tráilers de Solo en cine disponibles en la ficha antes de comprar, e historial privado en el menú de perfil.
- Sección de plataformas externas antes de Mi Lista, disponible en el perfil Adulto.

Los recuentos de temporadas y episodios se importan a PostgreSQL con el catálogo inicial.
Consulta las [fuentes y convenciones del catálogo](docs/series-catalog.md).

## Desarrollo

Si descargaste el proyecto y es tu primera instalación, consulta la [guía paso a paso](INSTALACION.md).

Requiere Node.js 22 o superior, npm y un servidor PostgreSQL en ejecución.

```bash
git clone https://github.com/IBH05/streamflix.git
cd streamflix
npm ci
```

1. Crea una base de datos `streamflix` en PostgreSQL y un usuario con permisos para crear tablas en ella.
2. Copia [`.env.example`](.env.example) a `.env` y ajusta `DATABASE_URL` al usuario, contraseña, servidor y base de datos que creaste. Si tu contraseña tiene caracteres reservados de URL, codifícalos en la cadena de conexión.
3. Ejecuta `npm run db:seed` para crear las tablas e importar el catálogo. Puedes repetir el comando para actualizar los títulos iniciales y sus relaciones.
4. Ejecuta `npm run api` en una terminal y `npm run dev` en otra.
5. Abre `http://localhost:3000`. Next.js reenvía las peticiones del catálogo y la cuenta a Express, en `http://127.0.0.1:3001` por defecto.

Si el catálogo devuelve `ECONNREFUSED`, comprueba que PostgreSQL esté en ejecución
y escuchando en el host y puerto indicados en `DATABASE_URL`. El ejemplo usa el
puerto `5432`.

## Integración opcional con TMDB

En tu `.env` local, configura `TMDB_READ_TOKEN` si tienes el **API Read Access Token**,
o `TMDB_API_KEY` si tienes la **API Key (v3)**. Si configuras ambos, Express usa el
token. Reinicia `npm run api` después del cambio. Las credenciales se usan en Express
y `.env` está excluido de Git. Consulta la [autenticación de aplicaciones de TMDB](https://developer.themoviedb.org/docs/authentication-application).

El perfil Adulto muestra estrenos de los últimos 35 días en el primer carrusel de
Inicio. Las películas se filtran por su fecha de estreno en México y las series por
la fecha de su primera emisión. La búsqueda por texto combina el catálogo local y
TMDB en Adulto a partir de dos caracteres, después de una pausa breve al escribir.
El filtro combinado compara los nombres de los géneros de TMDB con el género
seleccionado. Con solo el selector se filtra el catálogo de PostgreSQL.

Al abrir una ficha se solicitan los detalles, el reparto, el tráiler y las plataformas
en México. El perfil Adulto prioriza los tráilers de TMDB en la ficha y al pulsar
**Reproducir**. La portada conserva el video local a todo lo ancho, y los archivos
locales también quedan como respaldo. El reproductor intenta iniciar con audio y
reintenta en silencio cuando el navegador bloquea el sonido. Desplazarse por la
ficha conserva el reproductor. La vista de reproducción ocupa la pantalla y oculta
los controles propios de Streamflix tras 1.5 segundos de inactividad.

Las temporadas y los episodios de las fichas de Adulto vienen de TMDB. La primera
temporada se pide al acercarse a la sección y las demás al seleccionarlas. Si falta
alguna sinopsis en español de México, se buscan las de esa temporada en español de
España y, si hace falta, en inglés.
En **Dónde ver en México**, las opciones enlazan al título verificado o a la búsqueda
o página oficial de la plataforma. TMDB proporciona el enlace que reúne todas las
opciones disponibles. En Kids, Express consulta la disponibilidad únicamente para
los títulos autorizados del catálogo local.

Express reutiliza las peticiones simultáneas y guarda respuestas en memoria durante
12 horas para estrenos y búsquedas, 24 horas para fichas y temporadas y siete días
para géneros y configuración de imágenes. La caché se reinicia al reiniciar Express.
Las fichas agrupan sus datos en una petición con `append_to_response`. Si TMDB responde
con `429`, Express respeta la espera antes de iniciar nuevas consultas.

PostgreSQL sigue siendo el origen del catálogo inicial. La búsqueda local sigue
disponible si falta la credencial o falla el servicio externo. El pie muestra el logo
y el aviso de [atribución de TMDB](https://developer.themoviedb.org/docs/faq). Las plataformas se acreditan a
[JustWatch](https://developer.themoviedb.org/reference/movie-watch-providers).

La selección Kids usa fichas locales importadas con clasificaciones de México.
La actualización del catálogo general evita duplicar estos títulos y conserva
esta selección.

**Solo en cine** usa una instantánea guardada en `db/tmdb-catalog.json`. Incluye
películas con un estreno reciente en cines de México y sin oferta digital en México
registrada por TMDB en la fecha indicada en `checkedOn`. Para actualizar la instantánea
y aplicar los cambios en la base, ejecuta `npm run db:refresh-catalog`. Los títulos
retirados de la sección pasan a Películas y conservan sus compras registradas.

## API del catálogo

| Método y ruta | Respuesta |
| --- | --- |
| `GET /api/catalog` | Secciones y títulos, con el orden de portadas destacadas y Top 10 |
| `GET /api/catalog/discover` | Estrenos recientes de películas y series de TMDB, si está configurado |
| `GET /api/catalog/titles?q=Batman&genre=Crimen` | Títulos que coinciden con ambos filtros. `q` y `genre` son opcionales |
| `GET /api/catalog/titles?q=Batman&source=all` | Búsqueda local ampliada con la primera página de TMDB a partir de dos caracteres |
| `GET /api/catalog/titles/stranger-things` | Ficha del título, con sus temporadas y el número de episodios por temporada |
| `GET /api/catalog/titles/tmdb-movie-11` | Ficha de TMDB con reparto, tráiler y plataformas, según disponibilidad |
| `GET /api/catalog/titles/stranger-things?source=all` | Ficha local con datos adicionales de TMDB, si están disponibles |
| `GET /api/catalog/titles/tmdb-tv-66732/seasons/1` | Episodios y miniaturas de una temporada |

El esquema está en [`db/schema.sql`](db/schema.sql). PostgreSQL guarda las rutas de
imágenes y tráilers, y Next.js sirve los archivos de `public/`.

## Cuenta y compras

| Método y ruta | Uso |
| --- | --- |
| `POST /api/account/register` | Crear cuenta con `email` y `password`. Abre la sesión |
| `POST /api/account/login` | Abrir sesión con `email` y `password` |
| `POST /api/account/logout` | Cerrar la sesión activa en Adulto |
| `POST /api/account/profile` | Cambiar a `adult` o `kids` con `profile` y, cuando corresponda, `pin` |
| `PUT /api/account/favorites/:id` | Guardar o quitar el título en el perfil activo con `saved` |
| `POST /api/account/purchases` | Registrar una compra simulada con `plan` (individual, monthly o annual), `paymentMethod` (credit o debit) y `requestId` (UUID). La compra individual requiere el `titleId` de una película de Solo en cine. |
| `GET /api/account/purchases` | Consultar el historial privado de la cuenta autenticada |

Express valida las entradas, limita los intentos de inicio de sesión y guarda
contraseñas y PIN con `scrypt`. La sesión usa una cookie `HttpOnly` con
`SameSite=Strict`. El historial se consulta con la cuenta de la sesión. Con HTTPS,
configura `SESSION_SECURE_COOKIE=true`.

| Modalidad simulada | Precio | Alcance |
| --- | ---: | --- |
| Compra individual | $99 MXN | Una película de **Solo en cine** |
| Membresía mensual | $249 MXN | Toda la sección durante un mes |
| Membresía anual | $1,999 MXN | Toda la sección durante un año |

La ficha de cada película elegible muestra el precio junto a **Comprar**. Las
series forman parte del catálogo de consulta. En **Solo en cine**, la compra o
una membresía activa habilita el reproductor a pantalla completa para el tráiler
de demostración.

El pago simulado admite datos ficticios de una tarjeta de crédito o débito y
muestra una tarjeta animada que gira al enfocar el CVV. El número, el titular, el
vencimiento y el CVV se usan en el navegador y no se envían ni se guardan. La API
determina la cuenta y el precio. El historial incluye los importes y la vigencia
de las membresías.

## Comandos

| Comando | Uso |
| --- | --- |
| `npm run dev` | Desarrollo local con recarga automática |
| `npm run api` | Iniciar el servidor Express |
| `npm run db:seed` | Crear las tablas e importar la instantánea local del catálogo |
| `npm run db:refresh-catalog` | Actualizar películas adicionales, cine, series y el Top 10 de anime con TMDB |
| `npm run typecheck` | Comprobar tipos de TypeScript |
| `npm run build` | Crear la compilación de producción |
| `npm start` | Ejecutar la compilación de producción |
| `npm run preview` | Alternativa a `npm start` |

## Producción

```bash
npm run typecheck
npm run build
npm start
```

En producción también deben estar disponibles Express y PostgreSQL. Si Express corre
en otro servicio, configura `STREAMFLIX_API_URL` antes de ejecutar `npm run build`.
`npm run preview` también inicia la compilación de producción existente.

## Estructura

```text
src/
  app/           Rutas, metadatos y documento HTML
  components/    Interfaz y reproductor
  data/          Datos iniciales y clientes HTTP de catálogo y cuenta
  hooks/         Comportamiento compartido de carruseles y fichas
  types/         Tipos de películas y episodios
public/
  imagenes/      Portadas del catálogo
  trailers/      Videos de demostración
docs/            Fuentes del catálogo
db/              Esquema SQL
server/          API Express e importación del catálogo
```

Las imágenes y los tráilers se sirven desde `public/`; las tipografías se cargan
desde Google Fonts con fuentes del sistema como alternativa. Los iconos se incluyen
en la aplicación.

Las dependencias, compilaciones, archivos temporales y configuraciones locales
están excluidos mediante `.gitignore`.

## Verificación

```bash
npm run typecheck
npm run build
```

La revisión local comprobó en Chrome el registro, el inicio de sesión, la
búsqueda y las fichas de películas y series, el filtro por género y el flujo de
pago simulado. Las pruebas de integración comprobaron ambos planes, las compras
individuales de cine, el historial privado entre dos cuentas y la persistencia
en PostgreSQL. El repositorio todavía no incluye una suite automatizada.

Consulta el [historial de cambios](CHANGELOG.md).
