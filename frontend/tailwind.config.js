export default {
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                sand: "#f7f4ea",
                ink: "#1f2937",
                cedar: "#8c1603",
                forest: "#14532d",
                treasury: {
                    50: "#f2f7f0",
                    100: "#ddebd7",
                    200: "#bed6b4",
                    300: "#94b987",
                    400: "#6d995f",
                    500: "#477a3b",
                    600: "#32612d",
                    700: "#254a25",
                    800: "#18391e",
                    900: "#102917",
                    950: "#07170c",
                    gold: "#c9971a",
                    "gold-dark": "#8f6610",
                    cream: "#f7f4ea",
                    red: "#8c1603"
                }
            },
            boxShadow: {
                soft: "0 18px 60px rgba(15, 23, 42, 0.08)"
            }
        }
    },
    plugins: []
};
