const { requestDump, basicAuthHeader } = require("./rfc3875-helpers");

describe("RFC 3875 request meta-variables", () => {
  it("sets GATEWAY_INTERFACE to CGI/1.1", () => {
    requestDump().then(({ response, dump }) => {
      expect(response.status).to.equal(200);
      expect(dump.env.GATEWAY_INTERFACE).to.equal("CGI/1.1");
    });
  });

  it("sets REQUEST_METHOD, SERVER_PROTOCOL, SERVER_SOFTWARE, SERVER_NAME, and SERVER_PORT", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env.REQUEST_METHOD).to.equal("GET");
      expect(dump.env.SERVER_PROTOCOL).to.equal("HTTP/1.1");
      expect(dump.env.SERVER_SOFTWARE).to.match(/cgi-core/i);
      expect(dump.env.SERVER_NAME).to.be.a("string").and.not.equal("");
      expect(dump.env.SERVER_PORT).to.equal("3001");
    });
  });

  it("always sets QUERY_STRING, using an empty string when the query is absent", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js" }).then(({ dump }) => {
      expect(dump.env.QUERY_STRING).to.equal("");
    });

    requestDump({ url: "/cgi-bin/rfc/dump.js?" }).then(({ dump }) => {
      expect(dump.env.QUERY_STRING).to.equal("");
    });
  });

  it("keeps QUERY_STRING URL-encoded", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js?a%20b=1%262" }).then(({ dump }) => {
      expect(dump.env.QUERY_STRING).to.equal("a%20b=1%262");
    });
  });

  it("sets SCRIPT_NAME to the URI path that identifies the script", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env.SCRIPT_NAME).to.equal("/cgi-bin/rfc/dump.js");
    });
  });

  it("leaves PATH_INFO unset when the request has no extra path", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env.PATH_INFO).to.equal(null);
    });
  });

  it("sets decoded, case-preserving PATH_INFO for extra path segments", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js/extra/Path" }).then(({ dump }) => {
      expect(dump.env.PATH_INFO).to.equal("/extra/Path");
    });

    requestDump({ url: "/cgi-bin/rfc/dump.js/extra%20Path" }).then(({ dump }) => {
      expect(dump.env.PATH_INFO).to.equal("/extra Path");
    });
  });

  it("leaves CONTENT_LENGTH and CONTENT_TYPE unset on a GET without a body", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env.CONTENT_LENGTH).to.equal(null);
      expect(dump.env.CONTENT_TYPE).to.equal(null);
    });
  });

  it("sets CONTENT_LENGTH and CONTENT_TYPE when the request has a body", () => {
    const body = "name=rfc3875";

    requestDump({
      method: "POST",
      url: "/cgi-bin/rfc/dump.js",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }).then(({ dump }) => {
      expect(dump.env.REQUEST_METHOD).to.equal("POST");
      expect(dump.env.CONTENT_TYPE).to.equal(
        "application/x-www-form-urlencoded",
      );
      expect(dump.env.CONTENT_LENGTH).to.equal(String(body.length));
      expect(dump.stdinUtf8).to.equal(body);
      expect(dump.stdinByteLength).to.equal(body.length);
    });
  });

  it("sets REMOTE_ADDR and REMOTE_HOST", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env.REMOTE_ADDR).to.be.a("string").and.not.equal("");
      expect(dump.env.REMOTE_HOST).to.be.a("string").and.not.equal("");
    });
  });

  it("sets AUTH_TYPE from the Authorization scheme and REMOTE_USER from Basic credentials", () => {
    requestDump({
      headers: {
        Authorization: basicAuthHeader("rfcuser", "rfcpass"),
      },
    }).then(({ dump }) => {
      expect(dump.env.AUTH_TYPE).to.equal("Basic");
      expect(dump.env.REMOTE_USER).to.equal("rfcuser");
    });
  });

  it("maps protocol request headers to HTTP_* meta-variables", () => {
    requestDump({
      headers: {
        Accept: "application/json",
        Cookie: "rfc3875=1",
        "User-Agent": "rfc3875-e2e",
      },
    }).then(({ dump }) => {
      expect(dump.httpHeaders.HTTP_ACCEPT).to.equal("application/json");
      expect(dump.httpHeaders.HTTP_COOKIE).to.equal("rfc3875=1");
      expect(dump.httpHeaders.HTTP_USER_AGENT).to.equal("rfc3875-e2e");
      expect(dump.httpHeaders.HTTP_HOST).to.be.a("string").and.not.equal("");
    });
  });

  it("allows REMOTE_IDENT to be absent", () => {
    requestDump().then(({ dump }) => {
      expect(dump.env).to.have.property("REMOTE_IDENT");
      if (dump.env.REMOTE_IDENT !== null) {
        expect(dump.env.REMOTE_IDENT).to.be.a("string");
      }
    });
  });

  it("uses the script directory as the current working directory", () => {
    requestDump().then(({ dump }) => {
      expect(dump.cwd.replace(/\\/g, "/")).to.match(/\/cgi-bin\/rfc$/);
    });
  });
});
