import { evmTransactionBindingHash } from "clairveiljs/evm";
import { evmReceiptStatusKind } from "./transaction-status.js";

// Sample confirmation policy: one canonical inclusion, not irreversible finality.
export const sampleEvmFinalityPolicy = Object.freeze({ mode: "confirmations", confirmations: 1 });
const hex = value => String(value || "").replace(/^0x/i, "").toLowerCase();

export async function saveEvmDepositRecovery(store, privacyTransaction, sender, prepared) {
  if (!store) throw new Error("Encrypted deposit recovery storage is required before wallet submission");
  const payloadHash = hex(evmTransactionBindingHash(privacyTransaction));
  // JSON preserves the SDK's enumerable binding metadata, but not its Symbol.
  // Never persist root seeds, note plaintext, or the complete preparation object.
  await store.save({ payloadHash, privacyTransaction, sender, prepared: {
    noteCommitmentHex: prepared?.noteCommitmentHex,
    encryptedNoteHex: prepared?.encryptedNoteHex,
    amount: prepared?.amount,
    shieldedAddress: prepared?.shieldedAddress
  } });
  return payloadHash;
}

export async function loadEvmDepositRecovery(store, id, sender) {
  if (!store) throw new Error("Setup Clairveil to unlock encrypted deposit recovery");
  const saved = await store.load(id);
  if (!saved || hex(saved.sender) !== hex(sender)
    || hex(evmTransactionBindingHash(saved.privacyTransaction)) !== id) {
    throw new Error("Saved deposit transaction identity is missing or mismatched");
  }
  return saved;
}

export async function waitForPreparedEvmPrivacy(client, txHash, binding = {}) {
  const hash = `0x${hex(txHash)}`;
  if (!binding.privacyTransaction || !binding.sender) {
    throw Object.assign(new Error("Original prepared transaction and sender are required for recovery"), { txHash: hash });
  }
  let broadcast;
  try {
    broadcast = await client.waitForEvmTransaction(hash, {
      privacyTransaction: binding.privacyTransaction,
      sender: binding.sender,
      finalityPolicy: client.evmFinalityPolicy || sampleEvmFinalityPolicy
    });
  } catch (cause) {
    throw Object.assign(new Error("EVM receipt verification could not complete", { cause }), {
      txHash: hash, code: "TX_RESULT_UNKNOWN"
    });
  }
  if (!broadcast?.receipt) return { ...broadcast, txHash: hash, unknown: true };
  const exact = hex(broadcast.receipt.transactionHash) === hex(hash)
    && broadcast.evmTransactionVerified === true;
  if (!exact || broadcast.ok !== true || broadcast.evmPrivacyReceiptVerified !== true
    || broadcast.evmFinalityVerified !== true) {
    const failed = exact && evmReceiptStatusKind(broadcast.receipt.status) === "failure";
    throw Object.assign(new Error(broadcast.error || "EVM privacy transaction verification is incomplete"), {
      txHash: hash,
      code: failed ? "TX_FAILED_ON_CHAIN" : "TX_RESULT_UNKNOWN",
      // Unverified/mismatched receipts must not be treated as failure evidence.
      broadcast: failed ? broadcast : { txHash: hash, unknown: true }
    });
  }
  return { ...broadcast, txHash: hash, unknown: false };
}
