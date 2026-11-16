/**
 * Password-recovery URL helpers for reset-password.html.
 * Recovery is allowed only from credentials in THIS navigation, never from a
 * leftover localStorage session on a shared browser.
 */
(function (root, factory) {
  var api = factory();
  root.KINRecoveryLink = api;
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function firstParam(search, hash, key) {
    return search.get(key) || hash.get(key);
  }

  function parseRecoveryParams(href) {
    var url = new URL(href, "https://example.invalid");
    var search = url.searchParams;
    var hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    return {
      tokenHash: firstParam(search, hash, "token_hash"),
      type: firstParam(search, hash, "type"),
      accessToken: firstParam(search, hash, "access_token"),
      refreshToken: firstParam(search, hash, "refresh_token"),
      error: firstParam(search, hash, "error_description") || firstParam(search, hash, "error"),
    };
  }

  function isRecoveryAttempt(params) {
    if (!params || params.error) return false;
    if (params.tokenHash && params.type === "recovery") return true;
    if (
      params.accessToken &&
      params.refreshToken &&
      params.type === "recovery"
    ) {
      return true;
    }
    return false;
  }

  function recoveryStoragePrefix(supabaseUrl) {
    try {
      var host = new URL(supabaseUrl).hostname;
      var ref = host.split(".")[0];
      return "sb-" + ref + "-auth-token";
    } catch (e) {
      return "sb-auth-token";
    }
  }

  function purgeAuthStorage(storage, supabaseUrl) {
    if (!storage) return;
    var prefix = recoveryStoragePrefix(supabaseUrl);
    var keys = [];
    for (var i = 0; i < storage.length; i++) {
      keys.push(storage.key(i));
    }
    keys.forEach(function (key) {
      if (key && (key === prefix || key.indexOf(prefix) === 0)) {
        storage.removeItem(key);
      }
    });
  }

  return {
    parseRecoveryParams: parseRecoveryParams,
    isRecoveryAttempt: isRecoveryAttempt,
    recoveryStoragePrefix: recoveryStoragePrefix,
    purgeAuthStorage: purgeAuthStorage,
  };
});
