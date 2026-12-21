import "@fontsource-variable/inter/index.css";
import "./globals.css";
export const metadata = {
  title: "WEK • Wijaya Ekspress Kencana",
  description: "Administrasi pengiriman WEK",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
