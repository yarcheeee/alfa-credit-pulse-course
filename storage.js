function safeJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function readAllApplications() {
  const result = new Map();
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key.startsWith("alfa-demo-state-v2:")) continue;
    const d = safeJSON(key, {});
    for (const app of Array.isArray(d.apps) ? d.apps : [])
      result.set(app.id, {
        ...app,
        ownerAccount: key.slice("alfa-demo-state-v2:".length),
      });
  }
  return [...result.values()];
}

function readAccounts() {
  const accounts = safeJSON("alfa-demo-accounts-v2", []);
  return Array.isArray(accounts) ? accounts : [];
}

function persistAccounts(accounts) {
  localStorage.setItem("alfa-demo-accounts-v2", JSON.stringify(accounts));
}

function loadAccountState(email) {
  return safeJSON("alfa-demo-state-v2:" + email, initial());
}
