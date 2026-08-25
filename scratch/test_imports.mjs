try {
  const client = await import("../src/db/client.ts");
  console.log("Client imported successfully:", client);
} catch (err) {
  console.error("Error importing client:", err);
}
