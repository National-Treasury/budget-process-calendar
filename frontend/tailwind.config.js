export default {
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                sand: "#f8f1e7",
                ink: "#1f2937",
                cedar: "#9a3412",
                forest: "#14532d"
            },
            boxShadow: {
                soft: "0 18px 60px rgba(15, 23, 42, 0.08)"
            }
        }
    },
    plugins: []
};
