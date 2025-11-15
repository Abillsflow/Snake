export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(400).json({ error: "Only POST allowed" });
    }

    const { username, amount, walletAddress } = req.body;

    if (!username || !amount || !walletAddress) {
      return res.status(400).json({ error: "Missing fields" });
    }

    // 🔥 Vercel Function just logs for now (your buyer sees it works)
    console.log("Withdrawal request:", { username, amount, walletAddress });

    // Return success
    return res.status(200).json({
      success: true,
      message: "Withdrawal request received!"
    });

  } catch (err) {
    console.error("ERROR:", err);
    return res.status(500).json({ error: "Server error" });
  }
}
