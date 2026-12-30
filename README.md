# Tractor Import

Sistema MERN (MongoDB, Express, React, Node) para administrar maquinaria, clientes, gastos operativos, terrenos y artículos varios, con dashboard, reportes y recuperación de contraseña.

## Probarlo en tu computadora

Necesitas Node 22 o superior y una base MongoDB: un clúster gratuito de [MongoDB Atlas](https://www.mongodb.com/atlas) o una local con Docker (`docker run -d -p 27017:27017 mongo:8.0`).

1. Copia `.env.example` como `.env` y completa `MONGODB_URI`, `JWT_SECRET`, `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
2. Instala y arranca:

   ```bash
   npm install
   npm run seed:demo   # opcional: datos ficticios, solo en una base vacía
   npm run dev
   ```

3. Abre http://localhost:5173 y entra con el correo y la clave de administrador que pusiste en `.env`.

Guarda el proyecto fuera de OneDrive, Dropbox o Google Drive (por ejemplo, `C:\tractor-import`): la sincronización de `node_modules` es lenta y puede bloquear archivos. Si cambias `.env` o el código de `server`, detén el servidor con Ctrl+C y vuelve a iniciarlo.

Sin una clave de Brevo, el código para recuperar la contraseña aparece en la consola del servidor.

## Publicarlo

La configuración usa tres servicios con plan gratuito:

| Servicio | Para qué | Límite del plan gratuito |
| --- | --- | --- |
| [Render](https://render.com/docs/free) | API e interfaz en un solo servicio | Se duerme tras 15 minutos sin visitas y tarda cerca de un minuto en despertar |
| [MongoDB Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | Datos y fotos | 0.5 GB y sin copias de seguridad automáticas |
| [Brevo](https://www.brevo.com/features/email-api/) | Correo con el código de recuperación | 300 correos al día |

1. **Atlas:** crea un clúster gratuito y un usuario de base de datos. En *Network Access* permite `0.0.0.0/0`, porque Render gratuito no tiene una IP fija para ti; usa una clave de base de datos larga. Copia la cadena de conexión y agrégale el nombre de la base: `...mongodb.net/tractor-import?...`.
2. **Brevo:** verifica el correo remitente y crea una clave de API. Si Brevo tiene activada la restricción por IP, desactívala para esa clave.
3. **GitHub:** sube esta carpeta a un repositorio privado. El archivo `.env` queda fuera a propósito.
4. **Render:** elige *New > Blueprint* y selecciona el repositorio. Render lee `render.yaml` y te pide las variables que faltan.
5. Entra con el administrador que definiste. Esas variables solo se usan la primera vez; después cambia tus datos en Ajustes.

Antes de guardar datos reales, considera un plan de pago en Atlas con copias de seguridad.

## Cómo calcula

- **Precio final de maquinaria:** suma de los siete costos de importación.
- **Saldo de cliente:** precio final total menos abono inicial, si aplica.
- **Gasto operativo:** cantidad de días u horas por su costo, más viaje y transporte.
- **Saldo de terreno:** costo menos monto abonado.
- **Ganancia en maquinaria:** precio de venta menos el precio final de las maquinarias asignadas a ese cliente.

El servidor recalcula todos los totales al guardar. Una maquinaria solo puede estar asignada a un cliente; al quitarla o eliminar al cliente vuelve a estar disponible.

## Seguridad

- Claves con hash bcrypt y sesión JWT de 7 días en una cookie que JavaScript no puede leer.
- Cambiar la contraseña cierra las demás sesiones.
- El código de recuperación vence en 15 minutos, admite 5 intentos y sirve una sola vez.
- No existe registro. Para crear otro administrador o restablecer uno: `npm run create-admin -- "Nombre" correo@ejemplo.com "clave-segura"`.

## Estructura

- `server/src/models`: datos y cálculos. `server/src/routes`: API. `server/src/lib/schemas.js`: validaciones.
- `client/src/pages`: pantallas. `client/src/components/ResourcePage.jsx`: listado, búsqueda y formularios comunes.
- `server/test`: pruebas de la API. Se ejecutan con `npm test` y usan una base local aparte que se borra en cada corrida (`MONGODB_URI_TEST` para cambiarla).
