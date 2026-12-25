const { defineConfig } = require("cypress");
const http = require("node:http");

function postBinary({ url, bytes, contentType }) {
  const payload = Buffer.from(bytes);

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 3001,
        path: url,
        method: "POST",
        headers: {
          "Content-Type": contentType,
          "Content-Length": payload.length,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const body = Buffer.concat(chunks);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            bodyBase64: body.toString("base64"),
            bodyUtf8: body.toString("utf8"),
          });
        });
      },
    );

    req.on("error", reject);
    req.end(payload);
  });
}

module.exports = defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:3001",
    supportFile: false,
    setupNodeEvents(on) {
      on("task", {
        postBinary,
      });
    },
  },
});
