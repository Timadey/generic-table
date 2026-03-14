import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: path.resolve(__dirname, "src/index.js"),
      name: "GenericTable",
      fileName: (format) => `index.${format === "es" ? "mjs" : "js"}`,
    },
    rollupOptions: {
      // Externalize dependencies that should not be bundled into the library
      external: [
        "react",
        "react-dom",
        "@heroui/react",
        "@react-stately/data",
        "lucide-react",
        "use-debounce",
      ],
      output: {
        globals: {
          react: "React",
          "react-dom": "ReactDOM",
          "@heroui/react": "HeroUI",
          "@react-stately/data": "ReactStatelyData",
          "lucide-react": "LucideReact",
          "use-debounce": "UseDebounce",
        },
      },
    },
  },
});
