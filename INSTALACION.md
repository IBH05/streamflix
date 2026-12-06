# Cómo ejecutar StreamFlix en tu computadora

StreamFlix levanta un frontend de Next.js y una API de Express. Los dos procesos
se ejecutan en terminales separadas y la API consulta PostgreSQL.

## 1. Instala los requisitos

- [Node.js 22 o posterior](https://nodejs.org/en/download), con npm.
- [PostgreSQL](https://www.postgresql.org/download/). Deja el servicio en ejecución y ten a mano la contraseña de administrador que configuraste.

## 2. Descarga el proyecto e instala las dependencias

En GitHub, puedes usar **Code → Download ZIP**. Descomprime el archivo y abre una
terminal en la carpeta que contiene `package.json`. Si usas Git, puedes clonar
el [repositorio](https://github.com/IBH05/streamflix).

```bash
git clone https://github.com/IBH05/streamflix.git
cd streamflix
```

Desde esa carpeta, tanto para el ZIP como para el repositorio clonado, ejecuta:

```bash
npm ci
```

Si PowerShell bloquea `npm.ps1`, usa `npm.cmd` en los comandos de esta guía o
abre una terminal de Símbolo del sistema.

## 3. Crea la base de datos

Abre **SQL Shell (psql)**, `psql` o el **Query Tool** de pgAdmin. Conéctate a la
base `postgres` con el usuario administrador de tu instalación, normalmente
`postgres`. Ejecuta cada sentencia por separado y elige una contraseña para
el usuario `streamflix`.

```sql
CREATE ROLE streamflix WITH LOGIN PASSWORD 'CAMBIA_ESTA_CLAVE';
CREATE DATABASE streamflix OWNER streamflix;
```

## 4. Configura el proyecto e importa el catálogo

Copia [`.env.example`](.env.example) como `.env` en la misma carpeta que
`package.json`.

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS, Linux o Git Bash**

```bash
cp .env.example .env
```

Abre `.env` y pon la contraseña que elegiste. Si PostgreSQL usa otro puerto,
cambia `5432` por el de tu instalación. Si la contraseña tiene caracteres
reservados de URL como `@`, `#` o `:`, codifícalos en la cadena de conexión.

```dotenv
DATABASE_URL=postgresql://streamflix:CAMBIA_ESTA_CLAVE@127.0.0.1:5432/streamflix
API_PORT=3001
```

Crea las tablas e importa el catálogo inicial.

```bash
npm run db:seed
```

El comando debe mostrar `Catálogo importado: 130 títulos.`

## 5. Arranca StreamFlix

En la primera terminal, desde la carpeta del proyecto, inicia la API.

```bash
npm run api
```

En otra terminal, desde esa misma carpeta, inicia el frontend.

```bash
npm run dev
```

Deja ambas terminales abiertas y entra en [http://localhost:3000](http://localhost:3000).
Puedes explorar la portada y crear una cuenta desde la interfaz. La membresía es
opcional.

## Integración opcional con TMDB

El catálogo inicial se importa desde los archivos incluidos en el proyecto.
Para activar la búsqueda ampliada, la disponibilidad de plataformas y otros
datos en línea, agrega tu `TMDB_READ_TOKEN` o `TMDB_API_KEY` a `.env` y
reinicia la API. [Autenticación en TMDB](https://developer.themoviedb.org/docs/authentication-application)

## Si algo falla

| Síntoma | Qué revisar |
| --- | --- |
| `ECONNREFUSED 127.0.0.1:5432` | Inicia PostgreSQL y comprueba que el puerto coincida con `DATABASE_URL`. |
| Error de autenticación en PostgreSQL | Comprueba el usuario y la contraseña en `.env`. Usa la contraseña del usuario `streamflix`. |
| Faltan tablas o no aparece el catálogo | Ejecuta `npm run db:seed` desde la carpeta del proyecto. |
| El frontend abre, pero la API no responde | Comprueba que la otra terminal siga ejecutando `npm run api`. Con los puertos predeterminados, [el endpoint del catálogo](http://127.0.0.1:3001/api/catalog) debe devolver JSON. |
| El puerto de Express ya está en uso | Libera el puerto `3001` o cambia `API_PORT` en `.env` y reinicia las dos terminales. Si fijaste `STREAMFLIX_API_URL`, ajusta también ese valor. |

Para detalles de la API y de las funciones del proyecto, consulta el
[README](README.md).
