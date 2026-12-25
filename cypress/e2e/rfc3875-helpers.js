function cgiRequest(options = {}) {
  return cy.request({
    failOnStatusCode: false,
    followRedirect: false,
    ...options,
  });
}

function parseDump(response) {
  if (response.body && typeof response.body === "object") {
    return response.body;
  }

  const raw =
    typeof response.body === "string"
      ? response.body
      : Buffer.from(response.body).toString("utf8");

  return JSON.parse(raw);
}

function requestDump(options = {}) {
  const { url = "/cgi-bin/rfc/dump.js", ...rest } = options;

  return cgiRequest({ url, ...rest }).then((response) => ({
    response,
    dump: parseDump(response),
  }));
}

function basicAuthHeader(user, password) {
  return `Basic ${btoa(`${user}:${password}`)}`;
}

module.exports = {
  cgiRequest,
  parseDump,
  requestDump,
  basicAuthHeader,
};
