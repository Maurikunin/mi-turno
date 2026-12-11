# mi-turno

Sistema de turnos para una peluquería, pensado primero para el celular. Funciona con **Next.js** (en Vercel) y **Supabase** (base de datos y login del equipo).

- **`/`, página de reservas.** El cliente reserva sin crear cuenta: elige servicio, profesional, día y hora, y completa nombre, apellido y WhatsApp. Al terminar recibe un código para cancelar o reprogramar. Si el servicio pide seña, ve tu mensaje con los datos para transferir y un botón para mandarte el comprobante por WhatsApp.
- **`/admin`, panel.** Cada integrante del equipo entra con su email y un código que le llega por mail.

## Qué incluye

**Agenda**
- Semana con contador de turnos y resumen del día (vendido, cobrado, pendiente).
- Vista en lista o en grilla por profesional. En computadora, los turnos se arrastran a otro horario o profesional.
- Turno nuevo o para un cliente existente, con opción de sobreturno.

**Turno**
- Chat y recordatorio por WhatsApp, pedido de seña y pedido de reseña, también por WhatsApp.
- Pagos, archivos, comentarios, historial de cambios y comprobante.
- Acciones: no asistió, anular y reactivar.

**Servicios**
- Duración para el cliente distinta del tiempo que ocupa en la agenda, con bloques de 15 minutos.
- "Precio a definir", % de seña, hasta 3 imágenes, descripción y aclaraciones.
- Modalidad presencial o a domicilio (a domicilio le pide la dirección al cliente).
- Tipos:
  - Regular.
  - Fecha variable.
  - Por cupos (clases o cursos).
  - Recurrente o pack de N sesiones: reserva la serie completa.
- Categorías con buscador, online u offline, y actualización masiva de precios.

**Personal**
- Horarios con varios rangos por día (horario cortado) y "replicar".
- Horarios ocultos por día, y por cada servicio: días en que lo hace y precio propio.
- Roles, permisos y liquidación (comisión, fijo, fijo vs. comisión, fijo + comisión).
- Online u offline, link directo (profesional + servicio ya elegidos), foto y nombre público.

**Novedades**
- Bloqueos con concepto (vacaciones, trámites, almuerzo…). Pueden ser de un rango de días u horas, o repetirse cada 1 a 4 semanas, sin límite o N veces.
- Agenda flexible: otro horario durante un período.
- Días especiales para servicios de fecha variable o por cupos.

**Clientes**
- Búsqueda y filtros: inactivos, cumpleaños del mes, sin turnos a futuro.
- Perfil con historial, archivos y comentarios.
- Seña por cliente (exigirle siempre o nunca) y opción de bloquearlo para reservar online.
- Unificar registros duplicados y descargar la lista para Excel.
- WhatsApp marketing con plantillas.

**Configuración**
- Link de reserva, código QR para imprimir, mensaje sugerido para la bienvenida de WhatsApp Business y link de WhatsApp para Instagram.
- Bloques horarios a ofrecer (:00, :15, :30, :45).
- Días de agenda abierta y horas mínimas de anticipación.
- Reprogramaciones permitidas y con cuántas horas de anticipación; anulación con anticipación.
- Términos y condiciones (hasta 5) que el cliente acepta al reservar.
- Mostrar o no los precios.
- Seña por transferencia, con datos y mensaje configurables.

**Otras secciones:** Caja, Stock, Informes (incluye ventas vs. cobros por mes, % de turnos autoagendados y liquidación por profesional), Cupones, Recursos (sillones o lavacabezas compartidos, con minutos de uso por servicio), comprobantes, y Ajustes (orden y visibilidad de las pestañas, accesos del equipo).

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Creá un proyecto en [supabase.com](https://supabase.com). El plan gratis alcanza.
2. En **SQL Editor → New query** pegá `supabase/schema.sql`, cambiá `tu-email@ejemplo.com` (al final) por tu email y tocá **Run**.
3. Hacé lo mismo con `supabase/seed.sql`: carga los 14 servicios, a Gonza con sus horarios, las cajas y las plantillas.
4. En **Authentication → Emails → Templates → Magic Link**, poné un texto que incluya el código:
   ```html
   <h2>Tu código para ingresar</h2>
   <p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>
   ```
5. En **Authentication → URL Configuration**, poné como *Site URL* tu dirección de Vercel.
6. En **Project Settings → API**, copiá la *Project URL*, la *anon key* y la *service_role key*.

### 2. Vercel
En el proyecto conectado a este repo, entrá a **Settings → Environment Variables**:

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**secreta**) |
| `CRON_SECRET` | una contraseña larga cualquiera (protege la tarea diaria) |
| `RESEND_API_KEY` y `EMAIL_FROM` | *opcional*: recordatorios y avisos por email con [Resend](https://resend.com) |

Después tocá **Redeploy**. La tarea diaria (`vercel.json`) corre a las 8 de la mañana de Argentina: extiende los turnos recurrentes y, si configuraste Resend, manda los recordatorios del día anterior y del mismo día.

### 3. Primeros pasos en el panel
1. Entrá a `/admin` con tu email.
2. En **Configuración** completá el WhatsApp de la peluquería y, si vas a pedir seña, los datos para transferir. Después elegí qué % de seña lleva cada servicio.
3. En **Ajustes** dale acceso al resto del equipo, con su rol.

## Desarrollo local
```bash
cp .env.example .env.local   # completá las variables
npm install
npm run dev                  # http://localhost:3000 y http://localhost:3000/admin
```

## Cómo está armado
- `lib/availability.js`: el cálculo de horarios libres. Tiene en cuenta horarios, bloques, ocultos, novedades, turnos, cupos, recursos, series y anticipación. Lo usan el panel y el servidor, así que nunca dan resultados distintos, y trabaja en hora argentina aunque Vercel corra en UTC.
- `app/api/public/*`: la API de la página de reservas. Antes de guardar, vuelve a validar cada horario en el servidor.
- `app/page.js`: la página de reservas.
- `app/admin/admin-app.js`: el panel, que se actualiza en tiempo real entre los dispositivos del equipo.
- `supabase/schema.sql`: tablas con `id` y `data jsonb`. Con RLS, solo los emails de `admins` acceden; los Socios gestionan el equipo.
