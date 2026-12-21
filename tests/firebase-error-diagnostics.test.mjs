import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getSanitizedFirebaseErrorDetails } from "../src/lib/firebase/error-diagnostics.ts";

test("classifies recognized Firebase and gRPC errors", () => {
  assert.equal(getSanitizedFirebaseErrorDetails({ code: "16" }).category, "credential-auth");
  assert.equal(getSanitizedFirebaseErrorDetails({ code: "permission-denied" }).category, "permission-iam");
  assert.equal(getSanitizedFirebaseErrorDetails({ code: "9" }).category, "missing-index-precondition");
  assert.equal(getSanitizedFirebaseErrorDetails({ code: "5" }).category, "database-resource");
});

test("classifies app/invalid-project as database/resource", () => {
  const result = getSanitizedFirebaseErrorDetails({ code: "app/invalid-project" });
  assert.equal(result.category, "database-resource");
  assert.equal(result.summary, "Database/resource error");
});

test("does not include arbitrary error messages or credential-like text", () => {
  const pem = "-----BEGIN PRIVATE KEY-----secret-----END PRIVATE KEY-----";
  const jwt = "aaa.bbb.ccc";
  const secret = "ARBITRARY_UNLABELEd_SECRET_VALUE";
  const result = getSanitizedFirebaseErrorDetails({
    code: "unknown",
    message: `authorization: Bearer ${jwt}; ${pem}; ${secret}`,
  });
  assert.equal(result.summary, "Unknown Firebase/Firestore error");
  assert.equal("messagePrefix" in result, false);
  assert.equal(JSON.stringify(result).includes("aaa"), false);
  assert.equal(JSON.stringify(result).includes("ARBITRARY"), false);
});

test("unknown errors remain unknown", () => {
  const result = getSanitizedFirebaseErrorDetails(new Error("not a recognized code"));
  assert.equal(result.code, "unknown");
  assert.equal(result.category, "unknown");
});

test("category query failures retain the unavailable empty-state fallback", () => {
  const source = readFileSync(
    new URL("../src/services/public-catalog.service.ts", import.meta.url),
    "utf8",
  );
  const categoryFunction = source.slice(
    source.indexOf("export const getPublicActiveCategories"),
    source.indexOf("export const getPublicActiveProducts"),
  );
  assert.match(categoryFunction, /getSanitizedFirebaseErrorDetails\(error\)/);
  assert.match(categoryFunction, /return \[\];/);
});
