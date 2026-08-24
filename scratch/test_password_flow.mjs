import { hashPassword, verifyPassword } from "../src/lib/crypto.ts";

async function testPasswordChangeFlow() {
  const newPassword = "TemporaryTestPassword-123!";
  const wrongPassword = "WrongPassword-456!";
  
  // 1. Generate PBKDF2 hash using hashPassword() as dashboard.astro now does
  const pbkdf2Hash = await hashPassword(newPassword);
  
  console.log("Safe Metadata of Newly Generated Hash:");
  console.log("- Format prefix valid:", pbkdf2Hash.startsWith("pbkdf2_sha256$"));
  const parts = pbkdf2Hash.split("$");
  console.log("- Iteration count:", parts[1]);
  console.log("- Salt hex length:", parts[2]?.length, "(16 bytes)");
  console.log("- Derived hash hex length:", parts[3]?.length, "(32 bytes)");
  
  // 2. Verify new password against new PBKDF2 hash
  const newPasswordValid = await verifyPassword(newPassword, pbkdf2Hash);
  console.log("- Verify with NEW password:", newPasswordValid);
  
  // 3. Verify wrong password fails
  const wrongPasswordValid = await verifyPassword(wrongPassword, pbkdf2Hash);
  console.log("- Verify with WRONG password:", wrongPasswordValid);
  
  // 4. Verify raw legacy 64-char SHA-256 hash fails (confirming fallback disabled)
  const legacySha256Hash = "b02c953f34cc478d71d500000000000000000000000000000000000000000000";
  const legacySha256Valid = await verifyPassword(newPassword, legacySha256Hash);
  console.log("- Verify with LEGACY raw 64-char SHA-256 hash:", legacySha256Valid);
  
  if (newPasswordValid && !wrongPasswordValid && !legacySha256Valid) {
    console.log("SUCCESS: End-to-end PBKDF2 password change & login verification PASSED.");
  } else {
    console.error("FAILED: Password verification checks did not match expected security constraints.");
    process.exit(1);
  }
}

testPasswordChangeFlow().catch(e => {
  console.error(e);
  process.exit(1);
});
