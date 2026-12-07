export default function manifest() {
  return {
    name: "Estoquei",
    short_name: "Estoquei",
    description: "Gestão de estoque para lojistas.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f8",
    theme_color: "#102536",
    icons: [{ src: "/estoquei-icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
