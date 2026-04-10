/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        kaerix: {
          base: "#090d16",
          panel: "#0f1727",
          stroke: "#adc9ff"
        }
      },
      boxShadow: {
        arena: "0 24px 50px rgba(0, 0, 0, 0.45)"
      }
    }
  },
  plugins: []
};
