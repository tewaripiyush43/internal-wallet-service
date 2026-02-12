import express from "express";
import walletRoutes from "./routes/wallet.routes";

const app = express();

app.use(express.json());

app.use("/wallet", walletRoutes);

app.get("/health", (_, res) => {
    res.json({ status: "ok" });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
