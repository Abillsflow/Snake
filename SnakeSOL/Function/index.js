const functions = require("firebase-functions");
const admin = require("firebase-admin");
const solanaWeb3 = require("@solana/web3.js");

admin.initializeApp();

// Buyer’s RECEIVING WALLET (your client gave you this)
const RECEIVER_WALLET = "7W8zGJHiZpCJkRPu1CdWrzXEXTzpAR6PcVEpZkG6FqYv";

// ======== PRIVATE KEY FOR WITHDRAWALS (BASE58) ========
// Bestie you MUST replace this with your ACTUAL private key array
// DO NOT SHARE THIS KEY PUBLICLY!
const PRIVATE_KEY = Uint8Array.from([
  /* paste your private key array here */
]);

const connection = new solanaWeb3.Connection(
  solanaWeb3.clusterApiUrl("mainnet-beta"),
  "confirmed"
);

exports.withdrawSol = functions.https.onCall(async (data, context) => {
  const { username, amount } = data;

  if (!username) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Username is required."
    );
  }

  if (amount < 1) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Minimum withdrawal is 1 SOL."
    );
  }

  const db = admin.firestore();
  const walletRef = db.collection("wallets").doc(username);
  const walletSnap = await walletRef.get();

  if (!walletSnap.exists) {
    throw new functions.https.HttpsError(
      "not-found",
      "User wallet not found."
    );
  }

  const userData = walletSnap.data();
  const currentBalance = userData.totalDeposits || 0;

  if (currentBalance < amount) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Insufficient balance."
    );
  }

  try {
    const senderKeypair = solanaWeb3.Keypair.fromSecretKey(PRIVATE_KEY);
    const receiverPubKey = new solanaWeb3.PublicKey(RECEIVER_WALLET);

    const tx = new solanaWeb3.Transaction().add(
      solanaWeb3.SystemProgram.transfer({
        fromPubkey: senderKeypair.publicKey,
        toPubkey: receiverPubKey,
        lamports: amount * solanaWeb3.LAMPORTS_PER_SOL,
      })
    );

    const signature = await solanaWeb3.sendAndConfirmTransaction(
      connection,
      tx,
      [senderKeypair]
    );

    // Update database balance
    await walletRef.update({
      totalDeposits: admin.firestore.FieldValue.increment(-amount),
      lastTransactionText: `Withdrew ${amount} SOL`,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Create withdrawal record
    await db.collection("withdrawals").add({
      userId: username,
      amount,
      txSignature: signature,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      success: true,
      signature,
      message: "Withdrawal successful",
    };
  } catch (error) {
    console.error("Withdrawal error:", error);
    throw new functions.https.HttpsError(
      "internal",
      "Withdrawal failed. Please try again."
    );
  }
});
