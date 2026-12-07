import "./globals.css";

export const metadata = {
  title: "Estoquei | Visão geral",
  description: "Controle de estoque e operação omnichannel para lojistas.",
  icons: { icon: "/estoquei-icon.svg" },
};

export default function RootLayout({ children }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
