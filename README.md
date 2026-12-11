# mi-turno

Sistema de turnos para una peluquería: página pública de reservas y panel de administración.
Funciona con **Next.js** (en Vercel) y **Supabase** (base de datos y login).

- `/`: página de reservas. Tus clientes eligen servicio, profesional, día y hora, y reciben un código para cancelar o reprogramar.
- `/admin`: panel. Se entra con email y un código que llega por mail. Incluye agenda (lista y grilla), turnos con pagos, comentarios, adjuntos e historial, clientes y plantillas de WhatsApp, personal con horarios, permisos, bloqueos y liquidación, servicios, caja, stock, informes, cupones, recursos, sucursales, comprobantes y configuración.

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Creá un proyecto en [supabase.com](https://supabase.com). El plan gratis alcanza para empezar.
2. Andá a **SQL Editor → New query**, pegá el contenido de `supabase/schema.sql` y tocá **Run**.
   Antes de correrlo, cambiá `tu-email@ejemplo.com` (al final del archivo) por tu email.
3. Hacé lo mismo con `supabase/seed.sql`. Carga la configuración, los 14 servicios, el profesional, las cajas y las plantillas.
4. **Authentication → Emails → Templates → Magic Link**: reemplazá el contenido por algo que incluya el código, por ejemplo:
   ```html
   <h2>Tu código para ingresar</h2>
   <p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>
   <p>Vence en una hora.</p>
   ```
5. En **Authentication → URL Configuration**, poné como *Site URL* la dirección de Vercel (por ejemplo `https://mi-turno.vercel.app`).
6. En **Project Settings → API** copiá la *Project URL*, la *anon public key* y la *service_role key*.

> El servidor de mails incluido en Supabase tiene un límite bajo de envíos por hora. Si van a ingresar varias personas por día, configurá un SMTP propio en **Authentication → Emails → SMTP Settings** (por ejemplo Resend, que es gratis para pocos envíos).

### 2. Vercel
En el proyecto de Vercel conectado a este repo, entrá a **Settings → Environment Variables** y agregá:

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**secreta**) |

Después hacé **Redeploy**.

### 3. Equipo
Cada persona que necesite entrar al panel tiene que estar en la tabla `admins`. Se agrega desde **Table Editor → admins → Insert row**, con su email.

## Desarrollo local
```bash
cp .env.example .env.local   # completá las 3 variables
npm install
npm run dev                  # http://localhost:3000 y http://localhost:3000/admin
```

## Cómo está armado
- `lib/availability.js`: cálculo de horarios libres (horarios del profesional, turnos, tiempo de bloqueo, novedades, recursos, anticipación mínima). Lo usan tanto el panel como el servidor, así que nunca dan resultados distintos. Trabaja en la hora de Argentina aunque Vercel corra en UTC.
- `app/api/public/*`: la API de la página de reservas. Usa la *service role key* del lado del servidor y expone solo lo necesario: servicios visibles, nombre corto del profesional y horarios libres. Antes de guardar, vuelve a validar cada horario.
- `app/page.js`: página de reservas, en React.
- `app/admin/admin-app.js`: el panel, en JavaScript sin framework, montado dentro de `/admin`. Lee y escribe en Supabase y se actualiza en tiempo real cuando otra persona hace un cambio.
- `supabase/schema.sql`: una tabla por colección, con `id` y `data jsonb`. Con RLS activado, solo los emails de `admins` pueden leer o escribir.

## Pendiente / ideas
- Recordatorios automáticos: por ahora se mandan con links de WhatsApp que abren el chat con el mensaje armado.
- Factura electrónica de ARCA: los comprobantes son internos.
- Límite de pedidos por IP en la API pública, por si hay abuso.
