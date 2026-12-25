const { cgiRequest, requestDump } = require("./rfc3875-helpers");

describe("RFC 3875 request handling", () => {
  it("selects a script from the request URI path", () => {
    cgiRequest({ url: "/cgi-bin/env.js" }).then((response) => {
      expect(response.status).to.equal(200);
    });
  });

  it("selects the directory index script for /cgi-bin and /cgi-bin/env", () => {
    cgiRequest({ url: "/cgi-bin" }).then((response) => {
      expect(response.status).to.equal(200);
    });

    cgiRequest({ url: "/cgi-bin/env" }).then((response) => {
      expect(response.status).to.equal(200);
    });
  });

  it("passes extra path info to the selected script", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js/extra/Path" }).then(
      ({ response, dump }) => {
        expect(response.status).to.equal(200);
        expect(dump.env.PATH_INFO).to.equal("/extra/Path");
        expect(dump.env.REQUEST_METHOD).to.equal("GET");
      },
    );

    requestDump({ url: "/cgi-bin/rfc/dump.js/extra%20Path" }).then(
      ({ response, dump }) => {
        expect(response.status).to.equal(200);
        expect(dump.env.PATH_INFO).to.equal("/extra Path");
      },
    );
  });

  it("exposes the GET query string in QUERY_STRING", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js?test1=123&test2=12345" }).then(
      ({ dump }) => {
        expect(dump.env.QUERY_STRING).to.equal("test1=123&test2=12345");
      },
    );
  });

  it("delivers an application/x-www-form-urlencoded POST body on stdin", () => {
    const body = "input1=alpha&input2=beta";

    cgiRequest({
      method: "POST",
      url: "/cgi-bin/rfc/echo-body.js",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.headers["content-type"]).to.include(
        "application/x-www-form-urlencoded",
      );
      expect(response.body).to.equal(body);
    });

    requestDump({
      method: "POST",
      url: "/cgi-bin/rfc/dump.js",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }).then(({ dump }) => {
      expect(dump.env.CONTENT_LENGTH).to.equal(String(body.length));
      expect(dump.stdinUtf8).to.equal(body);
    });
  });

  it("delivers a multipart/form-data POST body on stdin", () => {
    const boundary = "----rfc3875boundary";
    const body = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="input1"',
      "",
      "alpha",
      `--${boundary}--`,
      "",
    ].join("\r\n");

    requestDump({
      method: "POST",
      url: "/cgi-bin/rfc/dump.js",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      },
      body,
    }).then(({ dump }) => {
      expect(dump.env.CONTENT_TYPE).to.equal(
        `multipart/form-data; boundary=${boundary}`,
      );
      expect(dump.env.CONTENT_LENGTH).to.equal(String(Buffer.byteLength(body)));
      expect(dump.stdinUtf8).to.equal(body);
    });
  });

  it("round-trips a binary POST body unchanged", () => {
    const bytes = [0x00, 0x01, 0x7f, 0x80, 0xff, 0x0a, 0x0d];
    const expectedBase64 = btoa(String.fromCharCode(...bytes));

    cy.task("postBinary", {
      url: "/cgi-bin/rfc/dump.js",
      bytes,
      contentType: "application/octet-stream",
    }).then((response) => {
      expect(response.status).to.equal(200);
      const dump = JSON.parse(response.bodyUtf8);
      expect(dump.env.CONTENT_LENGTH).to.equal(String(bytes.length));
      expect(dump.stdinByteLength).to.equal(bytes.length);
      expect(dump.stdinBase64).to.equal(expectedBase64);
    });

    cy.task("postBinary", {
      url: "/cgi-bin/rfc/echo-body.js",
      bytes,
      contentType: "application/octet-stream",
    }).then((response) => {
      expect(response.status).to.equal(200);
      expect(response.bodyBase64).to.equal(expectedBase64);
    });
  });

  it("returns HEAD headers that match GET and an empty client-visible body", () => {
    cgiRequest({ url: "/cgi-bin/rfc/document.js" }).then((getResponse) => {
      cgiRequest({
        method: "HEAD",
        url: "/cgi-bin/rfc/document.js",
      }).then((headResponse) => {
        expect(headResponse.status).to.equal(getResponse.status);
        expect(headResponse.headers["content-type"]).to.equal(
          getResponse.headers["content-type"],
        );
        expect(headResponse.body === "" || headResponse.body == null).to.equal(
          true,
        );
      });
    });
  });

  it("passes PUT and DELETE through as REQUEST_METHOD", () => {
    requestDump({ method: "PUT", url: "/cgi-bin/rfc/dump.js" }).then(
      ({ dump }) => {
        expect(dump.env.REQUEST_METHOD).to.equal("PUT");
      },
    );

    requestDump({ method: "DELETE", url: "/cgi-bin/rfc/dump.js" }).then(
      ({ dump }) => {
        expect(dump.env.REQUEST_METHOD).to.equal("DELETE");
      },
    );
  });

  it("passes indexed GET query words as command-line arguments", () => {
    requestDump({ url: "/cgi-bin/rfc/dump.js?foo+bar" }).then(({ dump }) => {
      expect(dump.env.QUERY_STRING).to.equal("foo+bar");
      expect(dump.argv).to.include("foo");
      expect(dump.argv).to.include("bar");
    });

    requestDump({ url: "/cgi-bin/rfc/dump.js?foo%20bar+baz" }).then(
      ({ dump }) => {
        expect(dump.argv).to.include("foo bar");
        expect(dump.argv).to.include("baz");
        expect(dump.argv).to.not.include("foo\\ bar");
      },
    );
  });

  it("executes CGI scripts written in Perl, Python, Ruby, and Bash", () => {
    const scripts = [
      "/cgi-bin/env.pl",
      "/cgi-bin/env.py",
      "/cgi-bin/env.rb",
      "/cgi-bin/env.sh",
    ];

    scripts.forEach((url) => {
      cgiRequest({ url }).then((response) => {
        expect(response.status, url).to.equal(200);
        expect(response.body, url).to.include("GATEWAY_INTERFACE");
      });
    });
  });
});
