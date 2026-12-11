import '@fontsource-variable/manrope';
import './globals.css';

export const metadata = {
  title: 'Reservá tu turno',
  description: 'Reservá tu turno online en segundos.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#1f1f26' };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
