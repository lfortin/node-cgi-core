const { cgiRequest, parseDump } = require("./rfc3875-helpers");

describe("RFC 3875 CGI responses", () => {
  it("treats a document response with Content-Type and no Status as 200", () => {
    cgiRequest({ url: "/cgi-bin/rfc/document.js" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"]).to.include("text/plain");
      expect(response.body).to.equal("document-response");
    });
  });

  it("honors a CGI Status header on a document response", () => {
    cgiRequest({ url: "/cgi-bin/rfc/status-404.js" }).then((response) => {
      expect(response.status).to.equal(404);
      expect(response.headers["content-type"]).to.include("text/plain");
      expect(response.body).to.equal("missing-document");
    });
  });

  it("honors Status 204 and Status 403 from existing scripts", () => {
    cgiRequest({ url: "/cgi-bin/no-content.js" }).then((response) => {
      expect(response.status).to.equal(204);
    });

    cgiRequest({ url: "/cgi-bin/forbidden.js" }).then((response) => {
      expect(response.status).to.equal(403);
    });
  });

  it("accepts LF and CRLF header terminators", () => {
    cgiRequest({ url: "/cgi-bin/rfc/document.js" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.body).to.equal("document-response");
    });

    cgiRequest({ url: "/cgi-bin/rfc/headers-crlf.js" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"]).to.include("text/plain");
      expect(response.body).to.equal("crlf-headers");
    });
  });

  it("forwards protocol-specific response headers to the client", () => {
    cgiRequest({ url: "/cgi-bin/rfc/protocol-headers.js" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["cache-control"]).to.equal("no-store");
      expect([].concat(response.headers["set-cookie"]).join(";")).to.include(
        "rfc3875=1",
      );
      expect(response.body).to.equal("protocol-headers");
    });
  });

  it("returns 302 for a client redirect that supplies only an absolute Location", () => {
    cgiRequest({ url: "/cgi-bin/rfc/redirect-client.js" }).then((response) => {
      expect(response.status).to.equal(302);
      expect(response.headers.location).to.equal("http://example.com/elsewhere");
    });
  });

  it("reprocesses a local redirect that supplies only a path Location", () => {
    cgiRequest({ url: "/cgi-bin/rfc/redirect-local.js" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"] || "").to.include(
        "application/json",
      );
      const dump = parseDump(response);
      expect(dump.env.SCRIPT_NAME).to.equal("/cgi-bin/rfc/dump.js");
      expect(dump.env.GATEWAY_INTERFACE).to.equal("CGI/1.1");
    });
  });

  it("returns a client redirect with document as 302 plus Location and body", () => {
    cgiRequest({ url: "/cgi-bin/rfc/redirect-doc.js" }).then((response) => {
      expect(response.status).to.equal(302);
      expect(response.headers.location).to.equal("http://example.com/elsewhere");
      expect(response.headers["content-type"]).to.include("text/plain");
      expect(response.body).to.equal("redirect-document");
    });
  });

  it("returns 302 and Location for the existing Status redirect scripts", () => {
    cgiRequest({ url: "/cgi-bin/redirect-302.js" }).then((response) => {
      expect(response.status).to.equal(302);
      expect(response.headers.location).to.equal("/cgi-bin/env.js");
    });
  });

  it("returns 500 when the script omits the end-of-headers line", () => {
    cgiRequest({ url: "/cgi-bin/missing-eohl.js" }).then((response) => {
      expect(response.status).to.equal(500);
    });
  });

  it("returns 500 when the script emits a malformed header", () => {
    cgiRequest({ url: "/cgi-bin/malformed-header.js" }).then((response) => {
      expect(response.status).to.equal(500);
    });
  });

  it("returns the complete script response body", () => {
    cgiRequest({ url: "/cgi-bin/rfc/dump.js?complete=1" }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"]).to.include("application/json");
      const payload = parseDump(response);
      expect(payload.env.QUERY_STRING).to.equal("complete=1");
      expect(payload.env.GATEWAY_INTERFACE).to.equal("CGI/1.1");
    });

    cgiRequest({
      url: "/cgi-bin/get-image.js",
      encoding: "binary",
    }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"]).to.match(/image\/jpe?g/);
      expect(response.body.length).to.equal(83636);
      if (response.headers["content-length"]) {
        expect(Number(response.headers["content-length"])).to.equal(
          response.body.length,
        );
      }
    });
  });

  it("returns a coherent HTTP response for an NPH-style script", () => {
    cgiRequest({ url: "/cgi-bin/nph-rfc.js" }).then((response) => {
      const body =
        typeof response.body === "string"
          ? response.body
          : String(response.body || "");
      const passedThroughUnmodified =
        body.includes("HTTP/1.1 200 OK") && body.includes("nph-response");
      const parsedAsCgi =
        response.status === 200 &&
        body.includes("nph-response") &&
        !body.includes("HTTP/1.1 200 OK");

      expect(
        passedThroughUnmodified || parsedAsCgi,
        "NPH output is either passed through unmodified or parsed as CGI headers",
      ).to.equal(true);

      if (passedThroughUnmodified) {
        expect(response.headers["x-nph-rfc"] || body).to.satisfy(
          (value) =>
            value === "unmodified" || String(value).includes("X-NPH-RFC"),
        );
      }
    });
  });
});
