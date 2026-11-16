const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseRecoveryParams,
  isRecoveryAttempt,
  recoveryStoragePrefix,
  purgeAuthStorage,
} = require("./recovery-link.js");

test("parses implicit recovery tokens from the URL hash", () => {
  const params = parseRecoveryParams(
    "https://tyrapreston.github.io/KIN-app/reset-password.html#access_token=atk&refresh_token=rtk&type=recovery&token_type=bearer"
  );
  assert.equal(params.accessToken, "atk");
  assert.equal(params.refreshToken, "rtk");
  assert.equal(params.type, "recovery");
  assert.equal(params.tokenHash, null);
  assert.equal(params.error, null);
  assert.equal(isRecoveryAttempt(params), true);
});

test("parses token_hash recovery links from the query string", () => {
  const params = parseRecoveryParams(
    "https://tyrapreston.github.io/KIN-app/reset-password.html?token_hash=th&type=recovery"
  );
  assert.equal(params.tokenHash, "th");
  assert.equal(params.type, "recovery");
  assert.equal(isRecoveryAttempt(params), true);
});

test("does not treat a leftover session URL as recovery", () => {
  const params = parseRecoveryParams(
    "https://tyrapreston.github.io/KIN-app/reset-password.html"
  );
  assert.equal(params.accessToken, null);
  assert.equal(params.tokenHash, null);
  assert.equal(isRecoveryAttempt(params), false);
});

test("rejects magic-link or invite hashes that are not recovery", () => {
  const params = parseRecoveryParams(
    "https://example.com/reset-password.html#access_token=atk&refresh_token=rtk&type=magiclink"
  );
  assert.equal(isRecoveryAttempt(params), false);
});

test("rejects access_token without a refresh token", () => {
  const params = parseRecoveryParams(
    "https://example.com/reset-password.html#access_token=atk&type=recovery"
  );
  assert.equal(isRecoveryAttempt(params), false);
});

test("surfaces provider errors from the hash", () => {
  const params = parseRecoveryParams(
    "https://example.com/reset-password.html#error=access_denied&error_description=Email%20link%20is%20invalid%20or%20has%20expired"
  );
  assert.equal(params.error, "Email link is invalid or has expired");
  assert.equal(isRecoveryAttempt(params), false);
});

test("derives the supabase-js localStorage prefix from the project URL", () => {
  assert.equal(
    recoveryStoragePrefix("https://qhygthzvtlhhaluzmsjt.supabase.co"),
    "sb-qhygthzvtlhhaluzmsjt-auth-token"
  );
});

test("purgeAuthStorage removes leftover supabase sessions and nothing else", () => {
  const store = {
    data: {
      "sb-qhygthzvtlhhaluzmsjt-auth-token": '{"access_token":"stale"}',
      "sb-qhygthzvtlhhaluzmsjt-auth-token-code-verifier": "pkce",
      "unrelated": "keep",
    },
    get length() {
      return Object.keys(this.data).length;
    },
    key(i) {
      return Object.keys(this.data)[i];
    },
    removeItem(key) {
      delete this.data[key];
    },
  };

  purgeAuthStorage(store, "https://qhygthzvtlhhaluzmsjt.supabase.co");
  assert.deepEqual(store.data, { unrelated: "keep" });
});
